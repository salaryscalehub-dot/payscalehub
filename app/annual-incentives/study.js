// One study: its steps in the sidebar, moving between pages, and saving. Pages are in pages-*.js and return
// { lead, body, save(ctx) → new version, saved: message, form: true when all inputs are settings, full: true when saving changes more than the study row, invalid(), actions, close() }.
INCPage.start(async ({ sb, org, view, say, nav }) => {
  const { el, busy, message } = PSH, { TYPES, period, tag, tile, ask, choose, num, people: count } = INCUI, canEdit = org.role !== 'viewer', asked = new URLSearchParams(location.search), id = asked.get('study') || '';
  let study = /^[0-9a-f-]{36}$/i.test(id) ? await INCData.load(sb, id) : null;
  if (!study || study.orgId !== org.id) return view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, 'الدراسة غير موجودة'), el('p', {}, 'لا توجد هذه الدراسة في شركتك. افتحها من قائمة الدراسات.'), el('div', { class: 'row' }, el('a', { class: 'btn', href: './?org=' + org.id }, 'العودة إلى الدراسات'))));

  // done(study) is present on steps that must be saved before the ones after them open
  const policy = ['policy', 'السياسات الحاكمة', s => s.policyAcknowledged], entitlement = ['entitlement', 'نسبة الاستحقاق', s => !!s.entitlement], people = ['employees', 'بيانات الموظفين', s => s.employees.length > 0 && !s.unmatched], budget = ['budget', 'الموازنة والعامل المصحح', s => !!s.budget && !s.stale], report = ['report', 'التقرير النهائي'];
  const GROUPS = study.studyType === 'Bonus'
    ? [['إطار الدراسة', [policy, ['formula', 'منهجية ومعادلة الاحتساب']]],
      ['عوامل الاحتساب', [entitlement, ['corporate', 'معامل الأداء المؤسسي', s => !!s.corporate], ['individual', 'معامل الأداء الفردي', s => s.individual.length > 0], ['limits', 'مدة الخدمة وحدود البونص', s => !!s.limits]]],
      ['المراجعة والنتائج', [['review', 'مراجعة عوامل الاحتساب'], people, budget, report]]]
    : [['مسار الزيادة السنوية', [policy, entitlement, ['limits', 'الأهلية وحدود الزيادة', s => !!s.limits], people, budget, report]]];
  const ICONS = { policy: 'doc', formula: 'chart', entitlement: 'percent', corporate: 'building', individual: 'user', limits: 'limits', review: 'review', employees: 'users', budget: 'scale', report: 'table' };
  // Numbered as in the Google tool: 2.3 is the third page of the second part; one part only: 1 to 6
  const steps = GROUPS.flatMap(([group, list], g) => list.map(([key, title, done], i) => ({ key, title, done, group, no: GROUPS.length > 1 ? `${g + 1}.${i + 1}` : String(i + 1) })));
  const open = i => steps.slice(0, i).every(s => !s.done || s.done(study));
  const passed = i => steps[i].done ? steps[i].done(study) : steps.slice(i + 1).some(s => s.done && s.done(study));
  const href = key => `study.html?org=${org.id}&study=${study.studyId}&page=${key}`, indexOf = key => steps.findIndex(s => s.key === key);
  const settle = s => { s.stale = INCCore.checks.isStale(s); s.unmatched = INCCore.checks.unmatched(s); study = s; };
  let at = -1, page = null, dirty = false;

  const holder = el('details', { class: 'steps', open: !matchMedia('(max-width:820px)').matches }); nav.append(holder);
  function sidebar() {
    let i = 0;
    holder.replaceChildren(el('summary', {}, el('strong', {}, study.studyName), el('span', {}, `${TYPES[study.studyType]} · ${period(study.periodMode, study.periodStart, study.periodEnd)}`)),
      ...GROUPS.flatMap(([title, list]) => [el('h2', {}, title), el('ol', {}, list.map(() => {
        const n = i++, s = steps[n], ok = passed(n), text = [el('b', { 'aria-hidden': true }, ok && n !== at ? '✓' : ''), el('small', {}, s.no), el('span', {}, s.title), ok && el('span', { class: 'sr' }, ' (مكتمل)')];
        return el('li', { class: ok ? 'done' : null }, open(n) ? el('a', { href: href(s.key), 'aria-current': n === at && 'page', onclick: ev => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); go(s.key); } }, text) : el('span', { class: 'locked', title: 'أكمل الخطوات السابقة أولاً' }, text, el('span', { class: 'sr' }, ' (مغلق حتى تكتمل الخطوات السابقة)')));
      }))]));
  }

  const primary = el('button', { type: 'button' }), problem = el('div', { role: 'alert' });
  const unsaved = () => canEdit && !!page.save && (dirty || (steps[at].done && !steps[at].done(study)) || !!(page.invalid && page.invalid()));
  function label() {
    const next = steps[at + 1]; primary.hidden = !next;
    if (next) { primary.textContent = (unsaved() ? 'حفظ ومتابعة إلى ' : 'المتابعة إلى ') + next.title; primary.disabled = !unsaved() && !open(at + 1); }
  }
  function touch() { dirty = true; problem.replaceChildren(); say(''); label(); }

  function show(key, note) {
    const step = Math.max(0, indexOf(key)); if (page && page.close) page.close();
    at = open(step) ? step : steps.findIndex((s, i) => s.done && !s.done(study) && open(i)); dirty = false; page = null; say(note || '', 'ok'); problem.replaceChildren();
    const s = steps[at]; document.title = s.title + ' | الحوافز السنوية'; sidebar();
    try { page = INCPages[s.key]({ sb, org, study, canEdit, go, touch, say, clear: () => problem.replaceChildren() }); }
    catch (e) { page = { body: el('p', { class: 'msg err' }, message(e)) }; }   // the calculation refused the saved data and says why
    const content = page.form ? el('fieldset', { class: 'plain', disabled: !canEdit }, page.body) : el('div', {}, page.body);
    // search boxes and filters do not count as changes
    for (const type of ['input', 'change']) content.addEventListener(type, ev => { if (!(ev.target.closest && ev.target.closest('[data-view]'))) touch(); });
    const before = steps[at - 1];
    view.replaceChildren(el('p', { class: 'crumbs no-print' }, [study.studyName, s.group, s.title].map(t => el('span', {}, t))), el('div', { class: 'head' }, el('div', { class: 'title' }, tile(ICONS[s.key]), el('div', {}, el('h1', { tabindex: '-1' }, s.title, study.isDemo && tag('بيانات تجريبية', 'info')), el('p', { class: 'lead' }, page.lead || ''))), page.actions && el('div', { class: 'row no-print' }, page.actions)),
      !canEdit && page.save ? el('p', { class: 'msg info' }, 'صلاحيتك في هذه الشركة للاطلاع فقط.') : '', content, problem,
      el('div', { class: 'row foot-nav no-print' }, before ? el('button', { type: 'button', class: 'alt', onclick: () => go(before.key) }, 'الرجوع إلى ' + before.title) : el('span'), primary));
    label(); scrollTo(0, 0);
  }

  const leave = () => !dirty || ask('تعديلات غير محفوظة', 'في هذه الصفحة تعديلات لم تُحفظ. إذا غادرتها الآن فستفقدها.', 'مغادرة دون حفظ', 'البقاء في الصفحة');
  // A file was uploaded and checked, but its employees were not accepted: never leave without saying so. '' = stay, 'save' = accepted, save and go on.
  async function uploaded() {
    const f = page && page.pending && page.pending(); if (!f) return 'go';
    const answer = await choose('لم تعتمد ملف الموظفين الجديد', [`رفعت الملف «${f.name}» وفيه ${count(f.rows.length)}، ولم تضغط زر اعتماده. ${f.now ? 'إذا تابعت الآن فستبقى بيانات الموظفين القديمة كما هي.' : 'إذا غادرت الآن فلن يُحفظ أي موظف.'}`, f.wrong && `في الملف سجلات تحتاج تصحيحاً، وعددها ${num(f.wrong)}. عند اعتماده تظهر لك في الجدول لتصحيحها قبل الحفظ.`].filter(Boolean),
      [['new', f.wrong ? 'اعتماد البيانات الجديدة وتصحيحها' : 'اعتماد البيانات الجديدة والمتابعة'], ['old', f.now ? 'المتابعة بالبيانات القديمة' : 'تجاهل الملف والمتابعة'], ['', 'البقاء في الصفحة']]);
    if (answer === 'old') { f.drop(); return 'go'; }
    if (answer === 'new') { f.accept(); return page.invalid() ? '' : 'save'; }
    return '';
  }
  async function go(key, note) { const file = await uploaded(); if (!file) return; if (file === 'save') return store(key); if (!await leave()) return; show(key, note); history.pushState(null, '', href(steps[at].key)); view.querySelector('h1').focus({ preventScroll: true }); }

  primary.onclick = async () => {
    const next = steps[at + 1]; if (!await uploaded()) return;
    return unsaved() ? store(next.key) : go(next.key);
  };
  // Saves the page, then opens another one
  async function store(key) {
    const note = page.saved; problem.replaceChildren();
    try {
      let version; await busy('جارٍ حفظ البيانات', async () => {
        version = await page.save({ sb });
        try { settle(await (page.full ? INCData.load(sb, study.studyId) : INCData.reload(sb, study, version))); } catch (e) { dirty = false; location.href = href(key); }   // saved, but the new copy did not arrive
      });
      dirty = false; await go(key, note);
    } catch (e) {
      problem.replaceChildren(el('p', { class: 'msg err' }, message(e), e && e.code === 'PT409' && el('button', { type: 'button', class: 'link', onclick: () => { dirty = false; location.reload(); } }, 'تحميل آخر نسخة'))); problem.scrollIntoView({ block: 'nearest' });
    }
  }
  addEventListener('beforeunload', ev => { if (dirty || (page && page.pending && page.pending())) ev.preventDefault(); });
  addEventListener('popstate', async () => { const key = new URLSearchParams(location.search).get('page'); if (page && page.pending && page.pending()) { history.pushState(null, '', href(steps[at].key)); return go(key); } if (await leave()) show(key); else history.pushState(null, '', href(steps[at].key)); });

  settle(study);
  const first = asked.get('page') || (steps.find(s => s.done && !s.done(study)) || steps[steps.length - 1]).key;
  show(first); history.replaceState(null, '', href(steps[at].key));
});
