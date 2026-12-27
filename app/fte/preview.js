// Preview page: the two screens a unit manager will see, guidance first, then the form (SurveyPreview.html in the Google tool). Nothing typed here is saved.
(function () {
  const { el } = PSH, view = FTEPage.view, title = el('h1', { tabindex: -1 }), lead = el('p', { class: 'lead' }), company = el('strong', {}, '—'), period = el('strong', {}, '—');
  const fact = (label, value) => el('div', {}, el('span', {}, label), value), back = el('a', { class: 'btn alt' }, 'العودة إلى إعداد الاستبانة');
  const rules = el('div', {}, el('div', { class: 'band page' }, 'الصفحة الأولى: المحددات والإرشادات'), el('div', { class: 'card part band' }, el('h2', {}, 'قبل البدء بتعبئة الاستبانة'), el('p', { class: 'lead' }, 'يرجى قراءة محددات احتساب الوقت المستغرق ومحددات احتساب التكرار بعناية قبل إدخال الأعمال والمهام الخاصة بالوحدة التنظيمية.')),
    FTESurvey.timeRules(), FTESurvey.countRules(),
    el('div', { class: 'card part confirm agree' }, el('p', {}, 'بالضغط على الزر أدناه أقر بأنني قرأت محددات احتساب الوقت والتكرار وفهمتها.'), el('button', { onclick: () => show(true) }, 'قرأت المحددات وأرغب في بدء تعبئة الاستبانة')));
  const next = el('a', { class: 'btn' }, 'إعداد الرسالة والوحدات التنظيمية');
  const rulesActions = el('div', { class: 'actions' }), formActions = el('div', { class: 'actions' }, next, el('button', { class: 'alt', onclick: () => show(false) }, 'العودة إلى المحددات'));
  const survey = el('div', { hidden: true }, el('div', { class: 'band page' }, 'الصفحة الثانية: تعبئة استبانة عبء العمل'), FTESurvey.form({ unitName: 'يتم تحديدها تلقائيًا من رابط الاستبانة' }).node, formActions); rules.append(rulesActions);
  function show(form, first) {
    rules.hidden = form; survey.hidden = !form; (form ? formActions : rulesActions).append(back);
    title.textContent = form ? 'استبانة تحليل عبء العمل' : 'معاينة الاستبانة';
    lead.textContent = form ? 'يرجى إدخال الأعمال والمهام الحالية والمبادرات أو الأعمال المستقبلية الخاصة بالوحدة التنظيمية.' : 'هذه المعاينة توضح تجربة مسؤول الوحدة التنظيمية قبل إرسال الاستبانة فعليًا.';
    if (!first) { scrollTo(0, 0); title.focus({ preventScroll: true }); }
  }
  show(false, true);
  view.append(el('div', { class: 'page-head' }, el('div', {}, title, lead), el('span', { class: 'pill' }, 'وضع المعاينة، لا يُحفظ ما تكتبه')),
    el('div', { class: 'card factors strip' }, fact('الجهة', company), fact('فترة الدراسة', period), fact('الوحدة التنظيمية', el('strong', {}, 'يتم تحديدها عند إرسال الاستبانة'))), rules, survey);
  FTEPage.start(({ org, study }) => { company.textContent = org.name; period.textContent = study.period_label; back.href = FTEPage.link(org.id, 'builder.html', study.id); next.href = FTEPage.link(org.id, 'units.html', study.id); });
})();
