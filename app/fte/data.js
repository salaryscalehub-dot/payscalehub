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
  const createStudy = (org, s) => PSH.rpc('fte_create_study', { p_org: org, p_name: s.name, p_period: s.period, p_contact_name: s.contactName, p_contact_email: s.contactEmail });
  return { studiesPage, createStudy };
})();
