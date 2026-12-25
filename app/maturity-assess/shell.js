// Frame of every maturity assessment page: sidebar with the steps, sign-in and access checks.
// MATPage.start(render) draws the frame at once, then calls render({ sb, org, canEdit, view, say }) when the user may open the tool.
window.MATPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // Steps of one study. file: null = not built yet, shown but not clickable.
  const PAGES = [
    { id: 'setup', title: 'إعدادات التقييم', file: null },
    { id: 'methodology', title: 'شرح المنهجية', file: null },
    { id: 'assessment', title: 'التقييم', file: null },
    { id: 'results', title: 'النتيجة العامة', file: null },
    { id: 'axes', title: 'تحليل المحاور', file: null },
    { id: 'initiatives', title: 'المبادرات', file: null },
    { id: 'report', title: 'التقرير النهائي', file: null }
  ];
  const HOME = '../', current = document.body.dataset.page, params = new URLSearchParams(location.search), asked = params.get('org'), study = params.get('study');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), steps = el('nav', { 'aria-label': 'خطوات التقييم' });

  // Address of a page, or null when it is not built yet.
  const url = (id, org, studyId) => {
    const page = id === 'studies' ? { file: './' } : PAGES.find(p => p.id === id);
    return page.file && page.file + '?' + new URLSearchParams({ org, ...(studyId && { study: studyId }) });
  };
  const step = (id, title, mark, org) => {
    const href = (id === 'studies' || study) && url(id, org || '', id === 'studies' ? null : study);
    return el(href ? 'a' : 'span', { class: 'mat-step', href: href || null, 'aria-current': id === current && 'page' }, el('b', { 'aria-hidden': 'true' }, mark), title);
  };
  function drawSteps(org) {
    steps.replaceChildren(step('studies', 'لوحة الدراسات', '▦', org), el('p', { class: 'mat-side-label' }, 'خطوات الدراسة'), ...PAGES.map((p, i) => step(p.id, p.title, String(i + 1), org)));
  }
  function say(text, kind) { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); }
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    drawSteps(asked);
    document.body.classList.add('mat-app');
    document.body.append(
      el('aside', { class: 'mat-side' },
        el('a', { class: 'mat-brand', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'تقييم النضج التشغيلي')), steps,
        el('div', { class: 'mat-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view));
    if (!view.childNodes.length) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; drawSteps(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'بياناتك محفوظة. تواصل مع إدارة المنصة لإعادة تفعيل الحساب.', home('الانتقال إلى لوحة الشركة'));
      const tool = org.tools.find(t => t.code === 'MATURITY_ASSESS');
      if (tool.state === 'expired') return stop('تقييم النضج مقفل حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      if (tool.state !== 'trial' && tool.state !== 'paid') return stop('تقييم النضج غير متاح لحسابك', 'هذه الأداة ليست ضمن أدوات شركتك حالياً.', home('الانتقال إلى لوحة الشركة'));
      await render({ sb, org, canEdit: org.role !== 'viewer', view, say });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, url, view };
})();
