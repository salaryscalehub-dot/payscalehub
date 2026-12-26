// Annual increment calculations. Moved from tools/annual-incentives/Increment.js; behaviours are listed in docs/tools/annual-incentives.md and kept on purpose.
// Functions under VERBATIM must stay identical to the original: platform/tests/annual-incentives/core.test.cjs compares their source.
// study = { studyId, studyName, studyType, periodStart, periodEnd, createdAt,
//   entitlement: { classificationMode, rows: [{ categoryId, gradeFrom, gradeTo, categoryName, exceptional ... unsatisfactory, sortOrder }] } | null,
//   issuedIds: [codes ever saved for this study], limits: { serviceEnabled ... maxValue } | null,
//   employees: [{ employeeId, employeeName, groupCode, basicSalary, joiningDate, performanceLevel }],
//   budget: { mode, amount, totalBefore, correctionFactor, totalAfter } | null }
// Rates are kept as the decimal text the user typed. Amounts are never rounded here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.INCCore = root.INCCore || {}).increment = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const INC_EMP_PERFORMANCE = [
  { key: 'exceptional', label: 'استثنائي' },
  { key: 'aboveExpected', label: 'فوق المتوقع' },
  { key: 'meetsExpected', label: 'حسب المتوقع' },
  { key: 'belowExpected', label: 'دون المتوقع' },
  { key: 'unsatisfactory', label: 'غير مرضي' }
];

// ===== VERBATIM =====

function incEntGrade_(value) {
  const s = String(value == null ? '' : value).trim();
  let m = s.match(/^([\p{L}]*)(\d+)$/u);
  if (m) return {prefix:m[1].toUpperCase(),kind:'numeric',n:Number(m[2])};
  m = s.match(/^([A-Za-z])$/);
  if (m) return {prefix:'LETTERS',kind:'letter',n:m[1].toUpperCase().charCodeAt(0)};
  return null;
}

function incEntRate_(value, label, rowNumber) {
  const s = String(value == null ? '' : value).trim();
  if (!/^(?:\d+)(?:\.\d+)?$/.test(s) || !Number.isFinite(Number(s)))
    throw new Error('النسبة '+label+' غير صالحة في الصف '+rowNumber+'. أدخل رقمًا غير سالب.');
  // Keep decimal text as supplied; no toFixed/rounding.
  return s;
}

function incEntRows_(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('بيانات الحفظ غير صالحة.');
  const mode = payload.classificationMode;
  if (mode !== 'grade' && mode !== 'category') throw new Error('اختر طريقة التصنيف الصحيحة.');
  if (!Array.isArray(payload.rows) || !payload.rows.length || payload.rows.length > 500)
    throw new Error('يجب أن تحتوي المصفوفة على صف واحد إلى 500 صف.');
  const ids = new Set(), names = new Set(), ranges = [];
  const result = payload.rows.map((r, i) => {
    const no = i + 1;
    if (!r || typeof r !== 'object') throw new Error('بيانات الصف '+no+' غير صالحة.');
    const id = String(r.categoryId || '').trim().toUpperCase();
    const prefix = mode === 'grade' ? 'G' : 'C';
    if (!new RegExp('^'+prefix+'[0-9]{2,}$').test(id)) throw new Error('رمز الفئة غير صالح في الصف '+no+'.');
    if (ids.has(id)) throw new Error('تكرار رمز الفئة '+id+'.');
    ids.add(id);
    let from = '', to = '', name = '';
    if (mode === 'grade') {
      from = String(r.gradeFrom == null ? '' : r.gradeFrom).trim();
      to = String(r.gradeTo == null ? '' : r.gradeTo).trim();
      const a = incEntGrade_(from), b = incEntGrade_(to);
      if (!a || !b || a.kind !== b.kind || a.prefix !== b.prefix || !Number.isFinite(a.n) || !Number.isFinite(b.n) || a.n > b.n)
        throw new Error('نطاق الدرجات غير صالح في الصف '+no+'. أمثلة: 1–6 أو G01–G06 أو A–D.');
      if (ranges.some(x => x.prefix===a.prefix && x.kind===a.kind && a.n<=x.to && b.n>=x.from))
        throw new Error('يوجد تداخل بين نطاقات الدرجات في الصف '+no+'.');
      ranges.push({prefix:a.prefix,kind:a.kind,from:a.n,to:b.n});
    } else {
      name = String(r.categoryName == null ? '' : r.categoryName).trim();
      if (!name) throw new Error('اسم الفئة مطلوب في الصف '+no+'.');
      const key = name.toLocaleLowerCase();
      if (names.has(key)) throw new Error('اسم الفئة مكرر: '+name);
      names.add(key);
    }
    return [id,from,to,name,
      incEntRate_(r.exceptional,'استثنائي',no),
      incEntRate_(r.aboveExpected,'فوق المتوقع',no),
      incEntRate_(r.meetsExpected,'حسب المتوقع',no),
      incEntRate_(r.belowExpected,'دون المتوقع',no),
      incEntRate_(r.unsatisfactory,'غير مرضي',no),no];
  });
  return {mode,rows:result};
}

