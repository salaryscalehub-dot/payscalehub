// The survey a unit manager fills in: guidance tables and the form. Used by the builder and preview pages, and later by the public answer page.
// Texts are those the respondent sees in SurveyPreview.html of the Google tool; the builder page there had slightly different wording.
window.FTESurvey = (function () {
  const { el } = PSH;
  const TIME_RULES = [
    ['يُحتسب فقط الوقت التشغيلي الفعلي المنفذ من قبل الموظف.', 'لا يتم احتساب أوقات الانتظار أو الموافقات أو النقل بين الإدارات ضمن زمن الإجراء.', 'توقيع المدير أو انتظار رد من جهة خارجية لا يُحتسب ضمن زمن المعاملة.'],
    ['يُفترض أن موظفًا واحدًا فقط ينفذ الإجراء من بدايته حتى نهايته.', 'لتوحيد الحساب، يُفترض أن المهمة ينفذها شخص واحد، ما لم تكن عملية تتطلب اشتراك أكثر من موظف بشكل ثابت.', 'إعداد تقرير إعلامي يُفترض أنه من تنفيذ موظف واحد وليس فريقًا.'],
    ['يُقدّر الوقت بناءً على أداء موظف مؤهل وذو كفاءة متوسطة.', 'لا يُحتسب على أساس الموظف الأسرع أو الأبطأ، بل المعدل الطبيعي لأداء موظف يمتلك الكفاءة المطلوبة.', 'إعداد عقد شراكة يُحتسب وفق أداء أخصائي قانوني متوسط الخبرة.'],
    ['يُعتمد الوقت وفق ظروف عمل طبيعية وليست استثنائية.', 'لا تُدرج الظروف الطارئة أو الأعمال الموسمية غير الدورية ضمن التقدير.', 'لا يُحتسب تنظيم فعالية استثنائية خارج الخطة السنوية كحالة معيارية.'],
    ['يُسجل الوقت الصافي فقط دون فترات التوقف أو الاجتماعات الجانبية.', 'تُستبعد أوقات الاجتماعات العامة أو التنسيق غير المباشر ما لم تكن جزءًا أساسيًا من الإجراء.', 'في إعداد تقرير لا تُحتسب اجتماعات عرض التقرير على المعنيين.'],
    ['وقت الجهد الذي يُنفذ من خلال المستويات الإشرافية لا يُحتسب.', 'يُستثنى الوقت الذي ينفذه مدير الإدارة أو رئيس القسم بنفسه، إذ يركز التحليل على عبء العمل التشغيلي للموظفين التنفيذيين.', 'توقيع المدير، اعتماد الخطط، والمراجعة النهائية لا تُدرج ضمن الوقت الفعلي للإجراء.'],
    ['الإجراءات أو الأعمال التي تُنفذ حصرًا من قبل المستويات الإشرافية لا تُحتسب ضمن عبء العمل.', 'إذا كانت المهمة من اختصاص مدير الإدارة أو رئيس القسم فقط دون مشاركة موظفين تنفيذيين، لا تُدرج ضمن حساب الاحتياج.', 'إعداد الخطة الاستراتيجية السنوية من قبل مدير الإدارة فقط لا يدخل ضمن التحليل.']];
  const COUNT_RULES = [
    ['يعتمد التكرار بناءً على معدل التنفيذ الفعلي خلال السنة السابقة أو متوسط آخر سنتين.', 'الهدف أن يكون الرقم مبنيًا على بيانات واقعية لا على انطباعات شخصية.', 'إذا نُفذ الإجراء 10 مرات في 2023 و14 مرة في 2024، يعتمد المتوسط 12 مرة سنويًا.'],
    ['يُقدّر التكرار على مستوى الإجراء الكامل وليس الخطوات الداخلية.', 'يُحسب كم مرة تُنفذ العملية الأساسية وليس كل خطوة ضمنها.', 'إذا كان الإجراء يتكون من عدة خطوات، لا تُحسب كل خطوة كتكرار مستقل.'],
    ['الإجراءات الموسمية أو غير المنتظمة يعتمد لها متوسط سنوي تقديري.', 'تُوزع الأنشطة الموسمية على مدار العام للحصول على متوسط تكرار منطقي.', 'إذا كانت هناك 4 فعاليات رئيسية في السنة ولكنها تمت في الربع الأخير من العام، يُسجل التكرار 4 سنويًا.']];

  const head = titles => el('thead', {}, el('tr', {}, titles.map(t => el('th', { scope: 'col' }, t))));
  // Icon, title, the line under it, then whatever belongs at the other end.
  const heading = (icon, title, note, ...end) => el('div', { class: 'part-head' }, el('span', { class: 'ico i-' + icon }), el('div', {}, el('h2', {}, title), note && el('p', { class: 'lead' }, note)), end);
  function rulesCard(icon, title, rules, note, ...more) {
    const H = ['#', 'المحدد', 'الشرح', 'مثال تطبيقي'];
    return el('div', { class: 'card part' }, heading(icon, title, note, el('span', { class: 'pill' }, rules.length + ' محددات')),
      el('div', { class: 'frame' }, el('table', { class: 'stack rules' }, head(H), el('tbody', {}, rules.map((r, i) => el('tr', {}, el('td', { 'data-label': H[1] }, String(i + 1)), r.map((t, j) => el('td', { 'data-label': H[j + 1] }, t))))))), more);
  }
  const timeRules = note => rulesCard('clock', 'محددات حساب الوقت المستغرق', TIME_RULES, note);
  const countRules = (note, ...more) => rulesCard('repeat', 'محددات حساب التكرار', COUNT_RULES, note, more);

  // ---------- form ----------
  const CURRENT = ['#', 'اسم الإجراء / المهمة', 'عدد مرات التكرار', 'دورية التكرار', 'الوقت المستغرق في المعاملة الواحدة', 'وحدة الوقت', 'حذف'];
  const FUTURE = ['#', 'نوع الأثر المستقبلي', 'اسم العمل / المبادرة المستقبلية', 'العمل الحالي المرتبط', 'موعد البدء المتوقع', 'عدد مرات التكرار مستقبلًا', 'الدورية مستقبلًا', 'الوقت مستقبلًا', 'وحدة الوقت', 'حذف'];
  const text = v => String(v ?? '').trim(), key = v => text(v).replace(/\s+/g, ' '), WHOLE = 'رقم صحيح دون كسور.';
  // Message under one field; '' removes it.
  function mark(input, message) {
    let note = input.parentNode.querySelector('.field-error'); if (!message && !note) return;
    if (!note) input.parentNode.append(note = el('p', { class: 'field-error' }));
    note.textContent = message; note.hidden = !message; input.toggleAttribute('aria-invalid', !!message);
  }
  const block = keys => ev => { if (keys.includes(ev.key)) ev.preventDefault(); };
  // A fraction is refused with a message. The original removed the point, so 1.5 became 15 (ف26).
  const whole = attrs => el('input', { type: 'number', step: 1, dir: 'ltr', inputmode: 'numeric', 'data-whole': true, onkeydown: block('eE+-,'), ...attrs });
  const time = attrs => el('input', { type: 'number', min: 0.01, step: 0.01, placeholder: '0', dir: 'ltr', inputmode: 'decimal', onkeydown: block('eE+-,'), ...attrs });
  const select = (options, attrs) => el('select', attrs, Object.entries(options).map(([v, t]) => el('option', { value: v }, t)));
  const fill = (s, options) => s.replaceChildren(...options.map(([v, t]) => el('option', { value: v }, t)));

  // explain: the extra explanations of the builder page. unitName: text of the unit box. onchange: called after every edit.
  // Returns { node, state, load, validate, collect }: state is the raw text of every field, for a draft; collect is the answer as the server expects it.
  function form({ explain, unitName, onchange = () => {} }) {
    const current = el('tbody'), future = el('tbody'), headcount = whole({ id: 's_headcount', min: 0, placeholder: 'مثال: 12' }), rows = body => [...body.rows];
    let keys = 0;
    const row = (titles, f, remove) => { const r = el('tr', {}, el('td', { class: 'no' }), Object.values(f).map((x, i) => { x.setAttribute('aria-label', titles[i + 1]); return el('td', { 'data-label': titles[i + 1] }, x); }),
      el('td', {}, el('button', { type: 'button', class: 'remove', onclick: () => { remove(); onchange(); }, 'aria-label': 'حذف الصف', title: 'حذف' }, '×'))); r.f = f; return r; };
    const number = body => rows(body).forEach((r, i) => { r.cells[0].textContent = i + 1; });
    const clear = r => Object.values(r.f).forEach(x => { if (x.tagName === 'SELECT') x.selectedIndex = 0; else x.value = ''; mark(x, ''); });

    // Tasks named so far are the choices of every future row marked as a change on existing work. The choice follows the row, so renaming a task
    // keeps its links; the original dropped them (ف27).
    function sync() {
      const named = rows(current).filter(r => text(r.f.name.value)).map(r => [r.key, text(r.f.name.value)]);
      rows(future).forEach(({ f }) => {
        if (f.linked.disabled) return;
        const old = f.linked.value; fill(f.linked, [['', named.length ? 'اختر العمل الحالي' : 'أدخل الأعمال الحالية أولًا'], ...named]);
        if (named.some(([k]) => k === old)) f.linked.value = old;
      });
      rows(future).filter(r => r.f.linked.hasAttribute('aria-invalid') && !linkProblem(r)).forEach(r => mark(r.f.linked, ''));   // corrected from the first table
    }
    function setImpact(r) {
      r.f.linked.disabled = r.f.impact.value !== 'existing'; mark(r.f.linked, '');
      if (r.f.linked.disabled) fill(r.f.linked, [['', 'غير مطلوب']]); else sync();
    }
    function addCurrent() {
      const r = row(CURRENT, { name: el('input', { maxlength: 250, placeholder: 'اسم الإجراء أو المهمة', oninput: sync }), count: whole({ min: 1, placeholder: '0' }), freq: select(FTECore.FREQUENCY), time: time(), unit: select(FTECore.TIME_UNIT) },
        () => { if (current.rows.length > 1) r.remove(); else clear(r); number(current); sync(); });   // the last row is emptied, not removed
      r.key = 'k' + ++keys; current.append(r); number(current); return r;
    }
    function addFuture() {
      const r = row(FUTURE, { impact: select(FTECore.IMPACT, { onchange: () => setImpact(r) }), name: el('input', { maxlength: 250, placeholder: 'اسم العمل أو المبادرة' }), linked: el('select'), start: el('input', { maxlength: 100, placeholder: 'مثال: الربع الثالث 2027' }),
        count: whole({ min: 1, placeholder: '0' }), freq: select(FTECore.FREQUENCY), time: time(), unit: select(FTECore.TIME_UNIT) }, () => { if (future.rows.length > 1) r.remove(); else { clear(r); setImpact(r); } number(future); });
      future.append(r); number(future); setImpact(r); return r;
    }
    const table = (titles, body, cls) => el('div', { class: 'frame' }, el('table', { class: 'stack fields ' + cls }, head(titles), body));
    const add = (label, make) => el('button', { type: 'button', class: 'alt add', onclick: () => make().f.name.focus() }, label);
    const part = (n, title, sub, method, ...body) => el('div', { class: 'card part flush' }, el('div', { class: 'part-head' }, el('b', { class: 'num' }, String(n)), el('div', {}, el('h2', {}, title), explain && el('p', { class: 'lead' }, sub)), explain && el('span', { class: 'pill' }, method)), body);
    const foot = (...x) => el('div', { class: 'part-foot' }, x);
    const node = el('div', { class: 'survey' },
      el('div', { class: 'card part' }, el('h2', {}, 'بيانات الوحدة التنظيمية'), el('div', { class: 'cards2' },
        el('div', {}, el('label', { for: 's_unit' }, 'الوحدة التنظيمية'), el('input', { id: 's_unit', value: unitName, disabled: true }), explain && el('p', { class: 'hint' }, 'لا يحتاج المجيب إلى اختيار الوحدة يدويًا.')),
        el('div', {}, el('label', { for: 's_headcount' }, 'عدد الموظفين الحاليين التنفيذيين في الوحدة (باستثناء الموظفين الإشرافيين)'), headcount, explain && el('p', { class: 'hint' }, 'يتم إدخال العدد الفعلي الحالي للموظفين في الوحدة التنظيمية.')))),
      part(1, 'الأعمال والإجراءات الحالية', 'حصر الأعمال الفعلية القائمة حاليًا داخل الوحدة.', 'المنهجية التصاعدية', table(CURRENT, current, 'current'), foot(add('إضافة إجراء / مهمة', addCurrent), explain && el('p', { class: 'hint' }, 'عدد مرات التكرار يقبل أرقامًا صحيحة فقط.'))),
      part(2, 'المبادرات والأعمال المستقبلية', 'الأعمال الجديدة أو الزيادة المتوقعة في عبء الأعمال الحالية.', 'المنهجية التنازلية',
        explain && el('div', { class: 'cards2' }, el('div', { class: 'note' }, el('strong', {}, FTECore.IMPACT.new), el('p', {}, 'يستخدم عندما تنشأ مبادرة أو خدمة أو مهمة لا توجد ضمن الأعمال الحالية. يُحتسب كامل عبئها ضمن الاحتياج المستقبلي الإضافي.')),
          el('div', { class: 'note' }, el('strong', {}, FTECore.IMPACT.existing), el('p', {}, 'يستخدم عندما تؤدي المبادرة إلى زيادة التكرار أو الوقت المستغرق أو كليهما لمهمة قائمة حاليًا.'))),
        table(FUTURE, future, 'future'), foot(add('إضافة عمل / مبادرة مستقبلية', addFuture), explain && el('p', { class: 'hint' }, 'موعد البدء المتوقع يستخدم للتوثيق ولا يجزئ الاحتياج على أشهر السنة.')),
        explain && [el('div', { class: 'note rule' }, el('strong', {}, 'قاعدة الاحتساب عند تغيير عمل حالي'), el('p', {}, 'لا يعيد النظام احتساب كامل المهمة كعمل جديد، وإنما يحتسب فقط الفرق بين العبء السنوي بعد المبادرة والعبء الحالي، لمنع ازدواجية الاحتساب.'), el('p', {}, el('strong', {}, 'العبء المستقبلي الإضافي = العبء بعد المبادرة − العبء الحالي.')))]));
    const fraction = x => x.hasAttribute('data-whole') && x.value !== '' && !Number.isInteger(Number(x.value));
    node.addEventListener('input', ev => { mark(ev.target, fraction(ev.target) ? WHOLE : ''); onchange(); });

    const started = r => r.f.impact ? r.f.impact.value === 'existing' || ['name', 'start', 'count', 'time'].some(k => text(r.f[k].value)) : ['name', 'count', 'time'].some(k => text(r.f[k].value));
    const used = body => rows(body).filter(started), linkedRow = r => rows(current).find(c => c.key === r.f.linked.value);
    // What is wrong with the task a future row is linked to.
    function linkProblem(r) {
      const to = linkedRow(r); if (!to) return 'اختر العمل الحالي.';
      return used(current).filter(c => key(c.f.name.value) === key(to.f.name.value)).length > 1 ? 'اسم هذا العمل مكرر في الجدول الأول. ميّز بين الاسمين.' : '';
    }
    // Marks every wrong field and returns the first one, or null when the answer can be sent. Rows left empty are ignored, as in the original.
    function validate() {
      rows(current).concat(rows(future)).forEach(r => Object.values(r.f).forEach(x => mark(x, '')));   // a row emptied since the last attempt is ignored, so its old marks go too
      const check = mark;
      const amount = (x, isWhole) => !text(x.value) ? 'مطلوب.' : fraction(x) ? WHOLE : Number(x.value) > 0 ? '' : isWhole ? 'رقم صحيح أكبر من صفر.' : 'رقم أكبر من صفر.';
      check(headcount, !text(headcount.value) ? 'يرجى إدخال عدد الموظفين.' : fraction(headcount) ? WHOLE : '');
      const task = r => { check(r.f.name, text(r.f.name.value) ? '' : 'مطلوب.'); check(r.f.count, amount(r.f.count, true)); check(r.f.time, amount(r.f.time)); };
      (used(current).length ? used(current) : rows(current).slice(0, 1)).forEach(task);
      used(future).forEach(r => {
        if (r.f.impact.value === 'existing') check(r.f.linked, linkProblem(r));
        check(r.f.start, text(r.f.start.value) ? '' : 'مطلوب.'); task(r);
      });
      return node.querySelector('[aria-invalid]');
    }
    const taskOf = ({ f }) => ({ name: text(f.name.value), frequency_count: Number(f.count.value), frequency_type: f.freq.value, time_per_occurrence: Number(f.time.value), time_unit: f.unit.value });
    const collect = () => ({ headcount: Number(headcount.value), current: used(current).map(taskOf), future: used(future).map(r => ({ ...taskOf(r), impact_type: r.f.impact.value, expected_start: text(r.f.start.value), linked_task_name: linkedRow(r) ? text(linkedRow(r).f.name.value) : '' })) });

    const raw = r => Object.fromEntries(Object.entries(r.f).map(([k, x]) => [k, x.value]));
    const state = () => ({ headcount: headcount.value, current: rows(current).map(raw), future: rows(future).map(r => ({ ...raw(r), linked: rows(current).indexOf(linkedRow(r)) })) });
    // Puts a state back. note: shown beside a task (correction of an earlier answer).
    function load(s) {
      current.replaceChildren(); future.replaceChildren(); headcount.value = s.headcount;
      const put = (r, v) => { for (const k in r.f) if (k !== 'linked' && v[k] != null) r.f[k].value = v[k]; if (v.note) r.f.name.parentNode.append(el('p', { class: 'task-note' }, 'ملاحظة المدقق: ' + v.note)); };
      (s.current.length ? s.current : [{}]).forEach(v => put(addCurrent(), v)); sync();
      (s.future.length ? s.future : [{}]).forEach(v => { const r = addFuture(); put(r, v); setImpact(r); const to = current.rows[v.linked]; if (to && r.f.impact.value === 'existing') r.f.linked.value = to.key; });
    }
    addCurrent(); addFuture();
    return { node, state, load, validate, collect };
  }
  return { heading, timeRules, countRules, form };
})();
