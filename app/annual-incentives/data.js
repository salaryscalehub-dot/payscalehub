// Reads and saves annual incentives studies in Supabase, in the shape the core files expect. Checks and calculations are in core/.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core/study.js'), require('./core/bonus.js'), require('./core/increment.js'));
  else root.INCData = factory(root.INCCore.study, root.INCCore.bonus, root.INCCore.increment);
})(typeof self !== 'undefined' ? self : this, function (core, bonus, increment) {
'use strict';
const must = ({ data, error }) => { if (error) throw error; return data; };
const riyadh = at => new Date(new Date(at).getTime() + 3 * 3600e3).toISOString();   // Riyadh has no daylight saving

const listStudies = async (sb, orgId) => must(await sb.from('inc_studies').select('id,study_name,study_type,period_mode,period_start,period_end,budget,is_demo,created_at,version')
  .eq('org_id', orgId).order('created_at', { ascending: false }).order('study_type').order('id').limit(1000));

// The API returns at most 1000 rows per request, so read until a page comes back empty.
async function readRows(sb, table, columns, studyId) {
  const all = [];
  for (let last = 0; ;) {
    const page = must(await sb.from(table).select('row_no,' + columns).eq('study_id', studyId).gt('row_no', last).order('row_no').limit(1000));
    if (!page.length) return all;
    for (const r of page) all.push(r);
    last = page[page.length - 1].row_no;
  }
}

const readStudy = async (sb, id) => must(await sb.from('inc_studies').select('*').eq('id', id).maybeSingle());

// The whole study, or null when it does not exist or the tool is closed for this user. Retries if someone saves between two reads.
async function load(sb, id) {
  for (let i = 0; i < 4; i++) {
    const s = await readStudy(sb, id);
    if (!s) return null;
    const [people, results] = await Promise.all([
      readRows(sb, 'inc_employees', 'employee_id,employee_name,group_code,basic_salary,joining_date,performance', id),
      s.study_type === 'Bonus' ? readRows(sb, 'inc_results', 'employee_id,amount_before,amount_after', id) : []]);
    const after = await readStudy(sb, id);
    if (after && after.version === s.version) return toStudy(s, people, results);
  }
  throw new Error('البيانات تتغير الآن من مستخدم آخر. حاول مرة أخرى بعد قليل.');
}

function toStudy(s, people, results) {
  const isBonus = s.study_type === 'Bonus', performance = isBonus ? 'individualPerformanceId' : 'performanceLevel';
  const study = { studyId: s.id, orgId: s.org_id, studyName: s.study_name, studyType: s.study_type, periodMode: s.period_mode, periodStart: s.period_start, periodEnd: s.period_end,
    createdAt: riyadh(s.created_at).slice(0, 10), policyAcknowledged: s.policy_acknowledged, isDemo: s.is_demo, version: s.version,
    entitlement: s.entitlement, limits: s.limits,
    employees: people.map(e => ({ employeeId: e.employee_id, employeeName: e.employee_name, groupCode: e.group_code, basicSalary: e.basic_salary, joiningDate: e.joining_date, [performance]: e.performance })),
    budget: s.budget && Object.assign({}, s.budget, { savedAt: riyadh(s.budget_saved_at).slice(0, 19).replace('T', ' ') }) };
  return Object.assign(study, isBonus
    ? { corporate: s.corporate, individual: s.individual || [], results: results.map(r => ({ employeeId: r.employee_id, bonusBefore: r.amount_before, bonusAfter: r.amount_after })) }
    : { issuedIds: s.issued_ids });
}

// After saving settings: the new study row with the employees and results already here, or the whole study if someone else saved too.
async function reload(sb, study, version) {
  const s = await readStudy(sb, study.studyId);
  return s && s.version === version ? Object.assign(toStudy(s, [], []), { employees: study.employees }, study.results && { results: study.results }) : load(sb, study.studyId);
}

async function createStudy(sb, orgId, payload) {
  const s = core.prepareStudy(payload);
  return must(await sb.rpc('inc_create_study', { p_org: orgId, p_name: s.studyName, p_type: s.studyType, p_period_mode: s.periodMode, p_start: s.periodStart, p_end: s.periodEnd }));
}

// The saves below take a loaded study and return its new version. A study someone else changed meanwhile is refused (code PT409): load it again.
const patch = async (sb, study, values) => must(await sb.rpc('inc_save_study', { p_study: study.studyId, p_version: study.version, p_patch: values }));
const acknowledgePolicy = (sb, study) => patch(sb, study, { policy_acknowledged: true });
const saveCorporate = async (sb, study, payload) => patch(sb, study, { corporate: bonus.prepareCorporate(payload) });
const saveIndividual = async (sb, study, payload) => patch(sb, study, { individual: bonus.prepareIndividual(payload) });
const saveLimits = async (sb, study, payload) => patch(sb, study, { limits: study.studyType === 'Bonus' ? bonus.prepareLimits(payload) : increment.incElValidate_(payload) });
// payload.codes: the employees' codes that change with the rows, { old: new }, from checks.recode. The database changes both together.
async function saveEntitlement(sb, study, payload) {
  const codes = payload.codes || {}, moved = Object.keys(codes).length ? { codes } : {};
  let values;
  if (study.studyType === 'Bonus') values = { entitlement: bonus.prepareEntitlement(payload) };
  else { const { entitlement, issuedIds } = increment.prepareEntitlement(study, payload); values = { entitlement, issued_ids: issuedIds }; }
  const version = await patch(sb, study, { ...values, ...moved });
  if (moved.codes) study.employees = study.employees.map(e => codes[e.groupCode] ? { ...e, groupCode: codes[e.groupCode] } : e);   // reload() keeps the employees that are already here
  return version;
}

// For good, with its employees and results. study: a row of listStudies.
const deleteStudy = async (sb, study) => must(await sb.rpc('inc_delete_study', { p_study: study.id, p_version: study.version }));

async function saveEmployees(sb, study, incoming) {
  const rows = study.studyType === 'Bonus' ? bonus.prepareEmployees(study, incoming) : increment.prepareEmployees(study, incoming);
  return must(await sb.rpc('inc_save_employees', { p_study: study.studyId, p_version: study.version, p_rows: rows.map(e => ({ employee_id: e.employeeId, employee_name: e.employeeName,
    group_code: e.groupCode, basic_salary: e.basicSalary, joining_date: e.joiningDate, performance: e.individualPerformanceId || e.performanceLevel })) }));
}

// Accounts made by the platform start with a known password. Real employee files wait until it is changed.
const needsNewPassword = async sb => must(await sb.rpc('uses_default_password')) === true;

async function saveBudget(sb, study, payload) {
  const isBonus = study.studyType === 'Bonus', prepared = isBonus ? bonus.prepareBudget(study, payload) : { budget: increment.prepareBudget(study, payload), results: [] };
  return must(await sb.rpc('inc_save_budget', { p_study: study.studyId, p_version: study.version, p_budget: prepared.budget,
    p_results: prepared.results.map(r => ({ employee_id: r.employeeId, amount_before: r.bonusBefore, amount_after: r.bonusAfter })) }));
}

return { listStudies, load, reload, createStudy, deleteStudy, acknowledgePolicy, saveEntitlement, saveCorporate, saveIndividual, saveLimits, saveEmployees, needsNewPassword, saveBudget };
});
