// The eight job levels and the internal comparison (SAL-021). New calculations approved by the owner on 2026-12-25; nothing here is market data.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SSCore = root.SSCore || {}).levels = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
// [name, what it covers, examples]. The level number is the position + 1.
const LEVELS = [
  ['العمالة والخدمات المساندة', 'أعمال يدوية أو خدمية لا تحتاج مؤهلاً متخصصاً', 'عامل، سائق، حارس أمن'],
  ['الموظفون والإداريون', 'تنفيذ أعمال مكتبية أو فنية بإجراءات محددة', 'موظف استقبال، منسق، فني'],
  ['الأخصائيون', 'عمل متخصص يحتاج مؤهلاً في مجاله', 'محاسب، مهندس، أخصائي موارد بشرية'],
  ['الأخصائيون الأوائل والمشرفون', 'خبرة أعلى في التخصص، أو إشراف على فريق صغير', 'محاسب أول، مشرف مبيعات'],
  ['رؤساء الأقسام', 'مسؤولية قسم واحد أو فرع أو مشروع', 'رئيس قسم الرواتب، مدير فرع'],
  ['مدراء الإدارات', 'مسؤولية إدارة كاملة فيها أكثر من قسم', 'مدير الموارد البشرية، المدير المالي'],
  ['المدراء التنفيذيون والنواب', 'مسؤولية قطاع أو أكثر من إدارة', 'نائب الرئيس، المدير التنفيذي للعمليات'],
  ['الرئيس التنفيذي', 'المسؤول الأول عن الشركة', 'الرئيس التنفيذي، المدير العام']
];

// Titles are compared without hamza forms, final ta marbuta, diacritics or punctuation.
const plain = v => String(v == null ? '' : v).toLowerCase().replace(/[\u064B-\u065F\u0640\u200b-\u200f\u202a-\u202e]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^a-z\u0621-\u064a]+/g, ' ').trim();
const has = list => new RegExp('(?:^| )(?:ال|لل)?(?:' + list + ')ه?(?= |$)');
// First match wins, so an exception comes before the general word it contains.
const RULES = [
  [2, has('سكرتير|سكرتاريه|مساعد (?:ال)?(?:اداري|تنفيذي|شخصي)|secretary|(?:executive|administrative|admin|personal) assistant|assistant to')],
  [5, has('مساعد (?:ال)?مدير|نائب (?:ال)?مدير(?! (?:ال)?عام)|مدير مكتب|(?:assistant|deputy|office) manager')],
  [7, has('نائب|vice president|vp|svp|evp|deputy ceo')],
  [8, /^(?:ال)?مدير (?:ال)?عام(?: (?:ال|لل)?شركه)?$|^general manager$/], [8, has('رئيس (?:ال)?تنفيذي|رئيس (?:ال)?مجلس|ceo|chief executive|managing director')],
  [7, has('مدير (?:ال)?(?:تنفيذي|عام)|chief [a-z]+(?: [a-z]+)? officer|cfo|coo|cto|cio|chro|cmo|executive director|executive manager|general manager')],
  [5, has('رئيس|رئيس قسم|مدير (?:ال)?(?:مشروع|مشاريع|فرع|معرض|منتج|حساب|حسابات)|head|(?:project|branch|store|product|account|section) manager')],
  [6, has('مدير|director|manager')],
  [4, has('مشرف|مراقب|قائد فريق|قائد|supervisor|team lead(?:er)?|foreman')],
  [1, has('عامل|عمال|سائق|حارس|حارس امن|رجل امن|نظافه|منظف|فراش|مراسل|طباخ|طاه|حمال|نادل|مضيف|driver|labou?r|labou?rer|worker|cleaner|guard|helper|cook|waiter|office boy|messenger')],
  [4, has('اول|كبير|كبار|خبير|senior|sr|lead|principal|expert')],
  [3, has('اخصائي|اختصاصي|محاسب|مهندس|محلل|مطور|مبرمج|مصمم|محام|محامي|مستشار|مدقق|مراجع|باحث|طبيب|صيدلي|معلم|مدرس|ممرض|مخطط|specialist|accountant|engineer|analyst|developer|programmer|designer|lawyer|auditor|consultant|researcher|doctor|pharmacist|teacher|nurse|planner|officer|buyer')],
  [2, has('موظف|اداري|كاتب|منسق|استقبال|مدخل|كاشير|امين|معقب|مندوب|بائع|فني|مشغل|مساعد|clerk|coordinator|receptionist|cashier|storekeeper|representative|sales(?:man|woman)?|technician|operator|administrator|assistant|data entry|agent')]
];
// 1..8, or 0 when the title says too little: the user then chooses.
function suggest(title) { const t = plain(title); return (RULES.find(([, re]) => re.test(t)) || [0])[0]; }

