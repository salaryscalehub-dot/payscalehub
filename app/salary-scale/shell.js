// Frame of every salary scale page: sidebar with the five steps, sign-in and access checks.
// SSPage.start(render) draws the frame at once, then calls render({ sb, org, view }) when the user may open the tool.
window.SSPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // file: null = not built yet, shown but not clickable
  const PAGES = [
    { id: 'study', title: 'معلومات الدراسة', file: './' },
    { id: 'stats', title: 'الإحصائيات', file: 'stats.html' },
    { id: 'review', title: 'مراجعة وتحديث بيانات الموظفين', file: null },
    { id: 'employees', title: 'بيانات الموظفين والتموضع السوقي', file: null },
    { id: 'scale', title: 'التموضع المستهدف وتطوير سلم الرواتب', file: null }
  ];
  const HOME = '../', current = document.body.dataset.page, asked = new URLSearchParams(location.search).get('org');
  const link = (page, org) => page.file + (org ? '?org=' + encodeURIComponent(org) : '');
  const orgName = el('span'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), steps = el('ol');

  function drawSteps(org) {
    const at = PAGES.findIndex(p => p.id === current);
    steps.replaceChildren(...PAGES.map((p, i) => el('li', {}, el(p.file ? 'a' : 'span', {
      class: 'step' + (i < at ? ' done' : i > at ? ' next-step' : ''), href: p.file && link(p, org), 'aria-current': p.id === current && 'page', title: p.file ? null : 'قيد التجهيز'
    }, el('i', { 'aria-hidden': 'true' }, i < at ? '✓' : ''), el('b', {}, String(i + 1)), el('span', {}, p.title)))));
  }
  function say(text, kind) { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); }
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    drawSteps(asked);
    document.body.append(el('div', { class: 'shell' },
      el('aside', { class: 'side' },
        el('a', { class: 'side-brand', href: HOME }, el('span', { class: 'logo', dir: 'ltr' }, 'PSH'), el('span', {}, el('strong', { dir: 'ltr' }, 'PayScale Hub'), el('small', {}, 'دراسة المقارنة المعيارية للرواتب'))),
        el('nav', { class: 'steps', 'aria-label': 'مراحل الدراسة' }, el('h2', {}, 'مراحل الدراسة'), steps),
        el('div', { class: 'side-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view)));
    if (!view.childNodes.length) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; drawSteps(org.id);
      const tool = org.tools.find(t => t.code === 'SALARY_SCALE');
      if (tool.state !== 'trial' && tool.state !== 'paid') return stop('سلم الرواتب مقفل حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      await render({ sb, org, view, say });
      const next = PAGES[PAGES.findIndex(p => p.id === current) + 1];
      if (next && next.file) view.append(el('div', { class: 'next' }, el('a', { class: 'btn', href: link(next, org.id) }, 'الانتقال إلى ' + next.title)));
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, view };
})();
