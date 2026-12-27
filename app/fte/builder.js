// Survey setup page: guidance, how a frequency becomes a yearly count, and the parts of the survey (SurveyBuilder.html in the Google tool).
// The form here is for trying out only and is not saved, as in the original (ف24).
(function () {
  const { el } = PSH, view = FTEPage.view, days = el('strong', {}, '—'), daily = el('strong', { dir: 'ltr' }, '—');
  const factor = (label, value) => el('div', {}, el('span', {}, label), value), times = n => el('strong', { dir: 'ltr' }, '× ' + n);
  const next = el('a', { class: 'btn' }, 'معاينة الاستبانة'), back = el('a', { class: 'btn alt' }, 'العودة إلى المنهجية');
  view.append(
    el('h1', {}, 'إعداد الاستبانة'), el('p', { class: 'lead' }, 'راجع محددات احتساب الوقت والتكرار، وتأكد من مكونات الاستبانة التي سيتم إرسالها إلى الوحدات التنظيمية لجمع بيانات عبء العمل الحالي والمستقبلي.'),
    el('div', { class: 'cards2' }, el('div', { class: 'card kpi fact' }, el('span', { class: 'ico i-grid' }), el('div', {}, el('div', { class: 'kpi-label' }, 'أيام العمل السنوية المعتمدة من المنهجية'), days)),
      el('div', { class: 'card kpi fact' }, el('span', { class: 'ico i-repeat' }), el('div', {}, el('div', { class: 'kpi-label' }, 'دوريات التكرار المتاحة في الاستبانة'), el('strong', {}, Object.values(FTECore.FREQUENCY).join(' · '))))),
    FTESurvey.timeRules('هناك عدة محددات لضبط احتساب الوقت التشغيلي، ويجب أن يطلع عليها المجيب قبل البدء بإدخال الأعمال والمهام.'),
    FTESurvey.countRules('تُستخدم المحددات التالية لضبط عدد مرات تنفيذ كل إجراء أو مهمة وتحويل التكرار إلى عبء عمل سنوي قابل للمقارنة.',
      el('div', { class: 'band' }, el('h3', {}, 'طريقة تحويل التكرار إلى تكرار سنوي داخل النظام'), el('div', { class: 'factors' }, factor('يومي', daily), factor('شهري', times(12)), factor('ربع سنوي', times(4)), factor('سنوي', times(1))),
      el('p', { class: 'hint' }, 'في حالة الدورية اليومية، يستخدم النظام عدد أيام العمل السنوية الناتج مباشرةً من صفحة المنهجية، ولا يستخدم رقمًا ثابتًا لجميع الدراسات.'))),
    el('div', { class: 'card part' }, FTESurvey.heading('list', 'مكونات الاستبانة', 'يوضح هذا القسم الحقول والجداول التي ستتضمنها الاستبانة المرسلة إلى الوحدات التنظيمية.'),
      el('div', { class: 'band told' }, el('span', { class: 'ico i-info' }), el('div', {}, el('h3', {}, 'المحددات السابقة ستظهر للمجيب قبل البدء بالتعبئة.'), el('p', {}, 'ويمكنه الرجوع إليها أثناء إدخال البيانات. الحقول التالية للتجربة، ولا يُحفظ ما تكتبه فيها.')))),
    FTESurvey.form({ explain: true, unitName: 'يتم تحديدها تلقائيًا من رابط الاستبانة' }).node,
    el('div', { class: 'card part' }, FTESurvey.heading('chart', 'نتائج الاستبانة في التقرير'), el('ul', { class: 'outs' }, ['الاحتياج الحالي', 'الاحتياج المستقبلي الإضافي', 'إجمالي الاحتياج بعد بدء المبادرة أو الأعمال المستقبلية'].map(t => el('li', {}, t)))),
    el('div', { class: 'actions' }, next, back));

  FTEPage.start(({ org, study }) => {
    const n = FTECore.workingDays(study).toLocaleString('en-US', { maximumFractionDigits: 0 });
    days.textContent = n + ' يوم عمل سنويًا'; daily.textContent = '× ' + n;
    next.href = FTEPage.link(org.id, 'preview.html', study.id); back.href = FTEPage.link(org.id, 'methodology.html', study.id);
  });
})();
