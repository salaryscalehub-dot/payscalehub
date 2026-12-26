// Maturity results, initiatives and export rows, moved from tools/maturity-assess/Scripts.html without the page.
// answers: { '1.1': 3, ... } (a missing criterion is skipped, as in the original page).
// recommendations: [{criterionId, criterionName, level, recommendation, initiativeId}]; initiatives: [{initiativeId, axis, initiativeName}]
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./content.js'));
  else (root.MATCore = root.MATCore || {}).calc = factory(root.MATCore.content);
})(typeof self !== 'undefined' ? self : this, function (content) {
'use strict';

// ===== VERBATIM: original functions, unchanged =====
function average(scores){

  if(!scores.length){
    return 0;
  }

  const total = scores.reduce((sum, value) => sum + value, 0);

  return total / scores.length;
}

function getMaturityLevel(score){

  if(score < 1.5){
    return "مبتدئ";
  }

  if(score <= 2.8){
    return "ناشئ";
  }

  if(score <= 3.8){
    return "متقدم";
  }

  if(score <= 4.5){
    return "متطور";
  }

  return "مميز";
}

function normalizeCriterionId(value) {
  return String(value || "")
    .trim()
    .replace("٫", ".")
    .replace("،", ".");
}

function getMaturityColorClass(score) {
  score = Number(score);

  if (score < 1.5) {
    return "maturity-beginner";
  }

  if (score <= 2.8) {
    return "maturity-emerging";
  }

  if (score <= 3.8) {
    return "maturity-advanced";
  }

  if (score <= 4.5) {
    return "maturity-developed";
  }

  return "maturity-excellent";
}

function getPriorityFromLevel(level) {
  level = Number(level);

  if (level <= 2) {
    return {
      text: "عالية",
      className: "priority-high"
    };
  }

  if (level === 3) {
    return {
      text: "متوسطة",
      className: "priority-medium"
    };
  }

  return {
    text: "منخفضة",
    className: "priority-low"
  };
}

function getOverallDescription(level) {
  const descriptions = {
    "مبتدئ": "تشير نتائج التقييم إلى أن مستوى النضج ما زال في مرحلة أولية، مع حاجة واضحة إلى بناء الأسس التنظيمية والتشغيلية وتوثيق الممارسات الأساسية.",
    "ناشئ": "تشير نتائج التقييم إلى وجود ممارسات أولية في عدد من المحاور، مع الحاجة إلى استكمال التوثيق والاعتماد وتوحيد آليات التطبيق والمتابعة.",
    "متقدم": "تشير نتائج التقييم إلى وجود مستوى جيد من النضج في عدد من المحاور، مع وجود فرص تطوير مرتبطة بتعزيز الحوكمة وتحسين الكفاءة وتفعيل المبادرات ذات الأولوية.",
    "متطور": "تشير نتائج التقييم إلى مستوى نضج مرتفع نسبياً، مع الحاجة إلى التركيز على التحسين المستمر، ورفع جودة القياس، وتطوير الممارسات وفق أفضل الممارسات.",
    "مميز": "تشير نتائج التقييم إلى مستوى نضج عالٍ، مع أهمية المحافظة على الممارسات القائمة وتعزيز التحسين المستمر والابتكار المؤسسي."
  };

  return descriptions[level] || "";
}

// ===== ADAPTED: same rules, reading answers instead of the page =====
const axisOf = key => content.AXES.find(a => a.key === key);

function criteriaLevels(axisKey, answers) {
  return axisOf(axisKey).criteria.filter(c => answers[c.id])
    .map(c => ({ criterionId: c.id, criterionName: c.name, level: Number(answers[c.id]) }));
}

function missingCriteria(axisKey, answers) {
  return axisOf(axisKey).criteria.filter(c => !answers[c.id]).map(c => c.id);
}

function axisResult(axisKey, answers) {
  const score = average(criteriaLevels(axisKey, answers).map(c => c.level));
  return { key: axisKey, name: axisOf(axisKey).name, score, percent: Math.round((score / 5) * 100), level: getMaturityLevel(score) };
}

// The overall score is the average of the four axes, not of the 19 criteria.
function results(answers) {
  const axisResults = content.AXES.map(a => axisResult(a.key, answers));
  const overallScore = average(axisResults.map(a => a.score));
  return { axisResults, overallScore, overallPercent: Math.round((overallScore / 5) * 100), overallLevel: getMaturityLevel(overallScore), stars: Math.round(overallScore) };
}

// Every recommendation from the current level up to level 4; level 5 needs none.
function related(criterion, recommendations) {
  const id = normalizeCriterionId(criterion.criterionId);
  return recommendations.filter(r => normalizeCriterionId(r.criterionId) === id && Number(r.level) >= criterion.level && Number(r.level) < 5);
}

function axisRecommendations(axisKey, answers, recommendations) {
  return criteriaLevels(axisKey, answers).flatMap(c => related(c, recommendations)
    .map(r => ({ criterionId: c.criterionId, criterionName: c.criterionName, level: Number(r.level), recommendation: r.recommendation })));
}

// A recommendation whose initiative is empty or unknown is left out, as in the original.
function buildInitiatives(answers, recommendations, initiatives) {
  const known = {}, grouped = {};
  initiatives.forEach(i => { known[i.initiativeId] = i; });
  content.AXES.flatMap(a => criteriaLevels(a.key, answers)).forEach(c => {
    related(c, recommendations).forEach(r => {
      const info = r.initiativeId && known[r.initiativeId];
      if (!info) return;
      const g = grouped[r.initiativeId] = grouped[r.initiativeId] ||
        { initiativeId: r.initiativeId, axis: info.axis, initiativeName: info.initiativeName, recommendations: [], minLevel: Number(r.level) };
      g.recommendations.push({ criterionId: c.criterionId, criterionName: c.criterionName, level: Number(r.level), recommendation: r.recommendation });
      g.minLevel = Math.min(g.minLevel, Number(r.level));
    });
  });
  return Object.values(grouped).map(g => ({ ...g, priority: getPriorityFromLevel(g.minLevel) }));
}

const flatten = list => list.flatMap(i => i.recommendations.map(r => ({ axis: i.axis, initiativeName: i.initiativeName, ...r })));

// 3 linked recommendations or more make a main initiative; fewer become supporting recommendations.
function split(all) {
  return { mainInitiatives: all.filter(i => i.recommendations.length >= 3), supportingRecommendations: flatten(all.filter(i => i.recommendations.length < 3)) };
}

const ORDER = { 'عالية': 1, 'متوسطة': 2, 'منخفضة': 3 };
// The initiatives page: axis is 'all' or an axis name; sort is priority, axis or count. The totals follow the filter.
function initiativesView(all, axis, sort) {
  const { mainInitiatives, supportingRecommendations } = split(axis === 'all' ? all : all.filter(i => i.axis === axis));
  if (sort === 'priority') mainInitiatives.sort((a, b) => ORDER[a.priority.text] - ORDER[b.priority.text]);
  if (sort === 'axis') mainInitiatives.sort((a, b) => a.axis.localeCompare(b.axis, 'ar'));
  if (sort === 'count') mainInitiatives.sort((a, b) => b.recommendations.length - a.recommendations.length);
  const count = p => mainInitiatives.filter(i => i.priority.text === p).length;
  return { mainInitiatives, supportingRecommendations, totals: { total: mainInitiatives.length, high: count('عالية'), medium: count('متوسطة'), low: count('منخفضة') } };
}

// Number of a main initiative by its place in the list: the same on the initiatives page, in the report and in the export.
const number = i => String(i + 1).padStart(2, '0');

// Rows of the two export sheets, in the order given: the result of split() or initiativesView().
// Supporting recommendations have no number, because their initiative is not in the list.
function exportRows({ mainInitiatives, supportingRecommendations }) {
  const initiatives = [['رقم المبادرة', 'المحور', 'اسم المبادرة', 'الأولوية', 'عدد التوصيات'],
    ...mainInitiatives.map((i, n) => [number(n), i.axis, i.initiativeName, i.priority.text, i.recommendations.length])];
  if (initiatives.length === 1) initiatives.push(['', '', 'لا توجد مبادرات رئيسية بناءً على نتائج التقييم الحالية.', '', '']);
  const recommendations = [['نوع التوصية', 'رقم المبادرة', 'اسم المبادرة', 'المحور', 'رقم المحور الفرعي', 'المحور الفرعي', 'المستوى', 'التوصية'],
    ...mainInitiatives.flatMap((i, n) => i.recommendations.map(r => ['ضمن مبادرة رئيسية', number(n), i.initiativeName, i.axis, r.criterionId, r.criterionName, r.level, r.recommendation])),
    ...supportingRecommendations.map(r => ['توصية داعمة للتحسين المستمر', '', r.initiativeName, r.axis, r.criterionId, r.criterionName, r.level, r.recommendation])];
  if (recommendations.length === 1) recommendations.push(['', '', '', '', '', '', '', 'لا توجد توصيات ناتجة بناءً على نتائج التقييم الحالية.']);
  return { initiatives, recommendations };
}

return { average, getMaturityLevel, normalizeCriterionId, getMaturityColorClass, getPriorityFromLevel, getOverallDescription,
  criteriaLevels, missingCriteria, axisResult, results, axisRecommendations, buildInitiatives, split, initiativesView, number, exportRows };
});
