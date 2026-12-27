// Page 3: the employees of the study and who manages whom. Checks and manager names come from getEmployeePageData (core); edits stay on the page until saved.
PERPage.start(async ({ sb, study, say, canEdit, go }) => {
  const { el, rpc, busy, message } = PSH, db = await PERData.load(sb, study, ['employees']), technical = study.axis_technical;
  const FIELDS = [['employee_number', 'الرقم الوظيفي'], ['employee_name', 'اسم الموظف'], ['email', 'البريد الإلكتروني'], ['job_title', 'المسمى الوظيفي'], ['department', 'الإدارة'], technical && ['job_family', 'العائلة الوظيفية'], ['manager_number', 'الرقم الوظيفي للمدير المباشر']].filter(Boolean);
  const SHOWN = { employee_number: 'employeeNumber', employee_name: 'name', email: 'email', job_title: 'jobTitle', department: 'department', job_family: 'family', manager_number: 'directManagerNumber' };
  let rows = db['الموظفون'].map(r => Object.fromEntries(Object.keys(SHOWN).map((k, i) => [k, r[['الرقم الوظيفي', 'اسم الموظف', 'البريد الإلكتروني', 'المسمى الوظيفي', 'الإدارة', 'العائلة الوظيفية', 'الرقم الوظيفي للمدير المباشر'][i]]])));
  let page, dirty = false, filter = '', sort = '', way = 1;
  const compute = () => { db['الموظفون'] = PERData.employeeRows(rows.map(r => ({ ...r, study_id: study.id, category: '', status: 'مستورد' }))); page = PERCore.server(db).getEmployeePageData(study.id); };

  const search = el('input', { type: 'search', id: 'search', placeholder: 'ابحث عن أي معلومة في الجدول', 'aria-label': 'بحث في الموظفين', oninput: () => draw() });
  const filters = [['', 'عدد الموظفين', 'total', 'users', 'teal'], ['needsCorrection', 'بيانات تحتاج إلى تصحيح', 'correction', 'alert', 'red'], ['needsCompletion', 'موظفون لم تكتمل بياناتهم', 'incomplete', 'form', 'amber']].map(([key, label, stat, name, color]) => {
    const value = el('strong'), node = el('button', { type: 'button', class: 'card kpi pickable ' + color, onclick: () => { filter = filter === key ? '' : key; draw(); } }, PERPage.icon(name, color), el('span', {}, label), value); return { key, stat, value, node, color };
  });
  const state = r => { const notes = r.correctionIssues.concat(r.incompleteFields.length ? 'ينقصه: ' + r.incompleteFields.join('، ') : []); return notes.length ? [el('span', { class: 'tag ' + (r.needsCorrection ? 'expired' : 'trial') }, r.needsCorrection ? 'يحتاج إلى تصحيح' : 'غير مكتمل'), el('small', { class: 'why' }, notes.join('. '))] : el('span', { class: 'tag paid' }, 'مكتمل'); };
  // a cell that is empty or wrong is coloured, as in the Google version
  const cell = (r, field, content) => el('td', { class: r.incompleteFields.concat(r.correctionIssues).some(t => t.includes(field)) && 'gap-cell' }, content);
  const arrows = {}, sorter = (key, label) => el('button', { type: 'button', class: 'link', onclick: () => { way = sort === key ? -way : 1; sort = key; draw(); } }, label, ' ', arrows[key] = el('span', {}, '↕'));
  const list = PERPage.table(['الرقم الوظيفي', 'اسم الموظف', 'البريد الإلكتروني', 'المسمى الوظيفي', sorter('department', 'الإدارة'), technical && sorter('family', 'العائلة الوظيفية'), sorter('directManagerName', 'المدير المباشر'), 'الحالة', canEdit && 'الإجراءات'].filter(Boolean), ({ r, i }) => [
    cell(r, 'الرقم الوظيفي', el('bdi', {}, r.employeeNumber || '—')), cell(r, 'اسم الموظف', el('strong', {}, r.name || '—')), cell(r, 'البريد الإلكتروني', el('bdi', {}, r.email || '—')), cell(r, 'المسمى الوظيفي', r.jobTitle || '—'), cell(r, 'الإدارة', r.department || '—'), technical && cell(r, 'العائلة الوظيفية', r.family || '—'),
    cell(r, 'المدير المباشر', r.directManagerNumber ? [r.directManagerName || 'غير موجود', ' ', el('small', {}, '(', el('bdi', {}, r.directManagerNumber), ')')] : r.isTopManager ? r.directManagerName : '—'), el('div', {}, state(r)),
    canEdit && el('div', { class: 'foot' }, el('button', { class: 'alt blue', type: 'button', onclick: () => edit(i) }, 'تعديل'), el('button', { class: 'alt red', type: 'button', onclick: () => remove(i) }, 'حذف'))].filter(x => x !== false), () => rows.length ? 'لا يوجد موظفون مطابقون.' : 'لا يوجد موظفون بعد. ارفع ملف الموظفين أو أضف موظفاً.');

  function draw(keep) {
    const q = search.value.trim().toLowerCase();
    let shown = page.employees.map((r, i) => ({ r, i })).filter(({ r }) => (!filter || r[filter]) && (!q || Object.values(SHOWN).concat('directManagerName').some(k => r[k].toLowerCase().includes(q))));
    if (sort) shown.sort((a, b) => a.r[sort].localeCompare(b.r[sort], 'ar', { numeric: true, sensitivity: 'base' }) * way);
    filters.forEach(f => { f.value.textContent = page.stats[f.stat]; f.node.classList.toggle('t-' + f.color, !f.key || page.stats[f.stat] > 0); f.node.setAttribute('aria-pressed', String(filter === f.key)); });
    Object.entries(arrows).forEach(([k, n]) => { n.textContent = sort !== k ? '↕' : way > 0 ? '↑' : '↓'; n.closest('th').setAttribute('aria-sort', sort !== k ? 'none' : way > 0 ? 'ascending' : 'descending'); });
    list.draw(shown, keep);
  }
  const topChanged = () => top.value !== kept, mark = () => { unsaved.hidden = !dirty && !topChanged(); };
  const changed = () => { dirty = true; mark(); compute(); draw(true); };
  async function remove(i) {
    const r = page.employees[i];
    if (await PERPage.confirm('حذف موظف', 'سيُحذف ' + (r.name || r.employeeNumber) + ' من هذه الدراسة عند حفظ التعديلات.', 'حذف', null, 'red')) { rows.splice(i, 1); changed(); }
  }
  function edit(i) {
    const old = rows[i] || {}, err = el('div', { role: 'alert' });
    const lists = ['department', 'job_family'].map(k => el('datalist', { id: 'list_' + k }, [...new Set(rows.map(r => r[k]).filter(Boolean))].map(v => el('option', { value: v }))));
    const box = el('dialog', { 'aria-label': 'بيانات الموظف' }, el('h2', {}, rows[i] ? 'تعديل بيانات موظف' : 'إضافة موظف'), err, el('form', { onsubmit: ev => {
      ev.preventDefault();
      const r = Object.fromEntries([...new FormData(ev.target)].map(([k, v]) => [k, v.trim()]));
      if (!r.employee_number) return err.replaceChildren(el('p', { class: 'msg err' }, 'أدخل الرقم الوظيفي.'));
      if (rows.some((x, n) => n !== i && x.employee_number === r.employee_number)) return err.replaceChildren(el('p', { class: 'msg err' }, 'الرقم الوظيفي مستخدم لموظف آخر.'));
      if (rows[i]) Object.assign(rows[i], r); else rows.unshift({ job_family: '', ...r });
      box.close(); changed();
    } }, lists, el('div', { class: 'fields' }, FIELDS.map(([k, label]) => el('div', {}, el('label', { for: 'e_' + k }, label), el('input', { id: 'e_' + k, name: k, value: old[k] || '', maxlength: 200, type: k === 'email' ? 'email' : 'text', list: ['department', 'job_family'].includes(k) && 'list_' + k })))),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', {}, 'موافق'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  function upload() {
    if (dirty || topChanged()) return say('احفظ تعديلاتك في الصفحة أولاً، ثم ارفع الملف.');
    say(''); PERUpload({ sb, study, rows, save: async (list, note) => { await busy('جارٍ حفظ بيانات الموظفين', () => rpc('per_save_employees', { p_study: study.id, p_version: study.version, p_rows: list })); go('employees', note); } });
  }
  async function save(next) {
    say('');
    if (next && (page.stats.correction || page.stats.incomplete)) return say('صحّح البيانات وأكمل الناقص قبل الانتقال إلى الجدارات. اضغط على المربعات أعلى الجدول لعرضها.');
    try {
      const people = dirty, chosen = topChanged();
      if (people) { study.version = await busy('جارٍ حفظ بيانات الموظفين', () => rpc('per_save_employees', { p_study: study.id, p_version: study.version, p_rows: rows })); dirty = false; }
      if (chosen) await keepTop();
      const note = people && chosen ? 'تم حفظ بيانات الموظفين والمسؤول الإداري الأعلى.' : people ? 'تم حفظ بيانات الموظفين.' : chosen ? 'تم حفظ المسؤول الإداري الأعلى.' : '';
      if (note || next) go(next ? 'competencies' : 'employees', note); else say('لا توجد تعديلات لحفظها.', 'info');
    } catch (e) { mark(); say(message(e)); }
  }
  addEventListener('beforeunload', ev => { if (dirty || topChanged()) ev.preventDefault(); });

  compute();
  const top = el('select', { id: 'top', disabled: !canEdit, onchange: () => { settings['المسؤول الإداري الأعلى'] = top.value; mark(); compute(); draw(true); } }, PERPage.options('لا يوجد مسؤول أعلى محدد', page.employees.filter(r => r.employeeNumber).map(r => [r.employeeNumber, (r.name || '—') + ' (' + r.employeeNumber + ')']), study.top_manager));
  // The table shows the effect of the chosen person at once; both save buttons keep the choice.
  let kept = top.value;                                                       // may differ from study.top_manager when that person is no longer in the list
  const settings = Object.values(db).flat().find(r => r && 'المسؤول الإداري الأعلى' in r);
  const keepTop = async () => { study.version = await busy('جارٍ حفظ المسؤول الأعلى', () => rpc('per_save_top_manager', { p_study: study.id, p_version: study.version, p_number: top.value })); kept = top.value; };
  const saveTop = async () => {
    say(''); if (dirty) return say('احفظ تعديلات الموظفين أولاً، ثم حدد المسؤول الأعلى.');
    try { await keepTop(); go('employees', 'تم حفظ المسؤول الإداري الأعلى.'); } catch (e) { say(message(e)); }
  };
  const unsaved = el('span', { class: 'tag trial', hidden: true }, 'تعديلات غير محفوظة');
  const titles = FIELDS.map(f => f[1]).concat('اسم المدير المباشر'), keys = FIELDS.map(f => SHOWN[f[0]]).concat('directManagerName');
  const exportAll = async () => { try { await busy('جارٍ تجهيز الملف', () => PERPage.excel('موظفو ' + study.study_name, 'الموظفون', { rows: [titles, ...page.employees.map(r => keys.map(k => r[k]))] })); } catch (e) { say(message(e)); } };
  PERPage.show(PERPage.heading('الموظفون والهيكل', 'موظفو هذه الدراسة، ومن يدير من. المدير الثاني هو مدير المدير المباشر.'),
    canEdit && el('div', { class: 'card steps-card' }, PERPage.step(1, 'ملف الموظفين', 'حمّل النموذج وعبّئ بيانات الموظفين، ثم ارفعه هنا. لا تغيّر عناوين الأعمدة.'), el('div', { class: 'big' }, el('button', { type: 'button', class: 'alt', onclick: () => PERUpload.template(technical, say) }, 'تحميل نموذج الموظفين'), el('button', { type: 'button', class: 'solid blue', onclick: upload }, 'رفع ملف الموظفين'))),
    el('div', { class: 'card inline' }, el('div', { class: 'numbered' }, canEdit && el('span', { class: 'num', 'aria-hidden': 'true' }, '2'), el('div', {}, el('label', { for: 'top' }, 'المسؤول الإداري الأعلى'), el('p', { class: 'hint' }, 'لا يُقيَّم، ولا يُطلب له مدير مباشر.'))), top, canEdit && el('button', { class: 'alt green', type: 'button', onclick: saveTop }, 'حفظ المسؤول الأعلى')),
    el('div', { class: 'kpis three gap' }, filters.map(f => f.node)),
    el('div', { class: 'tools' }, search, canEdit && el('button', { type: 'button', onclick: () => edit(-1) }, 'إضافة موظف'), el('button', { type: 'button', class: 'alt blue', onclick: exportAll }, 'تصدير إلى إكسل')), list.node,
    canEdit && el('div', { class: 'row end' }, unsaved, el('button', { type: 'button', class: 'alt green', onclick: () => save(false) }, 'حفظ التعديلات'), el('button', { type: 'button', onclick: () => save(true) }, 'حفظ والانتقال للجدارات')));
  draw();
}, { study: true });
