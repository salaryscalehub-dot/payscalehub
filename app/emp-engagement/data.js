// Reads and saves employee engagement data in Supabase, in the shape core/engagement.js expects.
window.EngData = (function () {
  const must = ({ data, error }) => { if (error) throw error; return data; }, { rpc } = PSH;
  const toQuestion = q => ({ questionId: q.question_id, axisNumber: q.axis_number, axisName: q.axis_name, questionNumber: q.question_number, questionText: q.question_text, answerType: q.answer_type, active: q.is_active, isCustom: q.is_custom, recommendation: q.custom_recommendation });
  // Everything the studies page shows. Figures count active bank questions only, as the original does.
  async function studiesPage(sb, orgId) {
    const [studies, bank] = await Promise.all([
      sb.from('eng_studies').select('id,code,name,period,status,is_demo').eq('org_id', orgId).order('created_at', { ascending: false }).then(must),
      sb.from('eng_bank_questions').select('axis_number').eq('is_active', true).then(must)]);
    return { studies, questionCount: bank.length, axisCount: new Set(bank.map(q => q.axis_number)).size };
  }
  const readStudy = async (sb, orgId, id) => /^[0-9a-f-]{36}$/.test(id || '') ? must(await sb.from('eng_studies').select('*').eq('org_id', orgId).eq('id', id).maybeSingle()) : null;
  const questions = async (sb, studyId) => must(await sb.from('eng_questions').select('*').eq('study_id', studyId).order('axis_number').order('question_number')).map(toQuestion);
  const results = studyId => rpc('eng_results', { p_study: studyId });
  const inviteList = id => rpc('eng_invite_list', { p_study: id });
  const inviteTotals = id => rpc('eng_invite_totals', { p_study: id });
  const addInvites = (id, emails) => rpc('eng_add_invites', { p_study: id, p_emails: emails });
  const removeInvite = (id, person) => rpc('eng_remove_invite', { p_study: id, p_id: person });
  const saveInviteNote = (id, note) => rpc('eng_save_invite_note', { p_study: id, p_note: note });
  const sendInvites = (id, people, note) => rpc('eng_send_invites', { p_study: id, p_ids: people, p_note: note });
  // Share of the invited people who answered through their own link. Under 5 answers the server gives no number.
  const rateText = (t, method) => !t.invited ? (method === 'email' ? 'لم تُرسل الدعوات بعد' : 'لا تُحسب للرابط العام') : t.answered === null ? 'تظهر بعد 5 إجابات من المدعوين' : EngCore.participationRate(t.answered, t.invited) + '% من المدعوين';
  async function answers(studyId) {   // one object per person, read 1000 at a time
    const all = [];
    for (;;) { const part = await rpc('eng_export_answers', { p_study: studyId, p_from: all.length }); all.push(...part); if (part.length < 1000) return all; }
  }
  // Figures of the results, gaps, initiatives and report pages. ready: false until enough people have answered.
  async function analysis(sb, study) {
    const [list, res, bank, catalog, invites] = await Promise.all([questions(sb, study.id), results(study.id), sb.from('eng_bank_questions').select('question_id,gap_statement,recommendation,initiative_id').eq('is_active', true).then(must), sb.from('eng_bank_initiatives').select('*').then(must), inviteTotals(study.id)]);
    const active = list.filter(q => q.active), counts = res.counts || {}, axes = EngCore.questionResults(list, counts), hidden = new Set(res.hidden);
    const gaps = EngCore.gaps(axes, Object.fromEntries(bank.map(b => [b.question_id, { gapStatement: b.gap_statement, recommendation: b.recommendation, initiativeId: b.initiative_id }])), Object.fromEntries(list.filter(q => q.recommendation).map(q => [q.questionId, q.recommendation])));
    return { rate: rateText(invites, study.distribution), invited: invites.invited, ready: !!res.counts, completed: res.completed, minimum: res.minimum, hidden, axes, questionCount: active.length, satisfaction: EngCore.satisfaction(list, counts), gaps,
      initiatives: explained(EngCore.initiatives(gaps, catalog.map(i => ({ initiativeId: i.initiative_id, initiativeName: i.name, rationale: i.rationale })))) };
  }
  const explained = r => ({ ...r, initiatives: r.initiatives.map(x => ({ ...x, rationale: EngRationale.text(x) })) });
  const createStudy = (orgId, s) => rpc('eng_create_study', { p_org: orgId, p_period: s.period, p_contact_name: s.contactName, p_contact_email: s.contactEmail });
  const studyContent = id => rpc('eng_study_content', { p_study: id });
  const deleteStudy = id => rpc('eng_delete_study', { p_study: id });
  const saveQuestions = (id, active) => rpc('eng_save_questions', { p_study: id, p_active: active });
  const addQuestion = (id, axis, text, type) => rpc('eng_add_question', { p_study: id, p_axis: axis, p_text: text, p_type: type });
  const saveStart = (id, title, intro, fields) => rpc('eng_save_start', { p_study: id, p_title: title, p_intro: intro, p_fields: fields });
  const setDistribution = (id, method) => rpc('eng_set_distribution', { p_study: id, p_method: method });
  const setStatus = (id, status) => rpc('eng_set_status', { p_study: id, p_status: status });
  const replaceLink = id => rpc('eng_replace_link', { p_study: id });
  const saveRecommendation = (id, question, text) => rpc('eng_save_recommendation', { p_study: id, p_question: question, p_text: text });
  const surveyLink = token => new URL('survey.html#' + token, location.href.split(/[?#]/)[0]).href;
  return { studiesPage, studyContent, deleteStudy, readStudy, questions, results, answers, analysis, createStudy, saveQuestions, addQuestion, saveStart, setDistribution, setStatus, replaceLink, saveRecommendation, surveyLink, inviteList, inviteTotals, addInvites, removeInvite, saveInviteNote, sendInvites, rateText };
})();
