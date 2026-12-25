// Studies page: summary, list of studies, and the dialog that creates one (Dashboard.html and CreateStudy.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, TAG = { 'مكتملة': 'paid', 'قيد الجمع': 'trial' };
  const HEAD = ['اسم الدراسة', 'فترة الدراسة', 'الوحدات المستهدفة', 'نسبة الاستجابة', 'الحالة', 'الإجراء'], cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);   // the label shows on phones
  const wait = () => el('div', { class: 'skeleton' });
  const fact = label => { const v = el('div', { class: 'kpi-value' }, wait()); return { node: el('div', { class: 'card kpi' }, el('div', { class: 'kpi-label' }, label), v), set: x => v.replaceChildren(String(x)) }; };
  const count = fact('عدد الدراسات'), units = fact('وحدات تنظيمية مشمولة'), rate = fact('متوسط نسبة الاستجابة');
  const create = el('button', { disabled: true, onclick: open }, 'إنشاء دراسة جديدة'), rows = el('tbody', {}, el('tr', {}, el('td', { colspan: 6 }, wait())));
  let ctx;

  FTEPage.view.append(
    el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'الدراسات'), el('p', { class: 'lead' }, 'قِس عبء العمل الفعلي وحدد الاحتياج الحقيقي من الموظفين لكل وحدة تنظيمية.')), create),
    el('div', { class: 'kpis' }, [count, units, rate].map(f => f.node)),
    el('div', { class: 'card scroll' }, el('table', { class: 'studies' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), rows)));

  // Pages that are not built yet: the button shows where the action will be.
  const soon = text => el('button', { class: 'alt', disabled: true, title: 'قيد التجهيز' }, text);
  function row({ study: s, unitCount, responseRate }) {
    return el('tr', {},
      cell(0, el('strong', {}, s.name), el('div', { class: 'code' }, el('bdi', {}, s.code), s.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية'))),
      cell(1, s.period_label), cell(2, String(unitCount)), cell(3, responseRate), cell(4, el('span', { class: 'tag ' + (TAG[s.status] || '') }, s.status)),
      cell(5, el('div', { class: 'foot' }, soon('فتح الدراسة'), s.status !== 'مسودة' && soon('متابعة الردود'), s.status === 'مكتملة' && soon('التقرير النهائي'))));
  }
  async function draw() {
    const data = await FTEData.studiesPage(ctx.sb, ctx.org.id), d = FTECore.dashboard(data.studies, data.units);
    count.set(d.summary.studyCount); units.set(d.summary.totalUnits); rate.set(d.summary.responseRate);
    rows.replaceChildren(...(d.studies.length ? d.studies.map(row) : [el('tr', {}, el('td', { colspan: 6, class: 'empty' }, 'لا توجد دراسات بعد. اضغط "إنشاء دراسة جديدة" للبدء.'))]));
  }

  function open() {
    const FIELDS = [['name', 'الاسم المميز للدراسة', 'مثال: دراسة القوى العاملة 2026', 150, true], ['period', 'فترة الدراسة', 'مثال: النصف الثاني 2026', 100, true], ['contactName', 'اسم مسؤول التواصل', 'الاسم الكامل', 120], ['contactEmail', 'البريد الإلكتروني', 'name@company.com', 150]];
    const input = {}, note = {}, msg = el('div', { role: 'alert' });
    const fields = FIELDS.map(([id, label, hint, max, must]) => el('div', {}, el('label', { for: 'f_' + id }, label + (must ? ' *' : ' (اختياري)')),
      input[id] = el('input', { id: 'f_' + id, maxlength: max, placeholder: hint, type: id === 'contactEmail' ? 'email' : 'text', 'aria-describedby': 'e_' + id }), note[id] = el('p', { class: 'field-error', id: 'e_' + id, hidden: true })));
    const save = el('button', { type: 'submit' }, 'إنشاء الدراسة');
    const box = el('dialog', { 'aria-labelledby': 'newStudy' }, el('form', { novalidate: true, onsubmit: submit }, el('h2', { id: 'newStudy' }, 'إنشاء دراسة جديدة'), fields, msg, el('div', { class: 'row' }, save, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();

    async function submit(ev) {
      ev.preventDefault(); msg.replaceChildren();
      const s = Object.fromEntries(FIELDS.map(([id]) => [id, input[id].value.trim()]));
      const wrong = { name: !s.name && 'يرجى إدخال الاسم المميز للدراسة.', period: !s.period && 'يرجى إدخال فترة الدراسة.', contactEmail: s.contactEmail && !FTECore.isEmail(s.contactEmail) && 'يرجى إدخال بريد إلكتروني صحيح.' };
      FIELDS.forEach(([id]) => { note[id].textContent = wrong[id] || ''; note[id].hidden = !wrong[id]; input[id].toggleAttribute('aria-invalid', !!wrong[id]); });
      const first = FIELDS.find(([id]) => wrong[id]); if (first) return input[first[0]].focus();
      save.disabled = true;
      try { await busy('جارٍ إنشاء الدراسة', () => FTEData.createStudy(ctx.org.id, s)); } catch (e) { save.disabled = false; return msg.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
      box.close();
      // the study is stored: a failed refresh must not look like a failed creation
      try { await draw(); ctx.say('تم إنشاء الدراسة "' + s.name + '" بنجاح.', 'ok'); } catch (e) { ctx.say('تم إنشاء الدراسة، وتعذر تحديث القائمة. حدّث الصفحة لعرضها.', 'warn'); }
    }
  }

  FTEPage.start(async c => {
    ctx = c; await draw();
    if (c.org.role === 'viewer') create.title = 'صلاحيتك مشاهدة فقط'; else create.disabled = false;
  });
})();
