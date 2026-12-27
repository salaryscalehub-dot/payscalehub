// Overall result of a study.
MATPage.startStudy(async ({ view, org, study, answers, to, canEdit }) => {
  const { el, date } = PSH, { level, axisClass, bar, radar } = MATCharts, r = MATCore.calc.results(answers);
  const fact = (title, value) => el('div', {}, el('span', {}, title), el('strong', {}, value));
  view.append(
    MATPage.head('النتيجة العامة', 'ملخص نتائج التقييم على مستوى المحاور الأربعة والنتيجة العامة.', study),
    el('div', { class: 'card mat-facts' }, fact('المنظمة', org.name), fact('المقيّم', study.assessor_name), fact('تاريخ التقييم', date(study.assessment_date))),
    el('section', { class: 'mat-result' },
      el('div', { class: 'card mat-overall' }, el('h2', {}, 'المستوى العام للنضج'), level(r.overallScore),
        el('div', { class: 'mat-stars', role: 'img', 'aria-label': r.stars + ' من 5 نجوم' }, [1, 2, 3, 4, 5].map(n => el('span', { class: n <= r.stars && 'on' }, '★'))),
        el('p', { class: 'mat-plain' }, MATCore.calc.getOverallDescription(r.overallLevel))),
      el('div', { class: 'card mat-overall mat-hero' }, el('h2', {}, 'المتوسط العام للنضج'), el('p', { class: 'mat-score' }, el('strong', {}, r.overallScore.toFixed(2)), ' من 5'), bar(r.overallScore),
        el('ol', { class: 'mat-scale' }, [1.5, 2.8, 3.8, 4.5, 5].map((end, i) => el('li', {}, MATCore.calc.getMaturityLevel(i + 1), el('b', {}, String(end))))), el('p', { class: 'hint' }, 'متوسط نتائج المحاور الأربعة.')),
      el('div', { class: 'card' }, el('h2', {}, 'توزيع الدرجات على المحاور'), radar(r.axisResults))),
    el('section', { class: 'card' }, el('h2', {}, 'درجات المحاور'), el('div', { class: 'mat-rows' }, r.axisResults.map(a => el('a', { class: 'mat-row ' + axisClass(a.key), href: to('axes', { axis: a.key }) }, el('span', {}, a.name), bar(a.score), el('strong', {}, a.score.toFixed(2)), level(a.score))))),
    MATPage.pager(el('a', { class: 'btn alt', href: to('assessment') }, canEdit ? 'تعديل التقييم' : 'العودة إلى التقييم'), el('a', { class: 'btn', href: to('axes') }, 'عرض تحليل المحاور')));
}, { results: true });
