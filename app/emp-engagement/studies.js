// Studies page: figures of the question bank, the list of studies, and the dialog that creates one (Dashboard.html and Setup.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, { icon, tile, pageHead, cardHead } = EngIcons, { view, say, link, badge } = EngPage, MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
  const HEAD = ['اسم الدراسة', 'فترة الدراسة', 'الحالة', 'الإجراء'], cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);   // the label shows on phones
  const wait = () => el('div', { class: 'skeleton' });
  const fact = (label, name, tone) => { const v = el('div', { class: 'kpi-value' }, wait()); return { node: el('div', { class: 'stat ' + tone }, tile(name, tone), el('span', { class: 'kpi-label' }, label), v), set: x => v.replaceChildren(String(x)) }; };
  const axes = fact('عدد المحاور', 'layers', 'blue'), questions = fact('عدد الأسئلة', 'question', 'violet'), count = fact('عدد الدراسات', 'chart', 'green');
  const create = el('button', { disabled: true, onclick: open }, icon('plus'), 'إنشاء دراسة جديدة'), rows = el('tbody', {}, el('tr', {}, el('td', { colspan: HEAD.length }, wait())));
  let ctx;

  view.append(
    pageHead('pulse', 'ارتباط الموظفين', 'منصة قياس وتحليل الارتباط الوظيفي.'),
    el('div', { class: 'welcome' },
      el('section', { class: 'card hero' }, el('span', { class: 'pill' }, 'منصة قياس الارتباط الوظيفي'), el('h2', {}, 'أدر دراسات الارتباط الوظيفي وتابع تطور النتائج عبر الفترات المختلفة.'), el('p', {}, 'أنشئ دراسة جديدة، وتابع المشاركات، وحلّل النتائج، وقارنها بالدراسات السابقة.'), el('div', { class: 'foot' }, create, el('a', { class: 'btn alt', href: '#studies' }, 'عرض الدراسات السابقة'))),
      el('section', { class: 'card summary' }, el('h2', {}, 'ملخص المنصة'), el('p', { class: 'hint' }, 'قراءة سريعة لمكونات الأداة الحالية.'), [axes, questions, count].map(f => f.node))),
    el('section', { class: 'card table-card', id: 'studies' }, cardHead('list', 'الدراسات', 'جميع دورات قياس الارتباط الوظيفي السابقة والحالية.'), el('div', { class: 'scroll' }, el('table', { class: 'studies' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), rows))));

  const go = (page, s, text, cls) => el('a', { class: 'btn alt ' + (cls || ''), href: link(ctx.org.id, page, s.id) }, text);
  const row = s => el('tr', {},
    cell(0, el('strong', {}, s.name), el('div', { class: 'code' }, el('bdi', {}, s.code), s.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية'))),
    cell(1, EngCore.periodLabel(s.period)), cell(2, badge(s.status)),
    cell(3, el('div', { class: 'foot' }, go('builder', s, 'فتح الدراسة'), s.status !== 'draft' && go('participation', s, 'متابعة المشاركة', 'soft'),
      ctx.org.role === 'owner' && el('button', { type: 'button', class: 'link danger', 'aria-label': `حذف الدراسة «${s.name}»`, onclick: () => remove(s) }, 'حذف'))));
  async function draw() {
    const d = await EngData.studiesPage(ctx.sb, ctx.org.id);
    axes.set(d.axisCount); questions.set(d.questionCount); count.set(d.studies.length);
    rows.replaceChildren(...(d.studies.length ? d.studies.map(row) : [el('tr', {}, el('td', { colspan: HEAD.length, class: 'empty' }, ctx.org.role === 'viewer' ? 'لا توجد دراسات بعد. تظهر هنا عندما ينشئها من له صلاحية التعديل.' : 'لا توجد دراسات بعد. اضغط "إنشاء دراسة جديدة" للبدء.'))]));
  }

  const number = n => Number(n).toLocaleString('en-US');
  async function remove(s) {
    say(''); let has;
    try { has = await busy('جارٍ تجهيز بيانات الدراسة', () => EngData.studyContent(s.id)); } catch (e) { await draw().catch(() => 0); return say(message(e)); }
    const box = el('dialog', { 'aria-labelledby': 'delTitle', onclose: () => box.remove() }, el('h2', { id: 'delTitle' }, 'حذف الدراسة نهائياً'),
      el('p', {}, 'ستُحذف الدراسة ', el('strong', {}, s.name), ' (', el('bdi', {}, s.code), ') مع أسئلتها ونتائجها.'),
      el('ul', {}, el('li', {}, `عدد الإجابات التي ستُحذف: ${number(has.answers)}`), has.invites > 0 && el('li', {}, `عدد المدعوين الذين ستُحذف دعواتهم: ${number(has.invites)}`), s.status === 'published' && el('li', {}, 'يتوقف رابط الاستبيان وروابط الدعوات فوراً، ولا تصل أي إجابة جديدة.')),
      el('p', { class: 'msg warn' }, 'لا يمكن استرجاع الدراسة بعد الحذف.' + (has.answers > 0 ? ' صدّر النتائج والإجابات أولاً إن كنت تحتاجها.' : '')),
      el('div', { class: 'row' }, el('button', { type: 'button', onclick: () => box.close() }, 'إبقاء الدراسة'), el('button', { type: 'button', class: 'alt danger', id: 'confirmDelete', onclick: async () => {
        box.close(); let error;
        try { await busy('جارٍ حذف الدراسة', () => EngData.deleteStudy(s.id)); } catch (e) { error = message(e); }
        await draw().catch(() => 0); say(error || `حُذفت الدراسة «${s.name}».`, error ? 'err' : 'ok');
      } }, 'حذف الدراسة نهائياً')));
    document.body.append(box); box.showModal();
  }

  function open() {
    const now = new Date(), year = now.getFullYear(), msg = el('div', { role: 'alert' }), option = (value, text, on) => el('option', { value, selected: on }, text);
    const month = el('select', { id: 'f_month' }, MONTHS.map((m, i) => option(m, EngCore.periodLabel('2000-' + m).split(' ')[0], i === now.getMonth())));
    const years = el('select', { id: 'f_year' }, [-2, -1, 0, 1, 2].map(n => option(year + n, String(year + n), n === 0)));
    const name = el('input', { id: 'f_name', maxlength: 120, placeholder: 'الاسم الكامل' }), email = el('input', { id: 'f_email', type: 'email', maxlength: 200, placeholder: 'name@company.com', 'aria-describedby': 'e_email' }), wrong = el('p', { class: 'field-error', id: 'e_email', hidden: true }, 'صيغة البريد الإلكتروني غير صحيحة.');
    email.addEventListener('input', () => { wrong.hidden = true; email.removeAttribute('aria-invalid'); });
    const save = el('button', { type: 'submit' }, 'إنشاء الدراسة والمتابعة');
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
      let id;
      try { id = await busy('جارٍ إنشاء الدراسة', () => EngData.createStudy(ctx.org.id, s)); } catch (e) { save.disabled = false; return msg.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
      location.assign(link(ctx.org.id, 'builder', id));   // the next step, as in the original
    }
  }

  EngPage.start(async c => {
    ctx = c; await draw();
    if (c.org.role === 'viewer') create.title = 'صلاحيتك مشاهدة فقط'; else create.disabled = false;
  });
})();
