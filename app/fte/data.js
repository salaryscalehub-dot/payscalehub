// Reads and saves workforce planning data in Supabase. Rows keep the column names of the fte_ tables, as core/fte.js expects.
window.FTEData = (function () {
  const must = ({ data, error }) => { if (error) throw error; return data; };
  // The API returns at most 1000 rows per request, so read until a page comes back empty.
  async function readAll(sb, table, columns, filter) {
    const all = [];
    for (let last = null; ;) {
      let q = sb.from(table).select(columns).match(filter).order('id').limit(1000); if (last) q = q.gt('id', last);
      const page = must(await q); if (!page.length) return all;
      for (const r of page) all.push(r); last = page[page.length - 1].id;
    }
  }
  // Studies page: studies in creation order, and the status of every unit.
  async function studiesPage(sb, org) {
    const [studies, units] = await Promise.all([readAll(sb, 'fte_studies', 'id,code,name,period_label,status,is_demo,created_at', { org_id: org }), readAll(sb, 'fte_units', 'id,study_id,response_status', { org_id: org })]);
    return { studies: studies.sort((a, b) => a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.code < b.code ? -1 : 1), units };
  }
  // One study of the company, or null. A wrong number in the address is "not found", not an error.
  const readStudy = async (sb, org, id) => /^[0-9a-f-]{36}$/i.test(id || '') ? must(await sb.from('fte_studies').select('*').eq('org_id', org).eq('id', id).maybeSingle()) : null;
  // m has the column names of fte_studies. Returns the new version.
  const saveMethodology = (study, m) => PSH.rpc('fte_save_methodology', { p_study: study.id, p_version: study.version, p_daily: m.daily_hours, p_weekly: m.weekly_days, p_leave: m.annual_leave_days,
    p_departure: m.departure_minutes, p_holidays: m.public_holidays_days, p_rate: m.productivity_rate });
  const createStudy = (org, s) => PSH.rpc('fte_create_study', { p_org: org, p_name: s.name, p_period: s.period, p_contact_name: s.contactName, p_contact_email: s.contactEmail });
  const byPosition = (a, b) => a.position - b.position || (a.id < b.id ? -1 : 1);
  const readUnits = async (sb, study) => (await readAll(sb, 'fte_units', '*', { study_id: study.id })).sort(byPosition);
  // Units with their tasks, as core/fte.js returns them.
  async function detailedUnits(sb, study) {
    const [units, tasks] = await Promise.all([readUnits(sb, study), readAll(sb, 'fte_tasks', '*', { study_id: study.id })]);
    return { units, detailed: FTECore.detailedUnits(units, tasks.sort(byPosition)) };
  }
  const saveUnits = (study, subject, body, units) => PSH.rpc('fte_save_units', { p_study: study.id, p_version: study.version, p_subject: subject, p_body: body, p_units: units });
  // New survey links with their messages, ready for FTELinks.show. units: rows of fte_units.
  async function sendSurveys({ study, org }, units, resend) {
    const made = await PSH.rpc('fte_send_surveys', { p_study: study.id, p_units: units.map(u => u.id), p_resend: resend }), byId = new Map(units.map(u => [u.id, u]));
    return made.map(x => { const u = byId.get(x.unit_id), link = FTELinks.address(x.token); return { unit: u.name, to: u.manager_name, email: u.manager_email, link, ...FTEMessages.survey(study, { org: org.name, manager: u.manager_name, unit: u.name, link }) }; });
  }
  // purpose: review (email = the reviewer) or edit (back to the unit manager). notes: [{ task_id, note }]
  async function sendAnswer({ org }, unit, purpose, email, notes) {
    const link = FTELinks.address(await PSH.rpc('fte_send_answer', { p_unit: unit.id, p_purpose: purpose, p_email: email, p_notes: notes })), v = { org: org.name, unit: unit.name, link };
    return { unit: unit.name, to: purpose === 'edit' ? unit.manager_name : 'المدقق', email: purpose === 'edit' ? unit.manager_email : email, link, ...FTEMessages[purpose](v) };
  }
  // Decisions of reviewers on one unit, newest first.
  const readReviews = async (sb, unit) => (await readAll(sb, 'fte_reviews', '*', { unit_id: unit.id })).sort((a, b) => a.created_at < b.created_at ? 1 : -1);
  const approveReport = study => PSH.rpc('fte_approve_report', { p_study: study.id });
  return { studiesPage, readStudy, saveMethodology, createStudy, readUnits, detailedUnits, saveUnits, sendSurveys, sendAnswer, readReviews, approveReport };
})();