function incElBoolean_(value, label) {
  if (typeof value !== 'boolean') {
    throw new Error(
      'قيمة التفعيل غير صحيحة: ' + label
    );
  }

  return value;
}

function incElNumber_(value, label, allowZero) {
  const str = String(value).trim();

  if (!/^\d+(?:\.\d+)?$/.test(str)) {
    throw new Error(
      'أدخل رقماً صحيحاً في ' + label
    );
  }

  const number = Number(str);

  if (!Number.isFinite(number)) {
    throw new Error(
      'القيمة الرقمية غير صالحة في ' + label
    );
  }

  if (number < 0 || (!allowZero && number === 0)) {
    throw new Error(
      'القيمة غير مسموحة في ' + label
    );
  }

  return number;
}

function incElLimitType_(value, label) {
  if (
    value !== 'multiplier' &&
    value !== 'fixed'
  ) {
    throw new Error(
      'طريقة تحديد ' + label + ' غير صحيحة.'
    );
  }

  return value;
}

function incEmpValidateRow_(row, index, groupIds, period) {
  if (!row || typeof row !== 'object') {
    throw new Error('بيانات الموظف في الصف ' + index + ' غير صالحة.');
  }

  const employeeId =
    String(row.employeeId == null ? '' : row.employeeId).trim();

  const employeeName =
    String(row.employeeName == null ? '' : row.employeeName).trim();

  const groupCode =
    String(row.groupCode == null ? '' : row.groupCode).trim();

  const salaryText =
    String(row.basicSalary == null ? '' : row.basicSalary)
      .replace(/,/g, '')
      .trim();

  const joiningDate = incEmpDate_(row.joiningDate);

  const performanceLevel =
    String(row.performanceLevel == null
      ? '' : row.performanceLevel).trim();

  if (!employeeId) {
    throw new Error('الرقم الوظيفي مطلوب في الصف ' + index);
  }

  if (!employeeName) {
    throw new Error('اسم الموظف مطلوب في الصف ' + index);
  }

  if (!groupIds.has(groupCode)) {
    throw new Error(
      'كود الدرجة أو الفئة غير معتمد في الصف ' + index
    );
  }

  if (
    !/^\d+(?:\.\d+)?$/.test(salaryText) ||
    !Number.isFinite(Number(salaryText)) ||
    Number(salaryText) <= 0
  ) {
    throw new Error(
      'الراتب الأساسي غير صالح في الصف ' + index
    );
  }

  if (!joiningDate || joiningDate > period.endDate) {
    throw new Error(
      'تاريخ الالتحاق غير صالح في الصف ' + index
    );
  }

  if (!INC_EMP_PERFORMANCE.some(
    p => p.key === performanceLevel
  )) {
    throw new Error(
      'مستوى الأداء غير معتمد في الصف ' + index
    );
  }

  return {
    employeeId: employeeId,
    employeeName: employeeName,
    groupCode: groupCode,
    basicSalary: salaryText,
    joiningDate: joiningDate,
    performanceLevel: performanceLevel
  };
}

