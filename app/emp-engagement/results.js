// Results by axis and question (StudyResults.html in the Google tool). Printing shows every axis, the screen one at a time.
EngPage.start(async ({ sb, org, view, say, study, go }) => {
  const { el, busy, message } = PSH, P = EngParts, a = await EngData.analysis(sb, study), head = (...x) => el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'نتائج الدراسة'), el('p', { class: 'lead' }, 'نتائج الأسئلة حسب محاور الدراسة.')), el('div', { class: 'foot' }, x));
  if (!a.ready) return view.replaceChildren(head(), P.notReady(a));
  const panel = el('div', { role: 'tabpanel', id: 'axis' }), tabs = a.axes.map((x, i) => el('button', { type: 'button', role: 'tab', 'aria-controls': 'axis', onclick: () => open(i), onkeydown: ev => { const d = { ArrowLeft: 1, ArrowRight: -1 }[ev.key]; if (d) { const n = (i + d + tabs.length) % tabs.length; open(n); tabs[n].focus(); } } }, x.axisName));
  function open(i) { tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; }); panel.replaceChildren(P.questions(a.axes[i], a.hidden)); }
  // Grouped answers only, never one row per person (the original does that, Q1). Employee details and answers are in
  // separate sheets with nothing linking them, and details shared by fewer than 5 people arrive already merged from the server.
  async function excel() {
    const WORDS = { YES: 'نعم', NO: 'لا' }, few = n => n < a.minimum ? 'أقل من ' + a.minimum : n, all = a.axes.flatMap(x => x.questions.map(q => ({ ...q, axisName: x.axisName })));
    const NAMES = { LIKERT: P.LABELS, YES_NO: ['نعم', 'لا'], SCALE_0_10: Array.from({ length: 11 }, (_, i) => `الدرجة ${i} من 10`) };
    const closed = all.filter(q => q.questionType !== 'TEXT').flatMap(q => a.hidden.has(q.questionId) || !q.responseCount ? [[q.axisName, q.questionText, a.hidden.has(q.questionId) ? 'أقل من 5 إجابات' : 'لا توجد إجابات', '', '']]
      : NAMES[q.questionType].map((t, i) => [q.axisName, q.questionText, t, a.counts[q.questionId][i], Math.round(a.counts[q.questionId][i] / q.responseCount * 1000) / 10]));
    const details = a.fields.flatMap(f => [...f.values.map(v => [f.label, WORDS[v.value] || v.value, v.count]), ...(f.other ? [[f.label, 'قيم أخرى مجمّعة', few(f.other)]] : [])]), texts = all.filter(q => q.questionType === 'TEXT').flatMap(q => (a.hidden.has(q.questionId) ? ['أقل من 5 إجابات'] : q.textResponses).map(t => [q.axisName, q.questionText, String(t)]));
    try {
      await busy('جارٍ تجهيز ملف إكسل', () => EngExcel.save('إجابات الدراسة - ' + study.name, [
        ['ملخص الدراسة', [['إجابات الدراسة مجمّعة'], [], ['اسم الدراسة', study.name], ['اسم العميل', org.name], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['المشاركات المكتملة', a.completed], ['نسبة الرضا العام %', a.satisfaction.overallSatisfaction], ['تاريخ التصدير', P.today()], [], ['سرية المجيبين', 'الأعداد مجمّعة ولا تُربط بأفراد. القيم التي يشترك فيها أقل من 5 أشخاص مدموجة، وترتيب النصوص عشوائي.']], [26, 80]],
        ['توزيع الإجابات', [['المحور', 'السؤال', 'الإجابة', 'العدد', 'النسبة %'], ...closed], [26, 60, 20, 10, 12]],
        ...(details.length ? [['بيانات المشاركين', [['الحقل', 'القيمة', 'العدد'], ...details], [30, 40, 14]]] : []), ...(texts.length ? [['الإجابات الكتابية', [['المحور', 'السؤال', 'الإجابة'], ...texts], [26, 50, 90]]] : [])]));
    } catch (e) { say(message(e)); scrollTo(0, 0); }
  }
  view.replaceChildren(head(el('button', { class: 'alt', id: 'excel', onclick: excel }, 'تصدير إكسل'), el('button', { id: 'print', onclick: () => print() }, 'طباعة التقرير أو حفظه')),
    el('section', { class: 'card' }, el('h2', {}, 'معلومات الدراسة والمشاركة'), P.facts([['اسم الدراسة', study.name], ['اسم الجهة', org.name], ['المشاركات المكتملة', P.number(a.completed)], ['عدد المحاور', a.axes.length], ['عدد الأسئلة', a.questionCount], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['تاريخ النشر', PSH.date(study.published_at)], ['رقم الدراسة', study.code]])),
    el('section', { class: 'card' }, el('h2', {}, 'نسبة الرضا العام'), P.overall(a.satisfaction)),
    el('section', { class: 'card no-print' }, el('h2', {}, 'نتائج الأسئلة حسب المحاور'), el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'محاور الدراسة' }, tabs), panel),
    el('div', { class: 'print-only' }, a.axes.map(x => el('section', { class: 'card' }, el('h2', {}, x.axisName), P.questions(x, a.hidden)))),
    el('div', { class: 'next' }, el('a', { class: 'btn', href: go('recommendations') }, 'الانتقال إلى الفجوات والتوصيات')));
  if (tabs.length) open(0);
});
