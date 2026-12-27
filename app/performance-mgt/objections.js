// Page 7: objections of employees and how each was handled. List comes from getEvaluationObjectionsData (core).
PERPage.start(async ({ sb, study, say, go }) => {
  const { el, rpc, busy, message } = PSH, db = PERData.active(study, await PERData.load(sb, study, ['employees', 'competencies', 'goals', 'evaluations', 'scores', 'results', 'responses'])), core = PERCore.server(db), data = core.getEvaluationObjectionsData(study.id);
  const TAG = { 'مفتوح': 'expired', 'قيد المعالجة': 'trial', 'تم الحل': 'paid' };
  const department = el('select', { id: 'department', onchange: () => draw() }, PERPage.options('كل الإدارات', data.departments));
  const status = el('select', { id: 'status', onchange: () => draw() }, PERPage.options('كل الحالات', Object.keys(TAG), 'مفتوح'));
  const search = el('input', { type: 'search', id: 'search', placeholder: 'اسم الموظف أو رقمه أو سبب الاعتراض', oninput: () => draw() });
  const list = PERPage.table(['الموظف', 'الإدارة', 'تاريخ الاعتراض', 'سبب الاعتراض', 'الحالة', 'الإجراءات'], o => [[el('strong', {}, o.employeeName), ' ', el('small', {}, el('bdi', {}, o.employeeNumber))], o.department, PSH.date(o.respondedAt.slice(0, 10)), el('div', { class: 'long' }, o.reason), el('span', { class: 'tag ' + TAG[o.status] }, o.status), el('div', { class: 'foot' }, el('button', { class: 'alt blue', type: 'button', onclick: () => handle(o) }, 'معالجة'), el('button', { class: 'alt amber', type: 'button', onclick: () => adjust(o) }, 'تعديل درجة'))], () => !data.objections.length ? 'لا توجد اعتراضات حتى الآن.' : status.value && !department.value && !search.value.trim() ? 'لا توجد اعتراضات حالتها «' + status.value + '». لرؤية البقية (' + data.objections.length + ') اختر «كل الحالات».' : 'لا توجد اعتراضات مطابقة.');
  function draw() { const q = search.value.trim().toLowerCase(); list.draw(data.objections.filter(o => (!department.value || o.department === department.value) && (!status.value || o.status === status.value) && (!q || [o.employeeName, o.employeeNumber, o.reason].join(' ').toLowerCase().includes(q)))); }
  // The committee changes one score of one evaluator; the database works out the final result again.
  async function adjust(o) {
    const d = core.getEvaluationReportEmployeeDetails(study.id, o.employeeNumber), { data: past, error } = await sb.from('per_adjustments').select('*').eq('study_id', study.id).eq('employee_number', o.employeeNumber).order('id', { ascending: false }).limit(100);
    if (error) return say(message(error));
    const err = el('div', { role: 'alert' }), choices = d.items.flatMap((i, n) => d.evaluators.filter(v => i.scores[v.number] !== null && i.scores[v.number] !== undefined && i.scores[v.number] !== '').map(v => ({ i, v, key: n + '|' + v.number, old: Number(i.scores[v.number]) })));
    const pick = el('select', { id: 'a_item', required: true }, PERPage.options('اختر البند والمقيّم', choices.map(c => [c.key, c.i.type + ': ' + c.i.title + ' (' + c.v.role + '، الدرجة ' + c.old + ')']))), score = el('input', { id: 'a_score', type: 'number', min: 1, max: 100, step: 'any', required: true }), why = el('textarea', { id: 'a_reason', rows: 3, maxlength: 1500 }), ref = el('input', { id: 'a_ref', maxlength: 300 }), sure = el('input', { id: 'a_sure', type: 'checkbox' });
    const fail = t => err.replaceChildren(el('p', { class: 'msg err' }, t));
    const box = el('dialog', { class: 'wide', 'aria-label': 'تعديل درجة بند' }, el('h2', {}, 'تعديل درجة بند: ' + o.employeeName), err, choices.length ? el('form', { novalidate: true, onsubmit: async ev => {
      ev.preventDefault(); err.replaceChildren(); const c = choices.find(x => x.key === pick.value);
      if (!c) return fail('اختر البند والمقيّم.'); if (!(Number(score.value) >= 1 && Number(score.value) <= 100)) return fail('أدخل درجة بين 1 و100.'); if (why.value.trim().length < 5) return fail('اكتب سبب التعديل، وبخمسة أحرف على الأقل.'); if (!sure.checked) return fail('أكد أولاً أن اللجنة اعتمدت هذا التعديل.');
      try { const final = await busy('جارٍ تعديل الدرجة', () => rpc('per_adjust_score', { p_study: study.id, p_number: o.employeeNumber, p_evaluator: c.v.number, p_item: c.i.id, p_old: c.old, p_score: Number(score.value), p_reason: why.value, p_approved: true, p_reference: ref.value })); go('objections', 'عُدّلت الدرجة. النتيجة النهائية الآن ' + Number(final).toFixed(2) + '.'); } catch (e) { fail(message(e)); }
    } }, el('label', { for: 'a_item' }, 'البند'), pick, el('div', { class: 'pair' }, el('div', {}, el('label', { for: 'a_score' }, 'الدرجة الجديدة من 100'), score), el('div', {}, el('label', { for: 'a_ref' }, 'مرجع اعتماد اللجنة (اختياري)'), ref)), el('label', { for: 'a_reason' }, 'سبب التعديل'), why, el('label', { class: 'choice' }, sure, 'اعتمدت اللجنة هذا التعديل'),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', {}, 'حفظ التعديل'))) : [el('p', {}, 'لا توجد درجات محفوظة لهذا الموظف.'), el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إغلاق'))],
      past.length > 0 && el('div', {}, el('h3', {}, 'التعديلات السابقة'), el('ul', {}, past.map(x => el('li', {}, PSH.date(x.at) + ': ' + x.item_title + ' (' + x.relation + ') من ' + x.old_score + ' إلى ' + x.new_score + '. ' + x.reason + (x.reference ? ' المرجع: ' + x.reference : ''))))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  function handle(o) {
    const err = el('div', { role: 'alert' }), next = el('select', { id: 'o_status' }, Object.keys(TAG).map(s => el('option', { value: s, selected: s === o.status }, s)));
    const note = el('textarea', { id: 'o_note', rows: 3, maxlength: 2000 }), answer = el('textarea', { id: 'o_message', rows: 4, maxlength: 2000, disabled: o.emailStatus === 'تم الإرسال' }); note.value = o.internalNote; answer.value = o.employeeMessage;
    const box = el('dialog', { class: 'wide', 'aria-label': 'معالجة الاعتراض' }, el('h2', {}, 'اعتراض ' + o.employeeName), el('p', { class: 'quote' }, o.reason), err, el('form', { onsubmit: async ev => {
      ev.preventDefault(); err.replaceChildren();
      const seen = db['متابعة التقييم'].find(r => r['الرقم الوظيفي للموظف'] === o.employeeNumber).seen;
      try { await busy('جارٍ حفظ المعالجة', () => rpc('per_save_objection', { p_study: study.id, p_number: o.employeeNumber, p_seen: seen, p_status: next.value, p_note: note.value, p_message: answer.value })); go('objections', 'تم حفظ معالجة الاعتراض. حالته الآن «' + next.value + '».'); }
      catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
    } }, el('label', { for: 'o_status' }, 'حالة المعالجة'), next, el('label', { for: 'o_note' }, 'شرح داخلي لا يراه الموظف'), note, el('label', { for: 'o_message' }, 'الرد على الموظف'), answer,
      el('p', { class: 'hint' }, 'يظهر الرد للموظف في رابطه عندما تصبح الحالة "تم الحل".'),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', {}, 'حفظ المعالجة'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  PERPage.show(PERPage.heading('الاعتراضات', 'اعتراضات الموظفين على نتائجهم، وما تم فيها.'),
    el('div', { class: 'kpis three' }, Object.keys(TAG).map((s, i) => PERPage.kpi({ 'مفتوح': 'مفتوحة', 'قيد المعالجة': 'قيد المعالجة', 'تم الحل': 'تم حلها' }[s], data.objections.filter(o => o.status === s).length, null, ['alert', 'clock', 'check'][i], ['red', 'amber', 'green'][i], true))),
    el('section', {}, el('h2', {}, 'سجل الاعتراضات'),
    el('div', { class: 'filters' }, [[department, 'الإدارة'], [status, 'حالة المعالجة'], [search, 'بحث']].map(([n, t]) => el('div', {}, el('label', { for: n.id }, t), n))), list.node));
  draw();
}, { study: true, editors: true });
