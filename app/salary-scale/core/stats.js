// Dashboard figures.
// Moved unchanged from tools/salary-scale (Index.html). Behaviours M1-M10 in docs/supabase-plan.md section 7 are kept on purpose.
// Functions marked VERBATIM must stay identical to the original: platform/tests/salary-scale/core.test.cjs compares their source.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SSCore = root.SSCore || {}).stats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// ===== VERBATIM =====

  function norm(v){
    return String(v || '').trim();
  }

  function toNumber(value){
    if(value === null || value === undefined || value === '') return 0;
    return Number(String(value).replace(/,/g,'').replace(/٬/g,'').replace(/ريال/g,'').replace(/SAR/g,'').trim()) || 0;
  }

  function summarize(data){
    const totalEmployees = data.length;
    const totalMonthlySalary = data.reduce((s,r)=>s + toNumber(r['Current Salary']),0);
    const averageSalary = totalEmployees ? Math.round(totalMonthlySalary / totalEmployees) : 0;

    const positioningCounts = {};
    data.forEach(r=>{
      const p = norm(r['Current Positioning']) || 'غير محدد';
      positioningCounts[p] = (positioningCounts[p] || 0) + 1;
    });

    return {
      totalEmployees,
      totalMonthlySalary: Math.round(totalMonthlySalary),
      totalAnnualSalary: Math.round(totalMonthlySalary * 12),
      averageSalary,
      positioningCounts
    };
  }

  function getPositionCount(counts, keys){
    for(const key of keys){
      if(counts[key] !== undefined) return counts[key];
    }
    return 0;
  }

  function dominantPosition(counts){
    let maxKey = 'غير محدد';
    let maxValue = 0;
    Object.keys(counts).forEach(key=>{
      if(counts[key] > maxValue){
        maxValue = counts[key];
        maxKey = key;
      }
    });
    return maxKey;
  }

  function getFamilyRisk(p10Percent, p25Percent){
    if(p10Percent >= 40) return {level:'مرتفع', cls:'high', badge:'risk-high', status:'أقل من السوق'};
    if((p10Percent + p25Percent) >= 50) return {level:'متوسط', cls:'medium', badge:'risk-medium', status:'قريب من الحد الأدنى'};
    return {level:'منخفض', cls:'low', badge:'risk-low', status:'متوازن'};
  }

// ===== ADAPTED: return values instead of filling the page =====

function getPositionDistribution(counts) {
  return [
    getPositionCount(counts, ['P10','10th','10']),
    getPositionCount(counts, ['P25','25th','25']),
    getPositionCount(counts, ['P50','50th','50']),
    getPositionCount(counts, ['P75','75th','75']),
    getPositionCount(counts, ['P90','90th','90'])
  ];
}

function getFamilyAnalysis(data) {
  const families = [...new Set(data.map(r=>norm(r['Job Family'])).filter(Boolean))].sort();
  return families.map(family=>{
    const rows = data.filter(r=>norm(r['Job Family']) === family);
    const total = rows.length;
    const counts = {};
    rows.forEach(r=>{
      const p = norm(r['Current Positioning']) || 'غير محدد';
      counts[p] = (counts[p] || 0) + 1;
    });
    const p10 = getPositionCount(counts, ['P10','10th','10']);
    const p25 = getPositionCount(counts, ['P25','25th','25']);
    const p10Percent = total ? Math.round((p10 / total) * 100) : 0;
    const p25Percent = total ? Math.round((p25 / total) * 100) : 0;
    return { family, total, dominant: dominantPosition(counts), p10Percent, p25Percent, risk: getFamilyRisk(p10Percent, p25Percent) };
  });
}

  function getInsights(data){
    const total = data.length;
    const p10 = data.filter(r =>
  ['P10','10th','10'].includes(norm(r['Current Positioning']))
).length;

const belowMarket = data.filter(r =>
  toNumber(r['Current Salary']) < toNumber(r['P50'])
).length;

const belowMarketPercent =
  total ? Math.round((belowMarket / total) * 100) : 0;

    
    const p10Percent =
  total ? Math.round((p10 / total) * 100) : 0;


    const families = {};

    data.forEach(r => {
      const family = norm(r['Job Family']) || 'غير محدد';

      if (!families[family]) families[family] = { total: 0, p10: 0, p25: 0 };

      families[family].total++;
      const pos = norm(r['Current Positioning']);

      if (['P10','10th','10'].includes(pos)) families[family].p10++;
      if (['P25','25th','25'].includes(pos)) families[family].p25++;
    });

    let highestRiskFamilies = [];
let highestRiskPercent = -1;

Object.keys(families).forEach(family => {
  const item = families[family];
  const riskPercent = item.total
  ? Number((((item.p10 + item.p25) / item.total) * 100).toFixed(2))
  : 0;

  if (riskPercent > highestRiskPercent) {
    highestRiskPercent = riskPercent;
    highestRiskFamilies = [family];
  } else if (Math.abs(riskPercent - highestRiskPercent) < 0.01) {
  highestRiskFamilies.push(family);
}
});


    const competitiveness = 100 - belowMarketPercent;

    let riskText = '';
    if(competitiveness >= 75) riskText = 'تنافسية سوقية مرتفعة';
    else if(competitiveness >= 50) riskText = 'تنافسية سوقية متوسطة';
    else riskText = 'تنافسية سوقية منخفضة';

    return { belowMarketPercent, p10, p10Percent, highestRiskFamilies, competitiveness, riskText };
  }

return { summarize, getPositionDistribution, getFamilyAnalysis, getInsights };
});
