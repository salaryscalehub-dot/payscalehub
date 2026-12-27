// Studies page: summary, list of studies, and the dialog that creates one (Dashboard.html and CreateStudy.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, TAG = FTEPage.TAG;
  const HEAD = ['اسم الدراسة', 'فترة الدراسة', 'الوحدات المستهدفة', 'نسبة الاستجابة', 'الحالة', 'الإجراء'], cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);   // the label shows on phones
  const wait = () => el('div', { class: 'skeleton' });
  const fact = label => { const v = el('div', { class: 'kpi-value' }, wait()); return { node: el('div', { class: 'stat' }, el('div', { class: 'kpi-label' }, label), v), set: x => v.replaceChildren(String(x)) }; };
  const count = fact('عدد الدراسات'), units = fact('وحدات تنظيمية مشمولة'), rate = fact('متوسط نسبة الاستجابة');
  const create = el('button', { disabled: true, onclick: open }, 'إنشاء دراسة جديدة'), rows = el('tbody', {}, el('tr', {}, el('td', { colspan: 6 }, wait())));
  let ctx;

  FTEPage.view.append(
    el('div', { class: 'welcome' },
      el('div', { class: 'card hero' }, el('span', { class: 'pill' }, 'أداة تحليل عبء العمل'), el('h1', {}, 'قِس عبء العمل الفعلي وحدد الاحتياج الحقيقي من الموظفين لكل وحدة تنظيمية'),
        el('p', { class: 'lead' }, 'أنشئ دراسة جديدة عند كل قرار توظيف كبير أو جولة مراجعة دورية، واحصل على تقرير الاحتياج والفجوة لكل وحدة دون فقدان أي بيانات من الدراسات السابقة.'), el('div', { class: 'foot' }, create)),
      el('div', { class: 'card summary' }, el('h2', {}, 'ملخص الدراسات'), el('p', { class: 'lead' }, 'قراءة سريعة لحالة الأداة الآن'), [count, units, rate].map(f => f.node))),
    el('div', { class: 'card list' }, el('h2', {}, 'الدراسات'), el('p', { class: 'lead' }, 'جميع دراسات تحليل عبء العمل السابقة والحالية'), el('div', { class: 'scroll' }, el('table', { class: 'stack studies' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), rows))));

  const go = (text, file, s, cls = '') => el('a', { class: 'btn alt' + cls, href: FTEPage.link(ctx.org.id, file, s.id) }, text);
  function row({ study: s, unitCount, responseRate }) {
    return el('tr', {},
      cell(0, el('strong', {}, s.name), el('div', { class: 'code' }, el('bdi', {}, s.code), s.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية'))),
      cell(1, s.period_label), cell(2, String(unitCount)), cell(3, responseRate), cell(4, el('span', { class: 'tag ' + (TAG[s.status] || '') }, s.status)),
      cell(5, el('div', { class: 'foot' }, go('فتح الدراسة', 'methodology.html', s), s.status !== 'مسودة' && go('متابعة الردود', 'followup.html', s, ' blue'), s.status === 'مكتملة' && go('التقرير النهائي', 'report.html', s, ' blue'),
        ctx.org.role === 'owner' && el('button', { type: 'button', class: 'link danger', 'aria-label': `حذف الدراسة «${s.name}»`, onclick: () => remove(s, unitCount) }, 'حذف'))));
  }
  async function draw() {
    const data = await FTEData.studiesPage(ctx.sb, ctx.org.id), d = FTECore.dashboard(data.studies, data.units);
    count.set(d.summary.studyCount); units.set(d.summary.totalUnits); rate.set(d.summary.responseRate);
    rows.replaceChildren(...(d.studies.length ? d.studies.map(row) : [el('tr', {}, el('td', { colspan: 6, class: 'empty' }, ctx.org.role === 'viewer' ? 'لا توجد دراسات بعد.' : 'لا توجد دراسات بعد. اضغط "إنشاء دراسة جديدة" للبدء.'))]));
  }

  // Resolves to true only when the button that deletes is pressed. The other button has the focus, so Enter keeps the study.
  function sure(s, unitCount) {
    let yes = false;
    const box = el('dialog', { 'aria-labelledby': 'deleteTitle' }, el('h2', { id: 'deleteTitle' }, 'حذف الدراسة نهائياً'),
      el('p', {}, `ستُحذف الدراسة «${s.name}» مع كل ما فيها: الوحدات التنظيمية (${unitCount}) ومهامها وردودها ومراجعاتها.`),
      el('p', {}, 'وتتوقف روابطها المرسلة، فلا يستطيع أحد الإجابة أو التدقيق من خلالها. ولا يمكن استرجاع الدراسة بعد الحذف.'),
      el('div', { class: 'row' }, el('button', { type: 'button', onclick: () => { yes = true; box.close(); } }, 'حذف الدراسة نهائياً'), el('button', { type: 'button', class: 'alt', autofocus: true, onclick: () => box.close() }, 'إبقاء الدراسة')));
    document.body.append(box); box.showModal();
    return new Promise(done => box.addEventListener('close', () => { box.remove(); done(yes); }));
  }
  async function remove(s, unitCount) {
    if (!await sure(s, unitCount)) return;
    const tell = (text, kind) => { ctx.say(text, kind); scrollTo(0, 0); }; ctx.say('');
    try { await busy('جارٍ حذف الدراسة', () => FTEData.deleteStudy(s)); } catch (e) {
      await draw().catch(() => 0);
      return tell(e.code === 'PT409' ? `لم تُحذف الدراسة «${s.name}»، لأنها عُدّلت بعد أن فتحت القائمة. حدّثنا القائمة الآن. راجع الدراسة، ثم احذفها إن أردت.` : message(e));
    }
    tell(`حُذفت الدراسة «${s.name}».`, 'ok');
    await draw().catch(() => location.reload());
  }

  function open() {
    const FIELDS = [['name', 'الاسم المميز للدراسة', 'مثال: دراسة القوى العاملة 2026', 150, true], ['period', 'فترة الدراسة', 'مثال: النصف الثاني 2026', 100, true], ['contactName', 'اسم مسؤول التواصل', 'الاسم الكامل', 120], ['contactEmail', 'البريد الإلكتروني', 'name@company.com', 150]];
    const input = {}, note = {}, msg = el('div', { role: 'alert' });
    const fields = FIELDS.map(([id, label, hint, max, must]) => el('div', {}, el('label', { for: 'f_' + id }, label + (must ? ' *' : ' (اختياري)')),
      input[id] = el('input', { id: 'f_' + id, maxlength: max, placeholder: hint, type: id === 'contactEmail' ? 'email' : 'text', 'aria-describedby': 'e_' + id }), note[id] = el('p', { class: 'field-error', id: 'e_' + id, hidden: true })));
    const save = el('button', { type: 'submit' }, 'إنشاء الدراسة والمتابعة');
    const box = el('dialog', { 'aria-labelledby': 'newStudy' }, el('form', { novalidate: true, onsubmit: submit }, el('h2', { id: 'newStudy' }, 'إنشاء دراسة جديدة'), fields, msg, el('div', { class: 'row' }, save, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();

    async function submit(ev) {
      ev.preventDefault(); msg.replaceChildren();
      const s = Object.fromEntries(FIELDS.map(([id]) => [id, input[id].value.trim()]));
      const wrong = { name: !s.name && 'يرجى إدخال الاسم المميز للدراسة.', period: !s.period && 'يرجى إدخال فترة الدراسة.', contactEmail: s.contactEmail && !FTECore.isEmail(s.contactEmail) && 'يرجى إدخال بريد إلكتروني صحيح.' };
      FIELDS.forEach(([id]) => { note[id].textContent = wrong[id] || ''; note[id].hidden = !wrong[id]; input[id].toggleAttribute('aria-invalid', !!wrong[id]); });
      const first = FIELDS.find(([id]) => wrong[id]); if (first) return input[first[0]].focus();
      save.disabled = true;
      let id;
      try { id = await busy('جارٍ إنشاء الدراسة', () => FTEData.createStudy(ctx.org.id, s)); } catch (e) { save.disabled = false; return msg.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
      location.assign(FTEPage.link(ctx.org.id, 'methodology.html', id));   // the next step, as in the original
    }
  }

  FTEPage.start(async c => {
    ctx = c; await draw();
    if (c.org.role === 'viewer') create.title = 'صلاحيتك مشاهدة فقط'; else create.disabled = false;
  });
})();