function incBudgetDate_(s) {
  const value = String(s || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!m) {
    throw new Error('تاريخ غير صالح: ' + value);
  }

  const d = new Date(Date.UTC(
    +m[1], +m[2] - 1, +m[3]
  ));

  if (d.toISOString().slice(0, 10) !== value) {
    throw new Error('تاريخ غير صالح: ' + value);
  }

  return d;
}

function incBudgetAddMonths_(date, count) {
  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();

  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + count);

  const endOfMonth = new Date(Date.UTC(
    result.getUTCFullYear(),
    result.getUTCMonth() + 1,
    0
  )).getUTCDate();

  result.setUTCDate(
    Math.min(originalDay, endOfMonth)
  );

  return result;
}

// ===== ADAPTED: sheet reads and writes are replaced by the study object =====

function incEmpDate_(value) {
  const text = String(value == null ? '' : value).trim();

  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return '';

  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);

  const date = new Date(Date.UTC(y, m - 1, d));

  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return '';
  }

  return text;
}

function incElValidate_(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('بيانات الإعدادات غير صالحة.');
  }

  const serviceEnabled = incElBoolean_(
    data.serviceEnabled,
    'مدة الخدمة'
  );

  const minEnabled = incElBoolean_(
    data.minEnabled,
    'الحد الأدنى'
  );

  const maxEnabled = incElBoolean_(
    data.maxEnabled,
    'الحد الأعلى'
  );

  const serviceUnit = String(
    data.serviceUnit || ''
  );

  if (
    serviceUnit !== 'days' &&
    serviceUnit !== 'months'
  ) {
    throw new Error('وحدة مدة الخدمة غير صحيحة.');
  }

  const minType = incElLimitType_(
    data.minType,
    'الحد الأدنى'
  );

  const maxType = incElLimitType_(
    data.maxType,
    'الحد الأعلى'
  );

  const serviceValue = serviceEnabled
    ? incElNumber_(
        data.serviceValue,
        'الحد الأدنى لمدة الخدمة',
        false
      )
    : '';

  const minValue = minEnabled
    ? incElNumber_(
        data.minValue,
        'الحد الأدنى للزيادة',
        true
      )
    : '';

  const maxValue = maxEnabled
    ? incElNumber_(
        data.maxValue,
        'الحد الأعلى للزيادة',
        true
      )
    : '';

  if (
    minEnabled &&
    maxEnabled &&
    minType === maxType &&
    minValue > maxValue
  ) {
    throw new Error(
      'الحد الأدنى لا يمكن أن يتجاوز الحد الأعلى.'
    );
  }

  return {
serviceEnabled,
    serviceValue,
    serviceUnit,
    minEnabled,
    minType,
    minValue,
    maxEnabled,
    maxType,
    maxValue
  };
}

function getIncrementEligibilityLimits(study) {
  // nothing saved yet: these defaults also enter the calculation
  return study.limits || {
    serviceEnabled: true,
    serviceValue: 6,
    serviceUnit: 'months',
    minEnabled: false,
    minType: 'multiplier',
    minValue: 0.5,
    maxEnabled: true,
    maxType: 'multiplier',
    maxValue: 2
  };
}

