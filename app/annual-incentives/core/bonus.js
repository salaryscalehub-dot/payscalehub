// Annual bonus calculations. Moved from tools/annual-incentives/Code.js; behaviours are listed in docs/tools/annual-incentives.md and kept on purpose.
// Functions under VERBATIM must stay identical to the original: platform/tests/annual-incentives/core.test.cjs compares their source,
// except for the owner's decisions listed in platform/tests/annual-incentives/original.cjs.
// study = { studyId, studyName, studyType, periodStart, periodEnd, createdAt,
//   entitlement: { classificationMode: 'grade'|'category', rows: [{ name, from, to, rate }] } | null,
//   corporate: { enabled, performanceLevel, factor } | null, individual: [{ id, goals, factor, rating }],
//   limits: { service, maximumBonus, minimumBonus } | null,
//   employees: [{ employeeId, employeeName, groupCode, basicSalary, joiningDate, individualPerformanceId }],
//   budget: { mode, amount, totalBefore, correctionFactor, totalAfter, savedAt } | null, results: [{ employeeId, bonusBefore, bonusAfter }] }
// Dates are 'YYYY-MM-DD' text. Amounts are never rounded here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.INCCore = root.INCCore || {}).bonus = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// ===== VERBATIM =====

function budgetAddMonths_(date, months) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const first = new Date(Date.UTC(year, month + months, 1));
  const lastDay = new Date(Date.UTC(
    first.getUTCFullYear(),
    first.getUTCMonth() + 1,
    0
  )).getUTCDate();

  return new Date(Date.UTC(
    first.getUTCFullYear(),
    first.getUTCMonth(),
    Math.min(day, lastDay)
  ));
}

function budgetEligibility_(joiningValue, period, service) {
  const DAY = 24 * 60 * 60 * 1000;

  const start = budgetParseDate_(period.startDate);
  const end = budgetParseDate_(period.endDate);
  const joining = budgetParseDate_(joiningValue);

  if (end < start) {
    throw new Error('فترة استحقاق الدراسة غير صحيحة.');
  }

  if (!service || typeof service.enabled !== 'boolean') {
    throw new Error('يرجى استكمال إعدادات مدة الخدمة أولاً.');
  }

  if (joining > end) {
    return { eligible: false, fraction: 0 };
  }

  if (service.enabled === true) {
    const minimum = Number(service.minimumValue);

    if (!Number.isInteger(minimum) || minimum < 0) {
      throw new Error('الحد الأدنى لمدة الخدمة غير صحيح.');
    }

    let qualificationDate;

    if (service.minimumUnit === 'DAYS') {
      qualificationDate = new Date(joining.getTime() + minimum * DAY);
    } else if (service.minimumUnit === 'MONTHS') {
      qualificationDate = budgetAddMonths_(joining, minimum);
    } else {
      throw new Error('وحدة مدة الخدمة غير صحيحة.');
    }

    if (qualificationDate.getTime() - DAY > end.getTime()) {
      return { eligible: false, fraction: 0 };
    }
  }

  const effectiveStart = joining > start ? joining : start;

  const totalDays = (end.getTime() - start.getTime()) / DAY + 1;
  const workedDays = (end.getTime() - effectiveStart.getTime()) / DAY + 1;

  return {
    eligible: true,
    fraction: workedDays / totalDays
  };
}

function budgetLimitValue_(settings, salary, label) {
  if (!settings || settings.enabled !== true) return null;

  let value;

  if (settings.method === 'SALARY_MULTIPLE') {
    value = salary * Number(settings.salaryMultiple);
  } else if (settings.method === 'FIXED_AMOUNT') {
    value = Number(settings.fixedAmount);
  } else {
    throw new Error('طريقة احتساب ' + label + ' غير صحيحة.');
  }

  if (!Number.isFinite(value) || value < 0) {
    throw new Error('قيمة ' + label + ' غير صحيحة.');
  }

  return value;
}

// ===== ADAPTED: sheet reads and writes are replaced by the study object =====

function budgetParseDate_(value) {
  const text = String(value || '').trim();
  let year, month, day;
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

    if (!match) {
      throw new Error('صيغة التاريخ غير صحيحة: ' + text);
    }

    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  }

  const result = new Date(Date.UTC(year, month - 1, day));

  if (
    result.getUTCFullYear() !== year ||
    result.getUTCMonth() !== month - 1 ||
    result.getUTCDate() !== day
  ) {
    throw new Error('التاريخ غير صالح: ' + text);
  }

  return result;
}

function getCorporatePerformanceSettings(study) {
  const saved = study.corporate;
  // nothing saved yet: the screen starts from these values
  if (!saved) return { exists: false, enabled: true, performanceLevel: 'TARGET_ACHIEVED', factor: 1.00 };
  return { exists: true, enabled: saved.enabled === true, performanceLevel: String(saved.performanceLevel || '').trim(), factor: Number(saved.factor) };
}

