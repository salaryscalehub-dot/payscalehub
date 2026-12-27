// Settings pages: entitlement, corporate factor, individual factor, limits, and the review of all of them.
(function () {
  const { el } = PSH, { num, percent, digits, tag, table, icon, metric, panel, explain, trio, note, equation, toggle, list, choice } = INCUI, bonus = INCCore.bonus, increment = INCCore.increment, checks = INCCore.checks;
  const LEVELS = increment.INC_EMP_PERFORMANCE, copy = v => JSON.parse(JSON.stringify(v));
  const label = (title, input) => [el('label', { for: input.id }, title), input];
  const number = (id, value, disabled) => el('input', { id, value, disabled, inputmode: 'decimal', autocomplete: 'off', class: 'num' });

  // A text field of one line that grows with its text, so a long text is read whole on a phone too
  const fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + 'px'; };
  const grower = new ResizeObserver(seen => seen.forEach(({ target: t }) => { if (t.offsetWidth && t.offsetWidth !== t.fitted) { t.fitted = t.offsetWidth; fit(t); } }));
  const longText = attrs => { const t = el('textarea', { rows: 1, ...attrs, oninput: ev => { if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, ' '); fit(t); attrs.oninput(ev); }, onkeydown: ev => { if (ev.key === 'Enter') ev.preventDefault(); } }); t.value = attrs.value; grower.observe(t); return t; };

  // Editable rows. columns = [{ key, title, num, wide }]; code(row) is the code of a row.
  function editor(rows, columns, { code, add, blank, changed, reorder }) {
    const body = el('tbody');
    const edit = () => { if (reorder) reorder(); changed(); draw(); body.dispatchEvent(new Event('change', { bubbles: true })); };
    function draw() {
      body.replaceChildren(...rows.map((r, i) => el('tr', {}, code && el('td', { 'data-label': 'الرمز', class: 'code' }, code(r)),
        columns.map(c => el('td', { 'data-label': c.title, class: c.wide ? 'wide' : c.num ? 'narrow' : null }, (c.wide ? longText : a => el('input', a))({ value: r[c.key] == null ? '' : r[c.key], 'aria-label': `${c.title}، الصف ${i + 1}`, inputmode: c.num && 'decimal', class: c.num && 'num', autocomplete: 'off', oninput: ev => { r[c.key] = c.num ? digits(ev.target.value) : ev.target.value; changed(); } }))),
        el('td', {}, el('button', { type: 'button', class: 'link danger', disabled: rows.length < 2, 'aria-label': 'حذف الصف ' + (i + 1), onclick: () => { rows.splice(i, 1); edit(); } }, 'حذف')))));
    }
    draw();
    return el('div', {}, el('div', { class: 'editor' }, table([code && 'الرمز', ...columns.map(c => c.title), 'الإجراء'].filter(Boolean), body)), el('button', { type: 'button', class: 'alt add', onclick: () => { rows.push(blank()); edit(); const last = body.lastChild.querySelector('input,textarea'); last.focus(); } }, add));
  }

  // ---------- entitlement ----------
  const BONUS_DEFAULTS = { grade: [{ name: 'المجموعة الأولى', from: '01', to: '06', rate: 10 }, { name: 'المجموعة الثانية', from: '07', to: '10', rate: 15 }, { name: 'المجموعة الثالثة', from: '11', to: '15', rate: 20 }],
    category: [{ name: 'مدراء الإدارات', rate: 20 }, { name: 'رؤساء الأقسام', rate: 15 }, { name: 'باقي الموظفين', rate: 10 }] };
  const RATES = [['10', '5', '2.5', '1.5', '0'], ['7', '3.5', '2', '1.25', '0'], ['5', '2.5', '1.5', '0', '0']], rates = i => Object.fromEntries(LEVELS.map((p, j) => [p.key, RATES[i][j]]));
  const INCREMENT_DEFAULTS = { grade: [['1', '6'], ['7', '10'], ['11', '15']].map(([gradeFrom, gradeTo], i) => ({ gradeFrom, gradeTo, ...rates(i) })), category: ['مدراء الإدارات فأعلى', 'رؤساء الأقسام', 'الموظفين التنفيذيين'].map((categoryName, i) => ({ categoryName, ...rates(i) })) };

  INCPages.entitlement = ({ study, canEdit }) => {
    const isBonus = study.studyType === 'Bonus', saved = study.entitlement, sets = copy(isBonus ? BONUS_DEFAULTS : INCREMENT_DEFAULTS); let mode = saved ? saved.classificationMode : 'grade';
    if (saved) sets[mode] = copy(saved.rows);
    const key = isBonus ? 'code' : 'categoryId', auto = /^المجموعة \d+$/;
    if (saved) sets[mode].forEach((r, i) => { r.was = r[key] = r[key] || checks.firstCode(isBonus, mode, i); });   // was: the code the study's employees have now
    const number = m => sets[m].forEach((r, i) => { r[key] = checks.firstCode(isBonus, m, i); });
    const reorder = () => { number(mode); if (isBonus && mode === 'grade') sets.grade.forEach((r, i) => { if (auto.test(r.name)) r.name = 'المجموعة ' + (i + 1); }); };
    if (canEdit || !saved) number(mode); number(mode === 'grade' ? 'category' : 'grade');
    const old = saved && sets[mode].some(r => r.was !== r[key]);   // saved before codes had no gaps: the page asks to be saved
    const box = el('div'), summary = el('p', { class: 'strip k-green', role: 'status' }), moved = el('p', { class: 'msg warn after', role: 'status', hidden: true });
    function describe() {
      const rows = sets[mode], values = rows.flatMap(r => isBonus ? [r.rate] : LEVELS.map(p => r[p.key])).filter(v => String(v).trim() !== '' && Number.isFinite(Number(v))).map(Number);
      summary.textContent = `عدد ${mode === 'grade' ? 'المجموعات' : 'الفئات'}: ${rows.length}` + (values.length ? `، والنسب من ${percent(Math.min(...values))} إلى ${percent(Math.max(...values))}.` : '.');
      const kept = new Set(rows.map(r => r.was)), lost = study.employees.filter(e => !kept.has(e.groupCode)).length; moved.hidden = !lost; moved.textContent = `عدد الموظفين الذين حُذفت مجموعتهم أو تغيّرت: ${num(lost)}. بعد الحفظ ستختار لهم مجموعة في صفحة بيانات الموظفين.`;
    }
    function draw() {
      const grade = mode === 'grade', rate = isBonus ? [{ key: 'rate', title: 'نسبة الاستحقاق %', num: true }] : LEVELS.map(p => ({ key: p.key, title: p.label + ' %', num: true }));
      const columns = isBonus ? [{ key: 'name', title: grade ? 'اسم المجموعة' : 'الفئة الوظيفية', wide: true }, ...(grade ? [{ key: 'from', title: 'من درجة', num: true }, { key: 'to', title: 'إلى درجة', num: true }] : [])] : grade ? [{ key: 'gradeFrom', title: 'من درجة', num: true }, { key: 'gradeTo', title: 'إلى درجة', num: true }] : [{ key: 'categoryName', title: 'اسم الفئة', wide: true }];
      box.replaceChildren(editor(sets[mode], [...columns, ...rate], { code: r => r[key], add: grade ? 'إضافة مجموعة' : 'إضافة فئة', changed: describe, reorder,
        blank: () => isBonus ? { name: grade ? 'المجموعة ' + (sets.grade.length + 1) : 'فئة جديدة', from: '', to: '', rate: '' } : { gradeFrom: '', gradeTo: '', categoryName: '', ...Object.fromEntries(LEVELS.map(p => [p.key, '0'])) } }));
      describe();
    }
    draw(); const word = isBonus ? 'البونص' : 'الزيادة', when = text => el('span', { class: 'when k-green' }, el('strong', {}, 'متى أختار هذا الخيار؟'), text);
    return { form: true, lead: isBonus ? 'النسبة المستهدفة للبونص من الراتب الأساسي السنوي، لكل مجموعة درجات أو فئة وظيفية.' : 'نسبة الزيادة بحسب مستوى تقييم الأداء الفردي والدرجة أو الفئة الوظيفية.', body: [
      isBonus && el('div', { class: 'cols' },
        explain('blue', 'info', 'ما المقصود بنسبة الاستحقاق؟', 'هي النسبة المستهدفة للبونص التي تطبق على الراتب الأساسي السنوي للموظف، وقد تختلف بحسب مستوى الوظيفة أو درجتها.', 'ويراعى أن ترتفع النسبة عادةً كلما ارتفع المستوى الوظيفي، بما يعكس زيادة نطاق المسؤولية.'),
        explain('plain', 'chart', 'مثال توضيحي', 'موظف راتبه الأساسي في آخر شهر 10,000 ريال، ونسبة استحقاقه \u206610%\u2069.', equation({ t: '\u206610,000 × 12\u2069', s: 'الراتب الأساسي السنوي', k: 'blue' }, '×', { t: '\u206610%\u2069', s: 'نسبة الاستحقاق', k: 'green' }, '=', { t: '12,000 ريال', s: 'قبل بقية العوامل', k: 'green' }))),
      el('section', { class: 'card' }, el('h2', {}, 'طريقة تحديد الشرائح'), el('p', { class: 'hint' }, 'اختر الطريقة الأنسب لمنشأتك.'), el('div', { class: 'choices big', onchange: ev => { mode = ev.target.value; draw(); } },
        choice('mode', 'grade', 'حسب الدرجات الوظيفية', mode === 'grade', `استخدم هذا الخيار إذا كان لدى المنشأة نظام درجات وظيفية واضح ومعتمد لكل موظف، وكانت سياسة ${word} تحدد النسب بناءً على هذه الدرجات.`, 'chart', when(`إذا كان لكل موظف Grade أو درجة وظيفية معتمدة، ويمكن تقسيم الدرجات إلى مجموعات وتحديد ${isBonus ? 'نسبة استحقاق' : 'نسب زيادة'} لكل مجموعة.`)), choice('mode', 'category', 'حسب الفئات الوظيفية', mode === 'category', `استخدم هذا الخيار إذا لم يكن لدى المنشأة نظام درجات وظيفية، أو إذا كانت سياسة ${word} تعتمد مباشرة على المستوى أو الفئة الوظيفية.`, 'users', when('إذا كان من الأسهل تصنيف الموظفين إلى فئات واضحة مثل: مدراء الإدارات، رؤساء الأقسام، وباقي الموظفين.')))),
      panel({ kind: 'blue', icon: 'table', title: isBonus ? 'نسب الاستحقاق' : 'مصفوفة نسب الزيادة السنوية', hint: 'الرمز متسلسل تلقائياً، وبه يُربط الموظف بشريحته. وعند الحذف أو الإضافة يُعاد الترقيم، وينتقل الموظفون المحفوظون مع مجموعتهم.' }, box, summary, moved),
      !isBonus && note('blue', 'info', 'إرشادات تحديد النسب', list(['ينبغي أن تتدرج نسب الزيادة تصاعدياً مع ارتفاع مستوى تقييم الأداء الفردي.', 'الصفر مسموح، والقيم السالبة ممنوعة.', 'النسب الظاهرة أول مرة استرشادية، ويمكن تعديلها بما يناسب سياسة المنشأة.']))],
      saved: 'حُفظت نسب الاستحقاق.', invalid: () => old,
      save: ({ sb }) => {
        const rows = sets[mode]; if (isBonus) checks.entitlement(mode, rows);
        return INCData.saveEntitlement(sb, study, { classificationMode: mode, codes: checks.recode(study.employees, rows.map(r => ({ was: r.was, code: r[key] }))), rows: isBonus ? rows : rows.map((r, i) => ({ ...r, sortOrder: i + 1 })) });
      } };
  };

  // ---------- corporate factor ----------
  const CORPORATE = [['ABOVE_TARGET', 'أعلى من المستهدف', 1.2, 'تجاوزت الشركة مستهدفاتها بشكل واضح وفق النتائج المؤسسية المعتمدة.', 'green'], ['TARGET_ACHIEVED', 'حقق المستهدف', 1, 'حققت الشركة مستهدفاتها المعتمدة وفق الخطة والنتائج المؤسسية.', 'blue'],
    ['CLOSE_TO_TARGET', 'قريب من المستهدف', 0.8, 'حققت الشركة جزءاً كبيراً من مستهدفاتها، لكنها لم تحقق المستوى المستهدف بالكامل.', 'amber'], ['TARGET_NOT_ACHIEVED', 'لم يحقق المستهدف', 0, 'لم تحقق الشركة المستوى المطلوب من مستهدفاتها خلال فترة الاستحقاق.', 'red']];
  INCPages.corporate = ({ study }) => {
    const start = bonus.getCorporatePerformanceSettings(study), level = start.enabled ? start.performanceLevel : 'TARGET_ACHIEVED', on = el('input', { type: 'checkbox', class: 'switch', checked: start.enabled, onchange: () => { part.hidden = !on.checked; } });
    const factor = number('corporate_factor', Number(start.factor).toFixed(2));
    const choices = el('div', { class: 'choices levels', onchange: ev => { factor.value = CORPORATE.find(l => l[0] === ev.target.value)[2].toFixed(2); } }, CORPORATE.map(([key, title, value, hint, kind]) => el('label', { class: 'k-' + kind }, el('span', { class: 'top' }, el('strong', {}, title), el('input', { type: 'radio', name: 'level', value: key, checked: key === level })), el('small', {}, hint), el('span', { class: 'value' }, 'المعامل الاسترشادي', el('strong', {}, value.toFixed(2))))));
    const part = el('section', { class: 'card', hidden: !start.enabled }, el('h2', {}, 'نتيجة الأداء المؤسسي'), el('p', { class: 'hint' }, 'اختر مستوى الأداء الفعلي للشركة خلال فترة الاستحقاق.'), choices, el('div', { class: 'strip inline k-blue' }, el('div', { class: 'short' }, label('المعامل المستخدم في الدراسة', factor)), el('p', {}, 'يُعبأ بالقيمة الاسترشادية للمستوى المختار، ويمكن تعديله. ويطبق بالقيمة نفسها على جميع الموظفين.')));
    return { form: true, lead: 'يربط البونص بمستوى تحقيق الشركة لأهدافها خلال فترة الاستحقاق.', body: [
      el('div', { class: 'soft' }, trio(
        explain('purple', 'building', 'ما هو معامل الأداء المؤسسي؟', 'معامل الأداء المؤسسي هو قيمة رقمية تعبّر عن مستوى تحقيق الشركة لأهدافها خلال فترة الاستحقاق، ويتم تطبيق نفس المعامل على جميع الموظفين المشمولين في الدراسة.', el('div', { class: 'dashed' }, el('strong', {}, 'يدخل المعامل مباشرة في معادلة احتساب البونص:'), 'الراتب الأساسي السنوي × نسبة الاستحقاق × معامل الأداء المؤسسي × معامل الأداء الفردي = البونص الأولي')),
        explain('green', 'trend', 'كيف يؤثر المعامل على البونص؟', 'يؤدي تغيير قيمة المعامل إلى رفع أو خفض البونص الأولي لجميع الموظفين قبل تطبيق بقية المحددات والعامل المصحح للموازنة.', [['green', '1.00', 'لا يرفع ولا يخفض الاستحقاق.'], ['blue', 'أكبر من 1.00', 'يرفع قيمة البونص الأولي.'], ['amber', 'أقل من 1.00', 'يخفض قيمة البونص الأولي.'], ['red', '0.00', 'يجعل نتيجة البونص صفراً.']].map(([k, v, t]) => el('p', { class: 'line k-' + k }, el('strong', {}, v), ' — ' + t))),
        explain('amber', 'target', 'من يحدد مستوى الأداء المؤسسي؟', 'عادةً ما تتولى إدارة التخطيط الاستراتيجي تقييم مدى تحقيق الشركة لمستهدفاتها خلال فترة الاستحقاق، وتحديد موقع الشركة بشكل إجمالي من تحقيق المستهدفات.', 'وبناءً على ذلك، تقوم إدارة الموارد البشرية بتحديد معامل الأداء المؤسسي المستخدم في احتساب البونص، وفق قرار إدارة التخطيط الاستراتيجي والإدارة العليا.',
          el('p', { class: 'important' }, el('strong', {}, 'ملاحظة مهمة: '), 'تحديد ما إذا كانت الشركة قد حققت مستهدفاتها أو تجاوزتها أو اقتربت منها أو لم تحققها هو قرار مؤسسي يستند إلى نتائج الشركة المعتمدة. ولا يفترض أن تقوم إدارة الموارد البشرية بإعادة تقييم أداء الشركة من تلقاء نفسها؛ وإنما يكون دورها تحديد معامل الحوافز المناسب بناءً على النتيجة المعتمدة.'))),
        el('div', { class: 'targets' },
          explain('red', 'badge', 'ما هي المستهدفات التي تؤخذ بالاعتبار؟', 'لا يقتصر تقييم أداء الشركة على المستهدف المالي أو الربحي فقط. إذا كانت لدى الشركة خطة استراتيجية ومستهدفات مؤسسية معتمدة، فيتم النظر إلى مجمل مستوى تحقيق هذه المستهدفات.', list(['النمو المالي والربحية.', 'الحصة السوقية ومكانة الشركة في السوق.', 'الكفاءة التشغيلية وتحسين العمليات.', 'رضا العملاء وجودة الخدمات.', 'التحول الرقمي والابتكار.', 'المستهدفات الإدارية والتنظيمية الأخرى.'])),
          explain('blue', 'gear', 'المستويات الاسترشادية للمعامل', 'توفر الأداة القيم الاسترشادية التالية، ويمكن تعديلها بما يتوافق مع سياسة الحوافز المعتمدة لدى الشركة.', el('div', { class: 'guide' }, table(['مستوى الأداء المؤسسي', 'المعامل الاسترشادي'], el('tbody', {}, CORPORATE.map(([, title, value]) => el('tr', {}, el('td', {}, title), el('td', {}, value.toFixed(2))))))), 'القيم أعلاه استرشادية وليست إلزامية، ويمكن تعديل قيمة المعامل المستخدمة في الدراسة قبل اعتمادها.'))),
      el('div', { class: 'card' }, el('label', { class: 'check apply' }, el('span', {}, el('strong', {}, 'هل تريد تطبيق معامل الأداء المؤسسي في هذه الدراسة؟'), el('small', {}, 'يحدد هذا الخيار ما إذا كانت نتائج الشركة ستؤثر على احتساب البونص، أم سيتم احتساب البونص دون تطبيق هذا العامل.')), el('span', { class: 'off', 'aria-hidden': true }, 'غير مفعّل'), on, el('span', { class: 'on', 'aria-hidden': true }, 'مفعّل')),
        el('p', { class: 'strip k-blue' }, 'عند تعطيل معامل الأداء المؤسسي، لن يؤثر هذا العامل على قيمة البونص، وستتعامل الأداة معه حسابياً بمعامل محايد قدره 1.00.')), part],
      saved: 'حُفظ معامل الأداء المؤسسي.',
      save: ({ sb }) => {
        const picked = choices.querySelector(':checked'), p = { enabled: on.checked, performanceLevel: picked ? picked.value : '', factor: on.checked ? digits(factor.value) : 1 };
        checks.corporate(p); return INCData.saveCorporate(sb, study, p);
      } };
  };

  // ---------- individual factor ----------
  const INDIVIDUAL = [['IP1', 'تجاوز القيمة المستهدفة لمؤشرات الأداء', '1.20', 'استثنائي'], ['IP2', 'حقق القيمة المستهدفة لمؤشرات الأداء', '1.00', 'فوق المتوقع'], ['IP3', 'قريب من القيمة المستهدفة أو لم يحققها لأسباب خارجة عن إرادته', '0.80', 'حسب المتوقع'], ['IP4', 'لم يحقق القيمة المستهدفة وكان بعيداً عن تحقيقها', '0.00', 'دون المتوقع'], ['IP5', '', '0.00', 'غير مرضي']].map(([id, goals, factor, rating]) => ({ id, goals, factor, rating }));
  const way = (kind, when, title, text, who, example) => el('div', { class: 'way k-' + kind }, el('span', { class: 'when-pill' }, when), el('h3', {}, title), el('p', {}, text),
    el('div', { class: 'example' }, el('strong', {}, 'مثال: ' + who), example.map((t, i) => [i > 0 && el('span', { class: 'arrow', 'aria-hidden': true }, '←'), el('span', {}, t)])));
  INCPages.individual = ({ study }) => {
    const rows = study.individual.length ? study.individual.map(r => ({ ...r, factor: Number.isInteger(r.factor * 100) ? Number(r.factor).toFixed(2) : r.factor })) : copy(INDIVIDUAL);
    const nextId = () => { let n = 1; while (rows.some(r => String(r.id).trim().toUpperCase() === 'IP' + n)) n++; return 'IP' + n; };
    return { form: true, lead: 'يربط البونص بنتيجة أداء الموظف: تحقيق الأهداف أولاً، أو تقييم الأداء السنوي عند عدم توفر أهداف معتمدة.', body: [
      trio(
        explain('purple', 'user', 'ما هو معامل الأداء الفردي؟', 'قيمة رقمية تعبّر عن مستوى أداء الموظف خلال فترة الاستحقاق، وتُطبق على قيمة البونص المستحق له.'),
        explain('green', 'trend', 'كيف يؤثر المعامل على البونص؟', 'يدخل مباشرة في معادلة الاحتساب، وكلما ارتفع المعامل ارتفع البونص الأولي للموظف.'),
        explain('amber', 'target', 'لماذا نستخدمه؟', 'لا يرتبط البونص بأداء الشركة وحده، بل يعكس مساهمة كل موظف، بما يعزز العدالة ويربط المكافأة بمستوى الإنجاز.')),
      el('section', { class: 'card' }, el('h2', {}, 'كيف يُحدد معامل الأداء الفردي للموظف؟'), el('p', { class: 'hint' }, 'يُطرح سؤال واحد عن كل موظف، وجوابه يحدد الطريقة التي تُستخدم له.'),
        el('div', { class: 'question' }, el('span', { 'aria-hidden': true }, '؟'), 'هل لدى الموظف أهداف أو مؤشرات أداء معتمدة؟'),
        el('div', { class: 'fork', 'aria-hidden': true }, el('i'), el('i'), el('span', { class: 'k-green' }, 'نعم'), el('span', { class: 'k-blue' }, 'لا')),
        el('div', { class: 'ways' },
          way('green', 'لديه أهداف: الطريقة الأساسية', 'الأهداف ومؤشرات الأداء', 'يُحدد مستواه بناءً على مدى تحقيقه لأهدافه ومؤشرات أدائه.', 'سارة', ['لديها أهداف وحققتها', 'المستوى IP2', 'المعامل 1.00']),
          way('blue', 'ليس لديه أهداف: الطريقة البديلة', 'نتيجة تقييم الأداء', 'يُحدد مستواه بناءً على نتيجة تقييم أدائه السنوي.', 'علي', ['بلا أهداف وتقييمه استثنائي', 'المستوى IP1', 'المعامل 1.20'])),
        el('div', { class: 'join', 'aria-hidden': true }, el('i'), el('i')), el('div', { class: 'outcome k-blue' }, el('strong', {}, 'معامل أداء فردي واحد لكل موظف'), 'يدخل في احتساب البونص'),
        el('div', { class: 'strip k-green' }, el('strong', {}, 'يمكن استخدام الطريقتين معاً في الدراسة نفسها'), el('p', {}, 'من لديهم أهداف ومؤشرات تُطبق عليهم الطريقة الأساسية، ومن ليست لديهم تُطبق عليهم نتيجة تقييم الأداء.'))),
      panel({ kind: 'blue', icon: 'table', title: 'مستويات الأداء الفردي ومعاملاتها', hint: 'يمكن تعديل المستويات والمعاملات بما يناسب سياسة المنشأة.' }, editor(rows, [{ key: 'id', title: 'رمز المستوى' }, { key: 'goals', title: 'تحقيق الأهداف ومؤشرات الأداء', wide: true }, { key: 'rating', title: 'نتيجة تقييم الأداء' }, { key: 'factor', title: 'المعامل', num: true }], { add: 'إضافة مستوى', blank: () => ({ id: nextId(), goals: '', factor: '1.00', rating: '' }), changed() {} })),
      note('blue', 'info', 'ملاحظات مهمة', list(['استخدم نفس معرف المستوى (ID) المحدد في هذا الجدول داخل ملف بيانات الموظفين.', 'يجب أن يحمل كل موظف معرف مستوى أداء فردي واحد فقط، سواء تم تحديد نتيجته بناءً على تحقيق الأهداف ومؤشرات الأداء أو بناءً على نتيجة تقييم الأداء.', 'عند رفع ملف الموظفين لاحقاً، ستتحقق الأداة من أن المعرف المستخدم لكل موظف موجود ضمن المعرفات المعتمدة في هذا الجدول.', 'إذا كان المعرف غير موجود، سيظهر كخطأ ويجب تصحيحه قبل إتمام الاحتساب.']))],
      saved: 'حُفظت مستويات الأداء الفردي.',
      save: ({ sb }) => { checks.individual(rows); return INCData.saveIndividual(sb, study, { rows }); } };
  };

  // ---------- service and limits ----------
  INCPages.limits = ({ study }) => {
    const isBonus = study.studyType === 'Bonus', word = isBonus ? 'البونص' : 'الزيادة', s = study.limits; let v;
    if (isBonus) {
      const limit = (x, enabled, multiple, fixed) => x ? { enabled: x.enabled, fixedAmount: x.method === 'FIXED_AMOUNT', multiple: x.salaryMultiple, fixed: x.fixedAmount } : { enabled, fixedAmount: false, multiple, fixed };
      v = { service: s ? { enabled: s.service.enabled, value: s.service.minimumValue, days: s.service.minimumUnit === 'DAYS' } : { enabled: true, value: 6, days: false }, max: limit(s && s.maximumBonus, true, '4.00', 50000), min: limit(s && s.minimumBonus, false, '0.50', 10000) };
    } else {
      const d = increment.getIncrementEligibilityLimits(study), limit = (k, multiple, fixed) => ({ enabled: d[k + 'Enabled'], fixedAmount: d[k + 'Type'] === 'fixed', multiple: d[k + 'Type'] !== 'fixed' && d[k + 'Value'] !== '' ? d[k + 'Value'] : multiple, fixed: d[k + 'Type'] === 'fixed' && d[k + 'Value'] !== '' ? d[k + 'Value'] : fixed });
      v = { service: { enabled: d.serviceEnabled, value: d.serviceValue === '' ? 6 : d.serviceValue, days: d.serviceUnit === 'days' }, max: limit('max', 2, 50000), min: limit('min', 0.5, 10000) };
    }
    const service = el('input', { type: 'checkbox', checked: v.service.enabled }), months = number('service_value', v.service.value), unit = el('select', { id: 'service_unit' }, el('option', { value: 'MONTHS', selected: !v.service.days }, 'أشهر'), el('option', { value: 'DAYS', selected: v.service.days }, 'أيام'));
    const limits = {}, block = (key, title, about) => {
      const x = v[key], on = el('input', { type: 'checkbox', checked: x.enabled }), multiple = number(key + '_multiple', x.multiple), fixed = number(key + '_fixed', x.fixed);
      const kind = el('div', { class: 'choices' }, choice(key + '_kind', 'multiple', 'مضاعف الراتب الأساسي الشهري', !x.fixedAmount), choice(key + '_kind', 'fixed', 'مبلغ ثابت', x.fixedAmount)), one = el('div', { class: 'short' }, label('عدد مرات الراتب الأساسي', multiple)), two = el('div', { class: 'short' }, label('المبلغ بالريال', fixed)), part = el('div', {}, kind, one, two);
      const get = () => ({ enabled: on.checked, isFixed: kind.querySelector(':checked').value === 'fixed', multiple: digits(multiple.value), fixed: digits(fixed.value) }), sync = () => { const g = get(); part.hidden = !g.enabled; one.hidden = g.isFixed; two.hidden = !g.isFixed; };
      limits[key] = get; sync();
      return el('section', { class: 'box k-' + (key === 'max' ? 'green' : 'red'), onchange: sync }, el('h3', {}, icon(key === 'max' ? 'up' : 'down'), title), toggle(on, 'تطبيق ' + title), part, el('p', { class: 'strip k-blue' }, about));
    };
    const serviceFields = el('div', { class: 'pair short2', hidden: !v.service.enabled }, el('div', {}, label('الحد الأدنى لمدة الخدمة', months)), el('div', {}, label('الوحدة', unit)));
    // Switching the condition off only stops the exclusion: the calculation still counts days (behaviour 1 in docs/tools/annual-incentives.md)
    const serviceNote = el('p', { class: 'strip k-blue' }), syncService = () => { serviceFields.hidden = !service.checked; serviceNote.textContent = service.checked ? `من تقل خدمته عن الحد الأدنى حتى آخر يوم في الفترة لا يستحق ${word}. ومن التحق خلال الفترة تُحسب له بنسبة أيام خدمته فيها.` : `لا يُستبعد أحد بسبب قصر مدة خدمته. ومن التحق خلال الفترة تبقى ${isBonus ? 'حصته' : 'زيادته'} محسوبة بنسبة أيام خدمته فيها.`; };
    syncService();
    return { form: true, lead: `القواعد التي تؤثر في استحقاق ${word} بعد الاحتساب الأولي: مدة الخدمة، والحدان الأدنى والأعلى.`, body: [
      panel({ kind: 'blue', icon: 'clock', title: 'مدة الخدمة والأهلية', hint: `تحدد هل يستحق الموظف كامل ${word} أو جزءاً بحسب مدة خدمته الفعلية خلال فترة الاستحقاق.` },
        trio(explain('amber', 'target', 'لماذا نستخدم مدة الخدمة؟', `لضمان عدالة توزيع ${word} وربط المبلغ بمساهمة الموظف الفعلية خلال فترة الاستحقاق.`),
          explain('purple', 'clock', 'ما هو الحد الأدنى للخدمة؟', 'أقل مدة يخدمها الموظف حتى يصبح مؤهلاً للاستحقاق.'),
          explain('green', 'trend', isBonus ? 'كيف تؤثر على البونص؟' : 'كيف تؤثر على الزيادة؟', 'يُحسب المبلغ بنسبة أيام خدمة الموظف الفعلية إلى أيام فترة الاستحقاق.')),
        el('div', { class: 'cols', onchange: syncService },
          el('div', { class: 'box k-green' }, toggle(service, 'اشتراط حد أدنى لمدة الخدمة'), el('div', { class: 'strip k-blue' }, el('strong', {}, 'قاعدة الاحتساب'), el('p', {}, 'المبلغ × (أيام الخدمة داخل الفترة ÷ أيام الفترة)'))),
          el('div', { class: 'box' }, serviceFields, serviceNote))),
      panel({ kind: 'amber', icon: 'limits', title: isBonus ? 'الحد الأدنى والأعلى للبونص' : 'الحد الأدنى والأعلى للزيادة', hint: `ضوابط على قيمة ${word} بما يتوافق مع سياسة المنشأة.`, tint: true },
        trio(explain('amber', 'target', 'لماذا نستخدم الحدود؟', 'لضبط التفاوت بين الموظفين، والاتساق مع السياسة العامة والموازنة المعتمدة.'),
          explain('purple', 'limits', 'ما المقصود بالحدود؟', 'مضاعف من الراتب الأساسي أو مبلغ ثابت، يُعتمد حداً أدنى أو أعلى. ويُضرب الحدان في نسبة أيام الخدمة لمن التحق خلال الفترة.'),
          explain('green', 'scale', 'متى تُطبق؟', 'قبل العامل المصحح للموازنة، ولا يُعاد تطبيقها بعده.')),
        el('div', { class: 'cols' }, block('max', 'الحد الأعلى ' + (isBonus ? 'للبونص' : 'للزيادة'), 'إذا تجاوز المبلغ المحتسب الحد الأعلى يُخفض إليه. وإذا زاد الحد الأدنى لموظف على حده الأعلى يُطبق الأعلى.'), block('min', 'الحد الأدنى ' + (isBonus ? 'للبونص' : 'للزيادة'), 'إذا قل المبلغ المحتسب عن الحد الأدنى يُرفع إليه. ولا يُمنح لمن كانت نتيجته صفراً أو كان غير مؤهل.')))],
      saved: 'حُفظت محددات الاستحقاق والحدود.',
      save: ({ sb }) => {
        const max = limits.max(), min = limits.min(), value = digits(months.value).trim(), idle = x => Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : 0;   // values of switched-off fields must not block saving
        for (const [x, title] of [[max, 'الحد الأعلى'], [min, 'الحد الأدنى']]) if (x.enabled) checks.limitValue(x.isFixed ? x.fixed : x.multiple, x.isFixed ? 'المبلغ بالريال' : 'عدد مرات الراتب الأساسي', title);
        if (!isBonus) { const kind = x => x.isFixed ? 'fixed' : 'multiplier', amount = x => x.isFixed ? x.fixed : x.multiple; const p = { serviceEnabled: service.checked, serviceValue: value, serviceUnit: unit.value.toLowerCase(), minEnabled: min.enabled, minType: kind(min), minValue: amount(min), maxEnabled: max.enabled, maxType: kind(max), maxValue: amount(max) }; checks.incrementLimits(p); return INCData.saveLimits(sb, study, p); }
        const limit = x => ({ enabled: x.enabled, method: x.isFixed ? 'FIXED_AMOUNT' : 'SALARY_MULTIPLE', salaryMultiple: x.enabled && !x.isFixed ? x.multiple.trim() : idle(x.multiple), fixedAmount: x.enabled && x.isFixed ? x.fixed.trim() : idle(x.fixed) });
        return INCData.saveLimits(sb, study, { service: { enabled: service.checked, minimumValue: service.checked ? value : Math.round(idle(value)), minimumUnit: unit.value }, maximumBonus: limit(max), minimumBonus: limit(min) });
      } };
  };

  // ---------- review ----------
  INCPages.review = ({ study, go }) => {
    const r = bonus.getReviewFactorsData(study), { service, maximumBonus, minimumBonus } = r.eligibilityLimits, corporate = r.corporatePerformance;
    const card = (kind, name, title, page, on, ...body) => panel({ kind, icon: name, title, band: true, side: [on === undefined ? null : on ? tag('مفعّل', 'paid') : tag('غير مفعّل'), el('button', { type: 'button', class: 'alt', onclick: () => go(page), 'aria-label': 'تعديل ' + title }, 'تعديل')] }, body);
    const rows = list => el('tbody', {}, list.map(cells => el('tr', {}, cells.map(c => el('td', {}, c)))));
    const limit = x => x.enabled ? (x.method === 'SALARY_MULTIPLE' ? num(x.salaryMultiple) + ' × الراتب الأساسي الشهري' : num(x.fixedAmount) + ' ريال') : 'غير مطبق';
    const level = corporate.enabled ? (CORPORATE.find(l => l[0] === corporate.rows[0].id) || [0, corporate.rows[0].label])[1] : '', bound = (kind, name, title, x) => el('div', { class: 'box k-' + kind }, el('h3', {}, icon(name), title), el('p', { class: 'big' }, limit(x)));
    const active = 2 + [corporate.enabled, service.enabled, maximumBonus.enabled || minimumBonus.enabled].filter(Boolean).length;
    return { lead: 'راجع الإعدادات المحفوظة قبل الانتقال إلى بيانات الموظفين.', body: [
      el('div', { class: 'metrics' }, metric('عوامل الاحتساب', '5', 'العوامل المؤثرة على البونص', 'blue', 'gear'), metric('العوامل المفعّلة', num(active), 'في هذه الدراسة', 'purple', 'chart'), metric('حالة الإعدادات', 'مكتملة', 'جميع العوامل محفوظة', 'green', 'check')),
      el('div', { class: 'cols' },
        card('green', 'percent', 'نسبة الاستحقاق', 'entitlement', undefined, table(['الرمز', r.targetBonus.classificationMode === 'GRADES' ? 'الدرجات' : 'الفئة', 'النسبة'], rows(r.targetBonus.rows.map(x => [x.id, x.groupLabel.replace(/^(.+) – (.+)$/, 'من $1 إلى $2'), percent(x.entitlementRate)])))),
        card('blue', 'building', 'معامل الأداء المؤسسي', 'corporate', corporate.enabled, corporate.enabled ? el('div', { class: 'box k-blue center' }, el('p', {}, 'المستوى المعتمد للدراسة: ', el('strong', {}, level)), el('p', { class: 'big' }, num(corporate.rows[0].factor))) : el('p', {}, 'يُحسب البونص بمعامل محايد قدره 1.')),
        card('purple', 'user', 'معامل الأداء الفردي', 'individual', undefined, table(['الرمز', 'الأهداف ومؤشرات الأداء', 'التقييم', 'المعامل'], rows(r.individualPerformance.rows.map(x => [x.id, x.goalsKPIs || '—', x.performanceRating || '—', num(x.factor)])))),
        card('amber', 'clock', 'مدة الخدمة والأهلية', 'limits', service.enabled, table(['المحدد', 'القيمة'], rows([['الحد الأدنى للخدمة', service.enabled ? num(service.minimumValue) + (service.minimumUnit === 'DAYS' ? ' يوماً' : ' أشهر') : 'غير مطبق'], ['طريقة الاحتساب', 'بنسبة أيام الخدمة الفعلية']])))),
      card('red', 'limits', 'حدود البونص', 'limits', undefined, el('div', { class: 'cols' }, bound('green', 'up', 'الحد الأعلى للبونص', maximumBonus), bound('red', 'down', 'الحد الأدنى للبونص', minimumBonus))),
      note('blue', 'info', 'ملاحظة', 'لا يُستخدم الحد الأدنى لمنح بونص لموظف غير مؤهل، أو كانت نتيجة أحد معاملات الاحتساب له صفراً. وقد يؤثر العامل المصحح للموازنة على القيمة النهائية.')] };
  };
})();
