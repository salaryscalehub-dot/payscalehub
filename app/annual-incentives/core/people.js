// Filling the study's employees from the company list or from a pasted Excel table. No screen code here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./increment.js'), require('./checks.js'));
  else root.INCCore.people = factory(root.INCCore.increment, root.INCCore.checks);
})(typeof self !== 'undefined' ? self : this, function (increment, checks) {
'use strict';
const text = v => String(v == null ? '' : v).trim(), plain = v => text(v).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
const digits = v => text(v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/٫/g, '.').replace(/٬/g, '');
const grade = v => checks.gradeOf(digits(v));

// Returns the code of the group a grade, group code or category name belongs to, or ''.
function groupFinder(study) {
  const e = study.entitlement, ref = checks.reference(study), isBonus = study.studyType === 'Bonus';
  const codes = new Map(ref.groups.map(g => [g.code.toUpperCase(), g.code]));
  const names = new Map(e.rows.map((r, i) => [plain(isBonus ? r.name : r.categoryName), ref.groups[i].code]).filter(x => x[0]));
  const ranges = e.classificationMode === 'grade' ? e.rows.map((r, i) => ({ code: ref.groups[i].code, a: grade(isBonus ? r.from : r.gradeFrom), b: grade(isBonus ? r.to : r.gradeTo) })).filter(r => r.a && r.b) : [];
  const byGrade = v => { const g = grade(v), r = g && ranges.find(x => x.a.prefix === g.prefix && x.b.prefix === g.prefix && x.a.n <= g.n && g.n <= x.b.n); return r ? r.code : ''; };
  return { byGrade, byName: v => names.get(plain(v)) || '', byCode: v => codes.get(text(v).split('،')[0].trim().toUpperCase()) || '' };
}

// Adds new employees and updates known ones. Empty incoming values never erase what the study has. Employees missing from the list stay.
function merge(rows, incoming, performanceKey) {
  const out = rows.map(r => ({ ...r })), exact = new Map(out.map(r => [text(r.employeeId), r])), bare = v => /^\d+$/.test(v) ? v.replace(/^0+(?=\d)/, '') : v, loose = new Map();
  for (const r of out) { const k = bare(text(r.employeeId)); loose.set(k, loose.has(k) ? null : r); }   // Excel turns 001 into 1
  let added = 0, updated = 0; const seen = new Set();
  for (const p of incoming) {
    const id = text(p.employeeId); if (!id) continue;
    let r = exact.get(id) || loose.get(bare(id));
    if (!r) { r = { employeeId: id, employeeName: '', groupCode: '', basicSalary: '', joiningDate: '', [performanceKey]: '' }; out.push(r); exact.set(id, r); added++; } else if (!seen.has(r)) updated++;
    seen.add(r);
    for (const k of ['employeeName', 'groupCode', 'basicSalary', 'joiningDate', performanceKey]) if (text(p[k]) !== '') r[k] = p[k];
  }
  return { rows: out, added, updated, absent: out.filter(r => !seen.has(r)).length };
}

// list: the employees of public.org_employees
function fromCompany(study, rows, list) {
  const find = groupFinder(study), category = study.entitlement.classificationMode === 'category';
  return merge(rows, list.map(e => ({ employeeId: e.code, employeeName: e.name, basicSalary: e.salary, joiningDate: e.joining_date || '',
    groupCode: category ? find.byName(e.job_family) || find.byName(e.grade) || find.byName(e.job_title) : find.byGrade(e.grade) })), checks.performanceKey(study));
}

// Cells copied from Excel: tabs between columns, quotes around cells that contain line breaks.
function cells(source) {
  const rows = [[]]; let cell = '', quoted = false; const s = String(source).replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === '\t') { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows.map(r => r.map(text)).filter(r => r.some(Boolean));
}

const iso = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return y > 1900 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : ''; };
// Reads a whole column at once, because only the column shows whether the day or the month comes first. An unreadable date becomes ''.
function dates(values) {
  const parts = values.map(v => { const s = digits(v).split(/[ T]/)[0], a = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/), b = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); return a ? { iso: iso(+a[1], +a[2], +a[3]) } : b ? { a: +b[1], b: +b[2], y: +b[3] } : { iso: '' }; });
  const open = parts.filter(p => p.y), dayFirst = open.some(p => p.a > 12), monthFirst = open.some(p => p.b > 12);
  if (open.some(p => p.a !== p.b) && dayFirst === monthFirst) throw new Error('تعذر معرفة ترتيب اليوم والشهر في تاريخ الالتحاق. اجعل التاريخ في الملف بصيغة سنة-شهر-يوم، مثل 2023-07-01، ثم الصقه من جديد.');
  return parts.map(p => !p.y ? p.iso : monthFirst ? iso(p.y, p.a, p.b) : iso(p.y, p.b, p.a));
}