// Distinct job titles with the number of employees, most employees first.
function titles(rows) {
  const m = new Map(); rows.forEach(r => { const t = String(r['Job Title'] || '').trim(); if (t) m.set(t, (m.get(t) || 0) + 1); });
  return [...m].map(([title, count]) => ({ title, count, suggested: suggest(title) })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'ar'));
}

const cents = v => Math.round(v * 100) / 100;
// Same as PERCENTILE (inclusive) in Excel. sorted: ascending, not empty.
function percentile(sorted, q) { const k = (sorted.length - 1) * q, i = Math.floor(k), a = sorted[i]; return cents(i + 1 < sorted.length ? a + (k - i) * (sorted[i + 1] - a) : a); }

// rows: benchmark rows; levels: { job title: level }; spread: percent around the median.
// Nationality is left out on purpose (the owner's decision): one scale per level for everyone.
function compare(rows, levels, spread) {
  const groups = LEVELS.map(() => []), outside = []; let noLevel = 0, noSalary = 0;
  rows.forEach(r => {
    const title = String(r['Job Title'] || '').trim(), level = Object.hasOwn(levels, title) ? levels[title] : 0, salary = Number(String(r['Current Salary']).replace(/,/g, ''));
    if (!level) noLevel++; else if (!(salary > 0)) noSalary++; else groups[level - 1].push({ code: r['Employee ID'], name: r['Employee Name'], title: r['Job Title'], level, salary });
  });
  const result = groups.map((g, i) => {
    if (!g.length) return { level: i + 1, count: 0 };
    const pay = g.map(e => e.salary).sort((a, b) => a - b), five = [.1, .25, .5, .75, .9].map(q => percentile(pay, q)), mid = five[2], min = cents(mid * (1 - spread / 100)), max = cents(mid * (1 + spread / 100));
    let low = 0, high = 0, cost = 0;
    g.forEach(e => {
      if (e.salary < min) { low++; cost += min - e.salary; outside.push(Object.assign({ limit: min, gap: cents(e.salary - min) }, e)); }
      else if (e.salary > max) { high++; outside.push(Object.assign({ limit: max, gap: cents(e.salary - max) }, e)); }
    });
    return { level: i + 1, count: g.length, five, min, mid, max, low, high, cost: cents(cost), few: g.length < 5 };
  });
  const sum = k => cents(result.reduce((a, r) => a + (r[k] || 0), 0)), filled = result.filter(r => r.count);
  // below the limit first, the largest gap first
  outside.sort((a, b) => (a.gap > 0) - (b.gap > 0) || Math.abs(b.gap) - Math.abs(a.gap));
  return { levels: result, outside, noLevel, noSalary, count: sum('count'), low: sum('low'), high: sum('high'), cost: sum('cost'),
    inverted: filled.slice(1).map((r, i) => [filled[i], r]).filter(([a, b]) => b.mid < a.mid).map(([a, b]) => [a.level, b.level]) };
}
return { LEVELS, suggest, titles, percentile, compare };
});