// Returns the matrix to store and the new list of issued codes. A code that was saved and then deleted is refused, as in the original.
function prepareEntitlement(study, payload) {
  const parsed = incEntRows_(payload);
  const oldIds = new Set((study.entitlement ? study.entitlement.rows : []).map(r=>String(r.categoryId).trim().toUpperCase()));
  const history = new Set([...(study.issuedIds || []),...oldIds]);
  for (const row of parsed.rows) {
    const cid = row[0];
    if (history.has(cid) && !oldIds.has(cid))
      throw new Error('رمز الفئة '+cid+' سبق استخدامه وحذفه. أعد تحميل الصفحة ثم أضف صفًا جديدًا.');
  }
  return {
    entitlement: { classificationMode: parsed.mode, rows: parsed.rows.map(r=>({
      categoryId:r[0],gradeFrom:r[1],gradeTo:r[2],categoryName:r[3],
      exceptional:r[4],aboveExpected:r[5],meetsExpected:r[6],belowExpected:r[7],unsatisfactory:r[8],sortOrder:r[9]
    })) },
    issuedIds: [...new Set([...history,...parsed.rows.map(r=>r[0])])]
  };
}

function incEmpStudy_(study) {
  const type = String(study.studyType || '').toLowerCase();

  if (type !== 'increment') {
    throw new Error('هذه الدراسة ليست من نوع الزيادة السنوية.');
  }

  const startDate = incEmpDate_(study.periodStart);
  const endDate = incEmpDate_(study.periodEnd);

  if (!startDate || !endDate || startDate > endDate) {
    throw new Error(
      'فترة الاستحقاق غير صالحة. راجع تاريخ البداية والنهاية في الدراسة.'
    );
  }

  return {
    studyId: study.studyId,
    startDate: startDate,
    endDate: endDate
  };
}

function getIncrementEmployeesPageData(study) {
const period = incEmpStudy_(study);

    const entitlement = study.entitlement;

    if (!entitlement || !entitlement.rows ||
        !entitlement.rows.length) {
      throw new Error(
        'يجب حفظ مصفوفة نسبة الاستحقاق قبل فتح بيانات الموظفين.'
      );
    }

    const eligibilitySettings =
      getIncrementEligibilityLimits(study);

    const employees = study.employees.map(r => ({
      employeeId: String(r.employeeId == null ? '' : r.employeeId).trim(),
      employeeName: String(r.employeeName == null ? '' : r.employeeName).trim(),
      groupCode: String(r.groupCode == null ? '' : r.groupCode).trim(),
      basicSalary: String(r.basicSalary == null ? '' : r.basicSalary).trim(),
      joiningDate: incEmpDate_(r.joiningDate),
      performanceLevel: String(r.performanceLevel == null ? '' : r.performanceLevel).trim()
    }));

    return {
      success: true,
      entitlement: entitlement,
      eligibilitySettings: eligibilitySettings,
      entitlementPeriod: period,
      employees: employees
    };

}

// Checks before saving. Returns the rows to store.
function prepareEmployees(study, incoming) {
    if (!Array.isArray(incoming)) {
      throw new Error('بيانات الحفظ غير صالحة.');
    }

    const period = incEmpStudy_(study);

    if (!incoming.length) {
      throw new Error('لا توجد بيانات موظفين للحفظ.');
    }

    const entitlement =
      study.entitlement;

    if (!entitlement || !entitlement.rows ||
        !entitlement.rows.length) {
      throw new Error('مصفوفة الاستحقاق غير موجودة.');
    }

    const groupIds = new Set(
      entitlement.rows.map(r => String(r.categoryId).trim())
    );

    const employees = incoming.map((row, i) =>
      incEmpValidateRow_(row, i + 2, groupIds, period)
    );

    const ids = new Set();

    employees.forEach(emp => {
      if (ids.has(emp.employeeId)) {
        throw new Error(
          'الرقم الوظيفي مكرر: ' + emp.employeeId
        );
      }

      ids.add(emp.employeeId);
    });

    return employees.map(emp => Object.assign({}, emp, { basicSalary: Number(emp.basicSalary) }));
}