function getReviewFactorsData(study) {

  const result = {
    success: true,
    studyId: study.studyId,
    targetBonus: null,
    corporatePerformance: null,
    individualPerformance: null,
    eligibilityLimits: null
  };


  /* 1. نسبة الاستحقاق */

  if (study.entitlement) {

    const savedRows = study.entitlement.rows.map(function(row) {
      return [study.studyId, study.entitlement.classificationMode, row.name, row.from, row.to, row.rate];
    });

    if (savedRows.length) {

      const mode = String(savedRows[0][1]).trim();

      result.targetBonus = {

        classificationMode:
          mode === 'category' ? 'CATEGORIES' : 'GRADES',

        rows: savedRows.map(function(row, index) {

          const groupName = String(row[2] || '').trim();
          const gradeFrom = String(row[3] || '').trim();
          const gradeTo = String(row[4] || '').trim();

          const isCategory = mode === 'category';

          // A saved code wins: it does not change when a row above it is deleted. Not in the original.
          const generatedId = study.entitlement.rows[index].code ? study.entitlement.rows[index].code : isCategory
            ? 'C' + (index + 1)
            : 'G' + String(index + 1).padStart(2, '0');

          const groupLabel = isCategory
            ? groupName
            : (
                gradeFrom && gradeTo
                  ? gradeFrom + ' – ' + gradeTo
                  : groupName
              );

          return {
            id: generatedId,
            groupName: groupName,
            groupLabel: groupLabel,
            entitlementRate: Number(row[5])
          };

        })
      };

    }

  }


  /* 2. معامل الأداء المؤسسي */

  const corporate = getCorporatePerformanceSettings(study);

  if (corporate && corporate.exists === true) {

    const level = String(
      corporate.performanceLevel || ''
    ).trim();

    const levelNames = {
      ABOVE_TARGET: 'تجاوز المستهدف',
      TARGET_EXCEEDED: 'تجاوز المستهدف',
      TARGET_ACHIEVED: 'حقق المستهدف',
      CLOSE_TO_TARGET: 'قريب من المستهدف',
      TARGET_NOT_ACHIEVED: 'لم يحقق المستهدف',
      NOT_ACHIEVED: 'لم يحقق المستهدف'
    };

    const enabled = corporate.enabled === true;

    result.corporatePerformance = {
      enabled: enabled,

      selectedId: enabled ? level : '',

      rows: [{
        id: enabled ? level : 'DISABLED',
        label: enabled
          ? (levelNames[level] || level)
          : 'العامل غير مفعّل',
        factor: enabled ? Number(corporate.factor) : 1
      }]
    };

  }


  /* 3. معامل الأداء الفردي */

  const individualRows = study.individual;

  if (individualRows && individualRows.length) {

    result.individualPerformance = {

      rows: individualRows.map(function(row) {

        return {
          id: row.id,
          goalsKPIs: row.goals,
          factor: Number(row.factor),
          performanceRating: row.rating
        };

      })

    };

  }


  /* 4. مدة الخدمة وحدود البونص */

  const eligibility = study.limits;

  if (eligibility) {

    result.eligibilityLimits = {

      service: eligibility.service,

      maximumBonus: eligibility.maximumBonus,

      minimumBonus: eligibility.minimumBonus

    };

  }

  return result;

}

function getEmployeesPageData(study) {

  const review = getReviewFactorsData(study);

  if (!review || review.success !== true) {
    throw new Error('تعذر قراءة إعدادات الدراسة.');
  }

  const target = review.targetBonus;
  const individual = review.individualPerformance;
  const corporate = review.corporatePerformance;

  if (!target || !Array.isArray(target.rows) || !target.rows.length) {
    throw new Error('يجب استكمال إعدادات نسبة الاستحقاق أولاً.');
  }

  if (
    !individual ||
    !Array.isArray(individual.rows) ||
    !individual.rows.length
  ) {
    throw new Error('يجب استكمال إعدادات الأداء الفردي أولاً.');
  }

  // أكواد الدرجات أو الفئات المعتمدة.
  const groups = target.rows.map(function(row) {
    return {
      code: String(row.id || '').trim(),
      label: String(row.groupLabel || row.groupName || '').trim(),
      entitlementRate: Number(row.entitlementRate)
    };
  });

  // معرفات الأداء الفردي المعتمدة.
  const individualPerformance = individual.rows.map(function(row) {
    return {
      id: String(row.id || '').trim(),
      label: String(row.performanceRating || row.goalsKPIs || '').trim(),
      factor: Number(row.factor)
    };
  });

  // عند تعطيل الأداء المؤسسي، يكون المعامل المحايد 1.
  let corporateFactor = 1;

  if (corporate && corporate.enabled === true) {

    const selectedId = String(corporate.selectedId || '');

    const selectedRow = (corporate.rows || []).find(function(row) {
      return String(row.id || '') === selectedId;
    });

    if (!selectedRow) {
      throw new Error('لم يتم العثور على مستوى الأداء المؤسسي المعتمد.');
    }

    corporateFactor = Number(selectedRow.factor);

    if (!Number.isFinite(corporateFactor) || corporateFactor < 0) {
      throw new Error('معامل الأداء المؤسسي غير صحيح.');
    }
  }

  const employees = study.employees.map(function(row) {
    return {
      employeeId: String(row.employeeId ?? '').trim(),
      employeeName: String(row.employeeName ?? '').trim(),
      groupCode: String(row.groupCode ?? '').trim(),
      basicSalary: row.basicSalary === '' ? '' : String(row.basicSalary),
      joiningDate: String(row.joiningDate || '').trim().slice(0, 10),
      individualPerformanceId: String(row.individualPerformanceId ?? '').trim()
    };
  });

  return {
    success: true,
    studyId: study.studyId,

    referenceData: {
  classificationMode: target.classificationMode,
  groups: groups,
  individualPerformance: individualPerformance,
  corporateFactor: corporateFactor,

  // إعدادات مدة الخدمة والأهلية المعتمدة في الدراسة
  eligibilitySettings: review.eligibilityLimits
    ? review.eligibilityLimits.service
    : null,

  // فترة استحقاق الدراسة
  entitlementPeriod: {
      startDate: study.periodStart,
      endDate: study.periodEnd
    }
},

    employees: employees
  };
}

