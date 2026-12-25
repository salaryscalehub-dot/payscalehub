// Reads and saves salary scale data in Supabase, in the shape core/server.js expects (2D array, row 0 = headers).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core/server.js'));
  else root.SSData = factory(root.SSCore.server);
})(typeof self !== 'undefined' ? self : this, function (core) {
'use strict';
const COLUMNS = ['employee_code', 'employee_name', 'job_title', 'job_family', 'nationality', 'grade', 'current_salary',
  'p10', 'p25', 'p50', 'p75', 'p90', 'current_positioning'];   // same order as core.HEADERS
const NUMERIC = new Set(['current_salary', 'p10', 'p25', 'p50', 'p75', 'p90']);

// 57014: the database stopped the request at its time limit, and undid it.
const must = ({ data, error }) => { if (error) throw error.code === '57014' ? new Error('الخادم مشغول الآن ولم تكتمل العملية، فلم يتغير شيء من بياناتك. حاول مرة أخرى بعد دقيقة.') : error; return data; };
const toValues = rows => [core.HEADERS.slice()].concat(rows.map(r => COLUMNS.map(c => r[c] === null ? '' : r[c])));
const toRows = values => values.slice(1).map(v => Object.fromEntries(COLUMNS.map((c, i) => [c, NUMERIC.has(c) && v[i] === '' ? null : v[i]])));

const readStudy = async (sb, orgId) => must(await sb.from('ss_studies').select('*').eq('org_id', orgId).maybeSingle());

// The API returns at most 1000 rows per request, so read until a page comes back empty.
async function readEmployees(sb, studyId) {
  const all = [];
  for (let last = 0; ;) {
    const page = must(await sb.from('ss_employees').select('row_no,' + COLUMNS.join(',')).eq('study_id', studyId).gt('row_no', last).order('row_no').limit(1000));
    if (!page.length) return all;
    for (const r of page) all.push(r);
    last = page[page.length - 1].row_no;
  }
}

// { study, values }, or null when the company has no study. Retries if someone saves between two pages.
async function load(sb, orgId) {
  for (let i = 0; i < 4; i++) {
    const study = await readStudy(sb, orgId);
    if (!study) return null;
    const rows = await readEmployees(sb, study.id), after = await readStudy(sb, orgId);
    if (after && after.version === study.version) return { study, values: toValues(rows) };
  }
  throw new Error('البيانات تتغير الآن من مستخدم آخر. حاول مرة أخرى بعد قليل.');
}

// Same result as getStudyInfo in the Google tool.
const studyInfo = study => study ? { 'Company Name': study.company_name, 'Company Field': study.company_field,
  'Selected Companies': study.selected_companies[0] || '', 'Selected Companies List': study.selected_companies.filter(Boolean) } : {};

// Name and sector come from the company information shared by all tools; the study keeps only its own copy of the demo.
const readCompany = async (sb, orgId) => must(await sb.rpc('org_profile', { p_org: orgId })) || {};
// New accounts share one first password; it must be changed before the first employee file.
const needsNewPassword = async sb => must(await sb.rpc('uses_default_password')) === true;

// loaded: result of load(); payload: { rows } from the review page. Returns the new { study, values }.
async function save(sb, loaded, payload) {
  const { values } = core.prepareSave(loaded.values, payload);
  const version = must(await sb.rpc('ss_save_employees', { p_study: loaded.study.id, p_version: loaded.study.version, p_rows: toRows(values) }));
  return { study: Object.assign({}, loaded.study, { version }), values };
}

// Settings of the salary scale page. An unusable spread is stored as the default.
const saveScaleSettings = async (sb, study, { spread, steps, positioning }) => {
  const value = Number(spread); must(await sb.rpc('ss_save_scale_settings', { p_study: study.id, p_spread: value > 0 && value <= 1000 ? value : null, p_steps: Number(steps), p_positioning: positioning }));
};

// { job title: level } as approved by the company; empty when nothing was approved yet.
async function readLevels(sb, studyId) {
  const all = {};
  for (let from = 0; ; from += 1000) {
    const page = must(await sb.from('ss_job_levels').select('job_title,level').eq('study_id', studyId).order('job_title').range(from, from + 999));
    page.forEach(r => { all[r.job_title] = r.level; }); if (page.length < 1000) return all;
  }
}
const saveLevels = async (sb, study, levels) => must(await sb.rpc('ss_save_job_levels', { p_study: study.id, p_levels: levels }));
const saveInternalSpread = async (sb, study, spread) => must(await sb.rpc('ss_save_internal_spread', { p_study: study.id, p_spread: spread }));

// values: result of importer.toValues. Replaces all employees; on a demo study it also clears the demo.
const importEmployees = async (sb, study, values) => must(await sb.rpc('ss_import_employees', { p_study: study.id, p_version: study.version, p_rows: toRows(values) }));

// Joining date, email, department and manager, shared with the other tools (table org_employee_details). Replaces all details of the company.
const saveDetails = async (sb, orgId, rows) => must(await sb.rpc('save_org_employee_details', { p_org: orgId, p_rows: rows }));

return { saveDetails, readLevels, saveLevels, saveInternalSpread, load, save, readStudy, readCompany, needsNewPassword, studyInfo, saveScaleSettings, importEmployees };
});
