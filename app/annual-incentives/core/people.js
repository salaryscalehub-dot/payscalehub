// Filling the study's employees from an uploaded file or a pasted Excel table. No screen code here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./increment.js'), require('./checks.js'));
  else root.INCCore.people = factory(root.INCCore.increment, root.INCCore.checks);
})(typeof self !== 'undefined' ? self : this, function (increment, checks) {
'use strict';
const text = v => String(v == null ? '' : v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim(), plain = v => text(v).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
const digits = v => text(v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0).replace(/٫/g, '.').replace(/٬/g, '');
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

// Cells copied from Excel: tabs between columns, quotes around cells that contain line breaks.
const cells = source => split(source, '\t').map(r => r.map(text)).filter(r => r.some(Boolean));
function split(source, separator) {
  const rows = [[]]; let cell = '', quoted = false; const s = String(source).replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === separator) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

const iso = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return y > 1900 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : ''; };
// Reads a whole column at once, because only the column shows whether the day or the month comes first. An unreadable date becomes ''.
function dates(values) {
  const parts = values.map(v => { const s = digits(v).split(/[ T]/)[0], a = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/), b = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); return a ? { iso: iso(+a[1], +a[2], +a[3]) } : b ? { a: +b[1], b: +b[2], y: +b[3] } : { iso: '' }; });
  const open = parts.filter(p => p.y), dayFirst = open.some(p => p.a > 12), monthFirst = open.some(p => p.b > 12);
  if (open.some(p => p.a !== p.b) && dayFirst === monthFirst) throw new Error('تعذر معرفة ترتيب اليوم والشهر في تاريخ الالتحاق. اجعل التاريخ في الملف بصيغة سنة-شهر-يوم، مثل \u20662023-07-01\u2069، ثم الصقه من جديد.');
  return parts.map(p => !p.y ? p.iso : monthFirst ? iso(p.y, p.a, p.b) : iso(p.y, p.b, p.a));
}

// field: [title in the template, other accepted names]. The English names are those of the original templates.
const FIELDS = {
  employeeId: ['الرقم الوظيفي', 'رقم الموظف', 'كود الموظف', 'Employee ID', 'Employee Code', 'Employee No', 'Employee Number', 'Code'],
  employeeName: ['اسم الموظف', 'الاسم', 'Employee Name', 'Name'],
  groupCode: ['الدرجة / الفئة', 'الدرجة', 'الفئة', 'المجموعة', 'الدرجة الوظيفية', 'كود الدرجة', 'كود الفئة', 'كود المجموعة', 'Grade / Level Code', 'Grade Code', 'Category Code', 'Grade / Category', 'Group Code', 'Grade', 'Category'],
  basicSalary: ['الراتب الأساسي', 'الراتب', 'الراتب الحالي', 'الراتب الأساسي الشهري', 'Basic Salary', 'Salary', 'Current Salary'],
  joiningDate: ['تاريخ الالتحاق', 'تاريخ التعيين', 'تاريخ المباشرة', 'Joining Date', 'Join Date', 'Hire Date'],
  performance: ['مستوى الأداء', 'الأداء', 'تقييم الأداء', 'معرف الأداء الفردي', 'رمز مستوى الأداء', 'Performance', 'Individual Performance ID', 'Performance Level']
};
const NAMES = Object.keys(FIELDS), squash = v => plain(v).replace(/[\s_\-.()*:/]/g, ''), COLUMN = new Map(NAMES.flatMap(k => FIELDS[k].map(n => [squash(n), k])));

// '' when empty, null when not a clear amount: "12.500,00" is refused rather than read as 12.5.
function amount(v) {
  const s = digits(text(v).replace(/[٬،]/g, ',')).replace(/ريال|ر\.س\.?|SAR|SR/gi, '').trim();
  if (s === '') return text(v) ? null : '';
  return /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : null;
}