// Checks before saving. today = 'YYYY-MM-DD' in Riyadh. Returns the rows to store.
function prepareEmployees(study, incoming, today) {
  if (!Array.isArray(incoming) || !incoming.length) {
    throw new Error('لا توجد بيانات موظفين للحفظ.');
  }

  if (incoming.length > 10000) {   // 1000 in the original
    throw new Error('الحد الأقصى هو 10,000 موظف لكل دراسة.');
  }

  // التحقق مجدداً من الأكواد المعتمدة، وليس الاعتماد على فحص الواجهة.
  const pageData = getEmployeesPageData(study);

  if (!pageData || pageData.success !== true) {
    throw new Error('تعذر التحقق من إعدادات الدراسة.');
  }

  const ref = pageData.referenceData;

  const validGroups = new Set(
    (ref.groups || []).map(function(item) {
      return String(item.code);
    })
  );

  const validPerformances = new Set(
    (ref.individualPerformance || []).map(function(item) {
      return String(item.id);
    })
  );

  const seenIds = new Set();

  const rowsToSave = incoming.map(function(item, index) {
    const rowNumber = index + 1;

    const employeeId = String(item.employeeId ?? '').trim();
    const employeeName = String(item.employeeName ?? '').trim();
    const groupCode = String(item.groupCode ?? '').trim();
    const salaryText = String(item.basicSalary ?? '').trim();
    const basicSalary = Number(salaryText.replace(/,/g, ''));
    const joiningDate = String(item.joiningDate ?? '').trim();
    const performanceId =
      String(item.individualPerformanceId ?? '').trim();

    if (!employeeId) {
      throw new Error('الرقم الوظيفي مفقود في السجل ' + rowNumber);
    }

    if (seenIds.has(employeeId)) {
      throw new Error('الرقم الوظيفي مكرر: ' + employeeId);
    }

    seenIds.add(employeeId);

    if (!employeeName) {
      throw new Error('اسم الموظف مفقود في السجل ' + rowNumber);
    }

    if (!validGroups.has(groupCode)) {
      throw new Error(
        'الدرجة أو الفئة غير معتمدة للموظف: ' + employeeId
      );
    }

    if (
      salaryText === '' ||
      !Number.isFinite(basicSalary) ||
      basicSalary <= 0
    ) {
      throw new Error(
        'الراتب الأساسي غير صحيح للموظف: ' + employeeId
      );
    }

    // التحقق من التاريخ، بما في ذلك الأيام غير الموجودة مثل 31 فبراير.
    const dateMatch =
      /^(\d{4})-(\d{2})-(\d{2})$/.exec(joiningDate);

    if (!dateMatch) {
      throw new Error(
        'تاريخ الالتحاق غير صحيح للموظف: ' + employeeId
      );
    }

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new Error(
        'تاريخ الالتحاق غير صحيح للموظف: ' + employeeId
      );
    }

    if (joiningDate > today) {
      throw new Error(
        'تاريخ الالتحاق مستقبلي للموظف: ' + employeeId
      );
    }

    if (!validPerformances.has(performanceId)) {
      throw new Error(
        'معرف الأداء الفردي غير معتمد للموظف: ' + employeeId
      );
    }

    return {
      employeeId: employeeId,
      employeeName: employeeName,
      groupCode: groupCode,
      basicSalary: basicSalary,
      joiningDate: joiningDate,
      individualPerformanceId: performanceId
    };
  });

  return rowsToSave;
}

