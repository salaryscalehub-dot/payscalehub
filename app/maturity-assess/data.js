// Reads and saves maturity assessment data in Supabase.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MATData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const must = ({ data, error }) => { if (error) throw error; return data; };

// Newest first, as in the Google tool. The API returns at most 1000 rows per request.
async function listStudies(sb, orgId) {
  const all = [];
  for (let before = 2147483647; ;) {
    const page = must(await sb.from('mat_studies').select('*').eq('org_id', orgId).lt('study_no', before).order('study_no', { ascending: false }).limit(1000));
    all.push(...page);
    if (page.length < 1000) return all;
    before = page[page.length - 1].study_no;
  }
}

// { study, answers: { '1.1': 3, ... } }, or null when the study is not in this company.
async function loadStudy(sb, orgId, studyId) {
  const [study, rows] = await Promise.all([
    sb.from('mat_studies').select('*').eq('org_id', orgId).eq('id', studyId).maybeSingle().then(must),
    sb.from('mat_responses').select('criterion_id,score').eq('org_id', orgId).eq('study_id', studyId).then(must)]);
  return study && { study, answers: Object.fromEntries(rows.map(r => [r.criterion_id, r.score])) };
}

// Recommendations and initiatives in the shape core/calc.js expects.
async function loadLibrary(sb) {
  const [recommendations, initiatives] = await Promise.all([
    sb.from('mat_recommendations').select('*').order('position').then(must), sb.from('mat_initiatives').select('*').order('initiative_id').then(must)]);
  return { recommendations: recommendations.map(r => ({ criterionId: r.criterion_id, level: r.level, recommendation: r.recommendation, initiativeId: r.initiative_id })),
    initiatives: initiatives.map(i => ({ initiativeId: i.initiative_id, axis: i.axis, initiativeName: i.initiative_name })) };
}

const saveStudy = async (sb, orgId, studyId, fields) => must(await sb.rpc('mat_save_study', { p_org: orgId, p_study: studyId || null, p_data: fields }));
const saveResponse = async (sb, studyId, criterionId, score) => must(await sb.rpc('mat_save_response', { p_study: studyId, p_criterion: criterionId, p_score: score }));
const completeStudy = async (sb, studyId) => must(await sb.rpc('mat_complete_study', { p_study: studyId }));
const reopenStudy = async (sb, studyId) => must(await sb.rpc('mat_reopen_study', { p_study: studyId }));
const deleteStudy = async (sb, studyId) => must(await sb.rpc('mat_delete_study', { p_study: studyId }));

return { listStudies, loadStudy, loadLibrary, saveStudy, saveResponse, completeStudy, reopenStudy, deleteStudy };
});
