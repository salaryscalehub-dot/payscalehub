// Salary scale building and financial impact.
// Moved unchanged from tools/salary-scale (SalaryScale.html). Behaviours M1-M10 in docs/supabase-plan.md section 7 are kept on purpose.
// Functions marked VERBATIM must stay identical to the original: platform/tests/salary-scale/core.test.cjs compares their source.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SSCore = root.SSCore || {}).scale = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// ===== VERBATIM =====

function formatNumber(value) {
  return Math.round(value).toLocaleString('en-US');
}

function buildProgressiveSteps(med, spreadPercent, stepCount) {
  const spread = spreadPercent / 100;
  const min = med * (1 - spread);
  const max = med * (1 + spread);

  const middleIndex = Math.ceil(stepCount / 2);
  const lowerSteps = middleIndex - 1;
  const upperSteps = stepCount - middleIndex;

  const values = [];

  for (let i = 0; i < stepCount; i++) {
    if (i < middleIndex - 1) {
      const ratio = i / lowerSteps;
      values.push(min + (med - min) * Math.pow(ratio, 1.15));
    } else if (i === middleIndex - 1) {
      values.push(med);
    } else {
      const ratio = (i - (middleIndex - 1)) / upperSteps;
      values.push(med + (max - med) * Math.pow(ratio, 1.15));
    }
  }

  values[0] = min;
  values[middleIndex - 1] = med;
  values[stepCount - 1] = max;

  return values;
}

function percentileToScore(percentile) {

  const map = {
    P10: 10,
    P25: 25,
    P50: 50,
    P75: 75,
    P90: 90
  };

  return map[percentile] || 50;

}

function scoreToPercentile(score) {

  const percentiles = [
    { name:'P10', value:10 },
    { name:'P25', value:25 },
    { name:'P50', value:50 },
    { name:'P75', value:75 },
    { name:'P90', value:90 }
  ];

  let closest =
    percentiles[0];

  percentiles.forEach(function(item){

    const currentDiff =
      Math.abs(score - item.value);

    const closestDiff =
      Math.abs(score - closest.value);

    if (
      currentDiff < closestDiff ||
      (
        currentDiff === closestDiff &&
        item.value > closest.value
      )
    ) {
      closest = item;
    }

  });

  return closest.name;

}

function getGradeMarketAverage(rows, gradeName) {

  const gradeRows =
    rows.filter(function(item) {
      return item.grade === gradeName;
    });

  if (gradeRows.length === 0) {
    return null;
  }

  const totals = {
    P10: 0,
    P25: 0,
    P50: 0,
    P75: 0,
    P90: 0
  };

  gradeRows.forEach(function(row) {
    ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(function(p) {
      totals[p] += row.market[p];
    });
  });

  const averages = {};

  ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(function(p) {
    averages[p] = totals[p] / gradeRows.length;
  });

  return averages;

}

function findLowerExistingGrade(rows, gradeNum) {

  const lowerGrades =
    rows
      .map(function(item) {
        return Number(String(item.grade).replace('G', ''));
      })
      .filter(function(value) {
        return !isNaN(value) && value < gradeNum;
      })
      .sort(function(a, b) {
        return b - a;
      });

  if (lowerGrades.length === 0) {
    return null;
  }

  return 'G' + lowerGrades[0];

}

function findUpperExistingGrade(rows, gradeNum) {

  const upperGrades =
    rows
      .map(function(item) {
        return Number(String(item.grade).replace('G', ''));
      })
      .filter(function(value) {
        return !isNaN(value) && value > gradeNum;
      })
      .sort(function(a, b) {
        return a - b;
      });

  if (upperGrades.length === 0) {
    return null;
  }

  return 'G' + upperGrades[0];

}

function calculateProgressionPercentage(
  lowerValue,
  upperValue
) {

  if (!lowerValue || !upperValue) {
    return null;
  }

  return (
    (upperValue - lowerValue) / lowerValue
  );

}

function normalizeScaleName(scaleName) {

  const map = {
    saudi: 'Saudi',
    arab: 'Arab',
    eastern: 'Eastern',
    western: 'Western'
  };

  return map[scaleName] || scaleName;

}

