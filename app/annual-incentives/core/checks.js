// Checks the original kept inside its pages, and what the new pages need to know about a study. No screen code here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./bonus.js'), require('./increment.js'));
  else root.INCCore.checks = factory(root.INCCore.bonus, root.INCCore.increment);
})(typeof self !== 'undefined' ? self : this, function (bonus, increment) {
'use strict';
const text = v => String(v == null ? '' : v).trim();
const badNumber = v => text(v) === '' || !Number.isFinite(Number(v)) || Number(v) < 0;

// Bonus entitlement page. Like the original, a range with letters is not checked for overlap, and "from" may exceed "to".
function entitlement(mode, rows) {
  if (!rows.length) throw new Error('يجب إنشاء شريحة استحقاق واحدة على الأقل.');
  for (const r of rows) {
    if (!text(r.name)) throw new Error('أدخل اسماً لجميع شرائح الاستحقاق.');
    if (badNumber(r.rate)) throw new Error('أدخل نسبة استحقاق صحيحة لجميع الشرائح.');
    if (mode === 'grade' && (!text(r.from) || !text(r.to))) throw new Error('أدخل بداية ونهاية نطاق الدرجات لكل مجموعة.');
  }
  if (new Set(rows.map(r => text(r.name).toLowerCase())).size < rows.length) throw new Error('لا يمكن تكرار اسم شريحة الاستحقاق.');
  if (mode === 'grade' && rows.some((a, i) => rows.slice(i + 1).some(b => Number(a.from) <= Number(b.to) && Number(b.from) <= Number(a.to))))
    throw new Error('يوجد تداخل بين نطاقات الدرجات. يجب أن تنتمي كل درجة إلى مجموعة واحدة فقط.');
}

function corporate(p) {
  if (!p.enabled) return;
  if (!p.performanceLevel) throw new Error('يرجى تحديد مستوى الأداء المؤسسي.');
  if (badNumber(p.factor)) throw new Error('يرجى إدخال قيمة صحيحة لمعامل الأداء المؤسسي.');
}

function individual(rows) {
  if (!rows.length) throw new Error('يجب إنشاء مستوى أداء فردي واحد على الأقل.');
  const used = new Set();
  for (const r of rows) {
    const id = text(r.id).toUpperCase();
    if (!id) throw new Error('أدخل رمز المستوى لجميع مستويات الأداء.');
    if (used.has(id)) throw new Error('لا يمكن تكرار رمز المستوى: ' + text(r.id));
    used.add(id);
    if (!text(r.goals) && !text(r.rating)) throw new Error('يجب تحديد حالة الأهداف ومؤشرات الأداء أو نتيجة تقييم الأداء لكل مستوى.');
    if (badNumber(r.factor)) throw new Error('أدخل معامل أداء فردي صحيحاً لكل مستوى.');
  }
}

const validDate = v => { const s = text(v), d = new Date(s + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const performanceKey = study => study.studyType === 'Bonus' ? 'individualPerformanceId' : 'performanceLevel';

// The lists the employees page chooses from. Refuses with the original message when a needed setting is missing.
function reference(study) {
  if (study.studyType === 'Bonus') {
    const r = bonus.getEmployeesPageData(study).referenceData;
    return { groups: r.groups.map(g => ({ code: g.code, label: g.label.replace(/^(.+) – (.+)$/, 'من $1 إلى $2') })), levels: r.individualPerformance.map(p => ({ code: p.id, label: p.label })),
      rate: (g, p) => (r.groups.find(x => x.code === g) || {}).entitlementRate, factor: p => (r.individualPerformance.find(x => x.id === p) || {}).factor,
      corporateFactor: r.corporateFactor, service: r.eligibilitySettings };
  }
  const { entitlement: e, eligibilitySettings: l } = increment.getIncrementEmployeesPageData(study);
  return { groups: e.rows.map(g => ({ code: g.categoryId, label: e.classificationMode === 'category' ? g.categoryName : 'من ' + g.gradeFrom + ' إلى ' + g.gradeTo })),
    levels: increment.INC_EMP_PERFORMANCE.map(p => ({ code: p.key, label: p.label })),
    rate: (g, p) => { const row = e.rows.find(x => x.categoryId === g); return row && row[p] !== undefined ? Number(row[p]) : undefined; },
    service: { enabled: l.serviceEnabled, minimumValue: l.serviceValue, minimumUnit: String(l.serviceUnit).toUpperCase() } };
}

// For every row: { errors: { field: message }, rate, factor, eligible, fraction }. today = 'YYYY-MM-DD' in Riyadh.
function employees(study, ref, rows, today) {
  const isBonus = study.studyType === 'Bonus', key = performanceKey(study), count = new Map(), groups = new Set(ref.groups.map(g => g.code)), levels = new Set(ref.levels.map(p => p.code));
  for (const r of rows) count.set(text(r.employeeId), (count.get(text(r.employeeId)) || 0) + 1);
  return rows.map(r => {
    const errors = {}, id = text(r.employeeId), salary = text(r.basicSalary).replace(/,/g, '');
    if (!id) errors.employeeId = 'الرقم الوظيفي إلزامي.'; else if (count.get(id) > 1) errors.employeeId = 'الرقم الوظيفي مكرر.';
    if (!text(r.employeeName)) errors.employeeName = 'اسم الموظف إلزامي.';
    if (!groups.has(r.groupCode)) errors.groupCode = 'الدرجة أو الفئة غير معتمدة.';
    if (!(isBonus ? Number.isFinite(Number(salary)) : /^\d+(?:\.\d+)?$/.test(salary)) || !(Number(salary) > 0)) errors.basicSalary = 'أدخل راتباً أساسياً موجباً.';
    if (!validDate(r.joiningDate)) errors.joiningDate = 'أدخل تاريخ التحاق صحيحاً.';
    else if (isBonus && r.joiningDate > today) errors.joiningDate = 'تاريخ الالتحاق لا يمكن أن يكون مستقبلياً.';
    else if (!isBonus && r.joiningDate > study.periodEnd) errors.joiningDate = 'تاريخ الالتحاق بعد نهاية فترة الاستحقاق.';
    if (!levels.has(r[key])) errors[key] = 'اختر مستوى أداء معتمداً.';
    const out = { errors, rate: ref.rate(r.groupCode, r[key]), factor: isBonus ? ref.factor(r[key]) : undefined, eligible: null, fraction: null };
    if (!errors.joiningDate) try {   // the share the calculation itself uses
      Object.assign(out, bonus.budgetEligibility_(r.joiningDate, { startDate: study.periodStart, endDate: study.periodEnd }, ref.service));
    } catch (e) { /* service settings not usable: shown as unknown */ }
    return out;
  });
}

// True when settings or employees changed after the budget was saved, so the saved amounts no longer follow from them.
function isStale(study) {
  if (!study.budget) return false;
  const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  try {
    if (study.studyType !== 'Bonus') return !near(increment.incBudgetCalculate_(study).totalBefore, study.budget.totalBefore);
    const now = bonus.budgetCalculateStudy_(study).employees, saved = new Map(study.results.map(r => [r.employeeId, r.bonusBefore]));
    return now.length !== saved.size || now.some(e => !saved.has(e.employeeId) || !near(e.bonusBefore, saved.get(e.employeeId)));
  } catch (e) { return true; }
}

return { entitlement, corporate, individual, reference, employees, performanceKey, isStale };
});
