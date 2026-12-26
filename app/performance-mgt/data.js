// Reads performance data from Supabase, in the shape core/server.js expects: rows by sheet name, keyed by the original Arabic column names.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PERData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const must = ({ data, error }) => { if (error) throw error; return data; };
const blank = v => v === null || v === undefined ? '' : v;
// The text the original gives for a date and time: Riyadh time, "2026-01-31 14:05:09".
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const time = v => { if (!v) return ''; const p = Object.fromEntries(clock.formatToParts(new Date(v)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`; };

const studyRow = s => ({ 'معرّف الدراسة': s.id, 'رقم الدراسة': s.study_number, 'اسم الدراسة': s.study_name, 'اسم دورة الأداء': s.cycle_name, 'بداية الدورة': blank(s.start_date), 'نهاية الدورة': blank(s.end_date),
  'بداية تحديد الأهداف': blank(s.goals_start), 'بداية التقييم': blank(s.evaluation_start), 'إغلاق التقييم': blank(s.evaluation_end), 'حالة الدراسة': s.status, 'تاريخ الإنشاء': time(s.created_at) });
const settingsRow = s => ({ 'معرّف الدراسة': s.id, 'الأهداف مفعلة': s.axis_goals, 'الجدارات السلوكية مفعلة': s.axis_behavioral, 'الجدارات القيادية مفعلة': s.axis_leadership, 'الجدارات الفنية مفعلة': s.axis_technical,
  'منهجية التقييم': s.method, 'وزن الأهداف': s.weight_goals, 'وزن السلوكية': s.weight_behavioral, 'وزن القيادية': s.weight_leadership, 'وزن الفنية': s.weight_technical, 'وزن المدير المباشر': s.weight_direct, 'وزن المدير الثاني': s.weight_second,
  'مدة اعتماد الموظف بالأيام': s.approval_days, 'المسؤول الإداري الأعلى': s.top_manager, 'حالة روابط الأهداف': s.goal_links_status, 'تاريخ إغلاق روابط الأهداف': time(s.goal_links_closed_at),
  'حالة دورة التقييم': s.cycle_status, 'تاريخ فتح دورة التقييم': time(s.cycle_opened_at), 'تاريخ إغلاق دورة التقييم': time(s.cycle_closed_at) });

// Same rule as synchronizeEmployeeLinks_: the second manager is the manager's manager, when both are in the list.
function employeeRows(rows) {
  const by = new Map(rows.map(r => [r.employee_number, r]));
  return rows.map(r => {
    const direct = by.get(r.manager_number), second = direct && by.get(direct.manager_number);
    return { 'معرّف الدراسة': r.study_id, 'الرقم الوظيفي': r.employee_number, 'اسم الموظف': r.employee_name, 'البريد الإلكتروني': r.email, 'المسمى الوظيفي': r.job_title, 'العائلة الوظيفية': r.job_family, 'فئة الموظف': r.category, 'الإدارة': r.department,
      'الرقم الوظيفي للمدير المباشر': r.manager_number, 'اسم المدير المباشر': direct ? direct.employee_name : '', 'بريد المدير المباشر': direct ? direct.email : '',
      'الرقم الوظيفي للمدير الثاني': second ? second.employee_number : '', 'اسم المدير الثاني': second ? second.employee_name : '', 'بريد المدير الثاني': second ? second.email : '', 'الحالة': r.status };
  });
}
const each = f => rows => rows.map(f);
const TABLES = {
  employees: ['per_employees', 'الموظفون', employeeRows],
  competencies: ['per_competencies', 'الجدارات', each(r => ({ 'معرّف الدراسة': r.study_id, 'معرّف الجدارة': r.id, 'اسم الجدارة': r.name, 'وصف الجدارة': r.description, 'نوع الجدارة': r.kind, 'العائلة الوظيفية': r.job_family, 'الترتيب': r.sort_order, 'فعال': true }))],
  goals: ['per_goals', 'أهداف الموظفين', each(r => ({ 'معرّف الدراسة': r.study_id, 'معرّف الهدف': r.id, 'الرقم الوظيفي للموظف': r.employee_number, 'الرقم الوظيفي للمدير': r.manager_number, 'نوع البند': r.item_type, 'اسم الهدف أو المهمة': r.title, 'وصف الهدف أو المهمة': r.description,
    'النتيجة أو المخرج المتوقع': r.expected_result, 'الوزن': r.weight, 'حالة الهدف': r.status, 'تاريخ الإنشاء': time(r.created_at), 'تاريخ آخر تعديل': time(r.updated_at), 'ملاحظات': r.notes }))],
  evaluations: ['per_evaluations', 'التقييمات', each(r => ({ 'معرّف الدراسة': r.study_id, 'معرّف حزمة التقييم': r.id, 'الرقم الوظيفي للموظف': r.employee_number, 'الرقم الوظيفي للمقيّم': r.evaluator_number, 'صفة المقيّم': r.relation, 'حالة التقييم': r.status, 'وقت الإرسال': time(r.submitted_at),
    'التقييم صالح': r.is_valid ? 'نعم' : 'لا', 'ملاحظات المقيّم': r.notes, 'النتيجة': blank(r.result), 'حالة إرسال النتيجة': r.result_sent_at ? 'تم الإرسال' : '', 'وقت إرسال النتيجة': time(r.result_sent_at) }))],
  scores: ['per_scores', 'درجات التقييم', each(r => ({ 'معرّف الدراسة': r.study_id, 'معرّف حزمة التقييم': r.evaluation_id, 'معرّف البند': r.item_id, 'نوع البند': r.item_type, 'الدرجة': blank(r.score), 'ملاحظة البند': r.note, 'وقت آخر تعديل': time(r.updated_at) }))],
  results: ['per_results', 'النتائج النهائية', each(r => ({ 'معرّف الدراسة': r.study_id, 'الرقم الوظيفي للموظف': r.employee_number, 'اسم الموظف': r.employee_name, 'الإدارة': r.department, 'نتيجة الأهداف': blank(r.goals), 'نتيجة السلوكية': blank(r.behavioral), 'نتيجة القيادية': blank(r.leadership), 'نتيجة الفنية': blank(r.technical),
    'النتيجة النهائية': blank(r.final_score), 'المستوى الوصفي': '', 'حالة اكتمال التقييم': r.completion, 'ملاحظة النتيجة': r.note, 'وقت إصدار التقرير': time(r.issued_at) }))],
  responses: ['per_responses', 'متابعة التقييم', each(r => ({ 'معرّف الدراسة': r.study_id, 'الرقم الوظيفي للموظف': r.employee_number, 'اسم الموظف': r.employee_name, 'الإدارة': r.department, 'حالة رد الموظف': r.response, 'سبب الاعتراض': r.reason, 'وقت الرد': time(r.responded_at), 'حالة معالجة الاعتراض': r.objection_status,
    'شرح المعالجة الداخلي': r.internal_note, 'الرسالة المرسلة للموظف': r.employee_message, 'تاريخ آخر تحديث للمعالجة': time(r.handled_at), 'حالة إرسال النتيجة': r.message_status, 'تاريخ إرسال النتيجة': time(r.message_sent_at), seen: r.handled_at }))]
};

// Suggested competencies: one list per company, shared by its studies.
function proposalRows(rows) {
  const of = kind => rows.filter(r => r.kind === kind).map(r => ({ 'معرّف الجدارة': r.id, 'الترتيب': r.sort_order, 'اسم الجدارة': r.name, 'وصف الجدارة': r.description, 'فعال': true }));
  return { 'مقترحات الجدارات السلوكية': of('سلوكية'), 'مقترحات الجدارات القيادية': of('قيادية') };
}

const studies = async (sb, orgId) => must(await sb.from('per_studies').select('*').eq('org_id', orgId).order('created_at').order('id').limit(1000));

// The API returns at most 1000 rows per request, so read until a page comes back empty.
async function readAll(sb, table, studyId) {
  const all = [];
  for (let last = 0; ;) {
    const page = must(await sb.from(table).select('*').eq('study_id', studyId).gt('row_no', last).order('row_no').limit(1000));
    all.push(...page);
    if (page.length < 1000) return all;
    last = page[page.length - 1].row_no;
  }
}

// Items of an element switched off in the settings are not evaluated. Used by the pages that show scores.
const active = (study, db) => { const on = { 'سلوكية': study.axis_behavioral, 'قيادية': study.axis_leadership, 'فنية': study.axis_technical }; if (db['الجدارات']) db['الجدارات'] = db['الجدارات'].filter(c => on[c['نوع الجدارة']]); if (db['أهداف الموظفين'] && !study.axis_goals) db['أهداف الموظفين'] = []; return db; };

// study: a row from studies(); parts: names from TABLES, only what the screen needs. Returns the db for core/server.js.
async function load(sb, study, parts) {
  const db = { 'الدراسات': [studyRow(study)], 'إعدادات الدراسات': [settingsRow(study)] };
  await Promise.all(parts.map(async part => {
    if (part === 'proposals') return Object.assign(db, proposalRows(must(await sb.from('per_proposals').select('*').eq('org_id', study.org_id).order('kind').order('sort_order').limit(1000))));
    const [table, sheet, map] = TABLES[part]; db[sheet] = map(await readAll(sb, table, study.id));
  }));
  return db;
}

// Company employees (public.org_employees, from the file uploaded in the salary scale tool) into the rows of a study.
// The file fills and updates; it never empties a cell typed here, and never removes anyone. Numbers missing or repeated in the file are skipped.
function mergeEmployees(rows, list) {
  const MAP = { employee_name: 'name', email: 'email', job_title: 'job_title', department: 'department', job_family: 'job_family', manager_number: 'manager_code' }, text = v => String(blank(v)).trim();
  const seen = new Map(); list.forEach(x => { const n = text(x.code); seen.set(n, (seen.get(n) || 0) + 1); });
  const out = rows.map(r => ({ ...r })), by = new Map(out.map(r => [r.employee_number, r])), counts = { added: 0, updated: 0, skipped: 0, absent: 0 };
  list.forEach(x => {
    const n = text(x.code); if (!n || seen.get(n) > 1) return counts.skipped++;
    const old = by.get(n), row = old || { employee_number: n }; let changed = false;
    Object.entries(MAP).forEach(([to, from]) => { const v = text(x[from]).slice(0, 200); if (!old) row[to] = v; else if (v && v !== row[to]) { row[to] = v; changed = true; } });
    if (!old) { out.push(row); counts.added++; } else if (changed) counts.updated++;
  });
  counts.absent = rows.filter(r => !seen.has(r.employee_number)).length;
  return { rows: out, counts };
}

return { studies, load, active, employeeRows, mergeEmployees, PARTS: Object.keys(TABLES).concat('proposals') };
});
