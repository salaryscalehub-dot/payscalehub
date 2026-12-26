// Employee engagement calculations: results, gaps, recommendations, initiatives and report figures.
// Same results as the Google tool (tools/emp-engagement); platform/tests/emp-engagement/core.test.cjs compares both.
// Known odd behaviours are kept on purpose: see the numbered list in docs/tools/emp-engagement.md.
// Input is counts per question, never one person's answers: the database counts, so the browser does not receive respondents' rows.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EngCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const LIKERT = ['stronglyAgree', 'agree', 'neutral', 'disagree', 'stronglyDisagree'];   // values 5 to 1
const GAP_THRESHOLD = 25;
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const sum = list => list.reduce((s, x) => s + x, 0), mean = list => list.length ? sum(list) / list.length : 0;
const round1 = x => Math.round((Number(x) || 0) * 10) / 10;
const isCustom = q => String(q.questionId).toUpperCase().startsWith('CUSTOM-');

// ===== study =====

function periodLabel(period) {   // "2026-07" -> "يوليو 2026"
  const [year, month] = String(period).split('-'), name = MONTHS[Number(month) - 1];
  return name && year ? name + ' ' + year : period;
}
function studyName(company, period, existing) {
  const name = company + ' - ' + periodLabel(period), n = existing.filter(x => x === name || String(x).startsWith(name + ' (')).length;
  return n ? `${name} (${n + 1})` : name;
}
function studyCode(existing, year) {
  const numbers = existing.map(id => { const m = String(id).match(/ENG-\d{4}-(\d+)/); return m ? Number(m[1]) : 0; });
  return `ENG-${year}-${String(Math.max(0, ...numbers) + 1).padStart(3, '0')}`;
}

// ===== results =====

const questionOrder = (a, b) => Number(a.axisNumber) - Number(b.axisNumber) || Number(a.questionNumber) - Number(b.questionNumber);

// questions: study questions. counts: { questionId: [5 Likert counts from strongly agree] | [yes, no] | [11 counts, 0 to 10] | [texts] }
function questionResults(questions, counts) {
  const axes = new Map();
  for (const q of questions.filter(x => x.active).sort(questionOrder)) {
    const axisId = String(q.axisNumber ?? '').trim(), type = String(q.answerType || 'LIKERT').trim().toUpperCase(), c = counts[q.questionId];
    if (!axes.has(axisId)) axes.set(axisId, { axisId, axisName: String(q.axisName || '').trim(), questions: [] });
    const r = { questionId: String(q.questionId).trim(), questionNumber: q.questionNumber, questionText: String(q.questionText || '').trim(), questionType: type, responseCount: 0, distribution: {}, textResponses: [] };
    if (type === 'TEXT' || type === 'OPEN_TEXT') { r.textResponses = c || []; r.responseCount = r.textResponses.length; }
    const size = { LIKERT: 5, YES_NO: 2, SCALE_0_10: 11 }[type];
    if (size) {
      const n = c || new Array(size).fill(0), total = r.responseCount = sum(n), share = n.map(x => total ? x / total * 100 : 0);
      r.distribution = type === 'LIKERT' ? Object.fromEntries(LIKERT.map((k, i) => [k, share[i]])) : type === 'YES_NO' ? { yes: share[0], no: share[1] } : share;
      if (type === 'SCALE_0_10') r.averageScore = total ? sum(n.map((x, score) => x * score)) / total : 0;
    }
    axes.get(axisId).questions.push(r);
  }
  return [...axes.values()];
}

// Totals over all active Likert questions. The results page shows a whole number, the final report one decimal (quirk 8).
function satisfaction(questions, counts) {
  const n = [0, 0, 0, 0, 0];
  for (const q of questions) if (q.active && String(q.answerType || 'LIKERT').trim().toUpperCase() === 'LIKERT') (counts[q.questionId] || []).forEach((x, i) => { n[i] += x; });
  const totalAnswers = sum(n), share = totalAnswers ? (n[0] + n[1]) / totalAnswers * 100 : 0;
  return { ...Object.fromEntries(LIKERT.map((k, i) => [k, n[i]])), totalAnswers, overallSatisfaction: Math.round(share), reportSatisfaction: round1(share) };
}