function normalizeGrade(value) {

  const num =
    String(value || '')
      .trim()
      .toUpperCase()
      .replace('GRADE', '')
      .replace('G', '')
      .replace(/[^0-9]/g, '');

  return num ? 'G' + num : '';

}

function cleanSalaryNumber(value) {

  if(value === null || value === undefined || value === '') {
    return 0;
  }

  return Number(
    String(value)
      .replace(/,/g, '')
      .replace(/٬/g, '')
      .replace(/ريال/g, '')
      .replace(/[^\d.-]/g, '')
      .trim()
  ) || 0;

}

// One open scale page. It keeps the page's order of events, so M2 stays: changing the spread or the number of steps
// rebuilds the scales but leaves "impact" as it was until a positioning changes.
// scaleData: result of server.getSalaryScaleData; employees: server.getBenchmarkData(...).data
function createScaleSession(scaleData, employees) {

let employeesData = employees || [];
let salaryScaleMinMaxMap = {};
let sampleSaudiGrades = scaleData.Saudi || [];
let sampleArabGrades = scaleData.Arab || [];
let sampleEasternGrades = scaleData.Eastern || [];
let sampleWesternGrades = scaleData.Western || [];

// Raw input values, as typed on the page.
const settings = { spreadPercent: '20', stepCount: '5' };
const positioning = {};   // family -> selected percentile
let families = [];        // [{ family, dominant, employeeCount }] in table order
let scales = {};          // saudi/arab/eastern/western -> [{ grade, source, steps }]
let impact = null;

// ===== VERBATIM =====

function getGlobalGradeRange() {

  const allData = [
    ...(sampleSaudiGrades || []),
    ...(sampleArabGrades || []),
    ...(sampleEasternGrades || []),
    ...(sampleWesternGrades || [])
  ];

  const gradeNumbers = allData
    .map(function(item) {
      return Number(String(item.grade).replace('G', ''));
    })
    .filter(function(value) {
      return !isNaN(value);
    });

  return {
    max: Math.max(...gradeNumbers),
    min: Math.min(...gradeNumbers)
  };

}

function getAllFamilies() {

  const allData = [
    ...(sampleSaudiGrades || []),
    ...(sampleArabGrades || []),
    ...(sampleEasternGrades || []),
    ...(sampleWesternGrades || [])
  ];

  const familyMap = {};

  allData.forEach(function(item) {
    if (item.family) {
      familyMap[item.family] = true;
    }
  });

  return Object.keys(familyMap).sort();

}

function getAllScaleDataByNationality() {

  return {
    saudi: sampleSaudiGrades || [],
    arab: sampleArabGrades || [],
    eastern: sampleEasternGrades || [],
    western: sampleWesternGrades || []
  };

}

function getAverageProgressionBetweenGrades(
  currentNationality,
  lowerGrade,
  upperGrade,
  percentile
) {

  const allScales =
    getAllScaleDataByNationality();

  const progressionList = [];

  Object.keys(allScales).forEach(function(nationality) {

    if (nationality === currentNationality) {
      return;
    }

    const rows =
      allScales[nationality];

    const lowerMarket =
      getGradeMarketAverage(rows, lowerGrade);

    const upperMarket =
      getGradeMarketAverage(rows, upperGrade);

    if (!lowerMarket || !upperMarket) {
      return;
    }

    const lowerValue =
      lowerMarket[percentile];

    const upperValue =
      upperMarket[percentile];

    const progression =
      calculateProgressionPercentage(
        lowerValue,
        upperValue
      );

    if (progression !== null) {
      progressionList.push(progression);
    }

  });

  if (progressionList.length === 0) {
    return null;
  }

  const total =
    progressionList.reduce(function(sum, value) {
      return sum + value;
    }, 0);

  return total / progressionList.length;

}

function getFallbackAverageAdjacentProgression(
  currentNationality,
  percentile
) {

  const allScales =
    getAllScaleDataByNationality();

  const progressionList = [];

  Object.keys(allScales).forEach(function(nationality) {

    if (nationality === currentNationality) {
      return;
    }

    const rows =
      allScales[nationality] || [];

    const gradeNumbers =
      Array.from(
        new Set(
          rows
            .map(function(item) {
              return Number(
                String(item.grade || '')
                  .replace('G', '')
              );
            })
            .filter(function(value) {
              return !isNaN(value);
            })
        )
      )
      .sort(function(a, b) {
        return a - b;
      });


    for (
      let i = 0;
      i < gradeNumbers.length - 1;
      i++
    ) {

      const lowerNum =
        gradeNumbers[i];

      const upperNum =
        gradeNumbers[i + 1];


      /* نستخدم فقط الجريدات المتجاورة فعلياً */
      if (
        upperNum - lowerNum !== 1
      ) {
        continue;
      }


      const lowerMarket =
        getGradeMarketAverage(
          rows,
          'G' + lowerNum
        );

      const upperMarket =
        getGradeMarketAverage(
          rows,
          'G' + upperNum
        );


      if (
        !lowerMarket ||
        !upperMarket
      ) {
        continue;
      }


      const lowerValue =
        Number(
          lowerMarket[percentile]
        );

      const upperValue =
        Number(
          upperMarket[percentile]
        );


      if (
        !isFinite(lowerValue) ||
        !isFinite(upperValue) ||
        lowerValue <= 0 ||
        upperValue <= 0
      ) {
        continue;
      }


      const progression =
        calculateProgressionPercentage(
          lowerValue,
          upperValue
        );


      if (
        progression !== null &&
        isFinite(progression) &&
        progression > 0
      ) {

        progressionList.push(
          progression
        );

      }

    }

  });


  if (
    progressionList.length === 0
  ) {
    return null;
  }


  return (
    progressionList.reduce(
      function(sum, value) {
        return sum + value;
      },
      0
    )
    /
    progressionList.length
  );

}

function estimateMissingPercentileForActualGrade(
  currentNationality,
  targetPercentile,
  currentMarket
) {

  const percentileScores = {
    P10: 10,
    P25: 25,
    P50: 50,
    P75: 75,
    P90: 90
  };

  const allScales =
    getAllScaleDataByNationality();

  /*
    نبحث أولاً عن أقرب Percentile موجود فعلياً
    داخل نفس الجريد.
  */
  const availableAnchors =
    ['P10', 'P25', 'P50', 'P75', 'P90']

      .filter(function(p) {

        return (
          p !== targetPercentile &&
          Number(currentMarket[p]) > 0
        );

      })

      .sort(function(a, b) {

        return (
          Math.abs(
            percentileScores[a] -
            percentileScores[targetPercentile]
          )
          -
          Math.abs(
            percentileScores[b] -
            percentileScores[targetPercentile]
          )
        );

      });


  for (
    let a = 0;
    a < availableAnchors.length;
    a++
  ) {

    const anchorPercentile =
      availableAnchors[a];

    const anchorValue =
      Number(
        currentMarket[anchorPercentile]
      );

    const ratios = [];


    /*
      نستخدم الجنسيات الأخرى فقط،
      ونحسب العلاقة المعتادة بين
      الـPercentile الموجود والـPercentile المطلوب.
    */
    Object.keys(allScales)
      .forEach(function(nationality) {

        if (
          nationality === currentNationality
        ) {
          return;
        }

        const rows =
          allScales[nationality] || [];

        const gradeNames =
          Array.from(
            new Set(
              rows
                .map(function(item) {
                  return item.grade;
                })
                .filter(Boolean)
            )
          );


        gradeNames.forEach(
          function(gradeName) {

            const market =
              getGradeMarketAverage(
                rows,
                gradeName
              );

            if (!market) {
              return;
            }

            const targetValue =
              Number(
                market[targetPercentile]
              );

            const comparisonAnchorValue =
              Number(
                market[anchorPercentile]
              );


            if (
              !isFinite(targetValue) ||
              !isFinite(comparisonAnchorValue) ||
              targetValue <= 0 ||
              comparisonAnchorValue <= 0
            ) {
              return;
            }


            ratios.push(
              targetValue /
              comparisonAnchorValue
            );

          }
        );

      });


    if (ratios.length > 0) {

      const averageRatio =
        ratios.reduce(
          function(sum, value) {
            return sum + value;
          },
          0
        )
        /
        ratios.length;


      return Math.round(
        anchorValue *
        averageRatio
      );

    }

  }


  return null;

}

function getAffectedEmployeesForExport() {

  const affectedRows = [];

  employeesData.forEach(function(emp) {

    const nationality =
      String(emp['Nationality'] || '').trim();

    const grade =
      normalizeGrade(emp['Grade']);

    const currentSalary =
      cleanSalaryNumber(emp['Current Salary']);

    const scale =
      salaryScaleMinMaxMap[nationality + '||' + grade];

    if (!scale) return;

    let impactType = '';
    let impactAmount = 0;

    if (currentSalary < scale.min) {

      impactType = 'Below Min';
      impactAmount = scale.min - currentSalary;

    } else if (currentSalary > scale.max) {

      impactType = 'Above Max';
      impactAmount = currentSalary - scale.max;

    } else {

      return;

    }

    affectedRows.push([
      emp['Employee ID'] || '',
      emp['Employee Name'] || '',
      emp['Job Title'] || '',
      nationality,
      emp['Job Family'] || '',
      grade,
      currentSalary,
      Math.round(scale.min),
      Math.round(scale.max),
      impactType,
      Math.round(impactAmount)
    ]);

  });

  return affectedRows;

}

// ===== ADAPTED: reads settings instead of page inputs, returns values instead of HTML =====

function getSelectedPercentile(familyName) {
  return positioning[familyName] || 'P50';
}

function buildScale(scaleName, gradesData) {

  const spreadPercent =
    Number(settings.spreadPercent) || 20;

  const stepCount =
    Number(settings.stepCount) || 5;

  const rows = [];

  const gradeCorrectionPercent = 0.03;
  const groupedGrades = {};

gradesData.forEach(function(item) {

  if (!groupedGrades[item.grade]) {

    groupedGrades[item.grade] = {
      rows: [],
      percentileScores: []
    };

  }

  groupedGrades[item.grade].rows.push(item);

  const selectedPercentile =
    getSelectedPercentile(item.family);

  groupedGrades[item.grade]
    .percentileScores
    .push(
      percentileToScore(selectedPercentile)
    );

});

const globalRange =
  getGlobalGradeRange();

let previousLowerGradeMed = null;

for (
  let g = globalRange.min;
  g <= globalRange.max;
  g++
) {

  const gradeName = 'G' + g;

  const group =
    groupedGrades[gradeName];

  if (!group) {

  const currentGradeNum =
    Number(gradeName.replace('G', ''));

  const lowerGrade =
    findLowerExistingGrade(
      gradesData,
      currentGradeNum
    );

  let projectedMed = '-';

if (lowerGrade) {

  const lowerMarket =
    getGradeMarketAverage(
      gradesData,
      lowerGrade
    );

  const progression =
    getAverageProgressionBetweenGrades(
      scaleName,
      lowerGrade,
      gradeName,
      'P50'
    );

  if (
    lowerMarket &&
    progression !== null
  ) {

    projectedMed =
      Math.round(
        lowerMarket.P50 *
        (1 + progression)
      );

  }

}

if (projectedMed === '-') {

  const upperGrade =
    findUpperExistingGrade(
      gradesData,
      currentGradeNum
    );

  if (upperGrade) {

    const upperMarket =
      getGradeMarketAverage(
        gradesData,
        upperGrade
      );

    const reverseProgression =
      getAverageProgressionBetweenGrades(
        scaleName,
        gradeName,
        upperGrade,
        'P50'
      );

    if (
      upperMarket &&
      reverseProgression !== null
    ) {

      projectedMed =
        Math.round(
          upperMarket.P50 /
          (1 + reverseProgression)
        );

    }

  }

}

/* =========================================================
   FALLBACK
   يستخدم فقط إذا فشلت طريقة التقدير الحالية بالكامل
========================================================= */

if (projectedMed === '-') {

  const fallbackProgression =
    getFallbackAverageAdjacentProgression(
      scaleName,
      'P50'
    );

  if (fallbackProgression !== null) {

    /* المحاولة من أقرب جريد موجود أدنى */
    if (lowerGrade) {

      const lowerMarket =
        getGradeMarketAverage(
          gradesData,
          lowerGrade
        );

      const lowerGradeNum =
        Number(
          String(lowerGrade)
            .replace('G', '')
        );

      const gradeDistance =
        currentGradeNum - lowerGradeNum;

      if (
        lowerMarket &&
        Number(lowerMarket.P50) > 0 &&
        gradeDistance > 0
      ) {

        projectedMed =
          Math.round(
            Number(lowerMarket.P50) *
            Math.pow(
              1 + fallbackProgression,
              gradeDistance
            )
          );

      }

    }

    /* إذا لم ينجح من الأسفل نستخدم أقرب جريد أعلى */
    if (projectedMed === '-') {

      const upperGrade =
        findUpperExistingGrade(
          gradesData,
          currentGradeNum
        );

      if (upperGrade) {

        const upperMarket =
          getGradeMarketAverage(
            gradesData,
            upperGrade
          );

        const upperGradeNum =
          Number(
            String(upperGrade)
              .replace('G', '')
          );

        const gradeDistance =
          upperGradeNum - currentGradeNum;

        if (
          upperMarket &&
          Number(upperMarket.P50) > 0 &&
          gradeDistance > 0
        ) {

          projectedMed =
            Math.round(
              Number(upperMarket.P50) /
              Math.pow(
                1 + fallbackProgression,
                gradeDistance
              )
            );

        }

      }

    }

  }

}

  if (projectedMed === '-') {

  rows.push({ grade: gradeName, source: 'projected', steps: null });

} else {

  projectedMed = Number(projectedMed);

  if (
    previousLowerGradeMed !== null &&
    projectedMed <= previousLowerGradeMed
  ) {
    projectedMed =
      previousLowerGradeMed * (1 + gradeCorrectionPercent);
  }

  previousLowerGradeMed = projectedMed;

  const projectedSteps =
    buildProgressiveSteps(
      projectedMed,
      spreadPercent,
      stepCount
    );

  rows.push({ grade: gradeName, source: 'projected', steps: projectedSteps });

salaryScaleMinMaxMap[
  normalizeScaleName(scaleName) + '||' + gradeName
] = {
  min: projectedSteps[0],
  max: projectedSteps[projectedSteps.length - 1]
};

}

  continue;

}

    

        const averageScore =
      group.percentileScores.reduce(function(sum, value) {
        return sum + value;
      }, 0) / group.percentileScores.length;

    const finalPercentile =
      scoreToPercentile(averageScore);

    const marketTotals = {
      P10: 0,
      P25: 0,
      P50: 0,
      P75: 0,
      P90: 0
    };

    group.rows.forEach(function(row) {
      ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(function(p) {
        marketTotals[p] += row.market[p];
      });
    });

    const marketAverage = {};

    ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(function(p) {
      marketAverage[p] =
        marketTotals[p] / group.rows.length;
    });

    let medValue =
  Number(
    marketAverage[finalPercentile]
  );


/*
  إذا الـPercentile المطلوب موجود فعلياً
  نستخدمه كما هو.

  إذا كان فارغاً أو صفراً فقط،
  نقدّر قيمته دون تعديل البيانات السوقية الأصلية.
*/
if (
  !isFinite(medValue) ||
  medValue <= 0
) {

  const estimatedValue =
    estimateMissingPercentileForActualGrade(
      scaleName,
      finalPercentile,
      marketAverage
    );


  if (
    estimatedValue !== null
  ) {

    medValue =
      estimatedValue;

  }

}

if (
  previousLowerGradeMed !== null &&
  medValue <= previousLowerGradeMed
) {
  medValue =
    previousLowerGradeMed * (1 + gradeCorrectionPercent);
}

previousLowerGradeMed = medValue;

const steps =
  buildProgressiveSteps(
    medValue,
    spreadPercent,
    stepCount
  );

    const isActual =
  group.rows.length > 0;



rows.push({ grade: gradeName, source: isActual ? 'actual' : 'projected', steps: steps });

salaryScaleMinMaxMap[
  normalizeScaleName(scaleName) + '||' + gradeName
] = {
  min: steps[0],
  max: steps[steps.length - 1]
};

  }

  scales[scaleName] = rows;

}

function buildAllScales() {

  salaryScaleMinMaxMap = {};

  buildScale('saudi', sampleSaudiGrades);
  buildScale('arab', sampleArabGrades);
  buildScale('eastern', sampleEasternGrades);
  buildScale('western', sampleWesternGrades);


}

// Dominant positioning and head count per family (from buildPositioningTable). The first one seen wins a tie (M3).
function buildPositioningTable() {

  families = getAllFamilies().map(function(family) {

    const familyEmployees = employeesData.filter(function(emp) {
      return String(emp['Job Family'] || '').trim() === family;
    });

    let dominantPosition = 'P50';
    let maxCount = 0;
    const positioningCounts = {};

    familyEmployees.forEach(function(emp) {
      const pos = String(emp['Current Positioning'] || '').trim();
      if (!pos) return;
      positioningCounts[pos] = (positioningCounts[pos] || 0) + 1;
    });

    Object.keys(positioningCounts).forEach(function(pos) {
      if (positioningCounts[pos] > maxCount) {
        maxCount = positioningCounts[pos];
        dominantPosition = pos;
      }
    });

    positioning[family] = dominantPosition;
    return { family: family, dominant: dominantPosition, employeeCount: familyEmployees.length };

  });

}

function updateFamilyImpactRow(family) {

  const familyEmployees =
    employeesData.filter(function(emp){

      return (
        String(emp['Job Family'] || '').trim() ===
        family
      );

    });

  let belowMinCount = 0;
  let belowMinImpact = 0;
  let aboveMaxCount = 0;
  let aboveMaxAmount = 0;

  familyEmployees.forEach(function(emp){

    const nationality =
      String(emp['Nationality'] || '').trim();

    const grade =
      normalizeGrade(emp['Grade']);

    const currentSalary =
      cleanSalaryNumber(emp['Current Salary']);

    const scale =
      salaryScaleMinMaxMap[nationality + '||' + grade];

    if(!scale) return;

    if(currentSalary < scale.min){

      belowMinCount++;

      belowMinImpact +=
        (scale.min - currentSalary);

    }

    if(currentSalary > scale.max){

      aboveMaxCount++;

      aboveMaxAmount +=
        (currentSalary - scale.max);

    }

  });

  return {
    belowMinCount: belowMinCount,
    belowMinImpact: belowMinImpact,
    aboveMaxCount: aboveMaxCount,
    aboveMaxAmount: aboveMaxAmount
  };

}

// Money totals below the minimum add up the rounded family figures (M7); above the maximum is rounded once at the end.
function updateAllFamilyImpactRows() {

  const result = { byFamily: {}, belowMinCount: 0, belowMinImpact: 0, aboveMaxCount: 0, aboveMaxAmount: 0 };

  families.forEach(function(item) {
    const r = updateFamilyImpactRow(item.family);
    result.byFamily[item.family] = {
      belowMinCount: r.belowMinCount, belowMinImpact: Math.round(r.belowMinImpact),
      aboveMaxCount: r.aboveMaxCount, aboveMaxAmount: Math.round(r.aboveMaxAmount)
    };
    result.belowMinCount += r.belowMinCount;
    result.belowMinImpact += Math.round(r.belowMinImpact);
    result.aboveMaxCount += r.aboveMaxCount;
    result.aboveMaxAmount += r.aboveMaxAmount;
  });

  result.aboveMaxAmount = Math.round(result.aboveMaxAmount);
  impact = result;

}

buildPositioningTable();
buildAllScales();
updateAllFamilyImpactRows();

return {
  setSpreadPercent: function(value) { settings.spreadPercent = value; buildAllScales(); },
  setStepCount: function(value) { settings.stepCount = value; buildAllScales(); },
  setPositioning: function(family, percentile) {
    positioning[family] = percentile;
    buildAllScales();
    updateAllFamilyImpactRows();
  },
  updateImpact: updateAllFamilyImpactRows,   // the page calls it after a spread or step change (SAL-014)
  getSettings: function() { return Object.assign({}, settings); },
  getPositioning: function() { return Object.assign({}, positioning); },
  getFamilies: function() { return families; },
  getScales: function() { return scales; },
  getImpact: function() { return impact; },
  getAffectedEmployeesForExport: getAffectedEmployeesForExport
};

}

return { createScaleSession, formatNumber, normalizeGrade, cleanSalaryNumber };
});