function incBudgetCalculate_(study) {
  const data = getIncrementEmployeesPageData(study);

  if (!data || data.success !== true) {
    throw new Error(
      data && data.message ||
      'تعذر تحميل بيانات الزيادة السنوية.'
    );
  }

  const employees = data.employees || [];

  if (!employees.length) {
    throw new Error(
      'لا توجد بيانات موظفين محفوظة لهذه الدراسة.'
    );
  }

  const rows = (
    data.entitlement &&
    data.entitlement.rows
  ) || [];

  const groups = new Map(
    rows.map(r => [
      String(r.categoryId).trim(), r
    ])
  );

  const limits = data.eligibilitySettings || {};
  const period = data.entitlementPeriod || {};

  const start = incBudgetDate_(period.startDate);
  const end = incBudgetDate_(period.endDate);

  if (end < start) {
    throw new Error('فترة الدراسة غير صحيحة.');
  }
// عدد أيام فترة الاستحقاق، شاملاً يوم البداية والنهاية.
const DAY_MS = 24 * 60 * 60 * 1000;
const totalPeriodDays =
  Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
  const allowed = [
    'exceptional',
    'aboveExpected',
    'meetsExpected',
    'belowExpected',
    'unsatisfactory'
  ];

  const seen = new Set();
  let eligibleEmployees = 0;
  let totalBefore = 0;

  const calculated = employees.map((emp, index) => {
    const employeeId = String(
      emp.employeeId || ''
    ).trim();

    const employeeName = String(
      emp.employeeName || ''
    ).trim();

    if (!employeeId || !employeeName) {
      throw new Error(
        'بيانات الموظف غير مكتملة في السجل ' +
        (index + 1)
      );
    }

    if (seen.has(employeeId)) {
      throw new Error(
        'الرقم الوظيفي مكرر: ' + employeeId
      );
    }

    seen.add(employeeId);

    const salary = Number(
      String(emp.basicSalary).replace(/,/g, '')
    );

    if (!Number.isFinite(salary) || salary <= 0) {
      throw new Error(
        'الراتب غير صالح للموظف ' + employeeId
      );
    }

    const group = groups.get(
      String(emp.groupCode || '').trim()
    );

    if (!group) {
      throw new Error(
        'فئة الموظف غير معتمدة: ' + employeeId
      );
    }

    const level = String(
      emp.performanceLevel || ''
    ).trim();

    if (!allowed.includes(level)) {
      throw new Error(
        'مستوى الأداء غير معتمد: ' + employeeId
      );
    }

    const rate = Number(group[level]);

    if (!Number.isFinite(rate) || rate < 0) {
      throw new Error(
        'نسبة الاستحقاق غير صحيحة للموظف ' +
        employeeId
      );
    }

    const joining = incBudgetDate_(
      emp.joiningDate
    );

    
    // ================================================
    // 1. شرط الحد الأدنى لمدة الخدمة
    // ================================================
    let eligible = joining <= end;

    if (eligible && limits.serviceEnabled === true) {
      const n = Number(limits.serviceValue);

      if (!Number.isInteger(n) || n < 0) {
        throw new Error('مدة الخدمة المحددة غير صحيحة.');
      }

      let qualifying;

      if (limits.serviceUnit === 'months') {
        qualifying = incBudgetAddMonths_(joining, n);
      } else if (limits.serviceUnit === 'days') {
        qualifying = new Date(joining.getTime() + n * DAY_MS);
      } else {
        throw new Error('وحدة مدة الخدمة غير صحيحة.');
      }

      eligible = qualifying.getTime() - DAY_MS <= end.getTime();
    }

    // ================================================
    // 2. عامل الأهلية النسبي حسب أيام الخدمة
    // ================================================
    const effectiveStart = joining > start ? joining : start;

    const serviceDays = effectiveStart <= end
      ? Math.round(
          (end.getTime() - effectiveStart.getTime()) / DAY_MS
        ) + 1
      : 0;

    // قيمة من 0 إلى 1 دون تقريب.
    // شرط مدة الخدمة، إن كان مفعلاً، يبقى شرط استبعاد.
    const eligibilityFactor = eligible
      ? Math.min(1, Math.max(0, serviceDays / totalPeriodDays))
      : 0;

    // ================================================
    // 3. الزيادة الأساسية قبل الحدود والأهلية
    // ================================================

let incrementBefore = salary * rate / 100;

const limitValue = (enabled, type, value, label) => {
  if (enabled !== true) return null;

  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(label + ' غير صحيح.');
  }

  if (type === 'multiplier') return salary * n;
  if (type === 'fixed') return n;
  if (type === 'percentage') return salary * n / 100;

  throw new Error('نوع ' + label + ' غير معتمد: ' + type);
};

const min = limitValue(
  limits.minEnabled, limits.minType, limits.minValue, 'الحد الأدنى'
);
const max = limitValue(
  limits.maxEnabled, limits.maxType, limits.maxValue, 'الحد الأعلى'
);

if (min !== null && max !== null && min > max) {
  throw new Error('الحد الأدنى يتجاوز الأعلى للموظف ' + employeeId);
}

// الحدود الفعلية بعد تطبيق عامل الأهلية.
const effectiveMin = min === null ? null : min * eligibilityFactor;
const effectiveMax = max === null ? null : max * eligibilityFactor;

// تطبيق المنهجية المعتمدة دون تغيير قاعدة الاستحقاق الصفري.
incrementBefore *= eligibilityFactor;

if (eligible && incrementBefore > 0) {
  if (effectiveMin !== null) {
    incrementBefore = Math.max(incrementBefore, effectiveMin);
  }
  if (effectiveMax !== null) {
    incrementBefore = Math.min(incrementBefore, effectiveMax);
  }
}


    if (eligible) {
      eligibleEmployees++;
    }

    totalBefore += incrementBefore;


    return {
  employeeId,
  employeeName,
  basicSalary: salary,
  eligible,
  eligibilityFactor,
  effectiveMin,
  effectiveMax,
  incrementBefore
};
  });

  if (!Number.isFinite(totalBefore)) {
    throw new Error(
      'إجمالي الزيادات غير صالح.'
    );
  }

  return {
    totalEmployees: calculated.length,
    eligibleEmployees,
    totalBefore,
    employees: calculated
  };
}

