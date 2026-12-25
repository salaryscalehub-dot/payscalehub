// Frame of every performance page: sidebar with the eight steps, sign-in and access checks.
// PERPage.start(render) draws the frame at once, then calls render({ sb, org, view, say }) when the user may open the tool.
window.PERPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // file: null = not built yet, shown but not clickable
  const PAGES = [
    { id: 'home', title: 'ملخص الدراسات', file: './' },
    { id: 'settings', title: 'إعدادات الدراسة' },
    { id: 'employees', title: 'الموظفون والهيكل' },
    { id: 'competencies', title: 'إدارة الجدارات' },
    { id: 'goals', title: 'إدارة الأهداف' },
    { id: 'evaluations', title: 'دورة التقييم' },
    { id: 'objections', title: 'الاعتراضات' },
    { id: 'reports', title: 'النتائج والتقارير' }
  ];
  const HOME = '../', current = document.body.dataset.page, asked = new URLSearchParams(location.search).get('org');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), steps = el('ol');
  function drawSteps(org) {
    steps.replaceChildren(...PAGES.map((p, i) => el('li', {}, el(p.file ? 'a' : 'span', {
      class: 'side-item' + (p.id === current ? ' is-active' : p.file ? '' : ' is-off'), href: p.file && p.file + (org ? '?org=' + encodeURIComponent(org) : ''), 'aria-current': p.id === current && 'page'
    }, el('b', { 'aria-hidden': 'true' }, String(i + 1)), el('span', {}, p.title), !p.file && el('small', {}, 'قيد التجهيز')))));
  }
  const say = (text, kind) => msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : '');
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    drawSteps(asked);
    document.body.classList.add('per-app');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'إدارة الأداء')),
        el('nav', { 'aria-label': 'مراحل الدراسة' }, steps),
        el('div', { class: 'side-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view));
    if (!view.childNodes.length) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; drawSteps(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'بياناتك محفوظة. تواصل مع إدارة المنصة لإعادة فتح الحساب.', home('العودة إلى لوحة الشركة'));
      const tool = org.tools.find(t => t.code === 'PERFORMANCE_MGT');
      if (!tool || (tool.state !== 'trial' && tool.state !== 'paid')) return stop('إدارة الأداء مقفلة حالياً', 'لا يوجد اشتراك سارٍ في هذه الأداة، وبياناتك السابقة محفوظة. تفتحها من لوحة الشركة.', home('الانتقال إلى لوحة الشركة'));
      await render({ sb, org, view, say });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, view };
})();
