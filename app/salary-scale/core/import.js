// Reads and checks an employee file (SAL-016). New code: the Google tool has no import. Nothing here touches the page or the network.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./server.js'));
  else (root.SSCore = root.SSCore || {}).importer = factory(root.SSCore.server);
})(typeof self !== 'undefined' ? self : this, function (server) {
'use strict';
const MARKET = ['p10', 'p25', 'p50', 'p75', 'p90'], MAX_ROWS = 5000, MAX_AMOUNT = 1e9;
// [field, Arabic title, accepted column names]. The first English name is the one the tool itself exports.
const FIELDS = [
  ['code', 'كود الموظف', ['Employee ID', 'Employee Code', 'Emp ID', 'Employee No', 'Employee Number', 'الرقم الوظيفي', 'رقم الموظف', 'كود الموظف']],
  ['name', 'اسم الموظف', ['Employee Name', 'Name', 'الاسم', 'اسم الموظف']],
  ['title', 'المسمى الوظيفي', ['Job Title', 'Title', 'المسمى', 'المسمى الوظيفي']],
  ['family', 'العائلة الوظيفية', ['Job Family', 'Family', 'العائلة', 'العائلة الوظيفية']],
  ['nationality', 'الجنسية', ['Nationality', 'مجموعة الجنسية', 'الجنسية']],
  ['grade', 'الدرجة الوظيفية', ['Grade', 'Job Grade', 'الدرجة', 'الدرجة الوظيفية']],
  ['salary', 'الراتب الحالي', ['Current Salary', 'Basic Salary', 'Salary', 'الراتب', 'الراتب الأساسي', 'الراتب الحالي']],
  ...MARKET.map(p => [p, p.toUpperCase(), [p]]),
  // for the incentives and performance tools; stored apart from the salaries (SAL-022)
  ['joined', 'تاريخ الالتحاق', ['Joining Date', 'Join Date', 'Hire Date', 'Hiring Date', 'Date of Joining', 'تاريخ التعيين', 'تاريخ المباشرة', 'تاريخ الالتحاق']],
  ['email', 'البريد الإلكتروني', ['Email', 'E-mail', 'Email Address', 'Work Email', 'البريد', 'الإيميل', 'البريد الإلكتروني']],
  ['department', 'الإدارة', ['Department', 'Dept', 'الإدارة']],
  ['manager', 'رقم المدير المباشر', ['Manager ID', 'Manager Code', 'Manager Employee ID', 'Direct Manager ID', 'Direct Manager Code', 'كود المدير', 'رقم المدير', 'كود المدير المباشر', 'رقم المدير المباشر']]
];
const EXTRA = ['joined', 'email', 'department', 'manager'];
const REQUIRED = FIELDS.slice(0, 7).filter(f => f[0] !== 'grade');   // most companies have no grades (SAL-021)
const NATIONALITIES = { saudi: 'Saudi', 'سعودي': 'Saudi', 'سعوديه': 'Saudi', arab: 'Arab', 'عربي': 'Arab', 'عربيه': 'Arab', eastern: 'Eastern', 'شرقي': 'Eastern', 'شرقيه': 'Eastern', western: 'Western', 'غربي': 'Western', 'غربيه': 'Western' };

const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
const text = v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const key = v => text(v).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ـ/g, '').replace(/[\s_\-.()*:]/g, '');
const COLUMN = new Map(FIELDS.flatMap(([f, , names]) => names.map(n => [key(n), f])));

// '' when empty, null when not a clear amount. "12.500,00" is refused rather than read as 12.5.
function amount(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (v instanceof Date || typeof v === 'boolean') return null;
  const s = digits(text(v)).replace(/(ريال|ر\.س\.?|SAR|SR)/gi, '').replace(/٬/g, ',').replace(/٫/g, '.').trim();
  if (s === '') return text(v) ? null : '';
  return /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(s) ? Number(s.replace(/,/g, '')) : null;
}
// "5", "g5", "Grade 5" and "الدرجة 5" are the same grade.
function grade(v) { const m = digits(text(v)).match(/^(?:g|grade|الدرجة|درجة)?[\s\-_]*0*([1-9]\d?)(?:\.0+)?$/i); return m ? 'G' + m[1] : null; }

// '' when empty, null when unclear, else YYYY-MM-DD. Day before month, as written in the region; Hijri years are refused, not guessed.
function isoDate(v) {
  let y, m, d;
  if (typeof v === 'number' || /^\d{5}$/.test(digits(text(v)))) { const n = Number(digits(text(v))); if (!(n > 10000 && n < 80000)) return null; v = new Date(Math.round((Math.floor(n) - 25569) * 864e5)); }   // Excel day number
  if (v instanceof Date) { if (isNaN(v)) return null; [y, m, d] = [v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate()]; }
  else {
    const s = digits(text(v)).replace(/[T ]\d{1,2}:\d{2}.*$/, ''); if (!s) return ''; let g;
    if ((g = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = g.slice(1).map(Number); else if ((g = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [d, m, y] = g.slice(1).map(Number); else return null;
  }
  const real = new Date(Date.UTC(y, m - 1, d)); if (y < 1940 || y > new Date().getFullYear() + 1 || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) return null;
  return real.toISOString().slice(0, 10);
}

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

// tables: one or more sheets, each a 2D array. Returns { problem } or the checked rows.
function check(tables) {
  let table = null, header = { at: -1, found: 0 };
  tables.forEach(t => { const h = findHeader(t); if (h.found > header.found) { table = t; header = h; } });
  const titles = REQUIRED.map(f => f[1]);
  if (header.found < 2) return { problem: 'لم نجد أسماء الأعمدة في الملف.', missing: titles };
  const at = {}, ignored = [], repeated = [];
  table[header.at].forEach((c, i) => { const f = COLUMN.get(key(c)); if (!f) { if (text(c)) ignored.push(text(c)); } else if (f in at) repeated.push(text(c)); else at[f] = i; });
  const missing = REQUIRED.filter(([f]) => !(f in at)).map(f => f[1]);
  if (missing.length) return { problem: 'الملف تنقصه أعمدة لازمة.', missing };
  if (repeated.length) return { problem: 'يوجد عمود مكرر في الملف: ' + repeated.join('، ') + '. أبقِ عموداً واحداً ثم أعد الرفع.', missing: [] };

  const hasMarket = MARKET.some(p => p in at), lines = [];
  for (let i = header.at + 1; i < table.length; i++) if ((table[i] || []).some(c => text(c) !== '')) lines.push([i + 1, table[i]]);
  if (!lines.length) return { problem: 'الملف لا يحتوي على أي موظف.', missing: [] };
  if (lines.length > MAX_ROWS) return { problem: 'عدد الموظفين في الملف أكبر من الحد المسموح (5,000).', missing: [] };

  const seen = new Map(); lines.forEach(([, r]) => { const c = text(r[at.code]).toUpperCase(); if (c) seen.set(c, (seen.get(c) || 0) + 1); });
  const accepted = [], rejected = [];
  for (const [line, r] of lines) {
    const get = f => f in at ? r[at[f]] : '', why = [], e = { line, code: text(get('code')), name: text(get('name')), title: text(get('title')), family: text(get('family')), nationality: NATIONALITIES[key(get('nationality'))], grade: grade(get('grade')), salary: amount(get('salary')), joined: isoDate(get('joined')), email: text(get('email')), department: text(get('department')), manager: text(get('manager')) };
    if (!e.code) why.push('كود الموظف فارغ'); else if (seen.get(e.code.toUpperCase()) > 1) why.push('كود الموظف مكرر في الملف');
    if (!e.title) why.push('المسمى الوظيفي فارغ');
    if (!e.family) why.push('العائلة الوظيفية فارغة');
    if (!text(get('nationality'))) why.push('الجنسية فارغة'); else if (!e.nationality) why.push('الجنسية غير معروفة: ' + text(get('nationality')));
    if (!text(get('grade'))) e.grade = ''; else if (!e.grade) why.push('الدرجة غير مفهومة: ' + text(get('grade')) + '. اكتبها رقماً مثل 7، أو اتركها فارغة');
    if (e.salary === '') why.push('الراتب فارغ'); else if (e.salary === null) why.push('الراتب ليس رقماً واضحاً: ' + text(get('salary'))); else if (e.salary <= 0 || e.salary >= MAX_AMOUNT) why.push('الراتب خارج المدى المقبول: ' + text(get('salary')));
    let last = 0;
    for (const p of MARKET) {
      const v = e[p] = amount(get(p)); if (v === '') continue;
      if (v === null || v <= 0 || v >= MAX_AMOUNT) { why.push('قيمة السوق غير صحيحة في عمود ' + p.toUpperCase()); break; }
      if (v < last) { why.push('قيم السوق غير متصاعدة عند ' + p.toUpperCase()); break; } last = v;
    }
    if (why.length) rejected.push({ line, code: e.code, name: e.name, why }); else accepted.push(e);
  }
  const extra = EXTRA.filter(f => f in at), extraNotes = checkExtra(accepted), res = Object.assign({ accepted, rejected, hasMarket, extra, ignored, total: lines.length }, review(accepted, hasMarket));
  res.notes.push(...extraNotes); return res;
}

// The four extra columns never refuse an employee: an unclear value is left empty and reported.
function checkExtra(rows) {
  const codes = new Map(rows.map(r => [r.code.toUpperCase(), r.code])), notes = [], some = l => l.slice(0, 5).join('، ') + (l.length > 5 ? '، وغيرها' : '') + '.', bad = { joined: [], email: [], manager: [] };
  rows.forEach(r => {
    if (r.joined === null) { bad.joined.push(r.code); r.joined = ''; }
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) { bad.email.push(r.code); r.email = ''; }
    if (r.manager) { const m = codes.get(r.manager.toUpperCase()); if (!m || m === r.code) { bad.manager.push(r.code); r.manager = ''; } else r.manager = m; }
  });
  if (bad.joined.length) notes.push(`تاريخ الالتحاق غير واضح لدى ${bad.joined.length} من الموظفين، وسيُترك فارغاً: ${some(bad.joined)} اكتبه يوماً ثم شهراً ثم سنة ميلادية، مثل 25/03/2020.`);
  if (bad.email.length) notes.push(`البريد غير صحيح لدى ${bad.email.length} من الموظفين، وسيُترك فارغاً: ${some(bad.email)}`);
  if (bad.manager.length) notes.push(`رقم المدير المباشر لا يطابق كود موظف آخر بين السجلات المقبولة لدى ${bad.manager.length} من الموظفين، وسيُترك فارغاً: ${some(bad.manager)}`);
  return notes;
}
// Rows for save_org_employee_details, or null when the file has none of the four columns (the stored details then stay).
function details(result) { return result.extra.length ? result.accepted.map(r => ({ code: r.code, joining_date: r.joined, email: r.email, department: r.department, manager_code: r.manager })) : null; }

// Things that do not stop the file but the user should see before approving it.
function review(rows, hasMarket) {
  const notes = [], count = f => { const m = new Map(); rows.forEach(r => m.set(r[f], (m.get(r[f]) || 0) + 1)); return [...m]; };
  const nameless = rows.filter(r => !r.name); nameless.forEach(r => { r.name = r.code; });
  if (nameless.length) notes.push(`اسم الموظف فارغ لدى ${nameless.length} من السجلات المقبولة، وسيظهر كود الموظف مكانه.`);
  const bare = rows.filter(r => !r.grade).length;
  if (bare) notes.push((bare === rows.length ? 'الملف بلا درجات وظيفية.' : `الدرجة فارغة لدى ${bare} من السجلات المقبولة.`) + ' لا يؤثر ذلك في المقارنة الداخلية، فهي تعتمد على المستويات الوظيفية. أما المقارنة السوقية فتحتاج الدرجة.');
  const sorted = rows.map(r => r.salary).sort((a, b) => a - b), median = sorted.length ? sorted[sorted.length >> 1] : 0, odd = rows.filter(r => r.salary > median * 10 || r.salary < median / 10);
  if (odd.length) notes.push(`رواتب بعيدة جداً عن بقية الموظفين، تحقق منها: ${odd.slice(0, 5).map(r => `${r.code} (${r.salary.toLocaleString('en-US')})`).join('، ')}${odd.length > 5 ? '، وغيرها' : ''}.`);
  if (hasMarket) {
    const partial = rows.filter(r => MARKET.some(p => r[p] === '')).length; if (partial) notes.push(`قيم السوق غير مكتملة لدى ${partial} من السجلات المقبولة، ولن يظهر لهم تموضع سوقي.`);
    const first = new Map(); let mixed = false; rows.forEach(r => { const k = r.grade + '|' + r.nationality, v = MARKET.map(p => r[p]).join('|'); if (!first.has(k)) first.set(k, v); else if (first.get(k) !== v) mixed = true; });
    if (mixed) notes.push('توجد قيم سوق مختلفة لموظفين لهم الدرجة والجنسية نفسها. عند الحفظ من صفحة المراجعة تُعتمد قيم أول موظف منهم للجميع.');
  }
  const byNumber = (a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1));
  return { notes, families: count('family').sort((a, b) => b[1] - a[1]), nationalities: count('nationality').sort((a, b) => b[1] - a[1]), grades: count('grade').filter(g => g[0]).sort(byNumber) };
}

// The rows to store, in the shape of the Google sheet. Market values come from the file; when the file has none they are kept from the
// study by grade and nationality, exactly as a save on the review page does. Demo values are never kept.
function toValues(result, current, isDemo) {
  const rows = result.accepted;
  if (!result.hasMarket && !isDemo) return server.prepareSave(current, { rows: rows.map(r => ({ employeeId: r.code, employeeName: r.name, jobTitle: r.title, jobFamily: r.family, nationality: r.nationality, grade: r.grade, currentSalary: r.salary })) }).values;
  return [server.HEADERS.slice()].concat(rows.map(r => {
    const v = [r.code, r.name, r.title, r.nationality, r.family, r.grade, r.salary, r.p10, r.p25, r.p50, r.p75, r.p90], cells = { 'Employee ID': v[0], 'Employee Name': v[1], 'Job Title': v[2], Nationality: v[3], 'Job Family': v[4], Grade: v[5], 'Current Salary': v[6], P10: v[7], P25: v[8], P50: v[9], P75: v[10], P90: v[11] };
    cells['Current Positioning'] = server.calculateCurrentPositioning(cells); return server.HEADERS.map(h => cells[h]);
  }));
}
// What approving the file does to the employees stored now.
function compare(values, current) {
  const code = r => String(r[0]).trim(), now = new Map(current.slice(1).map(r => [code(r), JSON.stringify(r)])), next = new Set(); let added = 0, changed = 0;
  values.slice(1).forEach(r => { next.add(code(r)); if (!now.has(code(r))) added++; else if (now.get(code(r)) !== JSON.stringify(r)) changed++; });
  return { added, changed, removed: [...now.keys()].filter(c => !next.has(c)).length };
}
return { FIELDS, REQUIRED, MARKET, details, decode, parseCsv, check, toValues, compare };
});
