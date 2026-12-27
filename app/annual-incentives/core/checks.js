// Checks the original kept inside its pages, and what the new pages need to know about a study. No screen code here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./bonus.js'), require('./increment.js'));
  else root.INCCore.checks = factory(root.INCCore.bonus, root.INCCore.increment);
})(typeof self !== 'undefined' ? self : this, function (bonus, increment) {
'use strict';
const text = v => String(v == null ? '' : v).trim();
const badNumber = v => text(v) === '' || !Number.isFinite(Number(v)) || Number(v) < 0;

// A grade as { prefix, n }, or null. "G05", "الدرجة 5" and "5" are the same grade.
function gradeOf(v) { const g = increment.incEntGrade_(text(v).replace(/\s+/g, '')); return g && { prefix: ['G', 'GRADE', 'الدرجة', 'درجة'].includes(g.prefix) ? '' : g.prefix, n: g.n }; }

// Codes follow the order of the rows, without gaps: G01, G02, G03...
const firstCode = (isBonus, mode, i) => mode === 'grade' ? 'G' + String(i + 1).padStart(2, '0') : 'C' + (isBonus ? i + 1 : String(i + 1).padStart(2, '0'));
// Which employees' codes change when the rows were renumbered: { old: new }. rows: [{ was: the saved code, or nothing for a new row, code }].
// Employees of a deleted group get a code that no group has, so they never take the rate of the group that received its number.
const GONE = ' (محذوفة)';
function recode(employees, rows) {
  const kept = new Map(rows.filter(r => r.was).map(r => [r.was, r.code])), map = {};
  for (const c of new Set(employees.map(e => e.groupCode))) { const to = kept.has(c) ? kept.get(c) : c.endsWith(GONE) ? c : c + GONE; if (to !== c) map[c] = to; }
  return map;
}

// Employees whose group or performance level no longer exists in the settings.
function unmatched(study) {
  if (!study.employees.length) return 0;
  try { const ref = reference(study), key = performanceKey(study), groups = new Set(ref.groups.map(g => g.code)), levels = new Set(ref.levels.map(p => p.code)); return study.employees.filter(e => !groups.has(e.groupCode) || !levels.has(e[key])).length; } catch (e) { return 0; }
}

// Names the field as the page does
function limitValue(v, field, title) { if (badNumber(v)) throw new Error(`أدخل رقماً صحيحاً، صفراً أو أكبر، في حقل «${field}» ضمن ${title}.`); }
function incrementLimits(p) { if (p.serviceEnabled && !/^\d+$/.test(text(p.serviceValue))) throw new Error('مدة الخدمة يجب أن تكون عدداً صحيحاً دون كسور.'); }

// Bonus entitlement page. Unlike the original, ranges with letters are checked too, and "from" may not exceed "to".
function entitlement(mode, rows) {
  if (!rows.length) throw new Error('يجب إنشاء شريحة استحقاق واحدة على الأقل.');
  for (const r of rows) {
    if (!text(r.name)) throw new Error('أدخل اسماً لجميع شرائح الاستحقاق.');
    if (badNumber(r.rate)) throw new Error('أدخل نسبة استحقاق صحيحة لجميع الشرائح.');
    if (mode === 'grade' && (!text(r.from) || !text(r.to))) throw new Error('أدخل بداية ونهاية نطاق الدرجات لكل مجموعة.');
  }
  if (new Set(rows.map(r => text(r.name).toLowerCase())).size < rows.length) throw new Error('لا يمكن تكرار اسم شريحة الاستحقاق.');
  if (mode !== 'grade') return;
  const ranges = rows.map(r => ({ name: text(r.name), a: gradeOf(r.from), b: gradeOf(r.to) })).filter(r => r.a && r.b && r.a.prefix === r.b.prefix), wrong = ranges.find(r => r.a.n > r.b.n);
  if (wrong) throw new Error(`بداية نطاق الدرجات أكبر من نهايته في «${wrong.name}».`);
  if (ranges.some((x, i) => ranges.slice(i + 1).some(y => x.a.prefix === y.a.prefix && x.a.n <= y.b.n && y.a.n <= x.b.n)))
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

// For every row: { errors: { field: message }, rate, factor, eligible, fraction }. Any joining date is accepted; after the period the share is 0.
function employees(study, ref, rows) {
  const isBonus = study.studyType === 'Bonus', key = performanceKey(study), count = new Map(), groups = new Set(ref.groups.map(g => g.code)), levels = new Set(ref.levels.map(p => p.code));
  for (const r of rows) count.set(text(r.employeeId), (count.get(text(r.employeeId)) || 0) + 1);
  return rows.map(r => {
    const errors = {}, id = text(r.employeeId), salary = text(r.basicSalary).replace(/,/g, '');
    if (!id) errors.employeeId = 'الرقم الوظيفي إلزامي.'; else if (count.get(id) > 1) errors.employeeId = 'الرقم الوظيفي مكرر.';
    if (!text(r.employeeName)) errors.employeeName = 'اسم الموظف إلزامي.';
    if (!groups.has(r.groupCode)) errors.groupCode = 'الدرجة أو الفئة غير معتمدة.';
    if (!(isBonus ? Number.isFinite(Number(salary)) : /^\d+(?:\.\d+)?$/.test(salary)) || !(Number(salary) > 0)) errors.basicSalary = 'أدخل راتباً أساسياً موجباً.';
    if (!validDate(r.joiningDate)) errors.joiningDate = 'أدخل تاريخ التحاق صحيحاً.';
    if (!levels.has(r[key])) errors[key] = 'اختر مستوى أداء معتمداً.';
    const out = { errors, rate: ref.rate(r.groupCode, r[key]), factor: isBonus ? ref.factor(r[key]) : undefined, eligible: null, fraction: null };
    if (!errors.joiningDate) try {   // the share the calculation itself uses
      Object.assign(out, bonus.budgetEligibility_(r.joiningDate, { startDate: study.periodStart, endDate: study.periodEnd }, ref.service));
    } catch (e) { /* service settings not usable: shown as unknown */ }
    return out;
  });
}

// How many entitled employees have a minimum above their maximum, where the maximum wins. calculated = the employees of the calculation.
function crossedLimits(study, calculated) {
  const l = study.limits, isBonus = study.studyType === 'Bonus'; if (!l) return 0;
  const [min, max] = isBonus ? [l.minimumBonus, l.maximumBonus].map(x => x.enabled ? { fixed: x.method === 'FIXED_AMOUNT', value: Number(x.method === 'FIXED_AMOUNT' ? x.fixedAmount : x.salaryMultiple) } : null)
    : ['min', 'max'].map(k => l[k + 'Enabled'] ? { fixed: l[k + 'Type'] === 'fixed', value: Number(l[k + 'Value']) } : null);
  const of = (x, salary) => x.fixed ? x.value : x.value * salary;
  return min && max ? calculated.filter(e => e[isBonus ? 'bonusBefore' : 'incrementBefore'] > 0 && of(min, e.basicSalary) > of(max, e.basicSalary)).length : 0;
}

// Why an entitled employee gets nothing: a function of the employee's id that gives the settings that are zero, or '' for an unknown id.
// budget: the budget shown on the page, saved or not. The caller asks only about entitled employees with a zero amount.
function zeroReasons(study, budget) {
  const isBonus = study.studyType === 'Bonus', ref = reference(study), key = performanceKey(study), people = new Map(study.employees.map(e => [e.employeeId, e])), l = study.limits || {}, max = isBonus ? l.maximumBonus : null;
  const noMaximum = isBonus ? !!max && max.enabled === true && Number(max.method === 'FIXED_AMOUNT' ? max.fixedAmount : max.salaryMultiple) === 0 : l.maxEnabled === true && Number(l.maxValue) === 0;
  return id => {
    const e = people.get(id); if (!e) return '';
    const level = (ref.levels.find(x => x.code === e[key]) || {}).label, rate = Number(ref.rate(e.groupCode, e[key])) === 0;
    const why = isBonus ? [rate && 'نسبة استحقاق مجموعته صفر', Number(ref.corporateFactor) === 0 && 'معامل الأداء المؤسسي صفر', Number(ref.factor(e[key])) === 0 && 'معامل أدائه الفردي صفر'] : [rate && `نسبة الزيادة لمستوى «${level}» صفر`];
    return [...why, noMaximum && 'الحد الأعلى صفر', !!budget && budget.mode === 'ALLOCATED' && Number(budget.amount) === 0 && 'الموازنة صفر'].filter(Boolean).join('، ');
  };
}

// The monthly basic salary after an increment
const newSalary = e => e.basicSalary + e.incrementAfter;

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

return { zeroReasons, newSalary, crossedLimits, gradeOf, firstCode, recode, unmatched, limitValue, incrementLimits, entitlement, corporate, individual, reference, employees, performanceKey, isStale };
});