function likertAverage(d) {
  const total = sum(LIKERT.map(k => d[k] || 0));
  return total > 0 ? sum(LIKERT.map((k, i) => (d[k] || 0) * (5 - i))) / total : 0;
}
const isEnps = q => q.questionType === 'SCALE_0_10' && (q.questionId === '8-3' || q.questionText.includes('توصي بالعمل في الشركة'));
function enps(distribution) {   // distribution of a 0 to 10 question, in percent or counts
  const total = sum(distribution); if (!(total > 0)) return null;
  const part = (a, b) => sum(distribution.slice(a, b)) / total * 100, detractors = part(0, 7), passives = part(7, 9), promoters = part(9, 11);
  return { detractors, passives, promoters, score: Math.round(promoters - detractors) };
}
// 0 for an axis without Likert questions (quirk 9)
const axisSatisfaction = axis => mean(axis.questions.filter(q => q.questionType === 'LIKERT').map(q => (q.distribution.stronglyAgree || 0) + (q.distribution.agree || 0)));
const participationRate = (completed, recipients) => recipients > 0 ? round1(completed / recipients * 100) : null;

// ===== gaps and recommendations =====

// The axis average includes its custom questions (owner's decision, 2026-12-26; the original leaves them out). They are listed apart in customQuestions.
// axes: from questionResults. bank: { questionId: { gapStatement, recommendation, initiativeId } }, active rows only. custom: { questionId: text }
function gaps(axes, bank, custom) {
  const customQuestions = [], touched = new Set(); let recommendationCount = 0, standardGaps = 0;
  const result = axes.map((axis, i) => {
    const found = [], sizes = [];
    for (const q of axis.questions) {
      const mine = isCustom(q);
      if (q.questionType !== 'LIKERT' && !(mine && q.questionType === 'YES_NO')) continue;   // standard yes/no questions never make a gap
      const gap = q.questionType === 'LIKERT' ? q.distribution.disagree + q.distribution.stronglyDisagree : q.distribution.no;
      if (!(gap >= GAP_THRESHOLD)) continue;
      touched.add(axis.axisId);
      const base = { questionId: q.questionId, questionText: q.questionText, gapPercent: round1(gap) }; sizes.push(base.gapPercent);
      if (mine) {
        const recommendation = custom[q.questionId] || ''; if (recommendation) recommendationCount++;
        customQuestions.push({ axisId: axis.axisId, axisName: axis.axisName, ...base, recommendation });
        continue;
      }
      const stored = bank[q.questionId] || {}; standardGaps++; if (stored.recommendation) recommendationCount++;
      found.push({ ...base, gapStatement: stored.gapStatement || 'من الموظفين أبدوا تقييماً سلبياً تجاه: ' + q.questionText,
        recommendation: stored.recommendation || '', initiativeId: stored.initiativeId || '', isMissingRecommendation: !stored.recommendation });
    }
    return { axisId: axis.axisId, axisName: axis.axisName || 'المحور ' + (i + 1), displayOrder: i + 1, avgGap: round1(mean(sizes)), gaps: found };
  });
  return { summary: { gapCount: standardGaps + customQuestions.length, axesWithGaps: touched.size, recommendationCount }, axes: result, customQuestions };
}
const severity = p => p >= 50 ? { key: 'critical', label: 'حرجة' } : p >= 40 ? { key: 'high', label: 'مرتفعة' } : p >= 30 ? { key: 'medium', label: 'متوسطة' } : { key: 'limited', label: 'محدودة' };

// ===== initiatives =====

