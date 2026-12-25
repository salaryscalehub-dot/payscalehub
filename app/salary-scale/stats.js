// Step 2: statistics. Same figures as Index.html in the Google tool; all calculations are in core/stats.js.
(function () {
  const { el } = PSH, core = SSCore.stats, view = SSPage.view;
  const num = v => Number(v || 0).toLocaleString('en-US'), sar = v => num(v) + ' ريال', norm = v => String(v || '').trim();
  const LEVELS = ['P10', 'P25', 'P50', 'P75', 'P90'], RISK = { high: 'expired', medium: 'trial', low: 'paid' };
  const fact = (label, note) => { const dd = el('dd', {}, el('div', { class: 'skeleton' })); return { node: el('div', { class: 'card' }, el('dt', {}, label), dd, note && el('p', { class: 'hint' }, note)), set: (...v) => dd.replaceChildren(...v) }; };

  const total = fact('عدد الموظفين'), average = fact('متوسط الراتب الأساسي'), month = fact('إجمالي الرواتب الشهرية'), year = fact('إجمالي الرواتب السنوية');
  const below = fact('الموظفون الأقل من وسيط السوق', 'نسبة من تقل رواتبهم الحالية عن قيمة P50.'), risky = fact('العائلة الوظيفية الأعلى خطراً', 'الأعلى نسبة عند P10 وP25 معاً.'),
    atP10 = fact('الموظفون عند P10', 'الأقرب في رواتبهم إلى مستوى P10.'), compete = fact('التنافسية السوقية', 'كلما قل الموظفون دون وسيط السوق ارتفعت.');
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية');
  const family = el('select', { id: 'family', disabled: true }, el('option', { value: '' }, 'كل العائلات'));
  const print = el('button', { class: 'alt', disabled: true, onclick: () => window.print() }, 'طباعة الإحصائيات');
  const bars = el('div', {}, el('div', { class: 'skeleton' })), note = el('p', { class: 'hint' }), rows = el('tbody', {}, el('tr', {}, el('td', { colspan: 7 }, el('div', { class: 'skeleton' }))));

  view.append(
    el('div', { class: 'page-head' }, el('div', {}, el('div', { class: 'head' }, el('h1', {}, 'الإحصائيات'), badge), el('p', { class: 'lead' }, 'المؤشرات الرئيسية للرواتب ومستويات التموضع السوقي للموظفين.')),
      el('div', { class: 'bar' }, el('div', {}, el('label', { for: 'family' }, 'العائلة الوظيفية'), family), print)),
    el('dl', { class: 'facts' }, [total, average, month, year].map(f => f.node)),
    el('dl', { class: 'facts' }, [below, risky, atP10, compete].map(f => f.node)),
    el('div', { class: 'card block' }, el('h2', {}, 'توزيع الموظفين حسب التموضع السوقي'), bars, note),
    el('div', { class: 'card block' }, el('h2', {}, 'تحليل العائلات الوظيفية'), el('p', { class: 'lead' }, 'مستوى الخطر والتموضع الغالب لكل عائلة. لا يتأثر هذا الجدول باختيار العائلة أعلاه.'),
      el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['العائلة الوظيفية', 'عدد الموظفين', 'التموضع الغالب', 'نسبة P10', 'نسبة P25', 'مستوى الخطر', 'الحالة العامة'].map(t => el('th', { scope: 'col' }, t)))), rows))));

  // Everything above the family table follows the chosen family.
  function draw(data) {
    const s = core.summarize(data), x = core.getInsights(data), counts = core.getPositionDistribution(s.positioningCounts), placed = counts.reduce((a, b) => a + b, 0), top = Math.max(...counts, 1);
    total.set(num(s.totalEmployees)); average.set(sar(s.averageSalary)); month.set(sar(s.totalMonthlySalary)); year.set(sar(s.totalAnnualSalary));
    below.set(x.belowMarketPercent + '%'); risky.set(x.highestRiskFamilies.join('، ')); atP10.set(`${num(x.p10)} (${x.p10Percent}%)`);
    const fill = el('span'); fill.style.width = x.competitiveness + '%';
    compete.set(x.riskText, el('span', { class: 'meter', role: 'img', 'aria-label': `${x.competitiveness} من 100` }, fill));
    bars.replaceChildren(el('table', { class: 'bars' }, el('tbody', {}, LEVELS.map((p, i) => {
      const b = el('span'); b.style.width = counts[i] / top * 100 + '%'; b.hidden = !counts[i];
      return el('tr', {}, el('th', { scope: 'row' }, p), el('td', {}, b), el('td', {}, `${num(counts[i])} موظف `, el('bdi', { dir: 'ltr' }, `(${placed ? Math.round(counts[i] / placed * 100) : 0}%)`)));
    }))));
    const missing = s.totalEmployees - placed;
    note.textContent = 'النسب من إجمالي الموظفين بعد اختيار العائلة.' + (missing ? ` لا يشمل التوزيع ${num(missing)} من الموظفين لنقص الراتب أو بيانات السوق لديهم.` : '');
  }

  SSPage.start(async ({ sb, org, say }) => {
    const loaded = await SSData.load(sb, org.id), data = loaded ? SSCore.server.getBenchmarkData(loaded.values).data : [];
    if (!data.length) say('لا توجد بيانات موظفين لهذه الشركة بعد.', 'info');
    badge.hidden = !(loaded && loaded.study.is_demo);
    const analysis = core.getFamilyAnalysis(data);
    family.append(...analysis.map(f => el('option', { value: f.family }, f.family)));
    family.addEventListener('change', () => draw(family.value ? data.filter(r => norm(r['Job Family']) === family.value) : data));
    family.disabled = print.disabled = !data.length;
    draw(data);
    rows.replaceChildren(...(analysis.length ? analysis.map(f => el('tr', {}, el('td', { class: 'term' }, f.family), el('td', {}, num(f.total)), el('td', {}, f.dominant), el('td', {}, f.p10Percent + '%'), el('td', {}, f.p25Percent + '%'),
      el('td', {}, el('span', { class: 'tag ' + RISK[f.risk.cls] }, f.risk.level)), el('td', {}, f.risk.status))) : [el('tr', {}, el('td', { colspan: 7 }, 'لا توجد بيانات'))]));
  });
})();
