// Page 7: objections of employees and how each was handled. List comes from getEvaluationObjectionsData (core).
PERPage.start(async ({ sb, study, say, go }) => {
  const { el, rpc, busy, message } = PSH, db = await PERData.load(sb, study, ['employees', 'responses']), data = PERCore.server(db).getEvaluationObjectionsData(study.id);
  const TAG = { 'مفتوح': 'expired', 'قيد المعالجة': 'trial', 'تم الحل': 'paid' };
  const department = el('select', { id: 'department', onchange: () => draw() }, PERPage.options('كل الإدارات', data.departments));
  const status = el('select', { id: 'status', onchange: () => draw() }, PERPage.options('كل الحالات', Object.keys(TAG), 'مفتوح'));
  const search = el('input', { type: 'search', id: 'search', placeholder: 'اسم الموظف أو رقمه أو سبب الاعتراض', oninput: () => draw() });
  const list = PERPage.table(['الموظف', 'الإدارة', 'تاريخ الاعتراض', 'سبب الاعتراض', 'الحالة', 'الإجراءات'], o => [[el('strong', {}, o.employeeName), ' ', el('small', {}, el('bdi', {}, o.employeeNumber))], o.department, el('bdi', { dir: 'ltr' }, o.respondedAt.slice(0, 10)), el('div', { class: 'long' }, o.reason), el('span', { class: 'tag ' + TAG[o.status] }, o.status), el('button', { class: 'alt', type: 'button', onclick: () => handle(o) }, 'معالجة')], 'لا توجد اعتراضات مطابقة.');
  function draw() { const q = search.value.trim().toLowerCase(); list.draw(data.objections.filter(o => (!department.value || o.department === department.value) && (!status.value || o.status === status.value) && (!q || [o.employeeName, o.employeeNumber, o.reason].join(' ').toLowerCase().includes(q)))); }
  function handle(o) {
    const err = el('div', { role: 'alert' }), next = el('select', { id: 'o_status' }, Object.keys(TAG).map(s => el('option', { value: s, selected: s === o.status }, s)));
    const note = el('textarea', { id: 'o_note', rows: 3, maxlength: 2000 }), answer = el('textarea', { id: 'o_message', rows: 4, maxlength: 2000, disabled: o.emailStatus === 'تم الإرسال' }); note.value = o.internalNote; answer.value = o.employeeMessage;
    const box = el('dialog', { class: 'wide', 'aria-label': 'معالجة الاعتراض' }, el('h2', {}, 'اعتراض ' + o.employeeName), el('p', { class: 'quote' }, o.reason), err, el('form', { onsubmit: async ev => {
      ev.preventDefault(); err.replaceChildren();
      const seen = db['متابعة التقييم'].find(r => r['الرقم الوظيفي للموظف'] === o.employeeNumber).seen;
      try { await busy('جارٍ حفظ المعالجة', () => rpc('per_save_objection', { p_study: study.id, p_number: o.employeeNumber, p_seen: seen, p_status: next.value, p_note: note.value, p_message: answer.value })); go('objections', 'تم حفظ معالجة الاعتراض.'); }
      catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
    } }, el('label', { for: 'o_status' }, 'حالة المعالجة'), next, el('label', { for: 'o_note' }, 'شرح داخلي لا يراه الموظف'), note, el('label', { for: 'o_message' }, 'الرد على الموظف'), answer,
      el('p', { class: 'hint' }, 'لا يُرسل الرد تلقائياً حتى الآن. انسخه وأرسله إلى الموظف من بريدك.'),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', {}, 'حفظ المعالجة'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  PERPage.show(PERPage.heading('الاعتراضات', 'اعتراضات الموظفين على نتائجهم، وما تم فيها.'),
    el('div', { class: 'kpis three' }, Object.keys(TAG).map(s => PERPage.kpi({ 'مفتوح': 'مفتوحة', 'قيد المعالجة': 'قيد المعالجة', 'تم الحل': 'تم حلها' }[s], data.objections.filter(o => o.status === s).length))),
    el('div', { class: 'filters' }, [[department, 'الإدارة'], [status, 'حالة المعالجة'], [search, 'بحث']].map(([n, t]) => el('div', {}, el('label', { for: n.id }, t), n))), list.node);
  draw();
}, { study: true, editors: true });