// Turns the written grades and levels into the study's codes. An unknown value stays as written, so the page marks it.
// legend: what the codes mean in the file itself, from legendOf.
function readers(study, groups, legend = new Map()) {
  const find = groupFinder(study), levels = new Map(checks.reference(study).levels.flatMap(p => [[plain(p.label), p.code], [plain(p.code), p.code]]));
  // "G03" can be the third group or grade 3. The column holds grades only when it has a number above every code of the study, like "G08" with three groups.
  // A missing code below that, like "G03" among G01, G02 and G04, is refused and never guessed.
  const number = v => Number((/^G(\d+)$/i.exec(text(v)) || [])[1]) || 0, highest = Math.max(0, ...checks.reference(study).groups.map(g => number(g.code)));
  const grades = groups.some(v => !legend.has(text(v).toUpperCase()) && number(v) > highest && find.byGrade(v));
  const group = v => { const own = legend.get(text(v).toUpperCase()); return own ? own.code || `${v} (${own.means})` : (grades && find.byGrade(v)) || find.byCode(v) || (!number(v) && find.byGrade(v)) || find.byName(v) || v; };
  return { grades, group: v => v && group(v), level: v => v && (levels.get(plain(v.split('،')[0])) || levels.get(plain(v)) || v) };
}

// ---------- an uploaded file. Nothing is stored here ----------
function decode(bytes) {
  const b = new Uint8Array(bytes);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1256').decode(b); }   // Arabic Excel saves plain CSV this way
}
function parseCsv(source) {
  // The separator is the one that shows the most known column names: "9500,5" in a file separated by ; also contains commas.
  const s = source.replace(/^\uFEFF/, ''), head = s.split(/\r?\n/, 10).join('\n'), known = d => Math.max(...split(head, d).map(r => r.filter(c => COLUMN.has(squash(c))).length));
  return split(s, [',', ';', '\t'].sort((a, b) => known(b) - known(a))[0]);
}
// Every date alone, so one unclear date does not stop the file. Excel may give a date, or its day number.
function fileDates(values) {
  const written = values.map(v => { if (v instanceof Date) return isNaN(v) ? '?' : v.toISOString().slice(0, 10); const s = digits(v); return /^\d{5}(\.\d+)?$/.test(s) ? new Date(Math.round((Math.floor(Number(s)) - 25569) * 864e5)).toISOString().slice(0, 10) : s; });
  try { return dates(written).map(iso => ({ iso })); } catch (e) { return written.map(v => { try { return { iso: dates([v])[0] }; } catch (x) { return { iso: '', unclear: true }; } }); }
}
const shown = v => v instanceof Date ? (isNaN(v) ? '' : v.toISOString().slice(0, 10)) : text(v);

// A template carries a list of its codes with the grades or the category of each. The same code can mean another group in this study, when the
// template belongs to another study or the groups changed since. So a code is read by its meaning: code -> { means, code: the study's code or '' }.
const LEGEND = new Set(['أكواد الدرجات أو الفئات', 'الدرجات أو الفئات المعتمدة في هذه الدراسة', 'الأكواد المعتمدة', 'Approved Grade Codes', 'Approved Category Codes'].map(squash));
function legendOf(study, tables) {
  const e = study.entitlement, isBonus = study.studyType === 'Bonus', ref = checks.reference(study), out = new Map(), same = (a, b) => a && b && a.prefix === b.prefix && a.n === b.n;
  const groupOf = means => {
    if (e.classificationMode !== 'grade') return e.rows.findIndex(r => plain(isBonus ? r.name : r.categoryName) === plain(means));
    const m = /^(?:من\s+)?(.+?)\s*(?:–|إلى)\s*(.+)$/.exec(means), a = m && grade(m[1]), b = m && grade(m[2]);
    return e.rows.findIndex(r => same(grade(isBonus ? r.from : r.gradeFrom), a) && same(grade(isBonus ? r.to : r.gradeTo), b));
  };
  for (const t of tables) t.forEach((row, y) => (row || []).forEach((c, x) => {
    if (!LEGEND.has(squash(shown(c)))) return;
    for (let i = y + 1; i < t.length; i++) { const code = shown((t[i] || [])[x]), means = shown((t[i] || [])[x + 1]); if (!code) break; const at = means ? groupOf(means) : -1; if (means) out.set(code.toUpperCase(), { means, code: at < 0 ? '' : ref.groups[at].code }); }
  }));
  return out;
}

