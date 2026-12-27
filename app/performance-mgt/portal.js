// The page a manager or an employee opens from a link, without an account. The token is the part of the address after #, which browsers do not send to the web server.
// One page for the three purposes: goals and evaluation (a manager), and employee (own goals, result and answer). Every check is made again in the database.
(function () {
  const { el, rpc, busy, message } = PSH, token = location.hash.slice(1), msg = el('div', { role: 'alert' }), view = el('div');
  const say = (text, kind) => { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); if (text) scrollTo(0, 0); };
  const show = (...n) => view.replaceChildren(...n.flat(Infinity).filter(Boolean)), field = (id, label, node) => el('div', {}, el('label', { for: id }, label), node);
  const input = (tag, attrs, value) => { const n = el(tag, attrs); n.value = value === null || value === undefined ? '' : value; return n; };
  // the same colour for each part as on the pages of the study
  const TONE = t => /سلوكية/.test(t) ? 'green' : /قيادية/.test(t) ? 'blue' : /فنية/.test(t) ? 'purple' : 'amber', ICON = { green: 'chat', blue: 'flag', purple: 'gear', amber: 'target', teal: 'medal' }, kpi = (label, value, note, tone) => el('div', { class: 'card kpi ' + tone + ' t-' + tone }, el('i', { class: 'ico i-' + ICON[tone] + ' ' + tone, 'aria-hidden': 'true' }), el('span', {}, label), el('strong', {}, value), el('small', {}, note));
  let data, dirty = false;
  addEventListener('beforeunload', ev => { if (dirty) ev.preventDefault(); }); addEventListener('hashchange', () => location.reload());

  function confirm(title, text, yes) {
    return new Promise(done => {
      const box = el('dialog', { 'aria-label': title }, el('h2', {}, title), el('p', {}, text), el('div', { class: 'row end' }, el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', { onclick: () => box.close('yes') }, yes)));
      box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'yes'); }); document.body.append(box); box.showModal();
    });
  }
  const load = async () => { data = await rpc('per_portal_open', { p_token: token }); };
  const heading = (title, lead) => [el('h1', {}, title), el('p', { class: 'lead' }, lead)];
  const people = (head, rows, empty) => el('div', { class: 'card list' }, el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, head.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows.length ? rows.map(r => el('tr', {}, r.map((c, i) => el('td', { 'data-label': head[i] }, c)))) : el('tr', {}, el('td', { class: 'empty', colspan: head.length }, empty))))));
  const name = e => [el('strong', {}, e.name), ' ', el('small', {}, el('bdi', {}, e.number))], tag = (text, kind) => el('span', { class: 'tag ' + (kind || '') }, text);
  const back = list => el('button', { class: 'alt', type: 'button', onclick: async () => { if (dirty && !await confirm('تعديلات غير محفوظة', 'إن رجعت الآن فستفقد ما كتبته.', 'الرجوع دون حفظ')) return; dirty = false; say(''); list(); } }, 'الرجوع إلى القائمة');
  // Saves, reads everything again, and shows the list with the outcome.
  async function save(text, fn, args, list, done) {
    say('');
    try { const out = await busy(text, async () => { const r = await rpc(fn, { p_token: token, ...args }); dirty = false; await load(); return r; }); list(); say(done(out), 'ok'); } catch (e) { say(message(e)); }
  }

  // ===== goals =====
  const sum = goals => Math.round(goals.reduce((t, g) => t + (Number(g.weight) || 0), 0) * 1e4) / 1e4;
  function goalsList() {
    const mine = data.employees.filter(e => e.direct), others = data.employees.filter(e => !e.direct);
    const row = e => [name(e), e.jobTitle || '—', e.department || '—', e.goals.length ? tag('أهدافه محددة (' + e.goals.length + ')', 'paid') : tag('لم تُحدد أهدافه', 'trial'), el('button', { class: 'alt blue', type: 'button', onclick: () => goalsOf(e) }, data.open && e.direct && !e.locked ? (e.goals.length ? 'تعديل الأهداف' : 'إدخال الأهداف') : 'عرض الأهداف')];
    const head = ['الموظف', 'المسمى الوظيفي', 'الإدارة', 'الحالة', 'الإجراءات'];
    show(heading('أهداف الموظفين', data.open ? 'أدخل أهداف كل موظف يتبعك مباشرة، ومجموع أوزانها 100%.' : 'أهداف الموظفين الذين يتبعونك.'), !data.open && el('p', { class: 'msg info' }, 'انتهت فترة تعديل الأهداف. يمكنك الاطلاع عليها فقط.'), people(head, mine.map(row), 'لا يوجد موظفون يتبعونك مباشرة في هذه الدراسة.'),
      others.length && el('section', {}, el('h2', {}, 'الإشراف غير المباشر'), el('p', { class: 'lead' }, 'موظفون يتبعون مديرين يتبعونك. أهدافهم للاطلاع فقط.'), people(head, others.map(row), '')));
  }
  function goalsOf(e) {
    const edit = data.open && e.direct && !e.locked, goals = e.goals.map(g => ({ ...g })), list = el('div'), total = el('strong'), note = el('span', { class: 'tag' });
    if (edit && !goals.length) goals.push({ type: 'هدف', title: '', description: '', result: '', weight: '', notes: '' });
    const paint = () => { const t = sum(goals), good = Math.abs(t - 100) <= 0.01; total.textContent = t + '%'; note.className = 'tag ' + (good ? 'paid' : 'expired'); note.textContent = good ? 'المجموع صحيح' : 'يجب أن يكون المجموع 100%'; if (warned && !wrong()) { warned = false; say(''); } };
    let warned = false;      // the message on screen is about the goals: it goes once nothing is wrong
    const wrong = () => !goals.length ? 'أضف هدفاً أو مهمة واحدة على الأقل قبل الحفظ.' : goals.some(g => !g.title.trim()) ? 'اكتب اسم كل هدف أو احذف السطر الفارغ.'
      : goals.some(g => !(Number(g.weight) > 0)) ? 'وزن كل هدف يجب أن يكون رقماً أكبر من صفر.' : Math.abs(sum(goals) - 100) > 0.01 ? 'يجب أن يكون مجموع أوزان أهداف الموظف 100% قبل الحفظ.' : '';
    const draw = () => {
      list.replaceChildren(...goals.map((g, i) => {
        const bind = (key, tagName, attrs) => { const n = input(tagName, { id: key + i, disabled: !edit, ...attrs }, g[key]); n.addEventListener('input', () => { g[key] = n.value; dirty = true; paint(); }); return n; };
        const type = el('select', { id: 'type' + i, disabled: !edit, onchange: () => { g.type = type.value; dirty = true; } }, ['هدف', 'مهمة طويلة الأمد'].map(t => el('option', { value: t, selected: t === g.type }, t)));
        return el('div', { class: 'card item' }, el('div', { class: 'head' }, el('h3', {}, 'الهدف ' + (i + 1)), edit && el('button', { class: 'alt red', type: 'button', onclick: () => { goals.splice(i, 1); dirty = true; draw(); } }, 'حذف')),
          el('div', { class: 'fields' }, field('title' + i, 'اسم الهدف أو المهمة', bind('title', 'input', { maxlength: 300 })), el('div', { class: 'pair' }, field('type' + i, 'النوع', type), field('weight' + i, 'الوزن %', bind('weight', 'input', { type: 'number', min: 0, max: 100, step: 'any', inputmode: 'decimal' }))),
            field('description' + i, 'الوصف', bind('description', 'textarea', { rows: 2, maxlength: 2000 })), field('result' + i, 'النتيجة أو المخرج المتوقع', bind('result', 'textarea', { rows: 2, maxlength: 2000 })), field('notes' + i, 'ملاحظات', bind('notes', 'textarea', { rows: 2, maxlength: 2000 }))));
      })); paint();
    };
    const send = () => {
      warned = !!wrong(); if (warned) return say(wrong());
      save('جارٍ حفظ الأهداف', 'per_portal_save_goals', { p_number: e.number, p_seen: e.seen, p_goals: goals.map(g => ({ ...g, weight: String(Number(g.weight)) })) }, goalsList, () => 'حُفظت أهداف ' + e.name + ' واعتُمدت.');
    };
    show(el('div', { class: 'head' }, el('div', {}, heading('أهداف ' + e.name, [e.jobTitle, e.department].filter(Boolean).join('، '))), back(goalsList)), data.open && e.direct && e.locked && el('p', { class: 'msg info' }, 'أُرسل تقييم هذا الموظف، فلا يمكن تعديل أهدافه.'), goals.length ? list : el('div', { class: 'card' }, 'لم تُحدد أهداف لهذا الموظف.'),
      edit && el('div', { class: 'card inline' }, el('div', {}, 'مجموع الأوزان: ', total, ' ', note), el('button', { class: 'alt green', type: 'button', onclick: () => { goals.push({ type: 'هدف', title: '', description: '', result: '', weight: '', notes: '' }); dirty = true; draw(); list.lastChild.querySelector('input').focus(); } }, 'إضافة هدف'), el('button', { type: 'button', onclick: send }, 'حفظ واعتماد الأهداف')));
    draw(); say(''); scrollTo(0, 0);
  }

  // ===== evaluation =====
  const STATE = { 'مكتمل': 'paid', 'مسودة': 'trial' }, RELATION = { 'مدير مباشر': 'مديره المباشر', 'مدير ثانٍ': 'مديره الثاني' };
  function evaluationList() {
    show(heading('تقييم الموظفين', data.open ? 'قيّم كل موظف في القائمة. تُحسب النتيجة النهائية بعد أن يكتمل تقييم كل المديرين المطلوبين.' : 'تقييمك للموظفين في هذه الدورة.'), !data.open && el('p', { class: 'msg info' }, 'دورة التقييم مغلقة حالياً. يمكنك الاطلاع على ما أدخلته فقط.'),
      people(['الموظف', 'المسمى الوظيفي', 'الإدارة', 'صفتك', 'الحالة', 'الإجراءات'], data.employees.map(e => [name(e), e.jobTitle || '—', e.department || '—', RELATION[e.relation] || e.relation, tag(e.status, STATE[e.status]), el('button', { class: 'alt blue', type: 'button', onclick: () => evaluationOf(e) }, !data.open ? 'عرض التقييم' : e.status === 'مكتمل' ? 'تعديل التقييم' : e.status === 'مسودة' ? 'إكمال التقييم' : 'بدء التقييم')]), 'لا يوجد موظفون مطلوب منك تقييمهم حالياً.'));
  }
  function evaluationOf(e) {
    say(''); const items = e.items.map(i => ({ ...i })), sent = e.status === 'مكتمل', by = kind => items.filter(i => i.type === kind);
    const core = PERCore.portal(data.weights, { goals: by('هدف'), competencies: items.filter(i => i.type !== 'هدف'), isSupervisory: by('قيادية').length > 0 }), final = el('strong'), left = el('span', { class: 'hint' }), parts = {};
    const filled = i => i.score !== null && i.score !== '', valid = i => filled(i) && Number(i.score) >= 1 && Number(i.score) <= 100;
    const paint = () => { const r = core.evaluationCalculateV2(items.map(i => valid(i) ? i : { ...i, score: null })); final.textContent = core.evaluationFormatScoreV2(r.final); Object.entries(parts).forEach(([k, n]) => { n.textContent = core.evaluationFormatScoreV2(r.sections[k]); }); const n = items.filter(i => !filled(i)).length; left.textContent = n ? 'بنود دون درجة: ' + n : 'كل البنود لها درجة'; if (warned && !wrong(warned.submit)) { warned = null; say(''); } };
    let warned = null;       // as in the goals
    const wrong = submit => items.some(i => filled(i) && !valid(i)) ? 'يجب أن تكون كل درجة بين 1 و100.' : submit && items.some(i => !filled(i)) ? 'أدخل درجة لكل بند قبل إرسال التقييم.' : '';
    const section = kind => {
      const list = by(kind); if (!list.length) return; const key = core.evaluationSectionKeyV2(kind); parts[key] = el('strong');
      return el('section', { class: 'cat ' + TONE(kind) }, el('div', { class: 'head' }, el('h2', {}, core.evaluationSectionNameV2(kind)), el('p', { class: 'lead' }, 'وزن القسم ' + core.evaluationTypeWeightV2(kind) + '%، درجته الآن ', parts[key])), list.map(i => {
        const n = items.indexOf(i), score = input('input', { id: 's' + n, type: 'number', min: 1, max: 100, step: 'any', inputmode: 'decimal', disabled: !data.open }, i.score), note = input('textarea', { id: 'n' + n, rows: 2, maxlength: 2000, disabled: !data.open }, i.notes);
        score.addEventListener('input', () => { i.score = score.value; score.setAttribute('aria-invalid', String(filled(i) && !valid(i))); dirty = true; paint(); }); note.addEventListener('input', () => { i.notes = note.value; dirty = true; });
        return el('div', { class: 'card item' }, el('h3', {}, i.title, kind === 'هدف' && el('small', {}, ' وزنه ' + i.weight + '%')), i.description && el('p', { class: 'hint' }, i.description), i.result && el('p', { class: 'hint' }, 'النتيجة المتوقعة: ' + i.result), el('div', { class: 'score' }, field('s' + n, 'الدرجة من 100', score), field('n' + n, 'ملاحظة', note)));
      }));
    };
    const send = async submit => {
      const bad = wrong(submit); warned = bad ? { submit } : null; say(bad); if (bad) return;
      if (submit && !await confirm(sent ? 'إعادة إرسال التقييم' : 'إرسال التقييم', 'عند اكتمال تقييم كل المديرين المطلوبين تصدر النتيجة النهائية ويستطيع ' + e.name + ' الاطلاع عليها.', 'إرسال')) return;
      save(submit ? 'جارٍ إرسال التقييم' : 'جارٍ حفظ المسودة', 'per_portal_save_evaluation', { p_number: e.number, p_seen: e.seen, p_items: items.map(i => ({ id: i.id, score: filled(i) ? String(Number(i.score)) : null, notes: i.notes })), p_submit: submit }, evaluationList,
        out => !submit ? 'حُفظت مسودة تقييم ' + e.name + '. لم تُرسل بعد.' : out.finished ? 'أُرسل تقييم ' + e.name + '، وصدرت نتيجته النهائية.' : 'أُرسل تقييم ' + e.name + '. تصدر النتيجة بعد اكتمال بقية التقييمات.');
    };
    show(el('div', { class: 'head' }, el('div', {}, heading('تقييم ' + e.name, [e.jobTitle, e.department].filter(Boolean).join('، '))), back(evaluationList)), items.length ? ['هدف', 'سلوكية', 'قيادية', 'فنية'].map(section) : el('div', { class: 'card' }, 'لا توجد بنود تقييم لهذا الموظف. راجع مسؤول الدراسة.'),
      items.length && el('div', { class: 'card inline sum' }, el('div', {}, 'النتيجة حسب درجاتك: ', final, el('br'), left), data.open && !sent && el('button', { class: 'alt', type: 'button', onclick: () => send(false) }, 'حفظ مسودة'), data.open && el('button', { type: 'button', onclick: () => send(true) }, sent ? 'إعادة إرسال التقييم' : 'إرسال التقييم')));
    paint(); scrollTo(0, 0);
  }

  // ===== employee =====
  const two = v => v === null || v === undefined ? '—' : Number(v).toFixed(2);
  function employeePage() {
    const r = data.result, a = data.response, choice = v => el('input', { type: 'radio', name: 'choice', value: v, onchange: () => { why.hidden = v !== 'اعتراض'; } }), reason = el('textarea', { id: 'reason', rows: 4, maxlength: 2000 }), why = el('div', { hidden: true }, field('reason', 'سبب الاعتراض', reason));
    const roles = r ? [...new Map(r.items.flatMap(i => i.scores).map(s => [s.role, s])).values()] : [];
    const form = el('form', { onsubmit: ev => {
      ev.preventDefault(); const picked = form.querySelector('[name=choice]:checked'); if (!picked) return say('اختر تم الاطلاع أو اعتراض.');
      if (picked.value === 'اعتراض' && reason.value.trim().length < 5) return say('اكتب سبب الاعتراض بشكل واضح، وبخمسة أحرف على الأقل.');
      save('جارٍ إرسال ردك', 'per_portal_respond', { p_choice: picked.value, p_reason: picked.value === 'اعتراض' ? reason.value : '' }, employeePage, () => picked.value === 'اعتراض' ? 'وصل اعتراضك إلى مسؤول الدراسة. تتابع الرد من هذا الرابط.' : 'سُجّل اطلاعك على النتيجة. شكراً لك.');
    } }, el('div', { class: 'choices' }, el('label', { class: 'choice' }, choice('تم الاطلاع'), 'اطلعت على النتيجة'), el('label', { class: 'choice' }, choice('اعتراض'), 'لدي اعتراض')), why, el('div', { class: 'row end' }, el('button', {}, a ? 'تغيير الرد' : 'إرسال الرد')));
    show(heading('مرحباً ' + data.person.name, r ? 'نتيجة تقييمك وأهدافك في هذه الدورة.' : 'أهدافك في هذه الدورة. تظهر نتيجتك هنا بعد اكتمال التقييم.'),
      r && [el('div', { class: 'kpis three' }, kpi('النتيجة النهائية', two(r.final), 'من 100', 'teal'), r.sections.map(s => kpi(s.label, two(s.score), 'وزنه المحتسب ' + Number(s.weight).toFixed(1) + '%', TONE(s.label)))),
        el('section', {}, el('h2', {}, 'ردك على النتيجة'), el('div', { class: 'card' }, a && el('p', {}, 'ردك الحالي: ', tag(a.choice, a.choice === 'اعتراض' ? 'expired' : 'paid'), a.choice === 'اعتراض' && [' حالة الاعتراض: ', tag(a.status, { 'مفتوح': 'expired', 'قيد المعالجة': 'trial', 'تم الحل': 'paid' }[a.status])]), a && a.reason && el('p', { class: 'quote' }, a.reason), a && a.message && [el('h3', {}, 'رد مسؤول الدراسة'), el('p', { class: 'quote' }, a.message)], form)),
        el('section', {}, el('h2', {}, 'تفاصيل البنود'), people(['النوع', 'البند', ...roles.map(x => x.role + (roles.length > 1 ? ' (' + x.weight + '%)' : '')), 'الملاحظات'], r.items.map(i => [tag(i.type, 'kind ' + TONE(i.type)), i.title, ...roles.map(x => two((i.scores.find(s => s.role === x.role) || {}).score)), el('div', { class: 'long' }, i.scores.filter(s => s.note).map(s => s.role + ': ' + s.note).join('\n') || '—')]), 'لا توجد بنود.'))],
      el('section', {}, el('h2', {}, 'أهدافك'), people(['الهدف', 'الوصف', 'النتيجة المتوقعة', 'الوزن'], data.goals.map(g => [el('strong', {}, g.title), el('div', { class: 'long' }, g.description || '—'), el('div', { class: 'long' }, g.result || '—'), g.weight + '%']), 'لم تُحدد أهدافك بعد.')));
  }

  async function start() {
    view.replaceChildren(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    const brand = el('header', { class: 'owner' }, el('strong', {}, 'إدارة الأداء')); document.body.append(brand, el('main', {}, msg, view));
    try {
      if (!token) throw new Error('الرابط غير مكتمل. افتحه كما وصلك، أو اطلب رابطاً جديداً من مسؤول الدراسة.');
      await load();
      brand.replaceChildren(el('strong', {}, data.company), el('span', {}, [data.study.name, data.study.cycle].filter(Boolean).join('، ')), el('span', {}, data.person.name));
      ({ goals: goalsList, evaluation: evaluationList, employee: employeePage })[data.purpose]();
    } catch (e) { view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, 'تعذر فتح الصفحة'), el('p', {}, message(e)), token && e.code !== 'P0001' && el('button', { onclick: () => location.reload() }, 'إعادة المحاولة'))); }
  }
  start();
})();
