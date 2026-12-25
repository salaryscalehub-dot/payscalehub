// Studies page: figures of the question bank, the list of studies, and the dialog that creates one (Dashboard.html and Setup.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, { view, say, STATUS } = EngPage, MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
  const HEAD = ['اسم الدراسة', 'فترة الدراسة', 'الحالة', 'الإجراء'], cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);   // the label shows on phones
  const wait = () => el('div', { class: 'skeleton' });
  const fact = label => { const v = el('div', { class: 'kpi-value' }, wait()); return { node: el('div', { class: 'card kpi' }, el('div', { class: 'kpi-label' }, label), v), set: x => v.replaceChildren(String(x)) }; };
  const axes = fact('عدد المحاور'), questions = fact('عدد الأسئلة'), count = fact('عدد الدراسات');
  const create = el('button', { disabled: true, onclick: open }, 'إنشاء دراسة جديدة'), rows = el('tbody', {}, el('tr', {}, el('td', { colspan: HEAD.length }, wait())));
  let ctx;

  view.append(
    el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'الدراسات'), el('p', { class: 'lead' }, 'أدر دراسات الارتباط الوظيفي وتابع نتائجها عبر الفترات المختلفة.')), create),
    el('div', { class: 'kpis' }, [axes, questions, count].map(f => f.node)),
    el('div', { class: 'card scroll' }, el('table', { class: 'studies' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), rows)));

  // Pages that are not built yet: the button shows where the action will be.
  const soon = text => el('button', { class: 'alt', disabled: true, title: 'قيد التجهيز' }, text);
  const row = s => el('tr', {},
    cell(0, el('strong', {}, s.name), el('div', { class: 'code' }, el('bdi', {}, s.code), s.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية'))),
    cell(1, EngCore.periodLabel(s.period)), cell(2, el('span', { class: 'tag ' + STATUS[s.status][1] }, STATUS[s.status][0])),
    cell(3, el('div', { class: 'foot' }, soon('فتح الدراسة'), s.status !== 'draft' && soon('متابعة المشاركة'))));
  async function draw() {
    const d = await EngData.studiesPage(ctx.sb, ctx.org.id);
    axes.set(d.axisCount); questions.set(d.questionCount); count.set(d.studies.length);
    rows.replaceChildren(...(d.studies.length ? d.studies.map(row) : [el('tr', {}, el('td', { colspan: HEAD.length, class: 'empty' }, 'لا توجد دراسات بعد. اضغط "إنشاء دراسة جديدة" للبدء.'))]));
  }

  function open() {
    const now = new Date(), year = now.getFullYear(), msg = el('div', { role: 'alert' }), option = (value, text, on) => el('option', { value, selected: on }, text);
    const month = el('select', { id: 'f_month' }, MONTHS.map((m, i) => option(m, EngCore.periodLabel('2000-' + m).split(' ')[0], i === now.getMonth())));
    const years = el('select', { id: 'f_year' }, [-2, -1, 0, 1, 2].map(n => option(year + n, String(year + n), n === 0)));
    const name = el('input', { id: 'f_name', maxlength: 120, placeholder: 'الاسم الكامل' }), email = el('input', { id: 'f_email', type: 'email', maxlength: 200, placeholder: 'name@company.com', 'aria-describedby': 'e_email' }), wrong = el('p', { class: 'field-error', id: 'e_email', hidden: true }, 'صيغة البريد الإلكتروني غير صحيحة.');
    email.addEventListener('input', () => { wrong.hidden = true; email.removeAttribute('aria-invalid'); });
    const save = el('button', { type: 'submit' }, 'إنشاء الدراسة');
    const box = el('dialog', { 'aria-labelledby': 'newStudy' }, el('form', { novalidate: true, onsubmit: submit }, el('h2', { id: 'newStudy' }, 'إنشاء دراسة جديدة'), el('p', { class: 'hint' }, 'يتكون اسم الدراسة من اسم الشركة والفترة.'),
      el('div', { class: 'pair' }, el('div', {}, el('label', { for: 'f_month' }, 'شهر الدراسة'), month), el('div', {}, el('label', { for: 'f_year' }, 'السنة'), years)),
      el('label', { for: 'f_name' }, 'اسم مسؤول التواصل (اختياري)'), name, el('label', { for: 'f_email' }, 'البريد الإلكتروني (اختياري)'), email, wrong, msg,
      el('div', { class: 'row' }, save, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();

    async function submit(ev) {
      ev.preventDefault(); msg.replaceChildren();
      const s = { period: years.value + '-' + month.value, contactName: name.value.trim(), contactEmail: email.value.trim() }, bad = s.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.contactEmail);
      wrong.hidden = !bad; email.toggleAttribute('aria-invalid', !!bad); if (bad) return email.focus();
      save.disabled = true;
      try { await busy('جارٍ إنشاء الدراسة', () => EngData.createStudy(ctx.org.id, s)); } catch (e) { save.disabled = false; return msg.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
      box.close();
      try { await draw(); say('أُنشئت الدراسة، وتجدها في أول القائمة.', 'ok'); } catch (e) { say('أُنشئت الدراسة، وتعذر تحديث القائمة. حدّث الصفحة.', 'warn'); }
    }
  }

  EngPage.start(async c => {
    ctx = c; await draw();
    if (c.org.role === 'viewer') create.title = 'صلاحيتك مشاهدة فقط'; else create.disabled = false;
  });
})();
