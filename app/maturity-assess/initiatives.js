// Initiatives built from the recommendations, with a filter and an order.
MATPage.startStudy(async ({ view, study, answers, library, to }) => {
  const { el } = PSH, { priority } = MATCharts, { calc } = MATCore, all = calc.buildInitiatives(answers, library.recommendations, library.initiatives);
  const select = (title, options) => { const s = el('select', { onchange: () => draw() }, options.map(([v, t]) => el('option', { value: v }, t))); return [el('label', {}, title, s), s]; };
  const [axisBox, axis] = select('المحور', [['all', 'جميع المحاور'], ...MATCore.content.AXES.map(a => [a.name, a.name])]);
  const [sortBox, sort] = select('الترتيب', [['priority', 'حسب الأولوية'], ['axis', 'حسب المحور'], ['count', 'حسب عدد التوصيات']]);
  const totals = el('div', { class: 'mat-kpis' }), list = el('div', { class: 'mat-list' }), more = el('div', { class: 'card scroll' });
  const kpi = (t, n, look) => el('div', { class: 'card mat-kpi is-' + look }, el('span', {}, t), el('strong', {}, String(n)));
  function draw() {
    const v = calc.initiativesView(all, axis.value, sort.value), t = v.totals;
    totals.replaceChildren(kpi('إجمالي المبادرات', t.total, 'total'), kpi('عالية الأولوية', t.high, 'high'), kpi('متوسطة الأولوية', t.medium, 'medium'), kpi('منخفضة الأولوية', t.low, 'low'));
    list.replaceChildren(...v.mainInitiatives.map((x, i) => el('article', { class: 'card mat-initiative' }, el('b', { class: 'mat-number' }, calc.number(i)), el('div', {}, el('h2', {}, x.initiativeName),
      el('div', { class: 'mat-tags' }, el('span', { class: 'mat-axis-name' }, 'المحور: ' + x.axis), priority(x.priority)),
      el('details', {}, el('summary', {}, `التوصيات المرتبطة (${x.recommendations.length})`), el('ul', {}, x.recommendations.map(r => el('li', {}, r.recommendation))))))));
    if (!v.mainInitiatives.length) list.append(el('p', { class: 'card mat-empty' }, 'لا توجد مبادرات رئيسية بناءً على نتائج التقييم والاختيار الحالي.'));
    const s = v.supportingRecommendations;
    more.replaceChildren(s.length ? el('table', { class: 'mat-recs' }, el('thead', {}, el('tr', {}, ['المحور', 'المعيار', 'المستوى', 'التوصية'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, s.map(r => el('tr', {}, el('td', {}, r.axis), el('td', {}, r.criterionId + ' ' + r.criterionName), el('td', { class: 'mat-nowrap' }, 'مستوى ' + r.level), el('td', {}, r.recommendation)))))
      : el('p', { class: 'mat-empty' }, 'لا توجد توصيات داعمة إضافية بناءً على نتائج التقييم والاختيار الحالي.'));
  }
  view.append(MATPage.head('المبادرات المقترحة', 'تُجمع التوصيات المرتبطة بنتائج التقييم في مبادرات ترفع مستوى النضج.', study, el('div', { class: 'mat-filters' }, axisBox, sortBox)), totals, list,
    el('section', {}, el('h2', {}, 'توصيات داعمة للتحسين المستمر'), el('p', { class: 'lead' }, 'توصيات مرتبطة بنتائج التقييم، لكنها لا تشكل مبادرة رئيسية مستقلة بسبب محدودية عددها.'), more),
    MATPage.pager(el('a', { class: 'btn alt', href: to('axes') }, 'العودة إلى تحليل المحاور'), el('a', { class: 'btn', href: to('report') }, 'الانتقال إلى التقرير النهائي')));
  draw();
}, { results: true });
