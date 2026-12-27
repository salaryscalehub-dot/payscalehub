// Final report: on screen, printed or saved as a document, and exported as a spreadsheet. Laid out like the Google tool's report (owner's request, 2026-12-27).
MATPage.startStudy(async ({ sb, view, org, study, answers, library, to }) => {
  const { el, date, busy, message, rpc } = PSH, { level, axisClass, priority, gauge } = MATCharts, { calc } = MATCore;
  const r = calc.results(answers), parts = calc.initiativesView(calc.buildInitiatives(answers, library.recommendations, library.initiatives), 'all', 'priority');   // same order as the initiatives page
  const note = el('div', { role: 'alert' }), logo = el('span'), fact = (t, v) => el('div', {}, el('span', {}, t), el('strong', {}, v));
  const section = (n, title, ...kids) => el('section', { class: 'mat-section' }, el('h2', {}, el('b', {}, n), ' ' + title), kids);
  rpc('org_profile', { p_org: org.id }).then(p => { if (p && p.logo) logo.append(el('img', { src: p.logo, alt: 'شعار ' + org.name })); }).catch(() => {});   // the report is complete without a logo

  document.title = ['تقرير تقييم النضج التشغيلي', org.name, study.study_name].join(' - ');   // the browser suggests it as the file name when printing

  async function exportFile(ev) {
    const button = ev.currentTarget; button.disabled = true; note.replaceChildren(); button.closest('.mat-pager').after(note);
    try {
      await busy('جارٍ تجهيز ملف جداول البيانات', () => MATExport.save(calc.exportRows(parts), `مبادرات وتوصيات تقييم النضج التشغيلي - ${org.name} - ${study.assessment_date}.xlsx`));
      note.replaceChildren(el('p', { class: 'msg ok' }, 'تم تجهيز الملف وتنزيله.'));
    } catch (e) { note.replaceChildren(el('p', { class: 'msg err' }, 'تعذر تصدير الملف. ' + message(e))); }
    finally { button.disabled = false; }
  }

  // Shown above and below the report; an export message appears next to the button that was pressed.
  const actions = () => el('span', {}, el('button', { class: 'alt', onclick: exportFile }, 'تصدير ملف جداول البيانات'), el('button', { onclick: () => print() }, 'طباعة التقرير أو حفظه مستنداً'));
  view.append(el('div', { class: 'mat-pager is-top' }, actions()), el('div', { class: 'mat-report' },
    el('div', { class: 'mat-cover' }, el('div', {}, el('h1', {}, 'تقرير نتائج تقييم النضج التشغيلي'), el('p', { class: 'mat-cover-sub' }, 'النتائج والتحليل والمبادرات المقترحة'), el('p', { class: 'mat-study' }, study.study_name)), logo),
    section('1', 'معلومات التقييم', el('div', { class: 'mat-info' }, fact('المنظمة', org.name), fact('نوع المنظمة', study.organization_type), fact('نطاق التقييم', MATPage.scope(study)), fact('اسم المقيّم', study.assessor_name + '، ' + study.assessor_title), fact('تاريخ التقييم', date(study.assessment_date)))),
    section('2', 'النتيجة العامة', el('div', { class: 'mat-sum' },
      el('div', { class: 'mat-box mat-dial' }, gauge(r.overallPercent), el('p', { class: 'mat-score' }, el('strong', {}, r.overallScore.toFixed(2)), ' من 5'), el('b', {}, el('bdi', {}, r.overallPercent + '%')), el('p', { class: 'hint' }, 'نسبة النضج العامة')),
      el('div', { class: 'mat-box' }, el('p', { class: 'hint' }, 'مستوى النضج العام'), el('strong', { class: 'mat-level-big' }, r.overallLevel), el('p', { class: 'mat-plain' }, calc.getOverallDescription(r.overallLevel))))),
    section('3', 'نتائج المحاور الأربعة', el('div', { class: 'mat-axis-cards' }, r.axisResults.map((a, i) => { const fill = el('i', {}, el('span', { class: 'mat-percent' }, a.percent + '%')); fill.style.width = a.percent + '%';
      return el('div', { class: 'mat-axis-card ' + axisClass(a.key) }, el('b', { class: 'mat-axis-no', 'aria-hidden': 'true' }, calc.number(i)), el('div', {}, el('strong', { class: 'mat-axis-title' }, a.name), level(a.score)), el('div', { class: 'mat-axis-score' }, el('strong', {}, a.score.toFixed(2)), el('span', {}, 'من 5')), el('div', { class: 'mat-bar' }, fill)); }))),
    section('4', 'المبادرات المقترحة', parts.mainInitiatives.length ? parts.mainInitiatives.map((x, i) => el('article', { class: 'mat-initiative' }, el('b', { class: 'mat-number' }, calc.number(i)), el('div', {}, el('h3', {}, x.initiativeName),
      el('div', { class: 'mat-tags' }, el('span', { class: 'mat-axis-name' }, 'المحور: ' + x.axis), priority(x.priority), el('span', { class: 'mat-axis-name' }, 'عدد التوصيات: ' + x.recommendations.length))),
      el('div', { class: 'mat-linked' }, el('strong', {}, 'التوصيات المرتبطة:'), el('ul', {}, x.recommendations.map(y => el('li', {}, y.recommendation))))))
      : el('p', { class: 'mat-empty' }, 'لا توجد مبادرات رئيسية بناءً على نتائج التقييم الحالية.')),
    section('5', 'توصيات داعمة للتحسين المستمر', parts.supportingRecommendations.length ? el('div', { class: 'mat-wrap mat-recs-box' }, el('table', { class: 'mat-recs' }, el('thead', {}, el('tr', {}, ['#', 'المحور', 'المعيار', 'المستوى', 'التوصية'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, parts.supportingRecommendations.map(x => el('tr', {}, el('td', {}, x.criterionId), el('td', {}, x.axis), el('td', {}, x.criterionName), el('td', { class: 'mat-nowrap' }, 'مستوى ' + x.level), el('td', {}, x.recommendation))))))
      : el('p', { class: 'mat-empty' }, 'لا توجد توصيات داعمة إضافية بناءً على نتائج التقييم الحالية.')),
    el('p', { class: 'mat-closing' }, 'تم إعداد هذا التقرير بناءً على نتائج التقييم الحالية، بهدف دعم تحديد أولويات التحسين ورفع مستوى النضج التشغيلي.')),
    MATPage.pager(el('a', { class: 'btn alt', href: to('initiatives') }, 'العودة إلى المبادرات'), actions()));
}, { results: true });