// Returns the budget row "save budget" stores.
function prepareBudget(study, payload) {
  const data = payload || {};
  incEmpStudy_(study);

  const mode = String(data.budgetMode || '');

  if (!['ALLOCATED', 'NONE'].includes(mode)) {
    throw new Error(
      'يرجى تحديد حالة الموازنة.'
    );
  }

  let amount = null;

  if (mode === 'ALLOCATED') {
    if (
      data.budgetAmount === null ||
      data.budgetAmount === undefined ||
      String(data.budgetAmount).trim() === ''
    ) {
      throw new Error(
        'يرجى إدخال الموازنة.'
      );
    }

    amount = Number(data.budgetAmount);

    if (
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      throw new Error(
        'الموازنة غير صحيحة.'
      );
    }
  }

    const calc = incBudgetCalculate_(study);

    if (
      mode === 'ALLOCATED' &&
      calc.totalBefore === 0 &&
      amount > 0
    ) {
      throw new Error(
        'لا يمكن توزيع موازنة موجبة ' +
        'وإجمالي الزيادات صفر.'
      );
    }

    const factor = mode === 'NONE'
      ? null
      : (
        calc.totalBefore === 0
          ? 1
          : amount / calc.totalBefore
      );

    const after = mode === 'NONE'
      ? calc.totalBefore
      : amount;

    return { mode: mode, amount: amount, totalBefore: calc.totalBefore, correctionFactor: factor, totalAfter: after };
}

