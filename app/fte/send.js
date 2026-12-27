// Sending page: first link of every unit, by email or copied (SendSurveys.html in the Google tool).
(function () {
  const { el, busy, message, date } = PSH, view = FTEPage.view, feedback = el('div', { role: 'alert' }), body = el('tbody', {}, el('tr', {}, el('td', { colspan: 6 }, el('div', { class: 'skeleton' }))));
  const fact = (label, icon, tone) => { const v = el('div', { class: 'kpi-value' }, '—'); return { node: el('div', { class: 'card kpi count ' + tone }, el('span', { class: 'ico i-' + icon }), el('div', {}, el('div', { class: 'kpi-label' }, label), v)), set: x => { v.textContent = x; } }; };
  const total = fact('إجمالي الوحدات التنظيمية', 'grid', ''), sentCount = fact('الوحدات المرسل لها', 'check', 'green'), left = fact('الوحدات غير المرسل لها', 'clock', 'amber'), HEAD = ['#', 'الوحدة التنظيمية', 'اسم المسؤول', 'حالة الإرسال', 'تاريخ الإرسال', 'الإجراء'];
  const all = el('button', { class: 'full', disabled: true, onclick: () => confirmAll() }, 'إرسال لجميع الوحدات غير المرسلة'), next = el('a', { class: 'btn alt' }, 'الانتقال إلى متابعة الردود'), back = el('a', { class: 'btn alt' }, 'العودة إلى إعداد الرسالة والوحدات التنظيمية');
  let ctx, units = [];
  const waiting = el('p', { class: 'hint', hidden: true });

  view.append(el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'إرسال الاستبانات'), el('p', { class: 'lead' }, 'أرسل الاستبانة بالبريد إلى مسؤول كل وحدة تنظيمية، أو أنشئ الرابط وانسخ رسالته الجاهزة وأرسلها بنفسك.')), FTEPage.stage()),
    el('div', { class: 'kpis' }, [total, sentCount, left].map(f => f.node)), feedback,
    el('div', { class: 'card part' }, el('div', { class: 'part-head' }, el('span', { class: 'ico i-mail' }), el('div', {}, el('h2', {}, 'الوحدات التنظيمية'), el('p', { class: 'lead' }, 'كل رابط خاص بوحدة واحدة، ويعمل 90 يوماً، ويُستعمل مرة واحدة.'), waiting)),
      el('div', { class: 'frame' }, el('table', { class: 'stack lines' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), body)), el('div', { class: 'send-all' }, all)),
    el('div', { class: 'actions' }, next, back));
  const tell = node => { feedback.replaceChildren(node); feedback.scrollIntoView({ block: 'nearest' }); }, say = (t, kind) => tell(el('p', { class: 'msg ' + kind }, t));

  async function draw() {
    let mails, stopped; [units, mails, stopped] = await Promise.all([FTEData.readUnits(ctx.sb, ctx.study), FTEData.mailStatus(ctx.study), FTEData.stoppedLinks(ctx.study)]); const state = FTECore.followup(units), unsent = state.units.filter(u => !u.sent).length, locked = ctx.org.role === 'viewer';
    total.set(units.length); sentCount.set(units.length - unsent); left.set(unsent); all.disabled = locked || !unsent;
    all.textContent = !units.length ? 'لا توجد وحدات تنظيمية' : unsent ? 'إرسال لجميع الوحدات غير المرسلة' : 'أُرسلت الاستبانة لجميع الوحدات';
    const wait = [...mails.values()].filter(m => m.status === 'waiting').length; waiting.hidden = !wait; waiting.textContent = 'رسائل بريد تنتظر الإرسال: ' + wait;
    const cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x);
    body.replaceChildren(...(units.length ? units.map((u, i) => { const sent = state.units[i].sent; return el('tr', {}, cell(0, String(i + 1)), cell(1, el('strong', {}, u.name)), cell(2, u.manager_name), cell(3, el('span', { class: 'tag ' + (sent ? 'paid' : 'trial') }, sent ? 'أُرسل' : 'لم يُرسل'), state.units[i].responded ? null : stopped.has(u.id) ? FTELinks.stopped(next.href) : FTELinks.state(mails.get(u.id))), cell(4, u.sent_at ? date(u.sent_at) + ' - ' + FTEExport.dateTime(u.sent_at).slice(-5) : '—'),
      cell(5, el('button', { class: 'alt small ' + (sent ? 'green' : 'blue'), disabled: sent || locked, title: sent ? 'لإعادة الإرسال افتح صفحة متابعة الردود' : locked ? 'صلاحيتك مشاهدة فقط' : null, onclick: () => ask([u]) }, sent ? 'تم الإرسال' : 'إرسال'))); })
      : [el('tr', {}, el('td', { colspan: 6, class: 'empty' }, 'لا توجد وحدات تنظيمية محفوظة لهذه الدراسة.'))]));
  }
  async function send(list, mail) {
    feedback.replaceChildren();
    try {
      const made = await busy('جارٍ إرسال الاستبانة', async () => { const x = await FTEData.sendSurveys(ctx, list, false, mail); await draw().catch(() => {}); return x;   // links are shown once, so a failed refresh must not hide them
       });
      const { items } = made, title = items.length === 1 ? 'رابط استبانة ' + items[0].unit : 'روابط الاستبانة';
      if (!items.length) return say('أُرسلت الاستبانة إلى هذه الوحدات من قبل. تمكن إعادة الإرسال من صفحة متابعة الردود.', 'info');
      ctx.study.status = 'قيد الجمع'; FTEPage.drawCard(ctx.study);
      if (mail) return tell(FTELinks.sent('جُهزت رسائل الاستبانة.', made, title));
      say(items.length === 1 ? 'أُنشئ رابط استبانة ' + items[0].unit + '.' : 'أُنشئت روابط ' + items.length + ' من الوحدات التنظيمية.', 'ok'); await FTELinks.show(title, items);
    } catch (e) { say(message(e), 'err'); }
  }
  async function ask(list) {
    const how = list.length === 1 ? await FTELinks.choose('إرسال استبانة ' + list[0].name, 'المستلم: ' + list[0].manager_name + '، ' + list[0].manager_email)
      : await FTELinks.choose('إرسال الاستبانات', 'عدد الوحدات التي لم يُرسل إليها بعد: ' + list.length + '. يصل مسؤول كل وحدة رابط خاص بها، وتصبح حالتها "أُرسل".');
    if (how) await send(list, how === 'mail');
  }
  const confirmAll = () => ask(units.filter(u => u.response_status === 'لم يُرسل'));
  FTEPage.start(async c => { ctx = c; next.href = FTEPage.link(c.org.id, 'followup.html', c.study.id); back.href = FTEPage.link(c.org.id, 'units.html', c.study.id); await draw(); });
})();
