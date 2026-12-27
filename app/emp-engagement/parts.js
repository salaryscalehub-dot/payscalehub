// Pieces shared by the results, gaps, initiatives and report pages.
window.EngParts = (function () {
  const { el, date } = PSH, { icon, tile, cardHead } = EngIcons, LABELS = ['موافق بشدة', 'موافق', 'محايد', 'غير موافق', 'غير موافق بشدة'];
  const pct = x => (Math.round((Number(x) || 0) * 10) / 10) + '%', number = x => Number(x || 0).toLocaleString('en-US');
  // items: [label, value, note, icon, tone]
  const facts = (items, cls) => el('dl', { class: 'facts ' + (cls || '') }, items.map(([label, value, note, name, tone]) => el('div', { class: tone }, name && tile(name, tone), el('dt', {}, label), el('dd', {}, String(value)), note && el('small', {}, note))));
  const studyFacts = (org, study, a) => el('section', { class: 'card' }, cardHead('info', 'معلومات الدراسة والمشاركة', '', el('span', { class: 'tag paid' }, 'تحليل مكتمل')), facts([['اسم الدراسة', study.name, '', 'file'], ['اسم الجهة', org.name, '', 'building'], ['فترة الدراسة', EngCore.periodLabel(study.period), '', 'calendar'], ['المشاركات المكتملة', number(a.completed), '', 'users'], ['نسبة المشاركة', a.rate, '', 'percent']], 'strip'));
  // An axis without five-level answers has no satisfaction figure (the original report prints 0%, Q9)
  const axisSatisfaction = axis => axis.questions.some(q => q.questionType === 'LIKERT' && q.responseCount) ? pct(EngCore.axisSatisfaction(axis)) : 'لا ينطبق';
  const bullets = text => { const list = String(text).split(/(?:\r?\n)+|•/).map(x => x.trim()).filter(Boolean); return el('ul', { class: 'points' }, list.map(x => el('li', {}, x))); };
  const notReady = a => el('div', { class: 'card empty' }, el('strong', {}, a.completed ? 'النتائج لا تظهر بعد' : 'لا توجد مشاركات بعد'), el('p', {}, `تظهر النتائج عند اكتمال ${a.minimum} مشاركات. المكتمل الآن: ${a.completed}.`));

  // segments: [{ label, share, cls }]. Every share is also written in the key below the bar.
  const bar = segments => el('div', { class: 'bar', role: 'img', 'aria-label': segments.map(s => `${s.label} ${pct(s.share)}`).join('، ') }, segments.filter(s => s.share > 0).map(s => { const n = el('span', { class: s.cls, title: `${s.label}: ${pct(s.share)}` }, s.share >= 8 ? pct(s.share) : ''); n.style.flexGrow = s.share; return n; }));
  const key = segments => el('ul', { class: 'key' }, segments.map(s => el('li', {}, el('i', { class: s.cls }), `${s.label} ${pct(s.share)}`)));
  const likert = d => EngCore.LIKERT.map((k, i) => ({ label: LABELS[i], share: d[k] || 0, cls: 'l' + (5 - i) }));

  function donut(s) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), R = 35, size = 2 * Math.PI * R; let at = 0;
    const make = (n, attrs) => { const x = document.createElementNS(NS, n); for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v); return x; };
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'donut'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'توزيع إجابات المقياس الخماسي');
    EngCore.LIKERT.forEach((k, i) => {
      const part = s.totalAnswers ? s[k] / s.totalAnswers * size : 0, share = part / size, turn = (at + part / 2) / size * 2 * Math.PI, t = make('title', {}); if (!part) return;
      const c = make('circle', { cx: 50, cy: 50, r: R, class: 'l' + (5 - i), 'stroke-dasharray': `${Math.max(part - .7, .3)} ${size}`, 'stroke-dashoffset': -at, transform: 'rotate(-90 50 50)' });
      t.textContent = `${LABELS[i]}: ${pct(share * 100)}`; c.append(t); svg.append(c); at += part;
      if (share >= .07) { const label = make('text', { x: 50 + R * Math.sin(turn), y: 50 - R * Math.cos(turn), class: 'l' + (5 - i) }); label.textContent = Math.round(share * 100) + '%'; svg.append(label); }
    });
    return svg;
  }
  function overall(s) {
    const parts = likert(Object.fromEntries(EngCore.LIKERT.map(k => [k, s.totalAnswers ? s[k] / s.totalAnswers * 100 : 0])));
    return el('div', { class: 'overall' }, el('div', {}, el('div', { class: 'ring' }, donut(s), icon('users')), key(parts)), el('div', { class: 'score' }, el('strong', {}, s.overallSatisfaction + '%'), el('b', {}, 'نسبة الرضا العام'), el('p', { class: 'hint' }, 'نسبة الرضا = موافق بشدة + موافق، من إجمالي إجابات المقياس الخماسي.')));
  }

  function scale(q) {
    const top = Math.max(...q.distribution, 1), e = EngCore.isEnps(q) && EngCore.enps(q.distribution);
    return [el('p', { class: 'answer-line' }, 'متوسط النتيجة: ', el('strong', {}, q.averageScore.toFixed(1)), ' من 10'),
      e && el('div', { class: 'enps' }, el('div', {}, el('strong', {}, el('bdi', { dir: 'ltr' }, (e.score > 0 ? '+' : '') + e.score)), 'مؤشر التوصية بالشركة'), key([{ label: 'المروجون (9 و10)', share: e.promoters, cls: 'l5' }, { label: 'المحايدون (7 و8)', share: e.passives, cls: 'l3' }, { label: 'المنتقدون (0 إلى 6)', share: e.detractors, cls: 'l1' }])),
      el('ol', { class: 'scale' }, q.distribution.map((x, i) => { const b = el('i'); b.style.height = x / top * 44 + 'px'; return el('li', { title: `${i}: ${pct(x)}`, 'aria-label': `الدرجة ${i}، ${pct(x)}` }, b, el('span', {}, String(i))); })),
      e && el('p', { class: 'hint' }, 'المؤشر = نسبة المروجين ناقص نسبة المنتقدين، من 100- إلى 100+. كلما ارتفع زاد استعداد الموظفين للتوصية بالشركة.')];
  }
  // brief: the report prints texts in their own section
  function answers(q, hidden, brief) {
    if (hidden.has(q.questionId)) return el('p', { class: 'hint' }, 'أقل من 5 إجابات، فلا تُعرض النتيجة.');
    if (!q.responseCount) return el('p', { class: 'hint' }, 'لا توجد إجابات متاحة لهذا السؤال.');
    const count = el('span', { class: 'hint' }, 'عدد الإجابات: ' + number(q.responseCount)), d = q.distribution;
    if (q.questionType === 'LIKERT') { const s = likert(d); return [bar(s), key(s), el('p', { class: 'answer-line' }, count, brief ? el('strong', {}, 'رضا السؤال: ' + pct(d.stronglyAgree + d.agree)) : el('strong', {}, 'المتوسط: ' + EngCore.likertAverage(d).toFixed(2) + ' من 5'))]; }
    if (q.questionType === 'YES_NO') { const s = [{ label: 'نعم', share: d.yes, cls: 'l5' }, { label: 'لا', share: d.no, cls: 'l1' }]; return [bar(s), key(s), count]; }
    if (q.questionType !== 'TEXT') return [scale(q), count];
    return brief ? el('p', { class: 'hint' }, 'إجابة كتابية. تُعرض النصوص كاملة في قسم الإجابات الكتابية.') : [count, texts(q)];
  }
  const texts = q => el('ul', { class: 'texts' }, q.textResponses.map(t => el('li', {}, String(t))));
  const TYPES = { LIKERT: 'مقياس خماسي', YES_NO: 'نعم أو لا', SCALE_0_10: 'مقياس من 0 إلى 10', TEXT: 'نص مفتوح' };
  const questions = (axis, hidden, brief) => el('ol', { class: 'results' }, axis.questions.map((q, i) => el('li', {}, el('div', { class: 'question-name' }, el('b', { class: 'num' }, String(i + 1)), el('div', {}, q.questionText, el('small', { class: 'chip' }, TYPES[q.questionType]))), el('div', {}, answers(q, hidden, brief)))));

  const PRIORITY = { very_high: 'critical', high: 'high', medium: 'medium', low: 'limited' };
  const size = p => { const s = EngCore.severity(p); return el('span', { class: 'tag ' + s.key }, pct(p) + '، ' + s.label); };
  const gapTag = p => el('span', { class: 'tag critical flat' }, 'الفجوة: ' + pct(p));
  const initiative = (x, n) => el('article', { class: 'initiative' }, el('div', { class: 'initiative-head' }, el('h3', {}, el('b', { class: 'num' }, String(n)), el('span', {}, x.initiativeName)), el('div', { class: 'tags' }, el('span', { class: 'tag violet flat' }, 'عدد التوصيات: ' + x.recommendationCount), el('span', { class: 'tag blue flat' }, 'متوسط الفجوة: ' + pct(x.averageGap)), el('span', { class: 'tag ' + PRIORITY[x.priorityKey] }, 'الأولوية: ' + x.priority))),
    el('div', { class: 'why' }, el('h4', {}, tile('bulb'), 'مبررات المبادرة'), el('p', {}, x.rationale)),
    el('div', { class: 'included-box' }, el('div', { class: 'axis-head' }, el('h4', {}, tile('list'), 'التوصيات المتضمنة'), el('span', { class: 'hint' }, 'مرتبة حسب حجم الفجوة')),
      el('ol', { class: 'included' }, x.recommendations.map((r, i) => el('li', {}, el('div', { class: 'included-head' }, el('b', { class: 'num' }, String(i + 1)), el('strong', {}, r.questionText), gapTag(r.gapPercent)), bullets(r.recommendation))))));
  const alone = r => el('article', { class: 'alone' }, el('div', { class: 'axis-head' }, el('strong', {}, r.axisName + '، ' + r.questionText), el('div', { class: 'tags' }, el('span', { class: 'tag blue flat' }, r.reason.replace('شيت', 'قائمة')), gapTag(r.gapPercent))), bullets(r.recommendation));
  const date1 = () => date(new Date());
  return { LABELS, pct, axisSatisfaction, number, facts, studyFacts, bullets, notReady, overall, questions, texts, size, initiative, alone, today: date1 };
})();