function budgetCalculateStudy_(study) {
  const page = getEmployeesPageData(study);
  const review = getReviewFactorsData(study);

  if (!page || page.success !== true) {
    throw new Error('تعذر قراءة بيانات الموظفين.');
  }

  const ref = page.referenceData || {};
  const source = page.employees || [];

  if (!source.length) {
    throw new Error('لا توجد بيانات موظفين محفوظة لهذه الدراسة.');
  }

  if (source.length > 10000) {
    throw new Error('الحد الأقصى هو 10,000 موظف.');
  }

  const limits = review.eligibilityLimits;

  if (!limits) {
    throw new Error('يرجى استكمال محددات الاستحقاق وحدود البونص.');
  }

  const groups = new Map(
    (ref.groups || []).map(function(item) {
      return [String(item.code), item];
    })
  );

  const performances = new Map(
    (ref.individualPerformance || []).map(function(item) {
      return [String(item.id), item];
    })
  );

  const corporateFactor = Number(ref.corporateFactor);

  if (!Number.isFinite(corporateFactor) || corporateFactor < 0) {
    throw new Error('معامل الأداء المؤسسي غير صحيح.');
  }

  const seenIds = new Set();
  let eligibleEmployees = 0;
  let totalBefore = 0;

  const employees = source.map(function(row, index) {
    const rowNumber = index + 1;
    const employeeId = String(row.employeeId || '').trim();
    const employeeName = String(row.employeeName || '').trim();
    const groupCode = String(row.groupCode || '').trim();
    const performanceId =
      String(row.individualPerformanceId || '').trim();

    const salary = Number(
      String(row.basicSalary || '').replace(/,/g, '')
    );

    if (!employeeId || !employeeName) {
      throw new Error(
        'الرقم الوظيفي أو اسم الموظف غير مكتمل في السجل ' + rowNumber
      );
    }

    if (seenIds.has(employeeId)) {
      throw new Error('الرقم الوظيفي مكرر: ' + employeeId);
    }

    seenIds.add(employeeId);

    if (!Number.isFinite(salary) || salary <= 0) {
      throw new Error('الراتب الأساسي غير صحيح للموظف: ' + employeeId);
    }

    const group = groups.get(groupCode);
    const performance = performances.get(performanceId);

    if (!group) {
      throw new Error(
        'كود الدرجة أو الفئة غير معتمد للموظف: ' + employeeId
      );
    }

    if (!performance) {
      throw new Error(
        'معرف الأداء الفردي غير معتمد للموظف: ' + employeeId
      );
    }

    const rate = Number(group.entitlementRate);
    const individualFactor = Number(performance.factor);

    if (!Number.isFinite(rate) || rate < 0) {
      throw new Error('نسبة الاستحقاق غير صحيحة: ' + groupCode);
    }

    if (!Number.isFinite(individualFactor) || individualFactor < 0) {
      throw new Error('معامل الأداء الفردي غير صحيح: ' + performanceId);
    }

    const eligibility = budgetEligibility_(
      row.joiningDate,
      ref.entitlementPeriod,
      ref.eligibilitySettings
    );

    if (eligibility.eligible) eligibleEmployees++;

    let bonusBefore = 0;

    if (eligibility.eligible) {
      bonusBefore =
        (salary * 12) *
        (rate / 100) *
        corporateFactor *
        individualFactor *
        eligibility.fraction;

      // لا نُحيي الحافز الصفري بتطبيق الحد الأدنى.
      if (bonusBefore > 0) {
        const minimum = budgetLimitValue_(
          limits.minimumBonus,
          salary,
          'الحد الأدنى'
        );

        const maximum = budgetLimitValue_(
          limits.maximumBonus,
          salary,
          'الحد الأعلى'
        );

        if (
          minimum !== null &&
          maximum !== null &&
          minimum > maximum
        ) {
          throw new Error(
            'الحد الأدنى يتجاوز الحد الأعلى للموظف: ' + employeeId
          );
        }

        if (minimum !== null) {
          bonusBefore = Math.max(bonusBefore, minimum * eligibility.fraction);
        }

        if (maximum !== null) {
          bonusBefore = Math.min(bonusBefore, maximum * eligibility.fraction);
        }
      }
    }

    if (!Number.isFinite(bonusBefore) || bonusBefore < 0) {
      throw new Error('تعذر احتساب حافز الموظف: ' + employeeId);
    }

    totalBefore += bonusBefore;

    return {
      employeeId: employeeId,
      employeeName: employeeName,
      basicSalary: salary,
      eligible: eligibility.eligible,
      eligibilityFraction: eligibility.fraction,
      bonusBefore: bonusBefore
    };
  });

  if (!Number.isFinite(totalBefore)) {
    throw new Error('إجمالي الحوافز الناتج غير صالح.');
  }

  return {
    totalEmployees: employees.length,
    eligibleEmployees: eligibleEmployees,
    totalBefore: totalBefore,
    employees: employees
  };
}

