// Start page of the survey: title, message and the details asked from the employee (SurveyStart.html in the Google tool).
EngPage.start(async ({ view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, { icon, pageHead, cardHead } = EngIcons, TYPES = { text: 'نص', number: 'رقم', dropdown: 'قائمة منسدلة', multiple_choice: 'اختيار متعدد', date: 'تاريخ', yes_no: 'نعم / لا' }, hasOptions = t => t === 'dropdown' || t === 'multiple_choice';
  let fields = study.fields.map(({ label, type, required, options }) => ({ label, type, required, options })), dirty = false;
  const touch = () => { dirty = true; say(''); };
  const counted = (node, max) => { const n = el('span', { class: 'count' }), set = () => { n.textContent = `${node.value.length} / ${max}`; }; node.addEventListener('input', () => { set(); touch(); }); set(); return n; };
  const title = el('input', { id: 's_title', maxlength: 120, value: study.survey_title, disabled: !canEdit }), intro = el('textarea', { id: 's_intro', rows: 6, maxlength: 2000, disabled: !canEdit }); intro.value = study.intro;
  const total = el('strong'), rows = el('div', { class: 'fields' });

  function draw() {
    total.textContent = 'عدد الحقول: ' + fields.length;
    const act = (i, name, text, run, off) => el('button', { type: 'button', class: name === 'حذف' ? 'alt danger' : 'alt', 'aria-label': `${name}: ${fields[i].label}`, title: name, disabled: off, onclick: run }, text), move = (i, d) => { [fields[i], fields[i + d]] = [fields[i + d], fields[i]]; touch(); draw(); };
    rows.replaceChildren(...(fields.length ? fields.map((f, i) => el('div', { class: 'field-item' }, el('div', {}, el('strong', {}, f.label), el('span', { class: 'tag blue flat' }, TYPES[f.type] + (hasOptions(f.type) ? '، عدد القيم: ' + f.options.length : ''))), el('span', { class: 'tag' + (f.required ? ' trial' : '') }, f.required ? 'إلزامي' : 'اختياري'),
      canEdit && el('div', { class: 'foot' }, act(i, 'تقديم', '↑', () => move(i, -1), !i), act(i, 'تأخير', '↓', () => move(i, 1), i === fields.length - 1), act(i, 'تعديل', 'تعديل', () => edit(i)), act(i, 'حذف', 'حذف', () => { fields.splice(i, 1); touch(); draw(); }))))
      : [el('p', { class: 'empty' }, 'لم تتم إضافة حقول بعد. الحقول اختيارية، ويمكن نشر الاستبيان دونها.')]));
  }
  function edit(i) {
    const f = fields[i] || { label: '', type: '', required: false, options: [] }, msg = el('div', { role: 'alert' });
    const label = el('input', { id: 'f_label', maxlength: 100, value: f.label, placeholder: 'مثال: الإدارة' }), type = el('select', { id: 'f_type', onchange: () => { more.hidden = !hasOptions(type.value); } }, el('option', { value: '' }, 'اختر نوع الحقل'), Object.entries(TYPES).map(([k, t]) => el('option', { value: k, selected: k === f.type }, t)));
    const options = el('textarea', { id: 'f_options', rows: 5, placeholder: 'اكتب كل قيمة في سطر مستقل' }); options.value = f.options.join('\n');
    const more = el('div', { hidden: !hasOptions(f.type) }, el('label', { for: 'f_options' }, 'القيم المتاحة'), options, el('p', { class: 'hint' }, 'قيمتان على الأقل، وكل قيمة في سطر مستقل.')), required = el('input', { type: 'checkbox', id: 'f_required', checked: f.required });
    const box = el('dialog', { 'aria-labelledby': 'fieldTitle' }, el('form', { novalidate: true, onsubmit: ev => {
      ev.preventDefault(); const name = label.value.trim(), values = [...new Set(options.value.split('\n').map(x => x.trim()).filter(Boolean))], bad = !name ? 'يرجى إدخال اسم الحقل.' : fields.some((x, n) => n !== i && x.label === name) ? 'يوجد حقل بالاسم نفسه.' : !type.value ? 'يرجى اختيار نوع الحقل.' : hasOptions(type.value) && values.length < 2 ? 'أدخل قيمتين على الأقل، كل قيمة في سطر مستقل.' : '';
      if (bad) return msg.replaceChildren(el('p', { class: 'msg err' }, bad));
      fields[i ?? fields.length] = { label: name, type: type.value, required: required.checked, options: hasOptions(type.value) ? values : [] }; touch(); box.close(); draw();
    } }, el('h2', { id: 'fieldTitle' }, i === undefined ? 'إضافة حقل جديد' : 'تعديل الحقل'), el('label', { for: 'f_label' }, 'اسم الحقل'), label, el('label', { for: 'f_type' }, 'نوع الحقل'), type, more,
      el('label', { class: 'check' }, required, 'حقل إلزامي: لا يتابع الموظف دون تعبئته'), msg, el('div', { class: 'row' }, el('button', {}, 'حفظ الحقل'), el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  async function next() {
    const bad = !title.value.trim() ? [title, 'يرجى إدخال عنوان الاستبيان.'] : !intro.value.trim() ? [intro, 'يرجى إدخال رسالة المقدمة.'] : null;
    if (bad) { say(bad[1]); return bad[0].focus(); }
    try { await busy('جارٍ حفظ صفحة البداية', () => EngData.saveStart(study.id, title.value.trim(), intro.value.trim(), fields)); dirty = false; location.assign(go('distribution')); } catch (e) { say(message(e)); scrollTo(0, 0); }
  }
  addEventListener('beforeunload', ev => { if (dirty) ev.preventDefault(); });
  view.replaceChildren(pageHead('edit', 'تصميم صفحة بداية الاستبيان', 'حدد العنوان ورسالة المقدمة وبيانات الموظف التي تظهر قبل بدء الإجابة.'),
    !canEdit || study.status === 'draft' ? '' : el('p', { class: 'msg warn' }, 'الاستبيان منشور. حذف حقل أو تغيير اسمه يخفي ما أُدخل فيه سابقاً.'),
    el('section', { class: 'card' }, cardHead('file', 'محتوى صفحة البداية', 'العنوان والرسالة اللذان يراهما الموظف قبل الإجابة.'), el('label', { for: 's_title' }, 'عنوان الاستبيان'), title, counted(title, 120), el('label', { for: 's_intro' }, 'رسالة المقدمة'), intro, counted(intro, 2000)),
    el('section', { class: 'card' }, cardHead('users', 'الحقول المطلوبة', 'معلومات يدخلها الموظف قبل الأسئلة. كلما زادت، سهل التعرف على صاحب الإجابة، فاطلب ما تحتاجه فقط.', canEdit && el('button', { type: 'button', class: 'alt outline', onclick: () => edit() }, icon('plus'), 'إضافة حقل'), 'violet'), total, rows),
    el('div', { class: 'next' }, canEdit ? el('button', { id: 'next', onclick: next }, 'حفظ ومتابعة') : el('a', { class: 'btn', href: go('distribution') }, 'توزيع الاستبيان')));
  draw();
});
