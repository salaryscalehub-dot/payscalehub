// Reads and saves employee engagement data in Supabase.
window.EngData = (function () {
  const must = ({ data, error }) => { if (error) throw error; return data; };
  // Everything the studies page shows. Figures count active bank questions only, as the original does.
  async function studiesPage(sb, orgId) {
    const [studies, bank] = await Promise.all([
      sb.from('eng_studies').select('id,code,name,period,status,is_demo').eq('org_id', orgId).order('created_at', { ascending: false }).then(must),
      sb.from('eng_bank_questions').select('axis_number').eq('is_active', true).then(must)]);
    return { studies, questionCount: bank.length, axisCount: new Set(bank.map(q => q.axis_number)).size };
  }
  const createStudy = (orgId, s) => PSH.rpc('eng_create_study', { p_org: orgId, p_period: s.period, p_contact_name: s.contactName, p_contact_email: s.contactEmail });
  return { studiesPage, createStudy };
})();
