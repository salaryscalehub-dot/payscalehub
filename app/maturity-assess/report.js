// Final report: on screen, printed or saved as a document, and exported as a spreadsheet.
MATPage.startStudy(async ({ sb, view, org, study, answers, library, to }) => {
  const { el, date, busy, message, rpc } = PSH, { level, bar, priority, gauge } = MATCharts, { calc } = MATCore;
  const r = calc.results(answers), parts = calc.initiativesView(calc.buildInitiatives(answers, library.recommendations, library.initiatives), 'all', 'priority');   // same order as the initiatives page
  const note = el('div', { role: 'alert' }), logo = el('span'), fact = (t, v) => el('div', {}, el('span', {}, t), el('strong', {}, v));
  const section = (n, title, ...kids) => el('section', { class: 'card mat-section' }, el('h2', {}, el('b', {}, n), ' ' + title), kids);
  rpc('org_profile', { p_org: org.id }).then(p => { if (p && p.logo) logo.append(el('img', { src: p.logo, alt: 'شعار ' + org.name })); }).catch(() => {});   // the report is complete without a logo

  document.title = ['تقرير تقييم النضج التشغيلي', org.name, study.study_name].join(' - ');   // the browser suggests it as the file name when printing

  let library_; const loadXlsx = () => library_ = library_ || new Promise((done, failed) => document.head.append(el('script', { src: 'vendor/xlsx.mini.min.js', onload: done, onerror: () => { library_ = null; failed(new Error('تعذر تحميل أداة التصدير. تحقق من الإنترنت وحاول مرة أخرى.')); } })));
  async function exportFile(ev) {
    const button = ev.currentTarget; button.disabled = true; note.replaceChildren(); button.closest('.mat-pager').after(note);
    try {
      await busy('جارٍ تجهيز ملف جداول البيانات', async () => {
        await loadXlsx(); const rows = calc.exportRows(parts), book = XLSX.utils.book_new();
        const add = (name, data, widths) => { const s = XLSX.utils.aoa_to_sheet(data); s['!cols'] = widths.map(wch => ({ wch })); s['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length - 1, c: widths.length - 1 } }) }; XLSX.utils.book_append_sheet(book, s, name); };
        add('المبادرات', rows.initiatives, [16, 20, 45, 16, 18]); add('التوصيات', rows.recommendations, [28, 16, 45, 20, 18, 30, 12, 90]);
        book.Workbook = { Views: [{ RTL: true }] };
        XLSX.writeFile(book, `مبادرات وتوصيات تقييم النضج التشغيلي - ${org.name} - ${study.assessment_date}.xlsx`.replace(/[\\/:*?"<>|]/g, ' '));
      });
      note.replaceChildren(el('p', { class: 'msg ok' }, 'تم تجهيز الملف وتنزيله.'));
    } catch (e) { note.replaceChildren(el('p', { class: 'msg err' }, 'تعذر تصدير الملف. ' + message(e))); }
    finally { button.disabled = false; }
  }

  // Shown above and below the report; an export message appears next to the button that was pressed.
  const actions = () => el('span', {}, el('button', { class: 'alt', onclick: exportFile }, 'تصدير ملف جداول البيانات'), el('button', { onclick: () => print() }, 'طباعة التقرير أو حفظه مستنداً'));
  view.append(el('div', { class: 'mat-pager is-top' }, actions()), el('div', { class: 'mat-report' },
    el('div', { class: 'card mat-cover' }, el('div', {}, el('h1', {}, 'تقرير نتائج تقييم النضج التشغيلي'), el('p', { class: 'lead' }, 'النتائج والتحليل والمبادرات المقترحة'), el('p', { class: 'mat-study' }, study.study_name)), logo),
    section('1', 'معلومات التقييم', el('div', { class: 'mat-facts' }, fact('المنظمة', org.name), fact('نوع المنظمة', study.organization_type), fact('نطاق التقييم', MATPage.scope(study)), fact('اسم المقيّم', study.assessor_name + '، ' + study.assessor_title), fact('تاريخ التقييم', date(study.assessment_date)))),
    section('2', 'النتيجة العامة', el('div', { class: 'mat-two' }, el('div', { class: 'mat-dial' }, gauge(r.overallPercent), el('p', { class: 'mat-score' }, el('strong', {}, r.overallScore.toFixed(2)), ' من 5'), el('p', { class: 'hint' }, 'نسبة النضج العامة ', el('bdi', {}, r.overallPercent + '%'))),
      el('div', {}, el('p', { class: 'hint' }, 'مستوى النضج العام'), level(r.overallScore), el('p', { class: 'mat-plain' }, calc.getOverallDescription(r.overallLevel))))),
    section('3', 'نتائج المحاور الأربعة', el('div', { class: 'mat-rows' }, r.axisResults.map(a => el('div', { class: 'mat-row with-percent' }, el('span', {}, a.name), bar(a.score, a.percent), el('span', { class: 'mat-percent' }, a.percent + '%'), el('strong', {}, a.score.toFixed(2)), level(a.score))))),
    section('4', 'المبادرات المقترحة', parts.mainInitiatives.length ? parts.mainInitiatives.map((x, i) => el('article', { class: 'mat-initiative' }, el('b', { class: 'mat-number' }, calc.number(i)), el('div', {}, el('h3', {}, x.initiativeName),
      el('div', { class: 'mat-tags' }, el('span', { class: 'mat-axis-name' }, 'المحور: ' + x.axis), priority(x.priority), el('span', { class: 'mat-axis-name' }, 'عدد التوصيات: ' + x.recommendations.length)), el('ul', {}, x.recommendations.map(y => el('li', {}, y.recommendation))))))
      : el('p', { class: 'mat-empty' }, 'لا توجد مبادرات رئيسية بناءً على نتائج التقييم الحالية.')),
    section('5', 'توصيات داعمة للتحسين المستمر', parts.supportingRecommendations.length ? el('div', { class: 'mat-wrap' }, el('table', { class: 'mat-recs' }, el('thead', {}, el('tr', {}, ['المحور', 'المعيار', 'المستوى', 'التوصية'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, parts.supportingRecommendations.map(x => el('tr', {}, el('td', {}, x.axis), el('td', {}, x.criterionId + ' ' + x.criterionName), el('td', { class: 'mat-nowrap' }, 'مستوى ' + x.level), el('td', {}, x.recommendation))))))
      : el('p', { class: 'mat-empty' }, 'لا توجد توصيات داعمة إضافية بناءً على نتائج التقييم الحالية.')),
    el('p', { class: 'hint' }, 'تم إعداد هذا التقرير بناءً على نتائج التقييم الحالية، بهدف دعم تحديد أولويات التحسين ورفع مستوى النضج التشغيلي.')),
    MATPage.pager(el('a', { class: 'btn alt', href: to('initiatives') }, 'العودة إلى المبادرات'), actions()));
}, { results: true });
