// The page an employee answers on, without an account (EmployeeSurvey*.html in the Google tool). The link code is after # so it never reaches a server log.
// Preview (?org=&study=) is for signed-in company users: it reads the study through their own access and saves nothing.
(function () {
  const { sb, rpc, el, busy, message } = PSH, query = new URLSearchParams(location.search), preview = query.has('study'), token = location.hash.slice(1), DONE = 'eng-done-';
  const LIKERT = ['أوافق بشدة', 'أوافق', 'محايد', 'لا أوافق', 'لا أوافق بشدة'].map((t, i) => [5 - i, t]), YES_NO = [['YES', 'نعم'], ['NO', 'لا']];
  const msg = el('div', { role: 'alert' }), view = el('div'), fields = {}, answers = {}; let study, axes, sending = false, finished = false;
  document.body.append(...[preview && el('div', { class: 'preview' }, 'وضع المعاينة: لن يُحفظ أي بيانات أو إجابات.'), el('main', {}, msg, view)].filter(Boolean));
  view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ تحميل الاستبيان' }));
  const say = t => { msg.replaceChildren(t ? el('p', { class: 'msg err' }, t) : ''); if (t) msg.scrollIntoView({ block: 'center' }); };
  function show(...x) { say(''); view.replaceChildren(...x.filter(Boolean)); scrollTo(0, 0); const h = view.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus(); } }
  const nothing = v => v === undefined || v === '' || Array.isArray(v) && !v.length;

  async function open() {
    if (!preview) return rpc('eng_survey_open', { p_token: token });
    const { data: { session } } = await sb.auth.getSession(); if (!session) throw new Error('سجّل الدخول إلى المنصة أولاً ثم افتح المعاينة.');
    const [s, ws] = await Promise.all([EngData.readStudy(sb, query.get('org'), query.get('study')), rpc('my_workspace')]); if (!s) throw new Error('لم يتم العثور على الدراسة المطلوبة.');
    return { company: ws.orgs.find(o => o.id === s.org_id).name, title: s.survey_title, intro: s.intro, fields: s.fields, questions: (await EngData.questions(sb, s.id)).filter(q => q.active).map(q => ({ id: q.questionId, axis: q.axisNumber, axis_name: q.axisName, text: q.questionText, type: q.answerType })) };
  }

  // ---------- start page ----------
  function fieldInput(f, i) {
    const id = 'f' + i, set = v => { fields[f.id] = v; }, old = fields[f.id];
    if (f.type === 'multiple_choice') { const chosen = new Set(old || []); return el('fieldset', { id }, el('legend', {}, f.label + (f.required ? ' *' : '')), f.options.map(o => { const b = el('input', { type: 'checkbox', checked: chosen.has(o), onchange: () => { b.checked ? chosen.add(o) : chosen.delete(o); set([...chosen]); } }); return el('label', { class: 'check' }, b, o); })); }
    const input = f.type === 'dropdown' || f.type === 'yes_no' ? el('select', { id, onchange: () => set(input.value) }, el('option', { value: '' }, 'اختر'), (f.type === 'yes_no' ? YES_NO : f.options.map(o => [o, o])).map(([v, t]) => el('option', { value: v, selected: v === old }, t)))
      : el('input', { id, type: f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text', step: f.type === 'number' ? 'any' : null, maxlength: 300, value: old ?? '', oninput: () => set(input.value.trim()) });
    return el('div', {}, el('label', { for: id }, f.label + (f.required ? ' *' : '')), input);
  }
  function start() {
    const next = () => { const i = study.fields.findIndex(f => f.required && nothing(fields[f.id])); if (i >= 0) { say('يرجى تعبئة الحقل: ' + study.fields[i].label); const n = document.getElementById('f' + i); return (n.querySelector('input') || n).focus({ preventScroll: true }); } axis(0); };
    let again = false; try { again = !preview && !!localStorage.getItem(DONE + study.key); } catch { /* storage is off: no reminder */ }
    show(el('section', { class: 'card first' }, el('div', { class: 'first-head' }, el('p', { class: 'company' }, study.company), el('h1', {}, study.title), el('p', { class: 'intro' }, study.intro)), again && el('p', { class: 'msg warn' }, 'سبق إرسال إجابة من هذا الجهاز. لا ترسل مرة أخرى إلا إذا كان الجهاز مشتركاً.'),
      el('p', { class: 'msg info' }, 'تستطيع الجهة المشرفة على الاستبيان الاطلاع على إجاباتك كاملة، ومعها ' + (study.fields.length ? 'البيانات التي تدخلها في هذه الصفحة وتاريخ الإرسال.' : 'تاريخ الإرسال.'), study.invited && ' رابط الدعوة خاص بك ويُستعمل مرة واحدة، ولا يُحفظ بريدك مع إجابتك.')),
      study.fields.length > 0 && el('section', { class: 'card' }, el('h2', {}, 'قبل البدء'), el('div', { class: 'grid2' }, study.fields.map(fieldInput))), el('div', { class: 'moves' }, el('button', { onclick: next }, 'بدء الاستبيان')));
  }

  // ---------- one axis per screen ----------
  function choices(q, options, cls) {
    return el('div', { class: 'choices ' + cls }, options.map(([v, t]) => { const b = el('input', { type: 'radio', name: 'q' + q.id, value: v, checked: answers[q.id] === v, onchange: () => { answers[q.id] = v; b.closest('.ask').classList.remove('missing'); } }); return el('label', {}, b, el('span', {}, t)); }));
  }
  function ask(q, n) {
    const id = 'h' + n; let body;
    if (q.type === 'TEXT') { body = el('textarea', { rows: 4, maxlength: 2000, 'aria-labelledby': id, placeholder: 'اكتب إجابتك هنا', oninput: () => { answers[q.id] = body.value; body.closest('.ask').classList.remove('missing'); } }); body.value = answers[q.id] || ''; }
    else if (q.type === 'SCALE_0_10') body = [choices(q, Array.from({ length: 11 }, (_, i) => [i, String(i)]), 'scale'), el('div', { class: 'ends hint' }, el('span', {}, '0: غير محتمل إطلاقاً'), el('span', {}, '10: محتمل جداً'))];
    else body = choices(q, q.type === 'YES_NO' ? YES_NO : LIKERT, q.type === 'YES_NO' ? 'two' : 'five');
    return el('section', { class: 'card ask' + (q.type === 'LIKERT' ? ' likert' : ''), role: 'group', 'aria-labelledby': id }, el('h2', { id }, el('b', {}, String(n + 1)), el('span', {}, q.text)), body);
  }
  // Neighbouring five-level questions stand together as one table on wide screens, as in the original
  function grouped(questions, cards) {
    const out = []; let table = null;
    questions.forEach((q, n) => {
      if (q.type !== 'LIKERT') { table = null; return out.push(cards[n]); }
      if (!table) out.push(table = el('div', { class: 'matrix' }, el('div', { class: 'matrix-head', 'aria-hidden': 'true' }, el('span', {}, 'السؤال'), LIKERT.map(([, t]) => el('span', {}, t)))));
      table.append(cards[n]);
    });
    return out;
  }
  const missing = q => answers[q.id] === undefined || typeof answers[q.id] === 'string' && !answers[q.id].trim();
  function axis(i) {
    const { name, questions } = axes[i], cards = questions.map(ask), done = Math.round(i / axes.length * 100), bar = el('progress', { max: 100, value: done, 'aria-label': 'التقدم في الاستبيان' });
    const next = () => { const bad = questions.map((q, n) => missing(q) ? n : -1).filter(n => n >= 0); cards.forEach((c, n) => c.classList.toggle('missing', bad.includes(n))); if (bad.length) { msg.replaceChildren(); say('توجد أسئلة لم تُجب عنها. عددها: ' + bad.length); cards[bad[0]].scrollIntoView({ block: 'center' }); return cards[bad[0]].querySelector('input,textarea').focus({ preventScroll: true }); } i + 1 < axes.length ? axis(i + 1) : review(); };
    show(el('section', { class: 'card axis-top' }, el('p', { class: 'company' }, `المحور ${i + 1} من ${axes.length}`), el('h1', {}, name), el('div', { class: 'progress' }, bar, el('span', {}, done + '%')), el('p', { class: 'hint' }, 'عدد الأسئلة: ' + questions.length)), ...grouped(questions, cards),
      el('div', { class: 'moves' }, el('button', { onclick: next }, i + 1 < axes.length ? 'المحور التالي' : 'مراجعة الإجابات'), el('div', { class: 'dots', 'aria-hidden': 'true' }, axes.map((_, n) => el('i', { class: n === i ? 'on' : n < i ? 'past' : null }))), el('button', { class: 'alt', onclick: () => i ? axis(i - 1) : start() }, 'السابق')));
  }

  // ---------- review and send ----------
  const shown = (type, v) => nothing(v) ? 'لم تتم الإجابة' : Array.isArray(v) ? v.join('، ') : type === 'YES_NO' || type === 'yes_no' ? Object.fromEntries(YES_NO)[v] : type === 'LIKERT' ? Object.fromEntries(LIKERT)[v] : type === 'SCALE_0_10' ? v + ' من 10' : String(v);
  const pairs = list => el('dl', { class: 'pairs' }, list.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
  function review() {
    const block = (title, list, edit) => el('section', { class: 'card' }, el('div', { class: 'line' }, el('h2', {}, title), el('button', { class: 'link', 'aria-label': 'تعديل ' + title, onclick: edit }, 'تعديل')), pairs(list));
    show(el('section', { class: 'card axis-top' }, el('h1', {}, 'مراجعة الإجابات'), el('p', { class: 'hint' }, 'راجع إجاباتك قبل إرسالها. لا يمكن تعديلها بعد الإرسال.')), study.fields.length > 0 && block('بياناتك', study.fields.map(f => [f.label, shown(f.type, fields[f.id])]), start),
      ...axes.map((x, i) => block(x.name, x.questions.map(q => [q.text, shown(q.type, answers[q.id])]), () => axis(i))), el('div', { class: 'moves' }, el('button', { id: 'send', onclick: send }, 'إنهاء وإرسال الاستبيان'), el('button', { class: 'alt', onclick: () => axis(axes.length - 1) }, 'العودة للاستبيان')));
  }
  async function send() {
    if (preview) { msg.replaceChildren(el('p', { class: 'msg info' }, 'هذه معاينة، فلم تُحفظ المشاركة.')); return msg.scrollIntoView({ block: 'center' }); }
    if (sending) return; sending = true;
    const values = Object.fromEntries(Object.entries(fields).filter(([, v]) => !nothing(v)));
    try {
      await busy('جارٍ إرسال الاستبيان', () => rpc('eng_survey_submit', { p_token: token, p_fields: values, p_answers: answers })); finished = true;
      try { localStorage.setItem(DONE + study.key, '1'); } catch { /* storage is off */ }
      show(el('section', { class: 'card thanks' }, el('span', { class: 'done', 'aria-hidden': 'true' }, '✓'), el('h1', {}, 'شكراً لمشاركتك'), el('p', {}, 'تم استلام إجاباتك بنجاح. يمكنك إغلاق الصفحة.')));
    } catch (e) { say(message(e)); } finally { sending = false; }
  }

  addEventListener('beforeunload', ev => { if (!finished && !preview && Object.keys(answers).length) ev.preventDefault(); });
  addEventListener('hashchange', () => location.reload());
  open().then(s => {
    study = s; document.title = s.title; const by = new Map(); for (const q of s.questions) { if (!by.has(q.axis)) by.set(q.axis, { name: q.axis_name, questions: [] }); by.get(q.axis).questions.push(q); } axes = [...by.values()];
    if (!axes.length) throw new Error('لا توجد أسئلة متاحة في هذا الاستبيان.'); start();
  }).catch(e => show(el('section', { class: 'card thanks' }, el('h1', {}, 'تعذر فتح الاستبيان'), el('p', {}, message(e)))));
})();
