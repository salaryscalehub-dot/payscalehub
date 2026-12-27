// Frame of every salary scale page: sidebar with the five steps, sign-in and access checks.
// SSPage.start(render) draws the frame at once, then calls render({ sb, org, view }) when the user may open the tool.
window.SSPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // file: null = not built yet, shown but not clickable
  const PAGES = [
    { id: 'study', title: 'معلومات الدراسة', file: './' },
    { id: 'stats', title: 'الإحصائيات', file: 'stats.html' },
    { id: 'review', title: 'مراجعة وتحديث بيانات الموظفين', file: 'review.html' },
    { id: 'levels', title: 'المستويات الوظيفية', file: 'levels.html' },
    { id: 'internal', title: 'المقارنة الداخلية', file: 'internal.html' },
    { id: 'employees', title: 'بيانات الموظفين والتموضع السوقي', file: 'employees.html' },
    { id: 'scale', title: 'التموضع المستهدف وتطوير سلم الرواتب', file: 'scale.html' }
  ];
  const HOME = '../', current = document.body.dataset.page, asked = new URLSearchParams(location.search).get('org');
  const link = (page, org) => page.file + (org ? '?org=' + encodeURIComponent(org) : '');
  const orgName = el('span'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), steps = el('div');
  const MARKET = 5;   // the pages from here on need market values and have their own heading

  // done: ids of the steps with saved proof (ss_steps_done); pages that only show figures never get the green mark (SAL-031)
  function drawSteps(org, done = []) {
    const items = PAGES.map((p, i) => el('li', {}, el(p.file ? 'a' : 'span', {
      class: 'sidebar-item ' + (p.id === current ? 'is-active' : done.includes(p.id) ? 'is-complete' : 'is-future'), href: p.file && link(p, org), 'aria-current': p.id === current && 'page', title: p.file ? null : 'قيد التجهيز', 'aria-label': p.id !== current && done.includes(p.id) ? p.title + '، أُنجزت' : null
    }, el('i', { 'aria-hidden': 'true' }, p.id !== current && done.includes(p.id) ? '✓' : ''), el('b', {}, String(i + 1)), el('span', {}, p.title))));
    steps.replaceChildren(el('ol', {}, items.slice(0, MARKET)), el('div', { class: 'sidebar-section-title market-title' }, 'المقارنة السوقية'), el('ol', { start: MARKET + 1 }, items.slice(MARKET)));
  }
  function say(text, kind) { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); }
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    drawSteps(asked);
    document.body.classList.add('tool-app');
    // On phones and small tablets the sidebar is one bar with the current step; this button opens the rest (SAL-029). On a computer it is hidden.
    const at = PAGES.findIndex(p => p.id === current), side = el('aside', { class: 'study-sidebar' });
    const menu = el('button', { type: 'button', class: 'menu-toggle', 'aria-expanded': 'false', 'aria-controls': 'sideMenu', onclick: () => fold(!side.classList.contains('open')) },
      el('span', {}, el('b', {}, `${at + 1} من ${PAGES.length}`), PAGES[at].title), el('i', { 'aria-hidden': 'true' }));
    function fold(open) { side.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); }
    side.addEventListener('keydown', ev => { if (ev.key === 'Escape' && side.classList.contains('open')) { fold(false); menu.focus(); } });
    side.append(
        el('a', { class: 'sidebar-header', href: HOME }, el('span', { class: 'sidebar-logo' }, 'PSH'), el('span', {}, el('span', { class: 'sidebar-title' }, 'PayScale Hub'), el('span', { class: 'sidebar-subtitle' }, 'دراسة المقارنة المعيارية للرواتب'))), el('div', { class: 'side-top' }, el('a', { class: 'side-btn all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات')), menu,
        el('div', { class: 'side-menu', id: 'sideMenu' }, el('nav', { class: 'sidebar-nav', 'aria-label': 'مراحل الدراسة' }, el('div', { class: 'sidebar-section-title' }, 'مراحل الدراسة'), steps),
        el('div', { class: 'side-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))));
    document.body.append(side, el('main', {}, msg, view));
    if (!view.childNodes.length) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; drawSteps(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'الأدوات مقفلة حالياً، وبياناتك محفوظة. تواصل مع إدارة المنصة لإعادة التفعيل.', home('العودة إلى لوحة الشركة'));
      const tool = org.tools.find(t => t.code === 'SALARY_SCALE');
      if (tool.state !== 'trial' && tool.state !== 'paid') return stop('سلم الرواتب مقفل حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      rpc('ss_steps_done', { p_org: org.id }).then(done => drawSteps(org.id, done || []), () => {});   // a mark only: the page does not wait for it
      await render({ sb, org, view, say });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  // A company without market values sees its own figures only.
  const hasMarket = rows => rows.some(r => Number(r.P50) > 0), noMarket = 'المقارنة السوقية غير متاحة لشركتك بعد، لأنها تحتاج قيم السوق. تجد نتائج شركتك في صفحة المقارنة الداخلية.';
  // The spread field of the scale and internal comparison pages: 1 to 50. The result follows the typing (apply), so "60" passes through 6;
  // a refused value brings back the figures of the one before the typing at once, and the field itself when it is left. keep(delay) saves.
  function spreadField(input, note, apply, keep) {
    let now = input.value, before = now; const usable = v => v !== '' && Number(v) >= 1 && Number(v) <= 50; note.setAttribute('role', 'status');
    input.addEventListener('input', () => {
      const good = usable(input.value), next = good ? input.value : before;
      note.textContent = good || input.value === '' ? '' : `النسبة من 1 إلى 50. الأرقام محسوبة على القيمة السابقة: ${before}%.`;
      if (next !== now) { now = next; apply(now); keep(600); }
    });
    input.addEventListener('change', () => {
      if (usable(input.value)) before = now; else { input.value = now = before; apply(now); note.textContent = `النسبة من 1 إلى 50. أعدنا القيمة السابقة: ${before}%.`; }
      keep(0);
    });
    return { get value() { return now; }, set(v) { if (usable(v == null ? '' : v)) { input.value = now = before = String(v); return true; } return false; } };
  }
  return { start, view, hasMarket, noMarket, spreadField };
})();
