// Result and recommendations of one axis at a time.
MATPage.startStudy(async ({ view, study, answers, library, to }) => {
  const { el } = PSH, { level, bar } = MATCharts, { AXES } = MATCore.content, { calc } = MATCore;
  const tabs = el('div', { class: 'mat-tabs', role: 'group', 'aria-label': 'المحاور' }), body = el('div');
  function show(axis) {
    history.replaceState(null, '', to('axes', { axis: axis.key }));
    tabs.replaceChildren(...AXES.map(a => el('button', { type: 'button', class: 'mat-tab', 'aria-current': a === axis && 'true', onclick: () => show(a) }, a.name)));
    const r = calc.axisResult(axis.key, answers), list = calc.axisRecommendations(axis.key, answers, library.recommendations);
    body.replaceChildren(
      el('div', { class: 'mat-axis' },
        el('div', { class: 'card mat-overall' }, el('h2', {}, 'النتيجة العامة لمحور ' + axis.name), el('p', { class: 'mat-score' }, el('strong', {}, r.score.toFixed(2)), ' من 5'), level(r.score), bar(r.score, r.percent), el('p', { class: 'hint' }, 'معدل المحور ', el('bdi', {}, r.percent + '%'))),
        el('div', { class: 'card' }, el('h2', {}, 'أداء المعايير'), el('div', { class: 'mat-rows' }, calc.criteriaLevels(axis.key, answers).map(c => el('div', { class: 'mat-row wide' }, el('span', {}, el('b', {}, c.criterionId), ' ' + c.criterionName), bar(c.level), el('strong', {}, c.level.toFixed(2)), level(c.level)))))),
      el('section', {}, el('h2', {}, 'التوصيات المقترحة لتحسين الأداء'), el('div', { class: 'card scroll' }, list.length ? el('table', { class: 'mat-recs' },
        el('thead', {}, el('tr', {}, ['رقم المعيار', 'المعيار', 'المستوى', 'التوصية'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, list.map(x => el('tr', {}, el('td', {}, x.criterionId), el('td', {}, x.criterionName), el('td', { class: 'mat-nowrap' }, 'مستوى ' + x.level), el('td', {}, x.recommendation)))))
        : el('p', { class: 'mat-empty' }, 'كل معايير هذا المحور في المستوى الخامس، فلا توصيات له.'))));
  }
  view.append(MATPage.head('تحليل المحاور', 'نظرة تفصيلية على أداء كل محور ومستوى النضج في معاييره.', study), tabs, body,
    MATPage.pager(el('a', { class: 'btn alt', href: to('results') }, 'العودة إلى النتيجة العامة'), el('a', { class: 'btn', href: to('initiatives') }, 'الانتقال إلى المبادرات')));
  show(AXES.find(a => a.key === new URLSearchParams(location.search).get('axis')) || AXES[0]);
}, { results: true });