// Returns what "save budget" stores: the budget row and one result row per employee.
function prepareBudget(study, payload) {
  const data = payload || {};
  const mode = String(data.budgetMode || '').trim();

  if (!['ALLOCATED', 'NONE'].includes(mode)) {
    throw new Error('يرجى تحديد حالة الموازنة.');
  }

  let budgetAmount = null;

  if (mode === 'ALLOCATED') {
    if (
      data.budgetAmount === null ||
      data.budgetAmount === undefined ||
      String(data.budgetAmount).trim() === ''
    ) {
      throw new Error('يرجى إدخال قيمة الموازنة.');
    }

    budgetAmount = Number(data.budgetAmount);

    if (!Number.isFinite(budgetAmount) || budgetAmount < 0) {
      throw new Error('قيمة الموازنة غير صحيحة.');
    }
  }

    // إعادة الحساب من البيانات المحفوظة، لا من نتائج المتصفح.
    const calculation = budgetCalculateStudy_(study);
    const totalBefore = calculation.totalBefore;

    let correctionFactor = null;
    let totalAfter = totalBefore;

    if (mode === 'ALLOCATED') {
      if (totalBefore === 0) {
        if (budgetAmount > 0) {
          throw new Error(
            'لا يمكن توزيع موازنة موجبة عندما يكون إجمالي الحوافز صفراً.'
          );
        }

        correctionFactor = 1;
        totalAfter = 0;
      } else {
        correctionFactor = budgetAmount / totalBefore;
        totalAfter = budgetAmount;
      }
    }

    return {
      budget: { mode: mode, amount: budgetAmount, totalBefore: totalBefore, correctionFactor: correctionFactor, totalAfter: totalAfter },
      results: bonusResults_(calculation, correctionFactor),
      totalEmployees: calculation.totalEmployees,
      eligibleEmployees: calculation.eligibleEmployees
    };
}

function bonusResults_(calculation, correctionFactor) {

  if (
    !calculation ||
    !Array.isArray(calculation.employees)
  ) {
    throw new Error('نتائج الموظفين غير متوفرة للحفظ.');
  }

  const factor = correctionFactor === null ? 1 : Number(correctionFactor);

  if (!Number.isFinite(factor) || factor < 0) {
    throw new Error('العامل المصحح غير صالح.');
  }

  return calculation.employees.map(function(employee) {

    const employeeId = String(employee.employeeId || '').trim();
    const before = Number(employee.bonusBefore);
    const after = before * factor;

    if (!employeeId) {
      throw new Error('يوجد موظف دون رقم وظيفي.');
    }

    if (
      !Number.isFinite(before) ||
      !Number.isFinite(after) ||
      before < 0 ||
      after < 0
    ) {
      throw new Error(
        'نتيجة الحافز غير صالحة للموظف: ' + employeeId
      );
    }

    return { employeeId: employeeId, bonusBefore: before, bonusAfter: after };
  });

}

