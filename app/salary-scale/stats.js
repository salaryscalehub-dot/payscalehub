// Step 2: statistics. Same layout and figures as Index.html in the Google tool; all calculations are in core/stats.js.
(function () {
  const { el } = PSH, core = SSCore.stats;
  const num = v => Number(v || 0).toLocaleString('en-US'), sar = v => num(v) + ' ريال', norm = v => String(v || '').trim(), LEVELS = ['P10', 'P25', 'P50', 'P75', 'P90'];
  const ICONS = [['💰', 'finance', 'مالية'], ['👥', 'hr', 'human', 'موارد'], ['🎯', 'sales', 'commercial', 'مبيعات'], ['🖥️', 'it', 'tech', 'تقنية'], ['⚙️', 'operation', 'عمليات'], ['🚚', 'supply', 'إمداد'],
    ['🎧', 'support', 'دعم'], ['🏗️', 'engineering', 'هندسة'], ['🏅', 'quality', 'جودة'], ['⭐', 'executive', 'الإدارة']];
  const icon = name => (ICONS.find(([, ...words]) => words.some(w => norm(name).toLowerCase().includes(w))) || ['▦'])[0];
  const value = (id, cls) => el('div', { class: cls, id }, el('div', { class: 'skeleton' })), set = (id, v) => { document.getElementById(id).textContent = v; };
  const kpi = (label, id, note, pic) => el('div', { class: 'kpi' }, el('div', {}, el('div', { class: 'kpi-label' }, label), value(id, 'kpi-value'), el('div', { class: 'kpi-sub' }, note)), el('div', { class: 'kpi-icon', 'aria-hidden': 'true' }, pic));
  const insight = (label, ...rest) => el('div', { class: 'insight-card' }, el('div', { class: 'insight-label' }, label), rest);
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), print = el('button', { disabled: true, onclick: () => window.print() }, 'طباعة الإحصائيات');
  const fill = el('div', { class: 'risk-fill' }), filters = el('div', { class: 'family-grid', id: 'familyFilters' }, el('div', { class: 'skeleton' })), chart = el('div', { class: 'chart-wrap' }, el('div', { class: 'skeleton' })), cards = el('div', { class: 'family-analysis-grid', id: 'familyAnalysis' }, el('div', { class: 'skeleton' }));
  fill.style.width = 0;

  SSPage.view.append(
    el('div', { class: 'panel' }, el('div', { class: 'title-row' }, el('h1', {}, 'الإحصائيات'), badge), el('p', { class: 'subtitle' }, 'عرض المؤشرات الإحصائية الرئيسية للرواتب ومستويات التموضع السوقي للموظفين.'), print),
    el('div', { class: 'panel' }, el('div', { class: 'kpis' }, kpi('عدد الموظفين', 'totalEmployees', 'إجمالي الموظفين المشمولين بالدراسة', '👥'), kpi('متوسط الراتب الأساسي', 'averageSalary', 'متوسط الرواتب الحالية', '💼'),
      kpi('إجمالي الرواتب الشهرية', 'totalMonthlySalary', 'إجمالي التكلفة الشهرية الحالية', '🗓️'), kpi('إجمالي الرواتب السنوية', 'totalAnnualSalary', 'إجمالي التكلفة السنوية الحالية', '📈'))),
    el('div', { class: 'panel market' }, el('h2', {}, 'الملخص التنفيذي الذكي'), el('p', { class: 'section-sub' }, 'أبرز المؤشرات والاستنتاجات المستخرجة من بيانات الرواتب الحالية.'), el('div', { class: 'insights-grid' },
      insight('الموظفون الأقل من Median السوق', value('insightBelowMedian', 'insight-value'), el('div', { class: 'kpi-sub' }, 'يمثل نسبة الموظفين الذين تقل رواتبهم الحالية عن قيمة P50 السوقية.')),
      insight('أعلى عائلة وظيفية خطرًا', value('highestRiskFamily', 'insight-value')),
      insight('الموظفون عند P10', value('p10Employees', 'insight-value'), el('div', { class: 'kpi-sub' }, 'يمثل عدد ونسبة الموظفين الأقرب في رواتبهم الحالية إلى مستوى P10 السوقي.')),
      insight('مستوى التنافسية السوقية', el('div', { class: 'risk-bar' }, fill), value('riskText', 'insight-value')))),
    el('div', { class: 'body-grid' }, el('div', { class: 'panel' }, el('h2', {}, 'فلتر العائلة الوظيفية'), el('p', { class: 'section-sub' }, 'اختر عائلة وظيفية للتصفية'), filters),
      el('div', { class: 'panel chart-panel market' }, el('div', { class: 'chart-head' }, el('span', { class: 'info', 'aria-hidden': 'true' }, 'i'), el('h2', {}, 'توزيع الموظفين حسب التموضع السوقي')), chart, el('p', { class: 'note' }, '* النسب محسوبة من إجمالي الموظفين بعد تطبيق الفلتر'))),
    el('div', { class: 'panel market' }, el('h2', {}, 'تحليل العائلات الوظيفية'), el('p', { class: 'section-sub' }, 'ملخص تنفيذي لمستوى الخطر والتموضع الغالب لكل عائلة وظيفية.'), cards));

  // The ring of the original (centre text and slice labels included), drawn without a chart library.
  function svg(tag, attrs, text) { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text != null) n.textContent = text; return n; }
  function ring(counts) {
    const all = counts.reduce((a, b) => a + b, 0), R = 191, r = 65, C = 215, Y = 193, share = n => all ? Math.round(n / all * 100) : 0, at = (a, d) => [C + d * Math.sin(a), Y - d * Math.cos(a)].map(v => v.toFixed(2)).join(' ');
    const box = svg('svg', { viewBox: '0 0 430 386', role: 'img', 'aria-label': LEVELS.map((p, i) => `${p}: ${counts[i]} موظف (${share(counts[i])}%)`).join('، ') }), tip = el('div', { class: 'tip', hidden: true }), labels = [];
    let from = 0;
    counts.forEach((n, i) => {
      if (!n) return;
      const to = from + n / all * 2 * Math.PI, mid = (from + to) / 2, d = (R + r) / 2, x = C + d * Math.sin(mid), y = Y - d * Math.cos(mid);
      const path = svg('path', { class: LEVELS[i].toLowerCase(), d: `M${at(from, R)}A${R} ${R} 0 0 1 ${at(mid, R)}A${R} ${R} 0 0 1 ${at(to, R)}L${at(to, r)}A${r} ${r} 0 0 0 ${at(mid, r)}A${r} ${r} 0 0 0 ${at(from, r)}Z` });
      path.addEventListener('mousemove', ev => { const b = chart.getBoundingClientRect(); tip.hidden = false; tip.textContent = `${LEVELS[i]}: ${n} موظف (${share(n)}%)`; tip.style.left = ev.clientX - b.left + 'px'; tip.style.top = ev.clientY - b.top + 'px'; });
      path.addEventListener('mouseleave', () => { tip.hidden = true; });
      box.append(path); labels.push(svg('text', { class: 'slice', x, y: y - 10, 'font-size': 20 }, n), svg('text', { class: 'slice', x, y: y + 15, 'font-size': 15, direction: 'ltr' }, `(${share(n)}%)`));
      from = to;
    });
    box.append(...labels, svg('text', { class: 'slice mid', x: C, y: Y - 12, 'font-size': 30 }, num(all)), svg('text', { class: 'slice mid', x: C, y: Y + 22, 'font-size': 18 }, 'موظف'));
    chart.dataset.values = counts.join(); chart.replaceChildren(box, el('div', { class: 'legend', dir: 'ltr' }, LEVELS.map(p => el('span', {}, el('i', { class: p.toLowerCase() }), p))), tip);
  }

  // Everything above the family cards follows the chosen family.
  function draw(data) {
    const s = core.summarize(data), x = core.getInsights(data);
    set('totalEmployees', num(s.totalEmployees)); set('averageSalary', sar(s.averageSalary)); set('totalMonthlySalary', sar(s.totalMonthlySalary)); set('totalAnnualSalary', sar(s.totalAnnualSalary));
    set('insightBelowMedian', x.belowMarketPercent + '%'); set('highestRiskFamily', x.highestRiskFamilies.join('، ')); set('p10Employees', `${num(x.p10)} (${x.p10Percent}%)`); set('riskText', x.riskText);
    fill.style.width = x.competitiveness + '%'; ring(core.getPositionDistribution(s.positioningCounts));
  }

  SSPage.start(async ({ sb, org, say }) => {
    const loaded = await SSData.load(sb, org.id), data = loaded ? SSCore.server.getBenchmarkData(loaded.values).data : [];
    if (!data.length) say('لا توجد بيانات موظفين لهذه الشركة بعد.', 'info');
    else if (!SSPage.hasMarket(data)) { say(SSPage.noMarket, 'info'); SSPage.view.classList.add('no-market'); }
    badge.hidden = !(loaded && loaded.study.is_demo); print.disabled = !data.length;
    const analysis = core.getFamilyAnalysis(data);
    const button = (name, pic, rows) => el('button', { class: 'family-btn', 'aria-pressed': 'false', onclick: ev => {
      filters.querySelectorAll('button').forEach(b => { const on = b === ev.currentTarget; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); }); draw(rows());
    } }, el('span', { class: 'family-icon', 'aria-hidden': 'true' }, pic), el('span', {}, name));
    filters.replaceChildren(button('الكل', '▦', () => data), ...analysis.map(f => button(f.family, icon(f.family), () => data.filter(r => norm(r['Job Family']) === f.family))));
    filters.firstChild.classList.add('active'); filters.firstChild.setAttribute('aria-pressed', 'true'); draw(data);
    const row = (label, v, cls) => el('div', { class: 'analysis-row' }, el('span', {}, label), el('span', { class: cls }, v));
    cards.replaceChildren(...analysis.map(f => el('div', { class: 'analysis-card ' + f.risk.cls }, el('div', { class: 'analysis-title' }, f.family), row('عدد الموظفين', num(f.total)), row('التموضع الغالب', f.dominant), row('نسبة P10', f.p10Percent + '%'),
      row('نسبة P25', f.p25Percent + '%'), row('مستوى الخطر', f.risk.level, 'risk-badge risk-' + f.risk.cls), row('الحالة العامة', f.risk.status))));
  });
})();
