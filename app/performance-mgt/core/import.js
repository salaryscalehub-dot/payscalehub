// Reads and checks an employee file for one study (PER-021). Nothing here touches the page or the network.
// The original reads CSV only, needs the same columns and shows the same errors on the page after saving; here they are shown by row before saving.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.PERCore = root.PERCore || {}).importer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const MAX_ROWS = 5000, MAX_TEXT = 200;
// [field, title, other accepted column names, example]
const FIELDS = [
  ['employee_number', 'الرقم الوظيفي', ['رقم الموظف', 'كود الموظف', 'Employee ID', 'Employee Code', 'Employee No', 'Employee Number', 'Emp ID'], '0012'],
  ['employee_name', 'اسم الموظف', ['الاسم', 'Employee Name', 'Name'], 'موظف 12'],
  ['email', 'البريد الإلكتروني', ['البريد', 'الإيميل', 'Email', 'E-mail', 'Email Address', 'Work Email'], 'employee@example.com'],
  ['job_title', 'المسمى الوظيفي', ['المسمى', 'Job Title', 'Title'], 'محاسب'],
  ['department', 'الإدارة', ['Department', 'Dept'], 'الإدارة المالية'],
  ['job_family', 'العائلة الوظيفية', ['العائلة', 'Job Family', 'Family'], 'المالية'],
  ['manager_number', 'الرقم الوظيفي للمدير المباشر', ['رقم المدير المباشر', 'رقم المدير', 'كود المدير المباشر', 'كود المدير', 'Manager ID', 'Manager Code', 'Manager Number', 'Direct Manager ID', 'Direct Manager Code'], '0003']
];
const fields = technical => FIELDS.filter(f => technical || f[0] !== 'job_family');          // the family is asked for only when technical competencies are on
const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
const text = v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const key = v => text(v).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ـ/g, '').replace(/[\s_\-.()*:]/g, '');
const COLUMN = new Map(FIELDS.flatMap(([f, title, names]) => [title, ...names].map(n => [key(n), f])));
const bare = n => n.replace(/^0+(?=.)/, ''), validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function decode(bytes) {
  const b = new Uint8Array(bytes);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1256').decode(b); }   // Arabic Excel saves plain CSV this way
}
function parseCsv(source) {
  const s = source.replace(/^\uFEFF/, ''), head = s.split(/\r?\n/).slice(0, 10), count = d => Math.max(...head.map(l => l.split(d).length)), sep = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
  const rows = []; let row = [], cell = '', quoted = false;
  const endCell = () => { row.push(cell); cell = ''; }, endRow = () => { endCell(); rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) endCell();
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; endRow(); }
    else cell += c;
  }
  if (cell !== '' || row.length) endRow();
  return rows;
}
// Column names may be below a title: the first 10 rows are searched.
function findHeader(table) {
  let best = { at: -1, found: 0 };
  table.slice(0, 10).forEach((r, at) => { const found = new Set((r || []).map(c => COLUMN.get(key(c))).filter(Boolean)).size; if (found > best.found) best = { at, found }; });
  return best;
}

// Numbers of the people who manage each other in a circle. up: number -> manager number.
function circles(up) {
  const done = new Set(), inside = new Set();
  for (const start of up.keys()) {
    const path = [], at = new Map(); let n = start;
    while (up.has(n) && !done.has(n) && !at.has(n)) { at.set(n, path.length); path.push(n); n = up.get(n); }
    if (at.has(n) && path.length - at.get(n) > 1) path.slice(at.get(n)).forEach(x => inside.add(x));   // one person alone is "manager of himself", reported apart
    path.forEach(x => done.add(x));
  }
  return inside;
}