function getFinalReportData(study) {
  if (study.studyType !== 'Bonus') {
    throw new Error('التقرير الحالي مخصص لدراسات البونص فقط.');
  }

  // 1. قراءة الموازنة المحفوظة
  const budget = study.budget;

  if (!budget) {
    throw new Error('لم يتم العثور على موازنة محفوظة لهذه الدراسة.');
  }

  const mode = String(budget.mode || '').trim();

  if (!['ALLOCATED', 'NONE'].includes(mode)) {
    throw new Error('حالة الموازنة المحفوظة غير صحيحة.');
  }

  const totalBefore = Number(budget.totalBefore);
  const correctionFactor = mode === 'ALLOCATED'
    ? Number(budget.correctionFactor)
    : null;
  const totalAfter = Number(budget.totalAfter);

  if (
    !Number.isFinite(totalBefore) ||
    !Number.isFinite(totalAfter) ||
    (mode === 'ALLOCATED' &&
      (!Number.isFinite(correctionFactor) || correctionFactor < 0))
  ) {
    throw new Error('إجماليات الموازنة المحفوظة غير صالحة.');
  }

  const savedAt = String(budget.savedAt || '');

  // 2. قراءة مبالغ البونص المحفوظة دون إعادة احتساب
  const resultRows = study.results;

  if (!resultRows.length) {
    throw new Error('لم يتم العثور على نتائج موظفي الدراسة.');
  }

  // 3. قراءة بيانات الموظفين
  const employeeRows = study.employees;

  const employeeMap = new Map();

  employeeRows.forEach(function(row) {
    const employeeId = String(row.employeeId || '').trim();

    if (!employeeId || employeeMap.has(employeeId)) {
      throw new Error('رقم وظيفي مفقود أو مكرر: ' + employeeId);
    }

    const joiningDate = String(row.joiningDate || '').trim().slice(0, 10);

    employeeMap.set(employeeId, {
      employeeName: String(row.employeeName || ''),
      groupCode: String(row.groupCode || '').trim(),
      basicSalary: Number(row.basicSalary),
      joiningDate: joiningDate,
      individualPerformanceId: String(row.individualPerformanceId || '').trim()
    });
  });

  if (resultRows.length !== employeeMap.size) {
    throw new Error(
      'عدد النتائج المحفوظة لا يطابق عدد الموظفين الحالي. ' +
      'يرجى العودة إلى صفحة الموازنة وإعادة الحفظ.'
    );
  }

  // 4. قراءة إعدادات الاستحقاق والأداء للعرض فقط
  const review = getReviewFactorsData(study);
const corporatePerformance = review.corporatePerformance;

if (
  !corporatePerformance ||
  !Array.isArray(corporatePerformance.rows) ||
  !corporatePerformance.rows.length
) {
  throw new Error('إعدادات الأداء المؤسسي غير مكتملة.');
}

const corporateFactor = Number(
  corporatePerformance.rows[0].factor
);

if (!Number.isFinite(corporateFactor)) {
  throw new Error('معامل الأداء المؤسسي غير صالح.');
}
  const groups = new Map(
    (review.targetBonus?.rows || []).map(function(row) {
      return [String(row.id || '').trim(), row];
    })
  );

  const performances = new Map(
    (review.individualPerformance?.rows || []).map(function(row) {
      return [String(row.id || '').trim(), row];
    })
  );

const service = review.eligibilityLimits?.service;
const maximumBonus = review.eligibilityLimits?.maximumBonus;
const minimumBonus = review.eligibilityLimits?.minimumBonus;

  if (!groups.size || !performances.size || !service) {
    throw new Error('إعدادات الاستحقاق أو الأداء أو الأهلية غير مكتملة.');
  }

  const period = {
    startDate: study.periodStart,
    endDate: study.periodEnd
  };

  // 5. ربط البيانات بالنتائج المالية المحفوظة
  const seen = new Set();

  const employees = resultRows.map(function(row) {
    const employeeId = String(row.employeeId || '').trim();
    const employee = employeeMap.get(employeeId);

    if (!employee || seen.has(employeeId)) {
      throw new Error(
        'يوجد اختلاف بين نتائج البونص وبيانات الموظفين: ' + employeeId
      );
    }

    seen.add(employeeId);

    const group = groups.get(employee.groupCode);
    const performance = performances.get(employee.individualPerformanceId);

    if (!group) {
      throw new Error('شريحة استحقاق غير موجودة للموظف: ' + employeeId);
    }

    if (!performance) {
      throw new Error('مستوى أداء فردي غير موجود للموظف: ' + employeeId);
    }

    const bonusBefore = Number(row.bonusBefore);
    const bonusAfter = Number(row.bonusAfter);

    if (
      !Number.isFinite(bonusBefore) ||
      !Number.isFinite(bonusAfter) ||
      bonusBefore < 0 ||
      bonusAfter < 0
    ) {
      throw new Error('نتيجة محفوظة غير صالحة للموظف: ' + employeeId);
    }

    // تحديد معلومات الأهلية للعرض، دون احتساب مبالغ البونص مجدداً.
    const eligibility = budgetEligibility_(
      employee.joiningDate,
      period,
      service
    );

    let minimumBonusAmount = null;
let maximumBonusAmount = null;

if (minimumBonus && minimumBonus.enabled === true) {
  minimumBonusAmount =
    minimumBonus.method === 'SALARY_MULTIPLE'
      ? employee.basicSalary * Number(minimumBonus.salaryMultiple)
      : Number(minimumBonus.fixedAmount);
}

if (minimumBonusAmount !== null) minimumBonusAmount *= eligibility.fraction;
if (maximumBonus && maximumBonus.enabled === true) {
  maximumBonusAmount =
    maximumBonus.method === 'SALARY_MULTIPLE'
      ? employee.basicSalary * Number(maximumBonus.salaryMultiple)
      : Number(maximumBonus.fixedAmount);
  maximumBonusAmount *= eligibility.fraction;
}

    return {
      employeeId: employeeId,
      employeeName: employee.employeeName,

      groupCode: employee.groupCode,
      groupLabel: String(group.groupLabel || group.groupName || employee.groupCode),

      basicSalary: employee.basicSalary,
      joiningDate: employee.joiningDate,

      entitlementRate: Number(group.entitlementRate),

      individualPerformanceId: employee.individualPerformanceId,
      individualPerformanceLabel: String(
        performance.performanceRating || performance.goalsKPIs || ''
      ),
      individualFactor: Number(performance.factor),

      eligible: eligibility.eligible,
     eligibilityFraction: eligibility.fraction,

minimumBonusAmount: minimumBonusAmount,
maximumBonusAmount: maximumBonusAmount,

// هذه المبالغ مأخوذة مباشرة من BonusResults
bonusBefore: bonusBefore,
bonusAfter: bonusAfter
    };
  });

  return {
    success: true,

    study: {
  studyId: study.studyId,
  studyName: study.studyName,
  studyType: study.studyType,
  periodStart: study.periodStart,
  periodEnd: study.periodEnd,
  createdAt: study.createdAt
},

    budget: {
      mode: mode,
      budgetAmount: mode === 'ALLOCATED'
        ? Number(budget.amount)
        : null,
      totalBefore: totalBefore,
      correctionFactor: correctionFactor,
      totalAfter: totalAfter,
      savedAt: savedAt
    },

    totalEmployees: employees.length,
    eligibleEmployees: employees.filter(function(employee) {
      return employee.eligible;
    }).length,
    corporateFactor: corporateFactor,
    employees: employees
  };
}