const REASONS = {
  custom: [1, 'توصية مضافة لسؤال مخصص'], single: [2, 'توصية منفردة لم تكوّن مبادرة'],
  unlinked: [3, 'توصية غير مرتبطة بمبادرة'], missing_definition: [4, 'رقم المبادرة غير معرّف في شيت المبادرات']
};
const initiativeKey = v => String(v || '').trim().toUpperCase();
const priority = gap => gap >= 50 ? { priorityKey: 'very_high', priority: 'عالية جدًا', priorityRank: 4 } : gap >= 40 ? { priorityKey: 'high', priority: 'عالية', priorityRank: 3 }
  : gap >= 30 ? { priorityKey: 'medium', priority: 'متوسطة', priorityRank: 2 } : { priorityKey: 'low', priority: 'منخفضة', priorityRank: 1 };
const byGap = (a, b) => b.gapPercent - a.gapPercent || a.displayOrder - b.displayOrder;

// found: result of gaps(). catalog: [{ initiativeId, initiativeName, rationale }]. An initiative needs two recommendations or more.
function initiatives(found, catalog) {
  const known = new Map(catalog.map(x => [initiativeKey(x.initiativeId), x])), groups = new Map(), independent = [], warnings = new Set();
  const alone = (r, reasonKey) => independent.push({ ...r, reasonKey, reason: REASONS[reasonKey][1] });
  const standard = found.axes.flatMap((axis, i) => axis.gaps.map((g, j) => ({ sourceType: 'standard', axisId: axis.axisId, axisName: axis.axisName, questionId: g.questionId, questionText: g.questionText,
    gapStatement: g.gapStatement, gapPercent: g.gapPercent, recommendation: g.recommendation, initiativeId: initiativeKey(g.initiativeId), displayOrder: (i + 1) * 1000 + j }))).filter(r => r.recommendation);
  const custom = found.customQuestions.map((q, i) => ({ sourceType: 'custom', axisId: q.axisId, axisName: q.axisName || 'سؤال مخصص', questionId: q.questionId, questionText: q.questionText,
    gapStatement: '', gapPercent: q.gapPercent, recommendation: q.recommendation, initiativeId: '', displayOrder: 900000 + i })).filter(r => r.recommendation);
  for (const r of standard) {
    if (!r.initiativeId) alone(r, 'unlinked');
    else if (!known.has(r.initiativeId)) { alone(r, 'missing_definition'); warnings.add(`لا توجد مبادرة معرفة في شيت Initiatives للرقم ${r.initiativeId}.`); }
    else if (groups.has(r.initiativeId)) groups.get(r.initiativeId).push(r);
    else groups.set(r.initiativeId, [r]);
  }
  const list = [];
  for (const [initiativeId, recommendations] of groups) {
    if (recommendations.length < 2) { recommendations.forEach(r => alone(r, 'single')); continue; }
    const averageGap = round1(mean(recommendations.map(r => r.gapPercent))), { initiativeName, rationale } = known.get(initiativeId);
    list.push({ initiativeId, initiativeName, rationale, recommendationCount: recommendations.length, averageGap, ...priority(averageGap), recommendations: recommendations.sort(byGap) });
  }
  custom.forEach(r => alone(r, 'custom'));
  list.sort((a, b) => b.priorityRank - a.priorityRank || b.averageGap - a.averageGap || a.initiativeId.localeCompare(b.initiativeId, 'en', { numeric: true }));
  independent.sort((a, b) => REASONS[a.reasonKey][0] - REASONS[b.reasonKey][0] || byGap(a, b));
  return { summary: { sourceRecommendationCount: standard.length + custom.length, initiativeCount: list.length, independentRecommendationCount: independent.length }, initiatives: list, independentRecommendations: independent, warnings: [...warnings] };
}

return { LIKERT, GAP_THRESHOLD, periodLabel, studyName, studyCode, questionResults, satisfaction, likertAverage, isEnps, enps, axisSatisfaction, participationRate, gaps, severity, initiatives, priority };
});