// tables: one or more sheets, each a 2D array. technical: technical competencies are on. top: number of the top manager, who needs no manager.
// Returns { problem, missing } or { rows, errors, warnings, ignored }. errors stop the upload; warnings are saved and stay marked on the page, as in the original.
function check(tables, technical, top) {
  let table = null, header = { at: -1, found: 0 };
  tables.forEach(t => { const h = findHeader(t); if (h.found > header.found) { table = t; header = h; } });
  const wanted = fields(technical), titles = wanted.map(f => f[1]);
  if (header.found < 2) return { problem: 'لم نجد أسماء الأعمدة في الملف.', missing: titles };
  const at = {}, ignored = [], repeated = [];
  table[header.at].forEach((c, i) => { const f = COLUMN.get(key(c)); if (!f || !wanted.some(w => w[0] === f)) { if (text(c)) ignored.push(text(c)); } else if (f in at) repeated.push(text(c)); else at[f] = i; });
  const missing = wanted.filter(([f]) => !(f in at)).map(f => f[1]);
  if (missing.length) return { problem: 'الملف تنقصه أعمدة لازمة:', missing };
  if (repeated.length) return { problem: 'يوجد عمود مكرر في الملف: ' + repeated.join('، ') + '. أبقِ عموداً واحداً ثم أعد الرفع.', missing: [] };
  const lines = []; for (let i = header.at + 1; i < table.length; i++) if ((table[i] || []).some(c => text(c) !== '')) lines.push([i + 1, table[i]]);
  if (!lines.length) return { problem: 'الملف لا يحتوي على أي موظف.', missing: [] };
  if (lines.length > MAX_ROWS) return { problem: 'عدد الموظفين في الملف أكبر من الحد المسموح (5,000).', missing: [] };

  const list = lines.map(([line, r]) => { const row = {}; FIELDS.forEach(([f]) => { const v = f in at ? text(r[at[f]]) : ''; row[f] = /_number$/.test(f) ? digits(v) : v; }); return { line, row }; });
  const where = new Map(), loose = new Map(), up = new Map();
  list.forEach(({ line, row }) => { const n = row.employee_number; if (!n) return; where.set(n, (where.get(n) || []).concat(line)); loose.set(bare(n), n); if (row.manager_number) up.set(n, row.manager_number); });
  const ring = circles(up), errors = [], warnings = [];
  for (const { line, row } of list) {
    const n = row.employee_number, m = row.manager_number, stop = [], warn = [], same = where.get(n) || [];
    if (!n) stop.push('الرقم الوظيفي فارغ'); else if (same.length > 1) stop.push('الرقم الوظيفي مكرر في الصفوف ' + same.slice(0, 5).join('، ') + (same.length > 5 ? '، وغيرها' : ''));
    wanted.forEach(([f, title]) => { if (row[f].length > MAX_TEXT) stop.push(title + ': النص أطول من 200 حرف'); });
    const empty = wanted.filter(([f]) => !row[f] && f !== 'employee_number' && f !== 'manager_number').map(f => f[1]); if (empty.length) warn.push('ينقصه: ' + empty.join('، '));
    if (row.email && !validEmail(row.email)) warn.push('البريد الإلكتروني غير صحيح: ' + row.email);
    if (!m) { if (n !== top) warn.push('بلا مدير مباشر. إن كان المسؤول الإداري الأعلى فحدده بعد الحفظ'); }
    else if (m === n) warn.push('الموظف لا يمكن أن يكون مديراً لنفسه');
    else if (!where.has(m)) warn.push('المدير المباشر غير موجود في الملف: ' + m + (loose.has(bare(m)) ? '. هل تقصد ' + loose.get(bare(m)) + '؟' : ''));
    else if (ring.has(n)) warn.push('تبعية دائرية: يصل تسلسل مديريه إليه من جديد');
    const item = why => ({ line, number: n, name: row.employee_name, why });
    if (stop.length) errors.push(item(stop.concat(warn))); else if (warn.length) warnings.push(item(warn));
  }
  return { rows: list.map(x => x.row), errors, warnings, ignored };
}

// What saving the file does to a study. old: rows saved now. used: { goals: numbers, evaluations: [{ employee, evaluator }], links: numbers } already in the study.
function compare(rows, old, used) {
  const next = new Map(rows.map(r => [r.employee_number, r])), now = new Map(old.map(r => [r.employee_number, r])), same = (a, b) => FIELDS.every(([f]) => (a[f] || '') === (b[f] || ''));
  const removed = old.filter(r => !next.has(r.employee_number)), gone = new Set(removed.map(r => r.employee_number));
  // The same rule as the database: another name and another e-mail under the same number is another person, whose links stop.
  const replaced = old.filter(r => { const x = next.get(r.employee_number); return x && x.employee_name !== r.employee_name && x.email !== r.email; }), other = new Set(replaced.map(r => r.employee_number));
  const chain = (map, n) => { const d = (map.get(n) || {}).manager_number; return [d, (map.get(d) || {}).manager_number].filter(Boolean); };
  const goals = new Set(used.goals), rated = new Set(used.evaluations.map(e => e.employee)), loose = new Map(rows.map(r => [bare(r.employee_number), r.employee_number]));
  return {
    added: rows.filter(r => !now.has(r.employee_number)).length, changed: rows.filter(r => now.has(r.employee_number) && !same(r, now.get(r.employee_number))).length, removed, replaced,
    removedWithGoals: removed.filter(r => goals.has(r.employee_number)).length, removedRated: removed.filter(r => rated.has(r.employee_number)).length, replacedWithData: replaced.filter(r => goals.has(r.employee_number) || rated.has(r.employee_number)).length,
    links: used.links.filter(n => gone.has(n) || other.has(n)).length,
    lostEvaluations: used.evaluations.filter(e => next.has(e.employee) && chain(now, e.employee).includes(e.evaluator) && !chain(next, e.employee).includes(e.evaluator)).length,
    zeros: removed.filter(r => loose.has(bare(r.employee_number))).map(r => [r.employee_number, loose.get(bare(r.employee_number))])
  };
}
return { FIELDS, fields, decode, parseCsv, check, compare };
});
