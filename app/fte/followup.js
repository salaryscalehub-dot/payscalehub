// Follow-up page: state of every answer, its details, Excel files, a new link, review and correction (ResponsesFollowup.html in the Google tool).
(function () {
  const { el, busy, message, date } = PSH, view = FTEPage.view, feedback = el('div', { role: 'alert' }), num = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const HEAD = ['#', 'الوحدة التنظيمية', 'الحالة', 'تاريخ الإرسال', 'تاريخ الرد', 'التقرير', 'الإجراء'], body = el('tbody', {}, el('tr', {}, el('td', { colspan: 7 }, el('div', { class: 'skeleton' }))));
  const REVIEW = { 'قيد التدقيق': 'collect', 'معتمد': 'paid', 'يحتاج تعديل': 'trial', 'أُرسل للتعديل': 'trial', 'تم التعديل': 'trial' };
  const fact = ([label, tone]) => { const v = el('div', { class: 'kpi-value' }, '—'); return { node: el('div', { class: 'card kpi ' + tone }, el('div', { class: 'kpi-label' }, label), v), set: x => { v.textContent = x; } }; };
  const facts = [['إجمالي الوحدات التنظيمية', ''], ['الوحدات المرسل لها', 'blue'], ['الوحدات التي ردت', 'green'], ['الوحدات التي لم ترد بعد', 'amber']].map(fact), company = el('strong', {}, '—'), period = el('strong', {}, '—'), status = el('strong', {}, '—');
  const exportAll = el('button', { class: 'alt green', disabled: true, onclick: () => excel(() => FTEExport.all(info(), data.detailed)) }, 'تصدير ملف إكسل لجميع الوحدات');
  const next = el('a', { class: 'btn' }, 'الانتقال إلى التقرير النهائي'), back = el('a', { class: 'btn alt' }, 'العودة إلى إرسال الاستبانات'), item = (label, v) => el('div', {}, el('span', {}, label), v);
  const waiting = el('p', { class: 'hint', hidden: true });
  let ctx, data = { units: [], detailed: [] };

  view.append(el('h1', {}, 'متابعة وتدقيق الردود'), el('p', { class: 'lead' }, 'تابع ردود الوحدات التنظيمية، واطلع على الأعمال المدخلة، وأرسلها للتدقيق أو أعدها للتعديل.'),
    el('div', { class: 'card factors strip' }, item('الجهة', company), item('فترة الدراسة', period), item('حالة الدراسة', status)), el('div', { class: 'kpis four' }, facts.map(f => f.node)), feedback,
    el('div', { class: 'card part flush' }, el('div', { class: 'part-head' }, el('div', {}, el('h2', {}, 'حالة الردود والتدقيق'), el('p', { class: 'lead' }, 'متابعة حالة الردود، ومعاينة بيانات الوحدات، وتنفيذ إجراءات المراجعة والتدقيق عند الحاجة.'), waiting)), el('div', { class: 'frame' }, el('table', { class: 'stack lines answers' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), body)), el('div', { class: 'part-foot' }, exportAll)),
    el('div', { class: 'actions' }, next, back));
  const tell = node => { feedback.replaceChildren(node); feedback.scrollIntoView({ block: 'nearest' }); }, say = (t, kind) => tell(el('p', { class: 'msg ' + kind }, t)), info = () => ({ org: ctx.org.name, code: ctx.study.code, period_label: ctx.study.period_label });
  async function excel(make) { feedback.replaceChildren(); try { await FTEExcel.save(make()); say('تم إنشاء ملف الإكسل.', 'ok'); } catch (e) { say(message(e), 'err'); } }

  async function draw() {
    let mails, stopped; [data, mails, stopped] = await Promise.all([FTEData.detailedUnits(ctx.sb, ctx.study), FTEData.mailStatus(ctx.study), FTEData.stoppedLinks(ctx.study)]);
    const wait = [...mails.values()].filter(m => m.status === 'waiting').length; waiting.hidden = !wait; waiting.textContent = 'رسائل بريد تنتظر الإرسال: ' + wait;
    const f = FTECore.followup(data.units), locked = ctx.org.role === 'viewer', off = locked ? 'صلاحيتك مشاهدة فقط' : null;
    [f.totalUnits, f.sentUnits, f.respondedUnits, f.pendingUnits].forEach((n, i) => facts[i].set(n)); exportAll.disabled = !data.units.length;
    const cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x), small = (cls, text, onclick, disabled, title) => el('button', { class: 'small ' + cls, onclick, disabled, title }, text);
    body.replaceChildren(...(data.units.length ? data.units.map((u, i) => {
      // the email of a finished step says nothing more: an answer arrived, or the reviewer decided
      const x = f.units[i], d = data.detailed[i], m = mails.get(u.id), open = m && (m.purpose === 'survey' ? !x.responded : x.reviewStatus === { review: 'قيد التدقيق', edit: 'أُرسل للتعديل' }[m.purpose]);
      return el('tr', {}, cell(0, String(i + 1)), cell(1, el('strong', {}, u.name), el('div', { class: 'hint' }, u.manager_name)),
        cell(2, el('div', { class: 'tags' }, el('span', { class: 'tag ' + (x.responded ? 'paid' : x.sent ? 'trial' : '') }, x.responded ? 'رد' : x.sent ? 'بانتظار الرد' : 'لم يُرسل'), x.responded && el('span', { class: 'tag ' + (REVIEW[x.reviewStatus] || '') }, x.reviewStatus)), stopped.has(u.id) ? FTELinks.stopped() : open && FTELinks.state(m)),
        cell(3, date(u.sent_at) || '—'), cell(4, date(u.response_at) || '—'),
        cell(5, x.responded ? el('div', { class: 'foot' }, small('alt blue i-search', 'عرض', () => details(u, d, 'view')), small('alt green i-file', 'إكسل', () => excel(() => FTEExport.unit(info(), d)))) : '—'),
        cell(6, x.responded ? el('div', { class: 'foot' }, small('', 'إرسال للتدقيق', () => details(u, d, 'review'), locked, off), small('alt blue', 'إعادة للتعديل', () => details(u, d, 'edit'), locked, off))
          : x.sent ? small('alt blue', 'إعادة الإرسال', () => resend(u), locked, off || 'يتوقف الرابط السابق') : '—'));
    }) : [el('tr', {}, el('td', { colspan: 7, class: 'empty' }, 'لا توجد وحدات تنظيمية في هذه الدراسة.'))]));
  }
  async function resend(u) {
    const how = await FTELinks.choose('إعادة إرسال استبانة ' + u.name, 'المستلم: ' + u.manager_name + '، ' + u.manager_email, 'يُنشأ رابط جديد، ويتوقف السابق.'); if (!how) return;
    feedback.replaceChildren();
    try {
      const made = await busy('جارٍ إعادة الإرسال', async () => { const x = await FTEData.sendSurveys(ctx, [u], true, how === 'mail'); await draw().catch(() => {}); return x; }), { items } = made;
      if (!items.length) return say('تم استلام رد هذه الوحدة بالفعل، لذلك لم تُرسل من جديد.', 'info');
      if (made.mail) return tell(FTELinks.sent('أُنشئ رابط جديد لاستبانة ' + u.name + '، وتوقف السابق.', made, 'رابط استبانة ' + u.name));
      say('أُنشئ رابط جديد لاستبانة ' + u.name + '، وتوقف السابق.', 'ok'); await FTELinks.show('رابط استبانة ' + u.name, items);
    } catch (e) { say(message(e), 'err'); }
  }

  const CURRENT = ['#', 'اسم الإجراء / المهمة', 'عدد مرات التكرار', 'الدورية', 'الوقت للمعاملة', 'وحدة الوقت', 'الساعات السنوية'], FUTURE = ['#', 'نوع الأثر', 'اسم العمل / المبادرة', 'العمل الحالي المرتبط', 'موعد البدء', 'عدد التكرار', 'الدورية', 'الوقت', 'وحدة الوقت', 'الساعات السنوية المستقبلية'], NOTE = 'ملاحظة المراجعة';
  // mode: view, review (send to a reviewer) or edit (back to the unit manager)
  function details(u, d, mode) {
    const notes = [], noted = mode !== 'view', msg = el('div', { role: 'alert' });
    const table = (heads, tasks, values, empty) => { const H = noted ? [...heads, NOTE] : heads; return el('div', { class: 'frame' }, el('table', { class: 'stack lines detail' }, el('thead', {}, el('tr', {}, H.map(t => el('th', { scope: 'col' }, t)))), el('tbody', {}, tasks.length ? tasks.map((t, i) => {
      const note = noted && el('textarea', { rows: 2, maxlength: 2000, placeholder: 'اكتب ملاحظة عند الحاجة', 'aria-label': 'ملاحظة على ' + t.taskName }); if (note) { note.value = t.reviewNote; notes.push([t.taskId, note]); }
      return el('tr', {}, [String(i + 1), ...values(t)].map((x, j) => el('td', { 'data-label': heads[j] }, x)), note && el('td', { 'data-label': NOTE }, note)); }) : el('tr', {}, el('td', { colspan: H.length, class: 'empty' }, empty))))); };
    const freq = t => [num(t.frequencyCount), t.frequencyType, num(t.timePerOccurrence), t.timeUnitLabel, num(t.annualHours)];
    const email = mode === 'review' && el('input', { id: 'd_email', type: 'email', maxlength: 200, placeholder: 'name@example.com', oninput: () => msg.replaceChildren() }); if (email) email.value = u.reviewer_email || '';
    const history = el('div'), TITLE = { view: 'تقرير الأعمال التفصيلي', review: 'مراجعة التقرير وإرساله للتدقيق', edit: 'إعادة التقرير للموظف للتعديل' }, HINT = { review: 'راجع الأعمال أدناه، واكتب ملاحظة فقط على الصفوف التي تحتاج إلى مراجعة، ثم أدخل بريد المدقق.', edit: 'اكتب ملاحظاتك على الأعمال المطلوب تعديلها، ثم أرسلها إلى مسؤول الوحدة.' };
    const box = el('dialog', { class: 'wide', 'aria-labelledby': 'detailTitle' }, el('div', { class: 'part-head' }, el('h2', { id: 'detailTitle' }, TITLE[mode] + ' — ' + u.name), el('button', { type: 'button', class: 'alt small', onclick: () => box.close() }, 'إغلاق')),
      HINT[mode] && el('p', { class: 'lead' }, HINT[mode]), el('div', { class: 'factors' }, [['عدد الموظفين الحاليين', d.currentHeadcount], ['عدد الأعمال الحالية', d.currentTaskCount], ['الأعمال المستقبلية', d.futureTaskCount], ['إجمالي الساعات السنوية الحالية', num(d.totalCurrentAnnualHours)]].map(([l, v]) => item(l, el('strong', {}, String(v))))),
      el('h3', {}, 'الأعمال والإجراءات الحالية'), table(CURRENT, d.currentTasks, t => [t.taskName, ...freq(t)], 'لا توجد أعمال حالية مسجلة.'),
      el('h3', {}, 'المبادرات والأعمال المستقبلية'), table(FUTURE, d.futureTasks, t => [t.impactTypeLabel, t.taskName, t.linkedTaskName || '—', t.expectedStart || '—', ...freq(t)], 'لا توجد أعمال أو مبادرات مستقبلية مسجلة.'),
      history, noted && [mode === 'edit' && el('p', {}, 'المستلم: ', el('strong', {}, u.manager_name), ' ', el('bdi', {}, u.manager_email)), email && [el('label', { for: 'd_email' }, 'بريد المدقق'), email], msg, el('div', { class: 'actions' }, el('button', { onclick: () => go(true) }, 'إرسال بالبريد'), el('button', { class: 'alt', onclick: () => go(false) }, mode === 'review' ? 'إنشاء رابط التدقيق ونسخه' : 'إنشاء رابط التعديل ونسخه'))]);
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
    FTEData.readReviews(ctx.sb, u).then(list => list.length && history.replaceChildren(el('h3', {}, 'سجل التدقيق'), ...list.map(r => el('div', { class: 'review-log' }, el('span', { class: 'tag ' + REVIEW[r.decision] }, r.decision), ' ', date(r.created_at), ' ', el('bdi', {}, r.reviewer_email),
      r.notes.length ? el('ul', {}, r.notes.map(n => el('li', {}, el('strong', {}, n.task + ': '), n.note))) : el('div', { class: 'hint' }, 'دون ملاحظات')))), e => history.replaceChildren(el('p', { class: 'msg err' }, 'تعذر تحميل سجل التدقيق. ' + message(e))));

    async function go(mail) {
      const wrong = t => msg.replaceChildren(el('p', { class: 'msg err' }, t)), list = notes.map(([task_id, n]) => ({ task_id, note: n.value.trim() })); msg.replaceChildren();
      if (email && !FTECore.isEmail(email.value)) { wrong('يرجى إدخال بريد المدقق بشكل صحيح.'); return email.focus(); }
      if (mode === 'edit' && !list.some(n => n.note)) { wrong('يرجى كتابة ملاحظة على صف واحد على الأقل.'); return notes[0]?.[1].focus(); }
      let made; try { made = await busy(mail ? 'جارٍ الإرسال' : 'جارٍ إنشاء الرابط', () => FTEData.sendAnswer(ctx, u, mode, email ? email.value.trim() : '', list, mail)); } catch (e) { return wrong(message(e)); }
      box.close(); await draw().catch(() => {});   // the link cannot be shown again, so a failed refresh must not hide it
      const title = (mode === 'review' ? 'رابط تدقيق ' : 'رابط تعديل ') + u.name; if (mail) return tell(FTELinks.sent(mode === 'review' ? 'أصبحت الوحدة قيد التدقيق.' : 'أُعيدت الاستبانة للتعديل.', made, title));
      say(mode === 'review' ? 'أصبحت الوحدة قيد التدقيق. أرسل الرابط إلى المدقق.' : 'أُعيدت الاستبانة للتعديل. أرسل الرابط إلى مسؤول الوحدة.', 'ok');
      await FTELinks.show(title, made.items);
    }
  }
  FTEPage.start(async c => { ctx = c; company.textContent = c.org.name; period.textContent = c.study.period_label; status.textContent = c.study.status; next.href = FTEPage.link(c.org.id, 'report.html', c.study.id); back.href = FTEPage.link(c.org.id, 'send.html', c.study.id); await draw(); });
})();