// The two sheets of the exported file, as arrays of rows. Formatting belongs to the export screen.
function finalReportSheets(data) {
    const budget = data.budget;
    const study = data.study;

    // =========================
    // Summary
    // =========================

    const summaryRows = [
  ['التقرير الختامي للبونص', ''],
  ['اسم الدراسة', study.studyName],
  ['رقم الدراسة', study.studyId],
  ['نوع الدراسة', 'بونص'],
  ['بداية فترة الاستحقاق', study.periodStart],
  ['نهاية فترة الاستحقاق', study.periodEnd],
  ['تاريخ إنشاء الدراسة', study.createdAt || ''],
  ['تاريخ حفظ النتائج', budget.savedAt],
  ['إجمالي عدد الموظفين', data.totalEmployees],
  ['عدد الموظفين المؤهلين', data.eligibleEmployees],
  ['معامل الأداء المؤسسي', data.corporateFactor],
  [
    'حالة الموازنة',
    budget.mode === 'ALLOCATED'
      ? 'موازنة محددة'
      : 'بدون موازنة محددة'
  ],
  [
    'الموازنة المعتمدة',
    budget.mode === 'ALLOCATED'
      ? budget.budgetAmount
      : ''
  ],
  ['إجمالي البونص قبل التصحيح', budget.totalBefore],
  [
    'معامل تصحيح الموازنة',
    budget.mode === 'ALLOCATED'
      ? budget.correctionFactor
      : 1
  ],
  ['إجمالي البونص النهائي', budget.totalAfter]
];

   const headers = [
  'الرقم الوظيفي',
  'اسم الموظف',
  'الدرجة / الفئة',
  'الراتب الأساسي',
  'نسبة الاستحقاق حسب الدرجة / الفئة',
  'معامل الأداء المؤسسي',
  'رمز تقييم الأداء الفردي',
  'تقييم الأداء الفردي',
  'معامل الأداء الفردي',
  'تاريخ الالتحاق',
  'الأهلية حسب مدة الخدمة',
  'نسبة الاستحقاق من السنة',
  'الحد الأدنى الفعلي للبونص',
  'الحد الأعلى الفعلي للبونص',
  'البونص قبل تصحيح الموازنة',
  'معامل تصحيح الموازنة',
  'البونص النهائي'
];

    const correctionFactor =
      budget.mode === 'ALLOCATED'
        ? budget.correctionFactor
        : 1;

    const rows = data.employees.map(function(employee) {
      return [
        employee.employeeId,
        employee.employeeName,
        employee.groupCode,
        employee.basicSalary,
        employee.entitlementRate,
        data.corporateFactor,
        employee.individualPerformanceId,
        employee.individualPerformanceLabel,
        employee.individualFactor,
        employee.joiningDate,
        employee.eligible ? 'مؤهل' : 'غير مؤهل',
        employee.eligibilityFraction,
        employee.minimumBonusAmount === null
          ? ''
          : employee.minimumBonusAmount,
        employee.maximumBonusAmount === null
          ? ''
          : employee.maximumBonusAmount,
        employee.bonusBefore,
        correctionFactor,
        employee.bonusAfter
      ];
    });

    return { summary: summaryRows, details: [headers].concat(rows) };
}

// The four settings pages. Each takes what the page sends and returns what is stored, with the same refusals as the original.
function prepareEntitlement(payload) {
  const data = payload || {}, mode = String(data.classificationMode || '').trim(), rows = Array.isArray(data.rows) ? data.rows : [];
  if (mode !== 'grade' && mode !== 'category') throw new Error('طريقة تحديد شرائح الاستحقاق غير صحيحة.');
  if (!rows.length) throw new Error('يجب إنشاء شريحة استحقاق واحدة على الأقل.');
  return { classificationMode: mode, rows: rows.map(row => ({
    ...(row.code ? { code: String(row.code) } : {}),
    name: String(row.name || '').trim(),
    from: mode === 'grade' ? String(row.from || '').trim() : '',
    to: mode === 'grade' ? String(row.to || '').trim() : '',
    rate: storable(row.rate, 'نسبة الاستحقاق غير صحيحة.')
  })) };
}

