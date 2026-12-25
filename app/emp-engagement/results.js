// Results by axis and question (StudyResults.html in the Google tool). Printing shows every axis, the screen one at a time.
EngPage.start(async ({ sb, org, view, study, go }) => {
  const { el } = PSH, P = EngParts, a = await EngData.analysis(sb, study), head = (...x) => el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'نتائج الدراسة'), el('p', { class: 'lead' }, 'نتائج الأسئلة حسب محاور الدراسة.')), x);
  if (!a.ready) return view.replaceChildren(head(), P.notReady(a));
  const panel = el('div', { role: 'tabpanel', id: 'axis' }), tabs = a.axes.map((x, i) => el('button', { type: 'button', role: 'tab', 'aria-controls': 'axis', onclick: () => open(i), onkeydown: ev => { const d = { ArrowLeft: 1, ArrowRight: -1 }[ev.key]; if (d) { const n = (i + d + tabs.length) % tabs.length; open(n); tabs[n].focus(); } } }, x.axisName));
  function open(i) { tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; }); panel.replaceChildren(P.questions(a.axes[i], a.hidden)); }
  view.replaceChildren(head(el('button', { id: 'print', onclick: () => print() }, 'طباعة التقرير أو حفظه')),
    el('section', { class: 'card' }, el('h2', {}, 'معلومات الدراسة والمشاركة'), P.facts([['اسم الدراسة', study.name], ['اسم الجهة', org.name], ['المشاركات المكتملة', P.number(a.completed)], ['عدد المحاور', a.axes.length], ['عدد الأسئلة', a.questionCount], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['تاريخ النشر', PSH.date(study.published_at)], ['رقم الدراسة', study.code]])),
    el('section', { class: 'card' }, el('h2', {}, 'نسبة الرضا العام'), P.overall(a.satisfaction)),
    el('section', { class: 'card no-print' }, el('h2', {}, 'نتائج الأسئلة حسب المحاور'), el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'محاور الدراسة' }, tabs), panel),
    el('div', { class: 'print-only' }, a.axes.map(x => el('section', { class: 'card' }, el('h2', {}, x.axisName), P.questions(x, a.hidden)))),
    el('div', { class: 'next' }, el('a', { class: 'btn', href: go('recommendations') }, 'الانتقال إلى الفجوات والتوصيات')));
  if (tabs.length) open(0);
});
