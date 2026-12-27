// Recommendations grouped into initiatives by priority (Initiatives.html in the Google tool).
EngPage.start(async ({ sb, org, view, say, study, go }) => {
  const { el, busy, message } = PSH, { icon, pageHead, cardHead } = EngIcons, P = EngParts, a = await EngData.analysis(sb, study), { summary, initiatives, independentRecommendations: alone, warnings } = a.initiatives;
  const head = (...x) => pageHead('star', 'المبادرات المقترحة', 'التوصيات المترابطة مجمّعة في مبادرات تنفيذية مرتبة حسب الأولوية.', ...x);
  if (!a.ready) return view.replaceChildren(head(), P.notReady(a));
  const excel = async () => {
    try {
      await busy('جارٍ تجهيز ملف إكسل', () => EngExcel.save('تقرير المبادرات - ' + study.name, [
        ['ملخص المبادرات', [['تقرير المبادرات المقترحة'], [], ['اسم الدراسة', study.name], ['اسم العميل', org.name], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['المشاركات المكتملة', a.completed], ['التوصيات المصدرية', summary.sourceRecommendationCount], ['المبادرات المقترحة', summary.initiativeCount], ['التوصيات المستقلة', summary.independentRecommendationCount], ['نسبة المشاركة', a.rate], ['تاريخ التصدير', P.today()], [],
          ['اسم المبادرة', 'الأولوية', 'متوسط الفجوة %', 'عدد التوصيات', 'مبررات المبادرة'], ...initiatives.map(x => [x.initiativeName, x.priority, x.averageGap, x.recommendationCount, x.rationale])], [45, 40, 16, 14, 90]],
        ['توصيات المبادرات', [['اسم المبادرة', 'الأولوية', 'متوسط فجوة المبادرة %', 'رقم التوصية', 'حجم فجوة التوصية %', 'نص التوصية'], ...initiatives.flatMap(x => x.recommendations.map((r, i) => [x.initiativeName, x.priority, x.averageGap, i + 1, r.gapPercent, EngExcel.lines(r.recommendation)]))], [45, 14, 20, 12, 18, 90]],
        ...(alone.length ? [['التوصيات المستقلة', [['نوع التوصية', 'المحور', 'رقم السؤال', 'السؤال المرجعي', 'حجم الفجوة %', 'نص التوصية'], ...alone.map(r => [r.reason.replace('شيت', 'قائمة'), r.axisName, r.sourceType === 'custom' ? 'مخصص' : r.questionId, r.questionText, r.gapPercent, EngExcel.lines(r.recommendation)])], [32, 26, 12, 45, 14, 90]]] : [])]));
    } catch (e) { say(message(e)); scrollTo(0, 0); }
  };
  view.replaceChildren(head(el('button', { class: 'alt excel', id: 'excel', onclick: excel }, icon('download'), 'تصدير إكسل'), el('button', { id: 'print', onclick: () => print() }, icon('download'), 'طباعة التقرير أو حفظه')), ...warnings.map(w => el('p', { class: 'msg warn' }, w.replace('شيت Initiatives', 'قائمة المبادرات'))),
    P.studyFacts(org, study, a),
    P.facts([['عدد التوصيات المصدرية', summary.sourceRecommendationCount, 'كل التوصيات الناتجة عن الفجوات، ومنها المكتوبة يدوياً', 'list', 'green'], ['عدد المبادرات المقترحة', summary.initiativeCount, 'ترتبط بكل منها توصيتان أو أكثر', 'star', 'violet'], ['التوصيات المستقلة', summary.independentRecommendationCount, 'لم تُجمع ضمن مبادرة', 'clipboard', 'amber']], 'big'),
    el('section', { class: 'card' }, cardHead('star', 'المبادرات الناتجة عن الدراسة', 'الأولوية من متوسط الفجوات: عالية جدًا من 50%، وعالية من 40%، ومتوسطة من 30%، ومنخفضة دون ذلك.', '', 'violet'), initiatives.length ? initiatives.map((x, i) => P.initiative(x, i + 1)) : el('p', { class: 'empty' }, 'لا توجد مبادرات مقترحة. لم تجتمع توصيتان أو أكثر تحت مبادرة واحدة.')),
    alone.length ? el('section', { class: 'card' }, cardHead('clipboard', 'التوصيات التنفيذية المستقلة', 'التوصيات المنفردة، والتوصيات المكتوبة للأسئلة المخصصة.', '', 'amber'), alone.map(P.alone)) : '',
    el('div', { class: 'next' }, el('a', { class: 'btn', href: go('report') }, 'الانتقال إلى التقرير النهائي')));
});