function getIncrementFinalReportData(study) {
  incEmpStudy_(study);

  const budget = {
    budgetMode: study.budget ? study.budget.mode : '',
    budgetAmount: study.budget && study.budget.mode === 'ALLOCATED' ? Number(study.budget.amount) : null,
    isBudgetSaved: !!study.budget && ['ALLOCATED', 'NONE'].includes(study.budget.mode)
  };

  if (!budget.isBudgetSaved) {
    throw new Error(
      'يجب حفظ الموازنة والعامل المصحح قبل عرض التقرير النهائي.'
    );
  }

  const calc = incBudgetCalculate_(study);

  let factor = 1;

  if (budget.budgetMode === 'ALLOCATED') {
    if (calc.totalBefore === 0) {
      if (budget.budgetAmount > 0) {
        throw new Error(
          'لا يمكن توزيع موازنة موجبة على زيادات مجموعها صفر.'
        );
      }
      factor = 1;
    } else {
      factor = budget.budgetAmount / calc.totalBefore;
    }
  }

  const source = getIncrementEmployeesPageData(study);
  const sourceRows = new Map(
    (source.employees || []).map(r => [
      String(r.employeeId || '').trim(), r
    ])
  );

  const entitlementRows = new Map(
    ((source.entitlement || {}).rows || []).map(r => [
      String(r.categoryId || '').trim(), r
    ])
  );

  const employees = calc.employees.map(row => {
    const original = sourceRows.get(row.employeeId) || {};
    const groupCode = String(original.groupCode || '').trim();
    const group = entitlementRows.get(groupCode) || {};
    const performanceLevel = String(
      original.performanceLevel || ''
    ).trim();

    const entitlementRate = group[performanceLevel];

    return {
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      groupCode: groupCode,
      basicSalary: row.basicSalary,
      performanceLevel: performanceLevel,
      joiningDate: original.joiningDate || '',
      entitlementRate: entitlementRate === undefined
        ? null : Number(entitlementRate),
      eligible: row.eligible,
eligibilityFactor: row.eligibilityFactor,
effectiveMin: row.effectiveMin,
effectiveMax: row.effectiveMax,
incrementBefore: row.incrementBefore,
incrementAfter: row.incrementBefore * factor
    };
  });

  const totalAfter = employees.reduce(
    (sum, row) => sum + row.incrementAfter, 0
  );

  const period = source.entitlementPeriod || {};

  return {
    success: true,
    studyId: study.studyId,
    isBudgetSaved: true,
    budgetMode: budget.budgetMode,
    budgetAmount: budget.budgetAmount,
    totalEmployees: calc.totalEmployees,
    eligibleEmployees: calc.eligibleEmployees,
    totalBefore: calc.totalBefore,
    correctionFactor: factor,
    totalAfter: totalAfter,
    study: {
  studyName: study.studyName || '',
  periodStart: period.startDate || '',
  periodEnd: period.endDate || '',
  year: period.endDate
    ? String(period.endDate).slice(0, 4) : '',
  createdAt: study.createdAt || ''
},
    employees: employees
  };
}

