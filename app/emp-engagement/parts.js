// Pieces shared by the results, gaps, initiatives and report pages.
window.EngParts = (function () {
  const { el, date } = PSH, LABELS = ['موافق بشدة', 'موافق', 'محايد', 'غير موافق', 'غير موافق بشدة'];
  const pct = x => (Math.round((Number(x) || 0) * 10) / 10) + '%', number = x => Number(x || 0).toLocaleString('en-US');
  const facts = (items, cls) => el('dl', { class: 'facts ' + (cls || '') }, items.map(([label, value, note]) => el('div', {}, el('dt', {}, label), el('dd', {}, String(value)), note && el('small', {}, note))));
  const studyFacts = (org, study, a) => facts([['اسم الدراسة', study.name], ['اسم الجهة', org.name], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['المشاركات المكتملة', number(a.completed)], ['نسبة المشاركة', 'لا تُحسب للرابط العام']]);
  // An axis without five-level answers has no satisfaction figure (the original report prints 0%, Q9)
  const axisSatisfaction = axis => axis.questions.some(q => q.questionType === 'LIKERT' && q.responseCount) ? pct(EngCore.axisSatisfaction(axis)) : 'لا ينطبق';
  const bullets = text => { const list = String(text).split(/(?:\r?\n)+|•/).map(x => x.trim()).filter(Boolean); return el('ul', { class: 'points' }, list.map(x => el('li', {}, x))); };
  const notReady = a => el('div', { class: 'card empty' }, el('strong', {}, a.completed ? 'النتائج محجوبة حفاظاً على سرية المجيبين' : 'لا توجد مشاركات بعد'), el('p', {}, `تظهر النتائج عند اكتمال ${a.minimum} مشاركات. المكتمل الآن: ${a.completed}.`));

  // segments: [{ label, share, cls }]. Every share is also written in the key below the bar.
  const bar = segments => el('div', { class: 'bar', role: 'img', 'aria-label': segments.map(s => `${s.label} ${pct(s.share)}`).join('، ') }, segments.filter(s => s.share > 0).map(s => { const n = el('span', { class: s.cls, title: `${s.label}: ${pct(s.share)}` }, s.share >= 8 ? pct(s.share) : ''); n.style.flexGrow = s.share; return n; }));
  const key = segments => el('ul', { class: 'key' }, segments.map(s => el('li', {}, el('i', { class: s.cls }), `${s.label} ${pct(s.share)}`)));
  const likert = d => EngCore.LIKERT.map((k, i) => ({ label: LABELS[i], share: d[k] || 0, cls: 'l' + (5 - i) }));

  function donut(s) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), size = 2 * Math.PI * 40; let at = 0;
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'donut'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'توزيع إجابات المقياس الخماسي');
    EngCore.LIKERT.forEach((k, i) => {
      const part = s.totalAnswers ? s[k] / s.totalAnswers * size : 0, c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'title'); if (!part) return;
      for (const [n, v] of Object.entries({ cx: 50, cy: 50, r: 40, class: 'l' + (5 - i), 'stroke-dasharray': `${Math.max(part - 1, .3)} ${size}`, 'stroke-dashoffset': -at, transform: 'rotate(-90 50 50)' })) c.setAttribute(n, v);
      t.textContent = `${LABELS[i]}: ${pct(part / size * 100)}`; c.append(t); svg.append(c); at += part;
    });
    return svg;
  }
  // decimals: the results page shows a whole number, the report one decimal (Q8)
  function overall(s, decimals) {
    const parts = likert(Object.fromEntries(EngCore.LIKERT.map(k => [k, s.totalAnswers ? s[k] / s.totalAnswers * 100 : 0])));
    return el('div', { class: 'overall' }, el('div', { class: 'ring' }, donut(s), el('strong', {}, (decimals ? s.reportSatisfaction : s.overallSatisfaction) + '%')), el('div', {}, key(parts), el('p', { class: 'hint' }, 'نسبة الرضا = موافق بشدة + موافق، من إجمالي إجابات المقياس الخماسي.')));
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
    if (q.questionType === 'LIKERT') { const s = likert(d); return [bar(s), key(s), el('p', { class: 'answer-line' }, count, brief ? el('strong', {}, 'رضا السؤال: ' + pct(d.stronglyAgree + d.agree)) : el('strong', {}, 'المتوسط: ' + EngCore.likertAverage(d).toFixed(1) + ' من 5'))]; }
    if (q.questionType === 'YES_NO') { const s = [{ label: 'نعم', share: d.yes, cls: 'l5' }, { label: 'لا', share: d.no, cls: 'l1' }]; return [bar(s), key(s), count]; }
    if (q.questionType !== 'TEXT') return [scale(q), count];
    return brief ? el('p', { class: 'hint' }, 'إجابة كتابية. تُعرض النصوص كاملة في قسم الإجابات الكتابية.') : [count, texts(q)];
  }
  const texts = q => el('ul', { class: 'texts' }, q.textResponses.map(t => el('li', {}, String(t))));
  const questions = (axis, hidden, brief) => el('ol', { class: 'results' }, axis.questions.map((q, i) => el('li', {}, el('div', { class: 'question-name' }, el('b', {}, String(i + 1)), q.questionText), el('div', {}, answers(q, hidden, brief)))));

  const TAG = { critical: 'expired', high: 'expired', medium: 'trial', limited: 'info' }, PRIORITY = { very_high: 'expired', high: 'expired', medium: 'trial', low: 'info' };
  const size = p => { const s = EngCore.severity(p); return el('span', { class: 'tag ' + TAG[s.key] }, pct(p) + '، ' + s.label); };
  const initiative = (x, n) => el('article', { class: 'card initiative' }, el('div', { class: 'axis-head' }, el('h3', {}, `${n}. ${x.initiativeName}`), el('div', { class: 'tags' }, el('span', { class: 'tag ' + PRIORITY[x.priorityKey] }, 'الأولوية: ' + x.priority), el('span', { class: 'tag' }, 'متوسط الفجوة: ' + pct(x.averageGap)), el('span', { class: 'tag' }, 'عدد التوصيات: ' + x.recommendationCount))),
    el('p', {}, el('strong', {}, 'مبررات المبادرة: '), x.rationale), el('h4', {}, 'التوصيات المتضمنة، مرتبة حسب حجم الفجوة'),
    el('ol', { class: 'included' }, x.recommendations.map(r => el('li', {}, el('div', { class: 'axis-head' }, el('strong', {}, r.questionText), el('span', { class: 'tag' }, 'الفجوة: ' + pct(r.gapPercent))), bullets(r.recommendation)))));
  const alone = r => el('article', { class: 'alone' }, el('div', { class: 'axis-head' }, el('span', { class: 'tag' }, r.reason.replace('شيت', 'قائمة')), el('span', { class: 'tag' }, 'الفجوة: ' + pct(r.gapPercent))), el('strong', {}, r.axisName + '، ' + r.questionText), bullets(r.recommendation));
  const date1 = () => date(new Date());
  return { LABELS, pct, axisSatisfaction, number, facts, studyFacts, bullets, notReady, overall, questions, texts, size, initiative, alone, today: date1 };
})();
