// Page opened from a secret link, without an account: answering, correcting an answer, or reviewing one (SurveyPreview.html with an invitation and
// ResponseReview.html in the Google tool). The token stays after # in the address, so it never reaches a server log.
(function () {
  const { el, rpc, busy, message } = PSH, token = location.hash.slice(1), num = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const view = el('div', {}, el('div', { class: 'skeleton' })), KEY = Object.fromEntries(Object.entries(FTECore.FREQUENCY).map(([k, v]) => [v, k]));
  document.body.append(el('header', {}, el('span', { class: 'brand' }, 'PayScale Hub'), el('span', {}, 'تخطيط القوى العاملة')), el('main', {}, view));
  addEventListener('hashchange', () => location.reload());
  const end = (title, text, ...more) => { view.replaceChildren(el('div', { class: 'card confirm ending' }, more.length ? el('span', { class: 'ico i-warn' }) : el('span', { class: 'ico i-check' }), el('h1', { tabindex: -1 }, title), el('p', {}, text), more)); scrollTo(0, 0); view.querySelector('h1').focus(); };
  const strip = facts => el('div', { class: 'card factors strip' }, facts.map(([l, v]) => el('div', {}, el('span', {}, l), el('strong', {}, String(v)))));
  const USED = { answer: ['وصل ردك من قبل', 'تم استلام رد هذه الوحدة التنظيمية مسبقًا. شكرًا لتعاونكم.'], edit: ['وصل ردك من قبل', 'تم استلام التعديلات مسبقًا. شكرًا لتعاونكم.'], review: ['تم إنهاء هذه المراجعة مسبقًا', 'قرارك محفوظ لدى مسؤول الدراسة. شكرًا لكم.'] };
  const send = (text, payload) => busy(text, () => rpc('fte_link_submit', { p_token: token, p_payload: payload }));

  // ---------- answer and correction ----------
  async function survey(d) {
    const edit = d.purpose === 'edit', title = el('h1', { tabindex: -1 }, 'استبانة تحليل عبء العمل'), lead = el('p', { class: 'lead' }), msg = el('div', { role: 'alert' });
    // Unsent text stays in this browser only, under a fingerprint of the token, and is removed after sending.
    const id = 'fte-draft:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
    let timer, draft, sent; const store = f => { try { return f(localStorage); } catch (e) { return null; } };   // storage may be blocked
    const keep = () => { clearTimeout(timer); timer = null; if (!sent) store(s => s.setItem(id, JSON.stringify(form.state()))); };
    const form = FTESurvey.form({ unitName: d.unit, onchange: () => { msg.replaceChildren(); clearTimeout(timer); timer = setTimeout(keep, 400); } });
    addEventListener('pagehide', () => timer && keep());
    if (edit) {
      const name = v => v.trim().replace(/\s+/g, ' '), current = d.tasks.filter(t => t.kind === 'حالي'), row = t => ({ name: t.name, count: t.frequency_count, freq: KEY[t.frequency_type], time: t.time_per_occurrence, unit: t.time_unit, impact: t.impact_type, start: t.expected_start, note: t.review_note });
      form.load({ headcount: d.headcount ?? '', current: current.map(row), future: d.tasks.filter(t => t.kind !== 'حالي').map(t => ({ ...row(t), linked: current.findLastIndex(c => name(c.name) === name(t.linked_task_name)) })) });
    }
    try { draft = JSON.parse(store(s => s.getItem(id))); } catch (e) { draft = null; }
    if (draft && !edit) try { form.load(draft); } catch (e) { draft = null; }
    const guide = () => [FTESurvey.timeRules(), FTESurvey.countRules()];
    const rulesButton = el('button', { class: 'alt', onclick: () => { const box = el('dialog', { class: 'wide', 'aria-labelledby': 'rulesTitle' }, el('div', { class: 'part-head' }, el('h2', { id: 'rulesTitle' }, 'محددات تعبئة الاستبانة'), el('button', { class: 'alt small', onclick: () => box.close() }, 'إغلاق')), guide()); box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal(); } }, 'عرض المحددات والإرشادات');
    const rules = el('div', {}, guide(), el('div', { class: 'card part confirm agree' }, el('p', {}, 'بالضغط على الزر أدناه أقر بأنني قرأت محددات احتساب الوقت والتكرار وفهمتها.'), el('button', { onclick: () => show(true) }, 'قرأت المحددات وأرغب في بدء تعبئة الاستبانة')));
    const page = el('div', {}, edit && el('p', { class: 'msg info' }, 'أُعيدت هذه الاستبانة للتعديل. البيانات السابقة ظاهرة كما أُرسلت، وستجد ملاحظة المدقق بجانب الصفوف التي تحتاج إلى مراجعة.'), !edit && draft && el('p', { class: 'msg info' }, 'استعدنا ما كتبته سابقًا في هذا المتصفح ولم ترسله.'),
      form.node, msg, el('div', { class: 'actions' }, el('button', { onclick: submit }, edit ? 'إرسال التعديلات' : 'إرسال الاستبانة')));
    function show(started, first) { rules.hidden = started; page.hidden = rulesButton.hidden = !started; lead.textContent = started ? 'يرجى إدخال الأعمال والمهام الحالية والمبادرات أو الأعمال المستقبلية الخاصة بالوحدة التنظيمية.' : 'يرجى قراءة محددات احتساب الوقت والتكرار بعناية قبل البدء بتعبئة الاستبانة.'; rulesButton.hidden = !started; if (!first) { scrollTo(0, 0); title.focus({ preventScroll: true }); } }
    async function submit() {
      msg.replaceChildren(); const wrong = form.validate(), say = t => msg.replaceChildren(el('p', { class: 'msg err' }, t));
      if (wrong) { say('يرجى استكمال الحقول المطلوبة والمحددة باللون الأحمر.'); wrong.scrollIntoView({ block: 'center' }); return wrong.focus({ preventScroll: true }); }
      let r; try { r = await send(edit ? 'جارٍ إرسال التعديلات' : 'جارٍ إرسال الاستبانة', form.collect()); } catch (e) { keep(); return say(message(e)); }
      sent = true; clearTimeout(timer); store(s => s.removeItem(id));
      if (r.already) end(...USED[r.purpose]); else end('تم استلام الاستبانة بنجاح', edit ? 'تم استلام التعديلات بنجاح. شكرًا لتعاونكم.' : 'شكرًا لتعاونكم. تم حفظ بيانات الوحدة التنظيمية وإرسال الرد بنجاح.');
    }
    view.replaceChildren(el('div', { class: 'page-head' }, el('div', {}, title, lead), rulesButton), strip([['الجهة', d.org], ['فترة الدراسة', d.period], ['الوحدة التنظيمية', d.unit]]), rules, page);
    show(edit || !!draft, true);
  }

  // ---------- review ----------
  const plural = new Intl.PluralRules('ar'), WORDS = { minute: { one: 'دقيقة واحدة', two: 'دقيقتان', few: 'دقائق' }, hour: { one: 'ساعة واحدة', two: 'ساعتان', few: 'ساعات' } };
  const duration = (v, unit) => { const c = Number.isInteger(v) ? plural.select(v) : '', w = WORDS[unit][c]; return c === 'one' || c === 'two' ? w : num(v) + ' ' + (w || FTECore.TIME_UNIT[unit]); };
  function review(d) {
    const HEAD = ['#', 'نوع العمل', 'العمل / المهمة', 'التكرار', 'الدورية', 'الوقت', 'الساعات السنوية', 'ملاحظة المدقق'], notes = [], msg = el('div', { role: 'alert' });
    const rows = d.tasks.map((t, i) => {
      const note = el('textarea', { rows: 2, maxlength: 2000, placeholder: 'اتركها فارغة إذا كان الصف صحيحًا', 'aria-label': 'ملاحظة على ' + t.name, oninput: () => msg.replaceChildren() }); note.value = t.review_note; notes.push([t.id, note]);
      const more = t.kind === 'حالي' ? '' : [FTECore.IMPACT[t.impact_type], t.linked_task_name && 'مرتبط بـ: ' + t.linked_task_name, t.expected_start && 'البدء: ' + t.expected_start].filter(Boolean).join(' | ');
      return el('tr', {}, [String(i + 1), t.kind, [el('strong', {}, t.name), more && el('div', { class: 'hint' }, more)], num(t.frequency_count), t.frequency_type, duration(t.time_per_occurrence, t.time_unit), num(t.annual_hours), note].map((x, j) => el('td', { 'data-label': HEAD[j] }, x)));
    });
    async function decide(decision) {
      const list = notes.map(([task_id, n]) => ({ task_id, note: n.value.trim() })), say = t => msg.replaceChildren(el('p', { class: 'msg err' }, t)); msg.replaceChildren();
      if (decision === 'return' && !list.some(n => n.note)) { say('يرجى كتابة ملاحظة على صف واحد على الأقل.'); return notes[0]?.[1].focus(); }
      let r; try { r = await send(decision === 'approve' ? 'جارٍ اعتماد التقرير' : 'جارٍ حفظ الملاحظات', { decision, notes: list }); } catch (e) { return say(message(e)); }
      if (r.already) end(...USED.review); else if (decision === 'approve') end('تم اعتماد التقرير', 'شكرًا لكم. تم تسجيل اعتماد التقرير بنجاح.'); else end('تمت إعادة التقرير بملاحظات', 'تم حفظ الملاحظات وإعادتها إلى مسؤول الدراسة.');
    }
    view.replaceChildren(el('h1', {}, 'مراجعة وتدقيق استبانة عبء العمل'), el('p', { class: 'lead' }, 'راجع الأعمال أدناه، واكتب ملاحظة فقط على الصفوف التي تحتاج إلى تعديل.'), strip([['الجهة', d.org], ['الوحدة التنظيمية', d.unit], ['عدد الموظفين الحاليين', d.headcount ?? 0]]),
      el('div', { class: 'card part flush' }, el('div', { class: 'part-head' }, el('h2', {}, 'الأعمال والإجراءات')), el('div', { class: 'frame' }, el('table', { class: 'stack lines detail' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), el('tbody', {}, rows)))), msg,
      el('div', { class: 'actions decide' }, el('button', { class: 'accept', onclick: () => decide('approve') }, 'اعتماد التقرير'), el('button', { class: 'decline', onclick: () => decide('return') }, 'إعادة بملاحظات')));
  }

  (async () => {
    try {
      const d = await rpc('fte_link_open', { p_token: token });
      if (d.used) return end(...USED[d.purpose]);
      document.title = (d.purpose === 'review' ? 'تدقيق استبانة عبء العمل' : 'استبانة تحليل عبء العمل') + ' | ' + d.unit;
      await (d.purpose === 'review' ? review(d) : survey(d));
    } catch (e) { end('تعذر فتح الرابط', message(e), e.hint === 'link' ? '' : el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  })();
})();