// The two sheets of the exported file, as arrays of rows. Formatting belongs to the export screen.
function finalReportSheets(data, limits) {
    const id = data.studyId;
    const study = data.study || {};
const employees = data.employees || [];

function limitDescription(enabled, type, value) {
  if (enabled !== true) return 'غير مفعّل';

  const typeLabel = {
    multiplier: 'مضاعف الراتب الأساسي',
    fixed: 'مبلغ ثابت'
  }[type] || String(type);

  return typeLabel + ' — ' + value;
}

    const summaryRows = [
      ['التقرير النهائي للزيادة السنوية', ''],
      ['اسم الدراسة', study.studyName || ''],
      ['معرف الدراسة', id],
      ['نوع الحافز', 'Increment'],
      ['بداية فترة الاستحقاق', study.periodStart || ''],
      ['نهاية فترة الاستحقاق', study.periodEnd || ''],
      ['سنة الاستحقاق', study.year || ''],
      ['تاريخ الإنشاء', study.createdAt || ''],
      ['', ''],
      ['إجمالي عدد الموظفين', data.totalEmployees],
      ['إجمالي الموظفين المؤهلين', data.eligibleEmployees],
      ['إجمالي الزيادات قبل التصحيح', data.totalBefore],
      ['حالة الموازنة',
        data.budgetMode === 'NONE'
          ? 'بدون موازنة مخصصة'
          : 'موازنة مخصصة'],
      ['قيمة الموازنة',
        data.budgetMode === 'ALLOCATED'
          ? data.budgetAmount : ''],
      ['العامل المصحح', data.correctionFactor],
['إجمالي الزيادات بعد التصحيح', data.totalAfter],
['', ''],
['الحد الأدنى للزيادة',
  limitDescription(limits.minEnabled, limits.minType, limits.minValue)],
['الحد الأعلى للزيادة',
  limitDescription(limits.maxEnabled, limits.maxType, limits.maxValue)],

['', ''],
['منهجية احتساب الزيادة السنوية', ''],

['1. الزيادة الأساسية',
  'الراتب الأساسي × نسبة الاستحقاق'],

['2. شرط مدة الخدمة',
  'يجب استيفاء الحد الأدنى لمدة الخدمة إذا كان مفعلاً، وإلا تكون الزيادة صفراً.'],

['3. عامل الأهلية',
  'أيام الخدمة الفعلية ضمن فترة الاستحقاق ÷ إجمالي أيام الفترة، شاملاً يوم البداية والنهاية، وبحد أقصى 100%.'],

['4. الزيادة الأساسية المعدلة',
  'الزيادة الأساسية × عامل الأهلية'],

['5. الحد الأدنى الفعلي',
  'الحد الأدنى المعتمد × عامل الأهلية'],

['6. الحد الأعلى الفعلي',
  'الحد الأعلى المعتمد × عامل الأهلية'],

['7. الزيادة قبل التصحيح',
  'تطبيق الحد الأدنى والأعلى الفعليين على الزيادة الأساسية المعدلة، بشرط أن تكون نسبة الاستحقاق أكبر من صفر.'],

['8. الزيادة النهائية',
  'الزيادة قبل التصحيح × العامل المصحح للموازنة'],

['ملاحظة',
  'لا يعاد تطبيق الحدود بعد العامل المصحح. لا يتم تقريب القيم أثناء الحساب، وإنما عند العرض فقط.']
    ];

    const headers = [
      'الرقم الوظيفي',
      'اسم الموظف',
      'الدرجة / الفئة',
      'الراتب الأساسي الشهري',
      'تاريخ الالتحاق',
      'مستوى الأداء',
      'نسبة الاستحقاق',
      'الأهلية بناء على مدة الخدمة',
'عامل الأهلية حسب مدة الخدمة',
'الحد الأدنى الفعلي',
'الحد الأعلى الفعلي',
'الزيادة قبل التصحيح',
      'العامل المصحح',
      'الزيادة بعد التصحيح'
    ];

    const performanceArabic = {
  exceptional: 'استثنائي',
  aboveExpected: 'فوق المتوقع',
  meetsExpected: 'حسب المتوقع',
  belowExpected: 'دون المتوقع',
  unsatisfactory: 'غير مرضي'
};

    const rows = employees.map(emp => [
      String(emp.employeeId || ''),
      String(emp.employeeName || ''),
      String(emp.groupCode || ''),
      Number(emp.basicSalary),
      String(emp.joiningDate || ''),
      performanceArabic[String(emp.performanceLevel || '').trim()] ||
String(emp.performanceLevel || ''),
      emp.entitlementRate === null ||
      emp.entitlementRate === undefined
        ? '' : Number(emp.entitlementRate),
      emp.eligible ? 'مؤهل' : 'غير مؤهل',
Number(emp.eligibilityFactor),
emp.effectiveMin === null ? '' : Number(emp.effectiveMin),
emp.effectiveMax === null ? '' : Number(emp.effectiveMax),
Number(emp.incrementBefore),
      Number(data.correctionFactor),
      Number(emp.incrementAfter)
    ]);

    return { summary: summaryRows, details: [headers].concat(rows) };
}

return { INC_EMP_PERFORMANCE, incEntGrade_, incElValidate_, getIncrementEligibilityLimits, prepareEntitlement, getIncrementEmployeesPageData, prepareEmployees, incBudgetCalculate_, prepareBudget, getIncrementFinalReportData, finalReportSheets };
});
