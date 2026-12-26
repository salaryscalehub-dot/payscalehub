// Sending page: first link of every unit (SendSurveys.html in the Google tool). The link is copied here; email comes later as a shared service.
(function () {
  const { el, busy, message, date } = PSH, view = FTEPage.view, feedback = el('div', { role: 'alert' }), body = el('tbody', {}, el('tr', {}, el('td', { colspan: 6 }, el('div', { class: 'skeleton' }))));
  const fact = label => { const v = el('div', { class: 'kpi-value' }, '—'); return { node: el('div', { class: 'card kpi' }, el('div', { class: 'kpi-label' }, label), v), set: x => { v.textContent = x; } }; };
  const total = fact('إجمالي الوحدات التنظيمية'), sentCount = fact('الوحدات المرسل لها'), left = fact('الوحدات غير المرسل لها'), HEAD = ['#', 'الوحدة التنظيمية', 'اسم المسؤول', 'حالة الإرسال', 'تاريخ الإرسال', 'الإجراء'];
  const all = el('button', { disabled: true, onclick: confirmAll }, 'إنشاء روابط جميع الوحدات غير المرسلة'), next = el('a', { class: 'btn alt' }, 'الانتقال إلى متابعة الردود'), back = el('a', { class: 'btn alt' }, 'العودة إلى إعداد الرسالة والوحدات التنظيمية');
  let ctx, units = [];

  view.append(el('h1', {}, 'إرسال الاستبانات'), el('p', { class: 'lead' }, 'أنشئ رابط الاستبانة لكل وحدة تنظيمية، ثم انسخ رسالته الجاهزة وأرسلها إلى مسؤول الوحدة.'),
    el('div', { class: 'kpis' }, [total, sentCount, left].map(f => f.node)), feedback,
    el('div', { class: 'card part' }, el('div', { class: 'part-head' }, el('div', {}, el('h2', {}, 'الوحدات التنظيمية'), el('p', { class: 'lead' }, 'كل رابط خاص بوحدة واحدة، ويعمل 90 يوماً، ويُستعمل مرة واحدة.')), all),
      el('div', { class: 'frame' }, el('table', { class: 'stack lines' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), body))),
    el('div', { class: 'actions' }, next, back));
  const say = (t, kind) => feedback.replaceChildren(el('p', { class: 'msg ' + kind }, t));

  async function draw() {
    units = await FTEData.readUnits(ctx.sb, ctx.study); const state = FTECore.followup(units), unsent = state.units.filter(u => !u.sent).length, locked = ctx.org.role === 'viewer';
    total.set(units.length); sentCount.set(units.length - unsent); left.set(unsent); all.disabled = locked || !unsent;
    all.textContent = !units.length ? 'لا توجد وحدات تنظيمية' : unsent ? 'إنشاء روابط جميع الوحدات غير المرسلة' : 'أُرسلت الاستبانة لجميع الوحدات';
    const cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);
    body.replaceChildren(...(units.length ? units.map((u, i) => { const sent = state.units[i].sent; return el('tr', {}, cell(0, String(i + 1)), cell(1, el('strong', {}, u.name)), cell(2, u.manager_name), cell(3, el('span', { class: 'tag ' + (sent ? 'paid' : 'trial') }, sent ? 'أُرسل' : 'لم يُرسل')), cell(4, u.sent_at ? date(u.sent_at) + ' - ' + FTEExport.dateTime(u.sent_at).slice(-5) : '—'),
      cell(5, el('button', { class: 'alt small', disabled: sent || locked, title: sent ? 'لإنشاء رابط جديد افتح صفحة متابعة الردود' : locked ? 'صلاحيتك مشاهدة فقط' : null, onclick: () => send([u]) }, sent ? 'تم الإرسال' : 'إنشاء الرابط'))); })
      : [el('tr', {}, el('td', { colspan: 6, class: 'empty' }, 'لا توجد وحدات تنظيمية محفوظة لهذه الدراسة.'))]));
  }
  async function send(list) {
    feedback.replaceChildren();
    try {
      const items = await busy('جارٍ إنشاء الروابط', async () => { const x = await FTEData.sendSurveys(ctx, list, false); await draw().catch(() => {}); return x;   // links are shown once, so a failed refresh must not hide them
       });
      if (!items.length) return say('أُنشئ رابط هذه الوحدات من قبل. يمكن إنشاء رابط جديد من صفحة متابعة الردود.', 'info');
      ctx.study.status = 'قيد الجمع'; FTEPage.drawCard(ctx.study);
      say(items.length === 1 ? 'أُنشئ رابط وحدة ' + items[0].unit + '.' : 'أُنشئت روابط ' + items.length + ' من الوحدات التنظيمية.', 'ok'); await FTELinks.show(items.length === 1 ? 'رابط استبانة ' + items[0].unit : 'روابط الاستبانة', items);
    } catch (e) { say(message(e), 'err'); }
  }
  function confirmAll() {
    const list = units.filter((u, i) => u.response_status === 'لم يُرسل');
    const box = el('dialog', { 'aria-labelledby': 'allTitle' }, el('h2', { id: 'allTitle' }, 'تأكيد إنشاء الروابط'), el('p', {}, 'عدد الوحدات التي لم يُرسل إليها بعد: ' + list.length + '. سيُنشأ رابط لكل وحدة، وتصبح حالتها "أُرسل". هل ترغب بالمتابعة؟'),
      el('div', { class: 'row' }, el('button', { onclick: () => { box.close(); send(list); } }, 'إنشاء الروابط'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  FTEPage.start(async c => { ctx = c; next.href = FTEPage.link(c.org.id, 'followup.html', c.study.id); back.href = FTEPage.link(c.org.id, 'units.html', c.study.id); await draw(); });
})();
