// Result and recommendations of one axis at a time, laid out like the Google tool's page (owner's request, 2026-12-27).
MATPage.startStudy(async ({ view, study, answers, library, to }) => {
  const { el } = PSH, { level, bar, scoreBar } = MATCharts, { AXES } = MATCore.content, { calc } = MATCore;
  const tabs = el('div', { class: 'mat-tabs is-wide', role: 'group', 'aria-label': 'المحاور' }), body = el('div');
  function show(axis) {
    history.replaceState(null, '', to('axes', { axis: axis.key }));
    tabs.replaceChildren(...AXES.map(a => el('button', { type: 'button', class: 'mat-tab', 'aria-current': a === axis && 'true', onclick: () => show(a) }, a.name)));
    MATPage.axis(axis.key, key => { show(AXES.find(a => a.key === key)); scrollTo({ top: 0 }); });
    const r = calc.axisResult(axis.key, answers), list = calc.axisRecommendations(axis.key, answers, library.recommendations);
    body.replaceChildren(
      el('div', { class: 'mat-axis' },
        el('div', { class: 'card mat-overall mat-hero' }, el('h2', {}, 'النتيجة العامة لمحور ' + axis.name), el('p', { class: 'mat-score' }, el('strong', {}, r.score.toFixed(2)), ' من 5'),
          el('p', { class: 'mat-hero-level' }, level(r.score)), bar(r.score, r.percent), el('p', { class: 'mat-hero-foot' }, 'معدل المحور', el('bdi', {}, r.percent + '%'))),
        el('div', { class: 'card' }, el('h2', {}, 'أداء المعايير'), el('div', { class: 'mat-rows' }, calc.criteriaLevels(axis.key, answers).map(c => el('div', { class: 'mat-crit' }, el('b', {}, c.criterionId), el('span', {}, c.criterionName), level(c.level), scoreBar(c.level)))))),
      el('section', { class: 'card' }, el('h2', {}, 'التوصيات المقترحة لتحسين الأداء'), list.length ? el('div', { class: 'mat-wrap mat-recs-box' }, el('table', { class: 'mat-recs' },
        el('thead', {}, el('tr', {}, ['#', 'المعيار', 'المستوى', 'التوصية'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, list.map(x => el('tr', {}, el('td', {}, x.criterionId), el('td', {}, x.criterionName), el('td', { class: 'mat-nowrap' }, 'مستوى ' + x.level), el('td', {}, x.recommendation))))))
        : el('p', { class: 'mat-empty' }, 'كل معايير هذا المحور في المستوى الخامس، فلا توصيات له.')));
  }
  view.append(MATPage.head('تحليل المحاور', 'نظرة تفصيلية على أداء كل محور ومستوى النضج في معاييره.', study), tabs, body,
    MATPage.pager(el('a', { class: 'btn alt', href: to('results') }, 'العودة إلى النتيجة العامة'), el('a', { class: 'btn', href: to('initiatives') }, 'الانتقال إلى المبادرات')));
  show(AXES.find(a => a.key === new URLSearchParams(location.search).get('axis')) || AXES[0]);
}, { results: true });
