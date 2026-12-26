// Results by axis and question (StudyResults.html in the Google tool). Printing shows every axis, the screen one at a time.
EngPage.start(async ({ sb, org, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, P = EngParts, a = await EngData.analysis(sb, study), head = (...x) => el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'نتائج الدراسة'), el('p', { class: 'lead' }, 'نتائج الأسئلة حسب محاور الدراسة.')), el('div', { class: 'foot' }, x));
  if (!a.ready) return view.replaceChildren(head(), P.notReady(a));
  const panel = el('div', { role: 'tabpanel', id: 'axis' }), tabs = a.axes.map((x, i) => el('button', { type: 'button', role: 'tab', 'aria-controls': 'axis', onclick: () => open(i), onkeydown: ev => { const d = { ArrowLeft: 1, ArrowRight: -1 }[ev.key]; if (d) { const n = (i + d + tabs.length) % tabs.length; open(n); tabs[n].focus(); } } }, x.axisName));
  function open(i) { tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; }); panel.replaceChildren(P.questions(a.axes[i], a.hidden)); }
  // For members who may edit only; the server refuses viewers too. Every answer of every person, one row each, laid out as in the original file: groups in the first row, names in the second.
  async function excel() {
    const LIKERT = { 5: 'أوافق بشدة', 4: 'أوافق', 3: 'محايد', 2: 'لا أوافق', 1: 'لا أوافق بشدة' }, WORDS = { YES: 'نعم', NO: 'لا' }, questions = a.axes.flatMap(x => x.questions);
    const answer = (q, v) => v === undefined || v === null ? '' : q.questionType === 'LIKERT' ? LIKERT[v] : q.questionType === 'YES_NO' ? WORDS[v] : v;
    const detail = (f, v) => v === undefined || v === null ? '' : Array.isArray(v) ? v.join('، ') : f.type === 'yes_no' ? WORDS[v] || v : v;
    const groups = [['بيانات المشاركة', 2], ...(study.fields.length ? [['بيانات الموظف', study.fields.length]] : []), ...a.axes.map(x => [x.axisName, x.questions.length])], top = [], merges = [];
    for (const [name, n] of groups) { if (n > 1) merges.push({ s: { r: 0, c: top.length }, e: { r: 0, c: top.length + n - 1 } }); top.push(name, ...Array(n - 1).fill('')); }
    try {
      await busy('جارٍ تجهيز ملف إكسل', async () => {
        const people = await EngData.answers(study.id);
        await EngExcel.save('إجابات الدراسة - ' + study.name, [['الإجابات', [top, ['رقم المشاركة', 'تاريخ الإرسال', ...study.fields.map(f => f.label), ...questions.map(q => q.questionText)],
          ...people.map((r, i) => [i + 1, r.date, ...study.fields.map(f => detail(f, r.fields[f.id])), ...questions.map(q => answer(q, r.answers[q.questionId]))])],
        [14, 14, ...study.fields.map(() => 22), ...questions.map(() => 34)], { merges, filter: cell => 'A2:' + cell({ r: people.length + 1, c: top.length - 1 }) }]]);
      });
    } catch (e) { say(message(e)); scrollTo(0, 0); }
  }
  view.replaceChildren(head(canEdit && el('button', { class: 'alt', id: 'excel', onclick: excel }, 'تصدير الإجابات إكسل'), el('button', { id: 'print', onclick: () => print() }, 'طباعة التقرير أو حفظه')),
    el('section', { class: 'card' }, el('h2', {}, 'معلومات الدراسة والمشاركة'), P.facts([['اسم الدراسة', study.name], ['اسم الجهة', org.name], ['المشاركات المكتملة', P.number(a.completed)], ['عدد المحاور', a.axes.length], ['عدد الأسئلة', a.questionCount], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['تاريخ النشر', PSH.date(study.published_at)], ['رقم الدراسة', study.code]])),
    el('section', { class: 'card' }, el('h2', {}, 'نسبة الرضا العام'), P.overall(a.satisfaction)),
    el('section', { class: 'card no-print' }, el('h2', {}, 'نتائج الأسئلة حسب المحاور'), el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'محاور الدراسة' }, tabs), panel),
    el('div', { class: 'print-only' }, a.axes.map(x => el('section', { class: 'card' }, el('h2', {}, x.axisName), P.questions(x, a.hidden)))),
    el('div', { class: 'next' }, el('a', { class: 'btn', href: go('recommendations') }, 'الانتقال إلى الفجوات والتوصيات')));
  if (tabs.length) open(0);
});
