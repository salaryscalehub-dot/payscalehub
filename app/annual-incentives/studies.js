// First page: the company's studies, and creating a new one.
INCPage.start(async ({ sb, org, view, say }) => {
  const { el, date, busy, message } = PSH, { TYPES } = INCUI, canEdit = org.role !== 'viewer';
  const money = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ريال';
  const period = s => INCUI.period(s.period_mode, s.period_start, s.period_end);

  function row(s) {
    return el('tr', {},
      el('td', {}, s.study_name, s.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية')),
      el('td', { 'data-label': 'نوع الحافز' }, INCUI.tag(TYPES[s.study_type], s.study_type === 'Bonus' ? 'bonus' : 'increment')),
      el('td', { 'data-label': 'فترة الاستحقاق' }, period(s)),
      el('td', { 'data-label': 'الإجمالي بعد الموازنة', class: 'num' }, s.budget ? money(s.budget.totalAfter) + (s.study_type === 'Increment' ? ' شهرياً' : '') : INCUI.tag('لم يُحسب بعد', 'trial')),
      el('td', { 'data-label': 'تاريخ الإنشاء' }, date(s.created_at)),
      el('td', {}, el('a', { class: 'btn alt', href: `study.html?org=${org.id}&study=${s.id}` }, 'فتح الدراسة'), org.role === 'owner' && el('button', { type: 'button', class: 'link danger', 'aria-label': `حذف الدراسة «${s.study_name}»`, onclick: () => remove(s) }, 'حذف')));
  }

  async function remove(s) {
    if (!await INCUI.ask('حذف الدراسة نهائياً', `ستُحذف الدراسة «${s.study_name}» مع موظفيها ونتائجها، ولا يمكن استرجاعها بعد الحذف.`, 'حذف الدراسة نهائياً', 'إبقاء الدراسة')) return;
    say('');
    try { await busy('جارٍ حذف الدراسة', async () => { await INCData.deleteStudy(sb, s); await draw(); }); say(`حُذفت الدراسة «${s.study_name}».`, 'ok'); } catch (e) {
      if (e.code !== 'PT409') return say(message(e));
      await draw().catch(() => 0); say(`لم تُحذف الدراسة «${s.study_name}»، لأنها عُدّلت بعد أن فتحت القائمة. حدّثنا القائمة الآن. راجع الدراسة، ثم احذفها إن أردت.`);
    }
  }

  async function draw() {
    const list = await INCData.listStudies(sb, org.id), count = t => list.filter(s => s.study_type === t).length;
    const create = () => canEdit && el('button', { onclick: openForm }, 'إنشاء دراسة جديدة');
    const total = (label, n, kind, name) => el('div', { class: 'k-' + kind }, INCUI.tile(name), el('span', {}, label), el('strong', {}, String(n)));
    view.replaceChildren(
      el('div', { class: 'top' },
        el('div', { class: 'card head hero' }, el('div', {}, el('span', { class: 'pill k-blue' }, 'إدارة الحوافز السنوية'), el('h1', {}, 'دراسات البونص والزيادة السنوية'), el('p', { class: 'lead' }, 'لكل دراسة نوع حافز واحد وفترة استحقاق وموظفون خاصون بها.'), list.length > 0 && create())),
        el('div', { class: 'card totals' }, el('h2', {}, 'ملخص الدراسات'), total('كل الدراسات', list.length, 'green', 'doc'), total('دراسات البونص', count('Bonus'), 'blue', 'badge'), total('دراسات الزيادة', count('Increment'), 'purple', 'trend'))),
      el('div', { class: 'card studies' }, el('div', { class: 'bar' }, el('h2', {}, 'الدراسات'), el('span', { class: 'pill k-blue' }, 'الأحدث أولاً')), list.length
        ? el('table', {}, el('thead', {}, el('tr', {}, ['اسم الدراسة', 'نوع الحافز', 'فترة الاستحقاق', 'الإجمالي بعد الموازنة', 'تاريخ الإنشاء', 'الإجراء'].map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, list.map(row)))
        : el('div', { class: 'empty' }, el('h2', {}, 'لا توجد دراسات'), el('p', {}, canEdit ? 'ابدأ بإنشاء دراسة بونص أو زيادة سنوية.' : 'لم تُنشئ شركتك أي دراسة بعد.'), create())));
  }

  function openForm() {
    const radio = (name, value, label, checked) => el('label', {}, el('input', { type: 'radio', name, value, checked }), label);
    const year = new Date().getFullYear(), error = el('div', { role: 'alert' });
    const years = el('div', {}, el('label', { for: 'f_year' }, 'سنة الاستحقاق'), el('select', { id: 'f_year', name: 'entitlementYear' }, Array.from({ length: 7 }, (_, i) => year + 1 - i).map(y => el('option', { value: y, selected: y === year }, String(y)))));
    const range = el('div', { class: 'pair', hidden: true }, el('div', {}, el('label', { for: 'f_start' }, 'بداية الفترة'), el('input', { id: 'f_start', name: 'periodStart', type: 'date' })), el('div', {}, el('label', { for: 'f_end' }, 'نهاية الفترة'), el('input', { id: 'f_end', name: 'periodEnd', type: 'date' })));
    const form = el('form', { novalidate: true, onsubmit: save, oninput: () => error.replaceChildren(), onchange: () => error.replaceChildren() },
      el('h2', { id: 'f_title' }, 'إنشاء دراسة جديدة'),
      el('label', { for: 'f_name' }, 'اسم الدراسة'), el('input', { id: 'f_name', name: 'studyName', maxlength: 200, autocomplete: 'off' }),
      el('fieldset', {}, el('legend', {}, 'نوع الحافز'), el('div', { class: 'choices' }, radio('studyType', 'Bonus', TYPES.Bonus), radio('studyType', 'Increment', TYPES.Increment))),
      el('fieldset', { onchange: ev => { const whole = ev.target.value === 'year'; years.hidden = !whole; range.hidden = whole; } }, el('legend', {}, 'فترة الاستحقاق'), el('div', { class: 'choices' }, radio('periodMode', 'year', 'سنة كاملة', true), radio('periodMode', 'range', 'من تاريخ إلى تاريخ'))),
      years, range, error,
      el('div', { class: 'row' }, el('button', { type: 'submit' }, 'إنشاء الدراسة'), el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    const box = el('dialog', { 'aria-labelledby': 'f_title', onclose: () => box.remove() }, form);
    async function save(ev) {
      ev.preventDefault(); error.replaceChildren();
      try {
        const payload = Object.fromEntries(new FormData(form));
        await busy('جارٍ إنشاء الدراسة', async () => { await INCData.createStudy(sb, org.id, payload); await draw(); });
        box.close(); say('أُنشئت الدراسة «' + payload.studyName.trim() + '».', 'ok');
      } catch (e) { error.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
    }
    say(''); document.body.append(box); box.showModal();
  }

  await draw();
});