const TITLES = { employeeId: ['الرقم الوظيفي', 'رقم الموظف', 'employeeid', 'employee id', 'employee code', 'code'], employeeName: ['اسم الموظف', 'الاسم', 'employeename', 'employee name', 'name'], groupCode: ['الدرجة / الفئة', 'الدرجة/الفئة', 'الدرجة', 'الفئة', 'المجموعة', 'groupcode', 'grade'],
  basicSalary: ['الراتب الأساسي', 'الراتب', 'basicsalary', 'basic salary', 'salary'], joiningDate: ['تاريخ الالتحاق', 'تاريخ التعيين', 'joiningdate', 'joining date'], performance: ['مستوى الأداء', 'الأداء', 'تقييم الأداء', 'performance', 'individualperformanceid', 'performancelevel'] };

function fromPaste(study, rows, source) {
  const table = cells(source), head = (table.shift() || []).map(plain), key = checks.performanceKey(study), at = {};
  for (const [k, names] of Object.entries(TITLES)) at[k] = head.findIndex(h => names.some(n => plain(n) === h));
  if (at.employeeId < 0) throw new Error('الصف الأول يجب أن يحتوي عناوين الأعمدة، ومنها «الرقم الوظيفي». انسخ الجدول من هنا لتأخذ الترتيب الصحيح.');
  if (!table.length) throw new Error('لا توجد صفوف موظفين تحت العناوين.');
  if (Object.keys(TITLES).every(k => k === 'employeeId' || at[k] < 0)) throw new Error('لم يُعرف أي عمود غير الرقم الوظيفي. راجع عناوين الأعمدة.');
  const get = (r, k) => at[k] < 0 ? '' : text(r[at[k]]), ids = table.map(r => get(r, 'employeeId')), twice = ids.find((v, i) => v && ids.indexOf(v) !== i);
  if (ids.some(v => !v)) throw new Error('يوجد صف بلا رقم وظيفي في البيانات الملصقة.');
  if (twice) throw new Error('الرقم الوظيفي مكرر في البيانات الملصقة: ' + twice);
  const find = groupFinder(study), levels = new Map(checks.reference(study).levels.flatMap(p => [[plain(p.label), p.code], [plain(p.code), p.code]])), joined = dates(table.map(r => get(r, 'joiningDate')));
  const bad = table.findIndex((r, i) => get(r, 'joiningDate') && !joined[i]); if (bad >= 0) throw new Error(`تاريخ الالتحاق غير صحيح للموظف ${ids[bad]}: ${get(table[bad], 'joiningDate')}`);
  return merge(rows, table.map((r, i) => { const g = get(r, 'groupCode'), p = get(r, 'performance');
    // an unknown group or level is kept as written, so the page marks it
    return { employeeId: ids[i], employeeName: get(r, 'employeeName').replace(/^'(?=[=+\-@])/, ''), groupCode: g && (find.byCode(g) || find.byGrade(g) || find.byName(g) || g), basicSalary: digits(get(r, 'basicSalary')).replace(/,/g, ''), joiningDate: joined[i], [key]: p && (levels.get(plain(p.split('،')[0])) || p) }; }), key);
}

// The table as text for Excel. A name that Excel would read as a formula gets a leading quote, removed again by fromPaste.
function toCopy(study, rows) {
  const key = checks.performanceKey(study), levels = new Map(checks.reference(study).levels.map(p => [p.code, study.studyType === 'Bonus' ? p.code : p.label]));
  const cell = v => { const s = text(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(s) ? "'" + s : s; };
  return [['الرقم الوظيفي', 'اسم الموظف', 'الدرجة / الفئة', 'الراتب الأساسي', 'تاريخ الالتحاق', 'مستوى الأداء'], ...rows.map(r => [r.employeeId, r.employeeName, r.groupCode, r.basicSalary, r.joiningDate, levels.get(r[key]) || r[key]])].map(r => r.map(cell).join('\t')).join('\n');
}

return { groupFinder, merge, fromCompany, fromPaste, toCopy, dates };
});