function prepareCorporate(payload) {
  const data = payload || {}, enabled = data.enabled === true, performanceLevel = String(data.performanceLevel || '').trim(), factor = Number(data.factor);
  if (enabled && !performanceLevel) throw new Error('يجب تحديد مستوى الأداء المؤسسي.');
  if (!Number.isFinite(factor) || factor < 0) throw new Error('قيمة معامل الأداء المؤسسي غير صحيحة.');
  return { enabled, performanceLevel: enabled ? performanceLevel : '', factor: enabled ? factor : 1 };
}

function prepareIndividual(payload) {
  if (!payload || !Array.isArray(payload.rows) || !payload.rows.length) throw new Error('لا توجد مستويات أداء فردي للحفظ.');
  return payload.rows.map(row => ({
    id: String(row.id || '').trim(), goals: String(row.goals || '').trim(),
    factor: storable(row.factor, 'معامل الأداء الفردي غير صحيح.'), rating: String(row.rating || '').trim()
  }));
}

// Not in the original: a value that is not a number cannot be stored, and would come back as 0.
function storable(value, message) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(message);
  return n;
}

function prepareLimits(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('بيانات الإعدادات غير صحيحة.');
  }

  const service = payload.service || {};
  const maximum = payload.maximumBonus || {};
  const minimum = payload.minimumBonus || {};

  function validNumber(value, label) {
    const n = Number(value);
    if (value === null || value === undefined ||
        value === '' || !Number.isFinite(n) || n < 0) {
      throw new Error('قيمة غير صحيحة: ' + label);
    }
    return n;
  }

  function validBoolean(value, label) {
    if (typeof value !== 'boolean') {
      throw new Error('حالة التفعيل غير صحيحة: ' + label);
    }
    return value;
  }

  function validMethod(value, label) {
    if (!['SALARY_MULTIPLE', 'FIXED_AMOUNT'].includes(value)) {
      throw new Error('طريقة الاحتساب غير صحيحة: ' + label);
    }
    return value;
  }

  const serviceEnabled = validBoolean(service.enabled, 'مدة الخدمة');
  const maximumEnabled = validBoolean(maximum.enabled, 'الحد الأعلى');
  const minimumEnabled = validBoolean(minimum.enabled, 'الحد الأدنى');

  const serviceValue = validNumber(
    service.minimumValue, 'الحد الأدنى لمدة الخدمة'
  );

  if (!Number.isInteger(serviceValue)) {
    throw new Error('مدة الخدمة يجب أن تكون عدداً صحيحاً.');
  }

  if (!['MONTHS', 'DAYS'].includes(service.minimumUnit)) {
    throw new Error('وحدة مدة الخدمة غير صحيحة.');
  }

  const maximumMethod = validMethod(maximum.method, 'الحد الأعلى');
  const minimumMethod = validMethod(minimum.method, 'الحد الأدنى');

  const maximumMultiple = validNumber(maximum.salaryMultiple, 'مضاعف الحد الأعلى');
  const maximumFixed = validNumber(maximum.fixedAmount, 'مبلغ الحد الأعلى');
  const minimumMultiple = validNumber(minimum.salaryMultiple, 'مضاعف الحد الأدنى');
  const minimumFixed = validNumber(minimum.fixedAmount, 'مبلغ الحد الأدنى');

  // التحقق من التعارض عندما يستخدم الحدان الطريقة نفسها.
  if (maximumEnabled && minimumEnabled &&
      maximumMethod === minimumMethod) {
    const maxValue = maximumMethod === 'SALARY_MULTIPLE'
      ? maximumMultiple : maximumFixed;
    const minValue = minimumMethod === 'SALARY_MULTIPLE'
      ? minimumMultiple : minimumFixed;

    if (minValue > maxValue) {
      throw new Error('لا يجوز أن يتجاوز الحد الأدنى الحد الأعلى للبونص.');
    }
  }

  return {
    service: { enabled: serviceEnabled, minimumValue: serviceValue, minimumUnit: service.minimumUnit },
    maximumBonus: { enabled: maximumEnabled, method: maximumMethod, salaryMultiple: maximumMultiple, fixedAmount: maximumFixed },
    minimumBonus: { enabled: minimumEnabled, method: minimumMethod, salaryMultiple: minimumMultiple, fixedAmount: minimumFixed }
  };
}

return { budgetEligibility_, getCorporatePerformanceSettings, getReviewFactorsData, getEmployeesPageData, prepareEntitlement, prepareCorporate, prepareIndividual, prepareLimits, prepareEmployees, budgetCalculateStudy_, prepareBudget, getFinalReportData, finalReportSheets };
});
