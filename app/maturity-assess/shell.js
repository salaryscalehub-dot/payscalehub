// Frame of every maturity assessment page: sidebar with the steps, sign-in and access checks.
// MATPage.start(render) draws the frame at once, then calls render({ sb, org, canEdit, view, say }) when the user may open the tool.
// MATPage.startStudy(render, { results }) also loads the study in the address: { study, answers }, and with results: true the library,
// after checking that all criteria are answered.
// MATPage.beforeLeave: a page sets it to an async function; a link or sign-out goes on only when it returns true.
window.MATPage = (function () {
  const { sb, rpc, message, el } = PSH;
  const PAGES = [
    { id: 'setup', title: 'إعدادات التقييم', file: 'setup.html' },
    { id: 'methodology', title: 'شرح المنهجية', file: 'methodology.html' },
    { id: 'assessment', title: 'التقييم', file: 'assessment.html' },
    { id: 'results', title: 'النتيجة العامة', file: 'results.html' },
    { id: 'axes', title: 'تحليل المحاور', file: 'axes.html' },
    { id: 'initiatives', title: 'المبادرات', file: 'initiatives.html' },
    { id: 'report', title: 'التقرير النهائي', file: 'report.html' }
  ];
  const HOME = '../', current = document.body.dataset.page, params = new URLSearchParams(location.search), asked = params.get('org'), study = params.get('study');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), steps = el('nav', { 'aria-label': 'خطوات التقييم' }),
    studies = el('a', { class: 'side-btn all-studies', 'aria-current': current === 'studies' && 'page' }, el('i', { 'aria-hidden': true }), 'الدراسات');

  const url = (id, org, studyId, more) => (id === 'studies' ? './' : PAGES.find(p => p.id === id).file) + '?' + new URLSearchParams({ org, ...(studyId && { study: studyId }), ...more });
  const done = new Set();   // finished steps, shown with a check mark
  const step = (id, title, mark, org) => {
    const href = study && url(id, org || '', study);
    return el(href ? 'a' : 'span', { class: 'mat-step' + (done.has(id) ? ' is-done' : ''), href: href || null, 'aria-current': id === current && 'page' }, el('b', { 'aria-hidden': 'true' }, done.has(id) ? '✓' : mark), title, done.has(id) && el('span', { class: 'mat-sr' }, '(مكتملة)'));
  };
  // The four axes stand under the steps that go through them. A page that shows one axis at a time calls MATPage.axis(key, show):
  // then a press here changes the axis in place, without loading the page again.
  let shown = null, showAxis = null, answered = new Set(), drawnFor = null;
  const axes = (id, org) => study && current !== 'studies' && (id === 'assessment' || id === 'axes') ? el('div', { class: 'mat-subs' }, MATCore.content.AXES.map(a => el('a', { class: 'mat-sub', href: url(id, org || '', study, { axis: a.key }),
    'aria-current': id === current && a.key === shown && 'true', onclick: ev => { if (id !== current || !showAxis || ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); ev.stopPropagation(); showAxis(a.key); } },
    a.name, id === 'assessment' && answered.has(a.key) && el('span', {}, el('span', { 'aria-hidden': 'true' }, '✓'), el('span', { class: 'mat-sr' }, '(مكتمل)'))))) : '';
  function axis(key, show) { shown = key; showAxis = show; drawSteps(drawnFor); }
  function drawSteps(org) {
    drawnFor = org;
    studies.href = url('studies', org || '');
    steps.replaceChildren(el('p', { class: 'mat-side-label' }, 'خطوات الدراسة'), ...PAGES.flatMap((p, i) => [step(p.id, p.title, String(i + 1), org), axes(p.id, org)]),
      study ? '' : el('p', { class: 'mat-side-label is-hint' }, current === 'setup' ? 'تُفتح المراحل بعد حفظ الإعدادات.' : 'افتح دراسة لتظهر مراحلها.'));
    // on a phone the steps are one scrolling line: bring the current one into view
    centre();
  }
  function centre() {
    const now = steps.querySelector('[aria-current]');
    if (now && steps.scrollWidth > steps.clientWidth) { const a = now.getBoundingClientRect(), b = steps.getBoundingClientRect(); steps.scrollLeft += (a.left + a.right - b.left - b.right) / 2; }
  }
  document.fonts.addEventListener('loadingdone', centre); addEventListener('resize', centre);   // the text is wider once the font arrives
  function say(text, kind) { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); }
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  const page = { beforeLeave: null }, mayLeave = async href => !page.beforeLeave || await page.beforeLeave(href);
  document.addEventListener('click', async ev => {
    const a = ev.target.closest('a[href]');
    if (!a || !page.beforeLeave || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    if (await mayLeave(a.href)) location.href = a.href;
  });

  async function start(render) {
    drawSteps(asked);
    document.body.classList.add('mat-app');
    document.body.append(
      el('aside', { class: 'mat-side' },
        el('a', { class: 'mat-brand', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'تقييم النضج التشغيلي')), el('div', { class: 'side-top' }, el('a', { class: 'side-btn all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات'), studies), steps,
        el('div', { class: 'mat-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { if (!await mayLeave()) return; await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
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
  const scope = s => s.assessment_target === 'إدارة محددة' ? 'إدارة محددة - ' + s.department_name : s.assessment_target;
  function markSteps(org, answers) {
    done.clear(); done.add('setup'); answered = new Set(MATCore.content.AXES.filter(a => !MATCore.calc.missingCriteria(a.key, answers).length).map(a => a.key));
    if (MATCore.content.AXES.every(a => !MATCore.calc.missingCriteria(a.key, answers).length)) done.add('assessment');
    drawSteps(org.id);
  }
  function startStudy(render, { results } = {}) {
    return start(async ctx => {
      const { org } = ctx, back = el('a', { class: 'btn', href: url('studies', org.id) }, 'العودة إلى لوحة الدراسات');
      if (!study) return stop('اختر دراسة أولاً', 'افتح دراسة من لوحة الدراسات، أو أنشئ دراسة جديدة.', back);
      const [loaded, library] = await Promise.all([/^[0-9a-f-]{36}$/i.test(study) ? MATData.loadStudy(sb, org.id, study) : null, results && MATData.loadLibrary(sb)]);
      if (!loaded) return stop('تعذر العثور على الدراسة', 'ربما حُذفت، أو فُتح الرابط بحساب شركة أخرى.', back);
      markSteps(org, loaded.answers);
      const open = MATCore.content.AXES.map(a => [a, MATCore.calc.missingCriteria(a.key, loaded.answers).length]).filter(x => x[1]);
      if (results && open.length) return stop('النتائج تظهر بعد إكمال التقييم', 'بقي ' + open.map(([a, n]) => `${n} في محور ${a.name}`).join('، و') + '.',
        el('a', { class: 'btn', href: url('assessment', org.id, study, { axis: open[0][0].key }) }, 'إكمال التقييم'));
      view.replaceChildren();
      await render({ ...ctx, ...loaded, library, to: (id, more) => url(id, org.id, study, more) });
    });
  }
  // Question in a dialog. choices: [[answer, text], ...], the first is the main one. Escape gives ''.
  // danger: the first one is red, and the keyboard starts on the second.
  const ask = (title, text, choices, danger) => new Promise(done => {
    const end = answer => { box.close(); box.remove(); done(answer); };
    const box = el('dialog', { 'aria-label': title }, el('h2', {}, title), el('p', {}, text), el('div', { class: 'row' + (choices.length > 2 ? ' is-stacked' : '') }, choices.map(([answer, t], i) => el('button', { type: 'button', class: i ? 'alt' : danger ? 'mat-danger' : null, autofocus: !!danger && i === 1, onclick: () => end(answer) }, t))));
    box.addEventListener('cancel', ev => { ev.preventDefault(); end(''); });
    document.body.append(box); box.showModal();
  });
  // Title of a study page, with the study it belongs to.
  const head = (title, text, study, ...side) => el('div', { class: 'mat-head' }, el('div', {}, el('h1', {}, title), el('p', { class: 'lead' }, text), el('p', { class: 'mat-study' }, study.study_name + ' · ' + scope(study))), side);
  // Previous and next buttons at the end of a page.
  const pager = (...buttons) => el('div', { class: 'mat-pager' }, buttons);
  return Object.assign(page, { start, startStudy, url, view, scope, markSteps, axis, head, pager, ask, studyId: study });
})();