// tables: one or more sheets, each a 2D array. Returns { problem, missing } or { rows, list: [{ line, row, why }], ignored, notes }.
function fromFile(study, tables) {
  let table = null, best = { at: -1, found: 0 };   // the column names may be below a title: the first 10 rows are searched
  for (const t of tables) t.slice(0, 10).forEach((r, at) => { const found = new Set((r || []).map(c => COLUMN.get(squash(shown(c)))).filter(Boolean)).size; if (found > best.found) { best = { at, found }; table = t; } });
  if (best.found < 2) return { problem: 'لم نجد أسماء الأعمدة في الملف. الأعمدة المطلوبة:', missing: NAMES.map(k => FIELDS[k][0]) };
  const at = {}, ignored = [], twice = [], key = checks.performanceKey(study);
  table[best.at].forEach((c, i) => { const s = shown(c), k = COLUMN.get(squash(s)); if (!k) { if (s) ignored.push(s); } else if (k in at) twice.push(s); else at[k] = i; });
  const missing = NAMES.filter(k => !(k in at)).map(k => FIELDS[k][0]);
  if (missing.length) return { problem: 'الملف تنقصه أعمدة لازمة:', missing };
  if (twice.length) return { problem: 'يوجد أكثر من عمود للمعلومة نفسها: ' + twice.join('، ') + '. أبقِ عموداً واحداً ثم أعد الرفع.', missing: [] };
  const lines = []; for (let i = best.at + 1; i < table.length; i++) if ((table[i] || []).some(c => shown(c) !== '')) lines.push([i + 1, table[i]]);
  if (!lines.length) return { problem: 'الملف لا يحتوي على أي موظف.', missing: [] };
  if (lines.length > 10000) return { problem: 'عدد الموظفين في الملف أكبر من الحد المسموح، وهو 10,000 موظف لكل دراسة.', missing: [] };

  const raw = lines.map(([, r]) => Object.fromEntries(NAMES.map(k => [k, shown(r[at[k]])]))), legend = legendOf(study, tables), read = readers(study, raw.map(r => r.groupCode), legend), joined = fileDates(lines.map(([, r]) => r[at.joiningDate]));
  const rows = raw.map((r, i) => ({ employeeId: digits(r.employeeId), employeeName: r.employeeName.replace(/^'(?=[=+\-@])/, ''), groupCode: read.group(r.groupCode), basicSalary: amount(r.basicSalary) || '', joiningDate: joined[i].iso, [key]: read.level(r.performance) }));
  // the same checks as the table and the save
  const list = checks.employees(study, checks.reference(study), rows).map((x, i) => ({ line: lines[i][0], row: rows[i], why: Object.entries(x.errors).map(([k, m]) => {
    const field = k === key ? 'performance' : k, value = raw[i][field]; if (!value) return `${FIELDS[field][0]}: الخانة فارغة`;
    if (field === 'joiningDate' && joined[i].unclear) return 'ترتيب اليوم والشهر غير واضح في تاريخ الالتحاق: ' + value + '. اكتبه سنة ثم شهراً ثم يوماً، مثل 2020-03-25';
    return m.replace(/\.$/, '') + ': ' + (field === 'groupCode' ? rows[i].groupCode : value); }) }));
  const good = list.filter(x => !x.why.length), pay = good.map(x => Number(x.row.basicSalary)).sort((a, b) => a - b), median = pay[pay.length >> 1], odd = good.filter(x => x.row.basicSalary > median * 10 || x.row.basicSalary < median / 10), notes = [];
  if (odd.length) notes.push(`رواتب بعيدة جداً عن بقية الموظفين، تحقق منها: ${odd.slice(0, 5).map(x => `${x.row.employeeId} (${Number(x.row.basicSalary).toLocaleString('en-US')})`).join('، ')}${odd.length > 5 ? '، وغيرها' : ''}.`);
  const late = good.filter(x => x.row.joiningDate > study.periodEnd).length; if (late) notes.push(`موظفون التحاقهم بعد نهاية فترة الدراسة: ${late.toLocaleString('en-US')}. يُحفظون معها، ومبلغهم صفر.`);
  const moved = [...new Set(raw.map(r => text(r.groupCode).toUpperCase()))].filter(c => legend.has(c) && legend.get(c).code && legend.get(c).code !== c);
  if (moved.length) notes.push(`أكواد ملفك مرتبة بطريقة مختلفة عن أكواد الدراسة، فربطنا كل كود بالمجموعة المطابقة لوصفه في الملف: ${moved.map(c => `${c} (${legend.get(c).means}) هو ${legend.get(c).code} في الدراسة`).join('، ')}.`);
  if (read.grades) notes.push('قُرئ عمود الدرجة على أنه درجات الموظفين، وليس أكواد المجموعات. تحقق من التوزيع أدناه.');
  if (ignored.length) notes.push('أعمدة لن تُستورد: ' + ignored.slice(0, 10).join('، ') + (ignored.length > 10 ? '، وغيرها' : '') + '.');
  return { list, notes };
}
// What putting these rows in place of the current ones does.
function compare(rows, current, key) {
  const same = (a, b) => ['employeeName', 'groupCode', 'joiningDate', key].every(k => text(a[k]) === text(b[k])) && Number(a.basicSalary) === Number(b.basicSalary), now = new Map(current.map(r => [text(r.employeeId), r])), next = new Map(rows.map(r => [r.employeeId, r])), ids = [...next.keys()];
  return { added: ids.filter(id => !now.has(id)).length, changed: ids.filter(id => now.has(id) && !same(next.get(id), now.get(id))).length, removed: [...now.keys()].filter(id => !next.has(id)).length };
}

function fromPaste(study, rows, source) {
  const table = cells(source), head = (table.shift() || []).map(h => COLUMN.get(squash(h))), key = checks.performanceKey(study), at = {};
  for (const k of NAMES) at[k] = head.indexOf(k);
  if (at.employeeId < 0) throw new Error('الصف الأول يجب أن يحتوي عناوين الأعمدة، ومنها «الرقم الوظيفي». انسخ الجدول من هنا لتأخذ الترتيب الصحيح.');
  if (!table.length) throw new Error('لا توجد صفوف موظفين تحت العناوين.');
  if (NAMES.every(k => k === 'employeeId' || at[k] < 0)) throw new Error('لم يُعرف أي عمود غير الرقم الوظيفي. راجع عناوين الأعمدة.');
  const get = (r, k) => at[k] < 0 ? '' : text(r[at[k]]), ids = table.map(r => digits(get(r, 'employeeId'))), twice = ids.find((v, i) => v && ids.indexOf(v) !== i);
  if (ids.some(v => !v)) throw new Error('يوجد صف بلا رقم وظيفي في البيانات الملصقة.');
  if (twice) throw new Error('الرقم الوظيفي مكرر في البيانات الملصقة: ' + twice);
  const read = readers(study, table.map(r => get(r, 'groupCode'))), pay = table.map(r => amount(get(r, 'basicSalary'))), joined = dates(table.map(r => get(r, 'joiningDate')));
  const bad = table.findIndex((r, i) => get(r, 'joiningDate') && !joined[i]); if (bad >= 0) throw new Error(`تاريخ الالتحاق غير صحيح للموظف ${ids[bad]}: ${get(table[bad], 'joiningDate')}`);
  const unclear = pay.indexOf(null); if (unclear >= 0) throw new Error(`الراتب ليس رقماً واضحاً للموظف ${ids[unclear]}: ${get(table[unclear], 'basicSalary')}`);
  return merge(rows, table.map((r, i) => ({ employeeId: ids[i], employeeName: get(r, 'employeeName').replace(/^'(?=[=+\-@])/, ''), groupCode: read.group(get(r, 'groupCode')), basicSalary: pay[i], joiningDate: joined[i], [key]: read.level(get(r, 'performance')) })), key);
}

// The table as text for Excel. A name that Excel would read as a formula gets a leading quote, removed again by fromPaste.
function toCopy(study, rows) {
  const key = checks.performanceKey(study), levels = new Map(checks.reference(study).levels.map(p => [p.code, study.studyType === 'Bonus' ? p.code : p.label]));
  const cell = v => { const s = text(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(s) ? "'" + s : s; };
  return [NAMES.map(k => FIELDS[k][0]), ...rows.map(r => [r.employeeId, r.employeeName, r.groupCode, r.basicSalary, r.joiningDate, levels.get(r[key]) || r[key]])].map(r => r.map(cell).join('\t')).join('\n');
}

return { FIELDS, decode, parseCsv, fromFile, compare, fromPaste, toCopy, dates };
});
