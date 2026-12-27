// Survey questions: switch bank questions on and off, add the company's own (SurveyBuilder.html in the Google tool).
EngPage.start(async ({ sb, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, { icon, tile, pageHead, cardHead } = EngIcons, TYPES = { LIKERT: 'موافق بشدة إلى غير موافق بشدة', YES_NO: 'نعم / لا', TEXT: 'نص مفتوح', SCALE_0_10: 'مقياس من 0 إلى 10' };
  let list = await EngData.questions(sb, study.id), dirty = false;
  const fact = ([label, name, tone]) => { const v = el('div', { class: 'kpi-value' }); return { node: el('div', { class: 'card kpi ' + tone }, tile(name, tone), el('div', { class: 'kpi-label' }, label), v), v }; }, facts = [['عدد المحاور', 'layers', 'blue'], ['إجمالي الأسئلة', 'question', 'violet'], ['الأسئلة المفعلة', 'check', 'green'], ['الأسئلة المخصصة', 'edit', 'amber']].map(fact);
  const axesBox = el('div'), axis = el('select', { id: 'q_axis' }), text = el('textarea', { id: 'q_text', rows: 3, maxlength: 1000, placeholder: 'اكتب السؤال بصياغة واضحة ومباشرة' });
  const type = el('select', { id: 'q_type' }, el('option', { value: '' }, 'اختر نوع الإجابة'), ['LIKERT', 'YES_NO', 'TEXT'].map(t => el('option', { value: t }, TYPES[t]))), msg = el('div', { role: 'alert' });
  const groups = () => [...list.reduce((m, q) => m.set(q.axisNumber, [...(m.get(q.axisNumber) || []), q]), new Map())];

  function figures() { [groups().length, list.length, list.filter(q => q.active).length, list.filter(q => q.isCustom).length].forEach((n, i) => { facts[i].v.textContent = n; }); }
  function draw() {
    axesBox.replaceChildren(...groups().map(([, qs]) => el('section', { class: 'card axis' }, cardHead('layers', qs[0].axisName, '', el('span', { class: 'tag blue flat' }, 'عدد الأسئلة: ' + qs.length)),
      el('ol', {}, qs.map(q => {
        const state = el('span', {}, q.active ? 'مفعّل' : 'غير مفعّل');
        const box = el('input', { type: 'checkbox', checked: q.active, disabled: !canEdit, 'aria-label': 'تفعيل السؤال: ' + q.questionText, onchange: () => { q.active = box.checked; state.textContent = q.active ? 'مفعّل' : 'غير مفعّل'; dirty = true; say(''); figures(); } });
        return el('li', { class: 'question' }, el('b', { class: 'num' }, String(q.questionNumber)), el('span', { class: 'question-text' }, q.questionText, q.isCustom && el('span', { class: 'tag trial' }, 'سؤال مخصص'), el('small', {}, TYPES[q.answerType])), el('label', { class: 'switch' }, state, box));
      })))));
    const old = axis.value; axis.replaceChildren(el('option', { value: '' }, 'اختر المحور'), ...groups().map(([n, qs]) => el('option', { value: n }, qs[0].axisName))); axis.value = old; figures();
  }
  const save = () => EngData.saveQuestions(study.id, Object.fromEntries(list.map(q => [q.questionId, q.active])));
  const fail = t => msg.replaceChildren(el('p', { class: 'msg err' }, t));
  async function add(ev) {
    ev.preventDefault(); msg.replaceChildren();
    for (const [input, t] of [[text, 'يرجى كتابة نص السؤال.'], [axis, 'يرجى اختيار المحور.'], [type, 'يرجى اختيار نوع الإجابة.']]) if (!input.value.trim()) { fail(t); return input.focus(); }
    try {
      await busy('جارٍ إضافة السؤال', async () => { if (dirty) { await save(); dirty = false; } await EngData.addQuestion(study.id, Number(axis.value), text.value.trim(), type.value); list = await EngData.questions(sb, study.id); });
      text.value = axis.value = type.value = ''; draw(); msg.replaceChildren(el('p', { class: 'msg ok' }, 'أُضيف السؤال إلى آخر المحور.'));
    } catch (e) { fail(message(e)); }
  }
  async function next() {
    if (!list.some(q => q.active)) { say('فعّل سؤالاً واحداً على الأقل.'); return scrollTo(0, 0); }
    try { await busy('جارٍ حفظ الأسئلة', save); dirty = false; location.assign(go('start')); } catch (e) { say(message(e)); scrollTo(0, 0); }
  }
  text.oninput = axis.onchange = type.onchange = () => msg.replaceChildren();
  addEventListener('beforeunload', ev => { if (dirty) ev.preventDefault(); });
  view.replaceChildren(pageHead('clipboard', 'إعداد الاستبيان', 'راجع الأسئلة وحدد الأسئلة المفعلة لهذه الدراسة.'),
    !canEdit || study.status === 'draft' ? '' : el('p', { class: 'msg warn' }, 'الاستبيان منشور. إيقاف سؤال يخفي نتائجه، وإضافة سؤال لا تشمل من أجاب سابقاً.'),
    el('div', { class: 'kpis four' }, facts.map(f => f.node)), axesBox,
    !canEdit ? '' : el('form', { class: 'card blue-card', novalidate: true, onsubmit: add }, cardHead('plus', 'إضافة سؤال مخصص', 'يظهر السؤال ضمن المحور المحدد، ولن تُنشأ له توصية تلقائية.'),
      el('label', { for: 'q_text' }, 'نص السؤال'), text, el('div', { class: 'pair' }, el('div', {}, el('label', { for: 'q_axis' }, 'المحور'), axis), el('div', {}, el('label', { for: 'q_type' }, 'نوع الإجابة'), type)), msg, el('div', { class: 'row' }, el('button', { class: 'alt outline' }, 'إضافة السؤال'))),
    el('div', { class: 'next' }, canEdit ? el('button', { id: 'next', onclick: next }, 'حفظ ومتابعة') : el('a', { class: 'btn', href: go('start') }, 'صفحة البداية')));
  draw();
});
