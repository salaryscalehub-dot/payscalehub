// Follow-up page: state of every answer, its details, Excel files, a new link, review and correction (ResponsesFollowup.html in the Google tool).
(function () {
  const { el, busy, message, date } = PSH, view = FTEPage.view, feedback = el('div', { role: 'alert' }), num = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const HEAD = ['#', 'الوحدة التنظيمية', 'الحالة', 'تاريخ الإرسال', 'تاريخ الرد', 'التقرير', 'الإجراء'], body = el('tbody', {}, el('tr', {}, el('td', { colspan: 7 }, el('div', { class: 'skeleton' }))));
  const REVIEW = { 'قيد التدقيق': 'info', 'معتمد': 'paid', 'يحتاج تعديل': 'trial', 'أُرسل للتعديل': 'trial', 'تم التعديل': 'trial' };
  const fact = label => { const v = el('div', { class: 'kpi-value' }, '—'); return { node: el('div', { class: 'card kpi' }, el('div', { class: 'kpi-label' }, label), v), set: x => { v.textContent = x; } }; };
  const facts = ['إجمالي الوحدات التنظيمية', 'الوحدات المرسل لها', 'الوحدات التي ردت', 'الوحدات التي لم ترد بعد'].map(fact), company = el('strong', {}, '—'), period = el('strong', {}, '—'), status = el('strong', {}, '—');
  const exportAll = el('button', { class: 'alt', disabled: true, onclick: () => excel(() => FTEExport.all(info(), data.detailed)) }, 'تصدير ملف إكسل لجميع الإدارات');
  const next = el('a', { class: 'btn' }, 'الانتقال إلى التقرير النهائي'), back = el('a', { class: 'btn alt' }, 'العودة إلى إرسال الاستبانات'), item = (label, v) => el('div', {}, el('span', {}, label), v);
  let ctx, data = { units: [], detailed: [] };

  view.append(el('h1', {}, 'متابعة وتدقيق الردود'), el('p', { class: 'lead' }, 'تابع ردود الوحدات التنظيمية، واطلع على الأعمال المدخلة، وأرسلها للتدقيق أو أعدها للتعديل.'),
    el('div', { class: 'card factors strip' }, item('الجهة', company), item('فترة الدراسة', period), item('حالة الدراسة', status)), el('div', { class: 'kpis four' }, facts.map(f => f.node)), feedback,
    el('div', { class: 'card part' }, el('div', { class: 'part-head' }, el('h2', {}, 'حالة الردود والتدقيق'), exportAll), el('div', { class: 'frame' }, el('table', { class: 'stack lines' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), body))),
    el('div', { class: 'actions' }, next, back));
  const say = (t, kind) => feedback.replaceChildren(el('p', { class: 'msg ' + kind }, t)), info = () => ({ org: ctx.org.name, code: ctx.study.code, period_label: ctx.study.period_label });
  async function excel(make) { feedback.replaceChildren(); try { await FTEExcel.save(make()); say('تم إنشاء ملف الإكسل.', 'ok'); } catch (e) { say(message(e), 'err'); } }

  async function draw() {
    data = await FTEData.detailedUnits(ctx.sb, ctx.study); const f = FTECore.followup(data.units), locked = ctx.org.role === 'viewer', off = locked ? 'صلاحيتك مشاهدة فقط' : null;
    [f.totalUnits, f.sentUnits, f.respondedUnits, f.pendingUnits].forEach((n, i) => facts[i].set(n)); exportAll.disabled = !data.units.length;
    const cell = (i, ...x) => el('td', { 'data-label': HEAD[i] }, x), small = (text, onclick, disabled, title) => el('button', { class: 'alt small', onclick, disabled, title }, text);
    body.replaceChildren(...(data.units.length ? data.units.map((u, i) => {
      const x = f.units[i], d = data.detailed[i];
      return el('tr', {}, cell(0, String(i + 1)), cell(1, el('strong', {}, u.name), el('div', { class: 'hint' }, u.manager_name)),
        cell(2, el('div', { class: 'tags' }, el('span', { class: 'tag ' + (x.responded ? 'paid' : x.sent ? 'trial' : '') }, x.responded ? 'رد' : x.sent ? 'بانتظار الرد' : 'لم يُرسل'), x.responded && el('span', { class: 'tag ' + (REVIEW[x.reviewStatus] || '') }, x.reviewStatus))),
        cell(3, date(u.sent_at) || '—'), cell(4, date(u.response_at) || '—'),
        cell(5, x.responded ? el('div', { class: 'foot' }, small('عرض', () => details(u, d, 'view')), small('إكسل', () => excel(() => FTEExport.unit(info(), d)))) : '—'),
        cell(6, x.responded ? el('div', { class: 'foot' }, small('إرسال للتدقيق', () => details(u, d, 'review'), locked, off), small('إعادة للتعديل', () => details(u, d, 'edit'), locked, off))
          : x.sent ? small('إنشاء رابط جديد', () => resend(u), locked, off || 'يتوقف الرابط السابق') : '—'));
    }) : [el('tr', {}, el('td', { colspan: 7, class: 'empty' }, 'لا توجد وحدات تنظيمية في هذه الدراسة.'))]));
  }
  async function resend(u) {
    feedback.replaceChildren();
    try {
      const items = await busy('جارٍ إنشاء رابط جديد', async () => { const x = await FTEData.sendSurveys(ctx, [u], true); if (!x.length) await draw(); return x; });
      if (!items.length) return say('تم استلام رد هذه الوحدة بالفعل، لذلك لم يُنشأ رابط جديد.', 'info');
      say('أُنشئ رابط جديد لوحدة ' + u.name + '، وتوقف السابق.', 'ok'); await FTELinks.show('رابط استبانة ' + u.name, items);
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
    const history = el('div'), TITLE = { view: 'تقرير الأعمال التفصيلي', review: 'مراجعة التقرير وإرساله للتدقيق', edit: 'إعادة التقرير للموظف للتعديل' }, HINT = { review: 'راجع الأعمال أدناه، واكتب ملاحظة فقط على الصفوف التي تحتاج إلى مراجعة، ثم أدخل بريد المدقق.', edit: 'اكتب ملاحظاتك على الأعمال المطلوب تعديلها، ثم أنشئ رابط التعديل لمسؤول الوحدة.' };
    const box = el('dialog', { class: 'wide', 'aria-labelledby': 'detailTitle' }, el('div', { class: 'part-head' }, el('h2', { id: 'detailTitle' }, TITLE[mode] + ' — ' + u.name), el('button', { type: 'button', class: 'alt small', onclick: () => box.close() }, 'إغلاق')),
      HINT[mode] && el('p', { class: 'lead' }, HINT[mode]), el('div', { class: 'factors' }, [['عدد الموظفين الحاليين', d.currentHeadcount], ['عدد الأعمال الحالية', d.currentTaskCount], ['الأعمال المستقبلية', d.futureTaskCount], ['إجمالي الساعات السنوية الحالية', num(d.totalCurrentAnnualHours)]].map(([l, v]) => item(l, el('strong', {}, String(v))))),
      el('h3', {}, 'الأعمال والإجراءات الحالية'), table(CURRENT, d.currentTasks, t => [t.taskName, ...freq(t)], 'لا توجد أعمال حالية مسجلة.'),
      el('h3', {}, 'المبادرات والأعمال المستقبلية'), table(FUTURE, d.futureTasks, t => [t.impactTypeLabel, t.taskName, t.linkedTaskName || '—', t.expectedStart || '—', ...freq(t)], 'لا توجد أعمال أو مبادرات مستقبلية مسجلة.'),
      history, noted && [email && [el('label', { for: 'd_email' }, 'بريد المدقق'), email], msg, el('div', { class: 'actions' }, el('button', { onclick: go }, mode === 'review' ? 'إنشاء رابط التدقيق' : 'إنشاء رابط التعديل'))]);
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
    FTEData.readReviews(ctx.sb, u).then(list => list.length && history.replaceChildren(el('h3', {}, 'سجل التدقيق'), ...list.map(r => el('div', { class: 'review-log' }, el('span', { class: 'tag ' + REVIEW[r.decision] }, r.decision), ' ', date(r.created_at), ' ', el('bdi', {}, r.reviewer_email),
      r.notes.length ? el('ul', {}, r.notes.map(n => el('li', {}, el('strong', {}, n.task + ': '), n.note))) : el('div', { class: 'hint' }, 'دون ملاحظات')))), e => history.replaceChildren(el('p', { class: 'msg err' }, 'تعذر تحميل سجل التدقيق. ' + message(e))));

    async function go() {
      const wrong = t => msg.replaceChildren(el('p', { class: 'msg err' }, t)), list = notes.map(([task_id, n]) => ({ task_id, note: n.value.trim() })); msg.replaceChildren();
      if (email && !FTECore.isEmail(email.value)) { wrong('يرجى إدخال بريد المدقق بشكل صحيح.'); return email.focus(); }
      if (mode === 'edit' && !list.some(n => n.note)) { wrong('يرجى كتابة ملاحظة على صف واحد على الأقل.'); return notes[0]?.[1].focus(); }
      let made; try { made = await busy('جارٍ إنشاء الرابط', () => FTEData.sendAnswer(ctx, u, mode, email ? email.value.trim() : '', list)); } catch (e) { return wrong(message(e)); }
      box.close(); await draw().catch(() => {});   // the link cannot be shown again, so a failed refresh must not hide it
      say(mode === 'review' ? 'أصبحت الوحدة قيد التدقيق. أرسل الرابط إلى المدقق.' : 'أُعيدت الاستبانة للتعديل. أرسل الرابط إلى مسؤول الوحدة.', 'ok');
      await FTELinks.show((mode === 'review' ? 'رابط تدقيق ' : 'رابط تعديل ') + u.name, [made]);
    }
  }
  FTEPage.start(async c => { ctx = c; company.textContent = c.org.name; period.textContent = c.study.period_label; status.textContent = c.study.status; next.href = FTEPage.link(c.org.id, 'report.html', c.study.id); back.href = FTEPage.link(c.org.id, 'send.html', c.study.id); await draw(); });
})();
