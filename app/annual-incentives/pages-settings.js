// Settings pages: entitlement, corporate factor, individual factor, limits, and the review of all of them.
(function () {
  const { el } = PSH, { num, percent, digits, tag, table, help, list, choice } = INCUI, bonus = INCCore.bonus, increment = INCCore.increment, checks = INCCore.checks;
  const LEVELS = increment.INC_EMP_PERFORMANCE, copy = v => JSON.parse(JSON.stringify(v));
  const label = (title, input) => [el('label', { for: input.id }, title), input];
  const number = (id, value, disabled) => el('input', { id, value, disabled, inputmode: 'decimal', autocomplete: 'off', class: 'num' });

  // A text field of one line that grows with its text, so a long text is read whole on a phone too
  const fit = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + t.offsetHeight - t.clientHeight + 'px'; };
  const grower = new ResizeObserver(seen => seen.forEach(({ target: t }) => { if (t.offsetWidth && t.offsetWidth !== t.fitted) { t.fitted = t.offsetWidth; fit(t); } }));
  const longText = attrs => { const t = el('textarea', { rows: 1, ...attrs, oninput: ev => { if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, ' '); fit(t); attrs.oninput(ev); }, onkeydown: ev => { if (ev.key === 'Enter') ev.preventDefault(); } }); t.value = attrs.value; grower.observe(t); return t; };

  // Editable rows. columns = [{ key, title, num, wide }]; code(row) is the code of a row.
  function editor(rows, columns, { code, add, blank, changed }) {
    const body = el('tbody');
    const edit = () => { changed(); draw(); body.dispatchEvent(new Event('change', { bubbles: true })); };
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

  INCPages.entitlement = ({ study }) => {
    const isBonus = study.studyType === 'Bonus', saved = study.entitlement, sets = copy(isBonus ? BONUS_DEFAULTS : INCREMENT_DEFAULTS); let mode = saved ? saved.classificationMode : 'grade';
    if (saved) sets[mode] = copy(saved.rows);
    const key = isBonus ? 'code' : 'categoryId', next = m => checks.nextCode(isBonus, m, [...(study.issuedIds || []), ...study.employees.map(e => e.groupCode), ...sets[m].map(r => r[key])]);
    if (isBonus && saved) sets[mode].forEach((r, i) => { r.code = r.code || checks.firstCode(true, mode, i); });
    for (const m of ['grade', 'category']) sets[m].forEach(r => { r[key] = r[key] || next(m); });
    const box = el('div'), summary = el('p', { class: 'hint', role: 'status' }), moved = el('p', { class: 'msg warn after', role: 'status', hidden: true });
    function describe() {
      const rows = sets[mode], values = rows.flatMap(r => isBonus ? [r.rate] : LEVELS.map(p => r[p.key])).filter(v => String(v).trim() !== '' && Number.isFinite(Number(v))).map(Number);
      summary.textContent = `عدد ${mode === 'grade' ? 'المجموعات' : 'الفئات'}: ${rows.length}` + (values.length ? `، والنسب من ${percent(Math.min(...values))} إلى ${percent(Math.max(...values))}.` : '.');
      const codes = new Set(rows.map(r => r[key])), lost = study.employees.filter(e => !codes.has(e.groupCode)).length; moved.hidden = !lost; moved.textContent = `عدد الموظفين الذين حُذفت مجموعتهم أو تغيّرت: ${num(lost)}. بعد الحفظ ستختار لهم مجموعة في صفحة بيانات الموظفين.`;
    }
    function draw() {
      const grade = mode === 'grade', rate = isBonus ? [{ key: 'rate', title: 'نسبة الاستحقاق %', num: true }] : LEVELS.map(p => ({ key: p.key, title: p.label + ' %', num: true }));
      const columns = isBonus ? [{ key: 'name', title: grade ? 'اسم المجموعة' : 'الفئة الوظيفية', wide: true }, ...(grade ? [{ key: 'from', title: 'من درجة', num: true }, { key: 'to', title: 'إلى درجة', num: true }] : [])] : grade ? [{ key: 'gradeFrom', title: 'من درجة', num: true }, { key: 'gradeTo', title: 'إلى درجة', num: true }] : [{ key: 'categoryName', title: 'اسم الفئة', wide: true }];
      box.replaceChildren(editor(sets[mode], [...columns, ...rate], { code: r => r[key], add: grade ? 'إضافة مجموعة' : 'إضافة فئة', changed: describe,
        blank: () => isBonus ? { code: next(mode), name: grade ? 'المجموعة ' + Number(next(mode).slice(1)) : 'فئة جديدة', from: '', to: '', rate: '' } : { categoryId: next(mode), gradeFrom: '', gradeTo: '', categoryName: '', ...Object.fromEntries(LEVELS.map(p => [p.key, '0'])) } }));
      describe();
    }
    draw();
    return { form: true, lead: isBonus ? 'النسبة المستهدفة للبونص من الراتب الأساسي السنوي، لكل مجموعة درجات أو فئة وظيفية.' : 'نسبة الزيادة بحسب مستوى تقييم الأداء الفردي والدرجة أو الفئة الوظيفية.', body: [
      isBonus ? help('ما المقصود بنسبة الاستحقاق؟', 'هي النسبة المستهدفة للبونص التي تطبق على الراتب الأساسي السنوي للموظف، وقد تختلف بحسب مستوى الوظيفة أو درجتها. ويراعى أن ترتفع النسبة عادةً كلما ارتفع المستوى الوظيفي، بما يعكس زيادة نطاق المسؤولية.', 'مثال: راتب أساسي 10,000 ريال × 12 × نسبة استحقاق \u206610%\u2069 = 12,000 ريال، قبل بقية العوامل.')
        : help('إرشادات تحديد النسب', 'ينبغي أن تتدرج نسب الزيادة تصاعدياً مع ارتفاع مستوى تقييم الأداء الفردي. الصفر مسموح، والقيم السالبة ممنوعة. النسب الظاهرة أول مرة استرشادية ويمكن تعديلها بما يناسب سياسة المنشأة.'),
      el('section', { class: 'card' }, el('h2', {}, 'طريقة تحديد الشرائح'), el('div', { class: 'choices', onchange: ev => { mode = ev.target.value; draw(); } },
        choice('mode', 'grade', 'حسب الدرجات الوظيفية', mode === 'grade', 'عندما يكون لكل موظف درجة وظيفية معتمدة.'), choice('mode', 'category', 'حسب الفئات الوظيفية', mode === 'category', 'عندما يكون التصنيف مثل مدراء ورؤساء أقسام وموظفين.'))),
      el('section', { class: 'card' }, el('h2', {}, isBonus ? 'نسب الاستحقاق' : 'مصفوفة نسب الزيادة السنوية'), summary, box, moved,
        el('p', { class: 'hint' }, 'الرمز يُنشأ تلقائياً، وبه يُربط الموظف بشريحته. ولا يتغير رمز الصف المحفوظ عند حذف صف آخر.'))],
      saved: 'حُفظت نسب الاستحقاق.',
      save: ({ sb }) => {
        const rows = sets[mode]; if (isBonus) checks.entitlement(mode, rows);
        return INCData.saveEntitlement(sb, study, { classificationMode: mode, rows: isBonus ? rows : rows.map((r, i) => ({ ...r, sortOrder: i + 1 })) });
      } };
  };

  // ---------- corporate factor ----------
  const CORPORATE = [['ABOVE_TARGET', 'أعلى من المستهدف', 1.2, 'تجاوزت الشركة مستهدفاتها بشكل واضح وفق النتائج المؤسسية المعتمدة.'], ['TARGET_ACHIEVED', 'حقق المستهدف', 1, 'حققت الشركة مستهدفاتها المعتمدة وفق الخطة والنتائج المؤسسية.'],
    ['CLOSE_TO_TARGET', 'قريب من المستهدف', 0.8, 'حققت الشركة جزءاً كبيراً من مستهدفاتها، لكنها لم تحقق المستوى المستهدف بالكامل.'], ['TARGET_NOT_ACHIEVED', 'لم يحقق المستهدف', 0, 'لم تحقق الشركة المستوى المطلوب من مستهدفاتها خلال فترة الاستحقاق.']];
  INCPages.corporate = ({ study }) => {
    const start = bonus.getCorporatePerformanceSettings(study), level = start.enabled ? start.performanceLevel : 'TARGET_ACHIEVED', on = el('input', { type: 'checkbox', checked: start.enabled, onchange: () => { part.hidden = !on.checked; off.hidden = on.checked; } });
    const factor = number('corporate_factor', Number(start.factor).toFixed(2));
    const choices = el('div', { class: 'choices', onchange: ev => { factor.value = CORPORATE.find(l => l[0] === ev.target.value)[2].toFixed(2); } }, CORPORATE.map(([key, title, value, hint]) => choice('level', key, `${title} (${value.toFixed(2)})`, key === level, hint)));
    const part = el('section', { class: 'card', hidden: !start.enabled }, el('h2', {}, 'نتيجة الأداء المؤسسي'), choices, el('div', { class: 'short' }, label('المعامل المستخدم في الدراسة', factor)), el('p', { class: 'hint' }, 'يُعبأ بالقيمة الاسترشادية للمستوى المختار، ويمكن تعديله. ويطبق بالقيمة نفسها على جميع الموظفين.'));
    const off = el('p', { class: 'msg info', hidden: start.enabled }, 'عند تعطيل المعامل لا يؤثر أداء الشركة على البونص، ويُحسب بمعامل محايد قدره 1.');
    return { form: true, lead: 'يربط البونص بمستوى تحقيق الشركة لأهدافها خلال فترة الاستحقاق.', body: [
      help('من يحدد مستوى الأداء المؤسسي؟', 'تحديد ما إذا كانت الشركة قد حققت مستهدفاتها هو قرار مؤسسي يستند إلى النتائج المعتمدة من إدارة التخطيط الاستراتيجي والإدارة العليا. ودور الموارد البشرية تحديد المعامل المناسب بناءً على النتيجة المعتمدة، لا إعادة تقييم أداء الشركة.', 'لا يقتصر التقييم على المستهدف المالي، بل يشمل ما اعتمدته الخطة الاستراتيجية مثل:', list(['النمو المالي والربحية.', 'الحصة السوقية ومكانة الشركة في السوق.', 'الكفاءة التشغيلية وتحسين العمليات.', 'رضا العملاء وجودة الخدمات.', 'التحول الرقمي والابتكار.'])),
      help('كيف يؤثر المعامل على البونص؟', 'المعامل 1 لا يرفع الاستحقاق ولا يخفضه. الأكبر من 1 يرفع البونص الأولي، والأقل يخفضه، والصفر يجعل البونص صفراً لجميع الموظفين.'),
      el('label', { class: 'card check' }, on, 'تطبيق معامل الأداء المؤسسي في هذه الدراسة'), off, part],
      saved: 'حُفظ معامل الأداء المؤسسي.',
      save: ({ sb }) => {
        const picked = choices.querySelector(':checked'), p = { enabled: on.checked, performanceLevel: picked ? picked.value : '', factor: on.checked ? digits(factor.value) : 1 };
        checks.corporate(p); return INCData.saveCorporate(sb, study, p);
      } };
  };

  // ---------- individual factor ----------
  const INDIVIDUAL = [['IP1', 'تجاوز القيمة المستهدفة لمؤشرات الأداء', '1.20', 'استثنائي'], ['IP2', 'حقق القيمة المستهدفة لمؤشرات الأداء', '1.00', 'فوق المتوقع'], ['IP3', 'قريب من القيمة المستهدفة أو لم يحققها لأسباب خارجة عن إرادته', '0.80', 'حسب المتوقع'], ['IP4', 'لم يحقق القيمة المستهدفة وكان بعيداً عن تحقيقها', '0.00', 'دون المتوقع'], ['IP5', '', '0.00', 'غير مرضي']].map(([id, goals, factor, rating]) => ({ id, goals, factor, rating }));
  INCPages.individual = ({ study }) => {
    const rows = study.individual.length ? study.individual.map(r => ({ ...r, factor: Number.isInteger(r.factor * 100) ? Number(r.factor).toFixed(2) : r.factor })) : copy(INDIVIDUAL);
    const nextId = () => { let n = 1; while (rows.some(r => String(r.id).trim().toUpperCase() === 'IP' + n)) n++; return 'IP' + n; };
    return { form: true, lead: 'يربط البونص بنتيجة أداء الموظف: تحقيق الأهداف أولاً، أو تقييم الأداء السنوي عند عدم توفر أهداف معتمدة.', body: [
      help('كيف يُحدد معامل الأداء الفردي للموظف؟', 'إذا كان لدى الموظف أهداف أو مؤشرات أداء معتمدة، يُحدد مستواه بناءً على مدى تحقيقها. وإذا لم تتوفر، يُعتمد على نتيجة تقييم الأداء السنوي. وفي الحالتين يحمل كل موظف رمز مستوى واحداً فقط.', 'لا يرتبط البونص بأداء الشركة وحده، بل يعكس مساهمة كل موظف، بما يعزز العدالة ويربط المكافأة بمستوى الإنجاز.'),
      el('section', { class: 'card' }, el('h2', {}, 'مستويات الأداء الفردي ومعاملاتها'), editor(rows, [{ key: 'id', title: 'رمز المستوى' }, { key: 'goals', title: 'تحقيق الأهداف ومؤشرات الأداء', wide: true }, { key: 'rating', title: 'نتيجة تقييم الأداء' }, { key: 'factor', title: 'المعامل', num: true }], { add: 'إضافة مستوى', blank: () => ({ id: nextId(), goals: '', factor: '1.00', rating: '' }), changed() {} }), el('p', { class: 'hint' }, 'يُستخدم رمز المستوى نفسه في بيانات الموظفين.'))],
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
    const limits = {}, block = (key, title, explain) => {
      const x = v[key], on = el('input', { type: 'checkbox', checked: x.enabled }), multiple = number(key + '_multiple', x.multiple), fixed = number(key + '_fixed', x.fixed);
      const kind = el('div', { class: 'choices' }, choice(key + '_kind', 'multiple', 'مضاعف الراتب الأساسي الشهري', !x.fixedAmount), choice(key + '_kind', 'fixed', 'مبلغ ثابت', x.fixedAmount)), one = el('div', { class: 'short' }, label('عدد مرات الراتب الأساسي', multiple)), two = el('div', { class: 'short' }, label('المبلغ بالريال', fixed)), part = el('div', {}, kind, one, two);
      const get = () => ({ enabled: on.checked, isFixed: kind.querySelector(':checked').value === 'fixed', multiple: digits(multiple.value), fixed: digits(fixed.value) }), sync = () => { const g = get(); part.hidden = !g.enabled; one.hidden = g.isFixed; two.hidden = !g.isFixed; };
      limits[key] = get; sync();
      return el('section', { class: 'card', onchange: sync }, el('h2', {}, title), el('label', { class: 'check' }, on, 'تطبيق ' + title), part, el('p', { class: 'hint' }, explain));
    };
    const serviceFields = el('div', { class: 'pair short2', hidden: !v.service.enabled }, el('div', {}, label('الحد الأدنى لمدة الخدمة', months)), el('div', {}, label('الوحدة', unit)));
    // Switching the condition off only stops the exclusion: the calculation still counts days (behaviour 1 in docs/tools/annual-incentives.md)
    const serviceNote = el('p', { class: 'hint' }), syncService = () => { serviceFields.hidden = !service.checked; serviceNote.textContent = service.checked ? `من تقل خدمته عن الحد الأدنى حتى آخر يوم في الفترة لا يستحق ${word}. ومن التحق خلال الفترة تُحسب له بنسبة أيام خدمته فيها.` : `لا يُستبعد أحد بسبب قصر مدة خدمته. ومن التحق خلال الفترة تبقى ${isBonus ? 'حصته' : 'زيادته'} محسوبة بنسبة أيام خدمته فيها.`; };
    syncService();
    return { form: true, lead: `القواعد التي تؤثر في استحقاق ${word} بعد الاحتساب الأولي: مدة الخدمة، والحدان الأدنى والأعلى.`, body: [
      el('section', { class: 'card', onchange: syncService }, el('h2', {}, 'مدة الخدمة والأهلية'), el('label', { class: 'check' }, service, 'اشتراط حد أدنى لمدة الخدمة'), serviceFields, serviceNote, el('p', { class: 'hint' }, 'قاعدة الاحتساب: المبلغ × (أيام الخدمة داخل الفترة ÷ أيام الفترة).')),
      el('div', { class: 'cols' }, block('max', 'الحد الأعلى ' + (isBonus ? 'للبونص' : 'للزيادة'), 'إذا تجاوز المبلغ المحتسب الحد الأعلى يُخفض إليه. وإذا زاد الحد الأدنى لموظف على حده الأعلى يُطبق الأعلى.'), block('min', 'الحد الأدنى ' + (isBonus ? 'للبونص' : 'للزيادة'), 'إذا قل المبلغ المحتسب عن الحد الأدنى يُرفع إليه. ولا يُمنح لمن كانت نتيجته صفراً أو كان غير مؤهل.')),
      el('p', { class: 'msg info' }, 'يُطبق الحدان قبل العامل المصحح للموازنة، ولا يُعاد تطبيقهما بعده. ويُضرب الحدان في نسبة أيام الخدمة لمن التحق خلال الفترة.')],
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
    const card = (title, page, on, ...body) => el('section', { class: 'card' }, el('div', { class: 'head' }, el('h2', {}, title), el('span', { class: 'row' }, on === undefined ? null : on ? tag('مفعّل', 'paid') : tag('غير مفعّل'), el('button', { type: 'button', class: 'alt', onclick: () => go(page) }, 'تعديل ' + title))), body);
    const rows = list => el('tbody', {}, list.map(cells => el('tr', {}, cells.map(c => el('td', {}, c)))));
    const limit = x => x.enabled ? (x.method === 'SALARY_MULTIPLE' ? num(x.salaryMultiple) + ' × الراتب الأساسي الشهري' : num(x.fixedAmount) + ' ريال') : 'غير مطبق';
    return { lead: 'راجع الإعدادات المحفوظة قبل الانتقال إلى بيانات الموظفين.', body: [el('div', { class: 'cols' },
      card('نسبة الاستحقاق', 'entitlement', undefined, table(['الرمز', r.targetBonus.classificationMode === 'GRADES' ? 'الدرجات' : 'الفئة', 'النسبة'], rows(r.targetBonus.rows.map(x => [x.id, x.groupLabel.replace(/^(.+) – (.+)$/, 'من $1 إلى $2'), percent(x.entitlementRate)])))),
      card('معامل الأداء الفردي', 'individual', undefined, table(['الرمز', 'الأهداف ومؤشرات الأداء', 'التقييم', 'المعامل'], rows(r.individualPerformance.rows.map(x => [x.id, x.goalsKPIs || '—', x.performanceRating || '—', num(x.factor)])))),
      card('معامل الأداء المؤسسي', 'corporate', corporate.enabled, el('p', {}, corporate.enabled ? `المستوى المعتمد: ${(CORPORATE.find(l => l[0] === corporate.rows[0].id) || [0, corporate.rows[0].label])[1]}، والمعامل ${num(corporate.rows[0].factor)}.` : 'يُحسب البونص بمعامل محايد قدره 1.')),
      card('المحددات والحدود', 'limits', undefined, table(['المحدد', 'القيمة'], rows([['الحد الأدنى لمدة الخدمة', service.enabled ? num(service.minimumValue) + (service.minimumUnit === 'DAYS' ? ' يوماً' : ' أشهر') : 'غير مطبق'], ['الحد الأعلى للبونص', limit(maximumBonus)], ['الحد الأدنى للبونص', limit(minimumBonus)]])))),
      el('p', { class: 'msg info' }, 'لا يُستخدم الحد الأدنى لمنح بونص لموظف غير مؤهل، أو كانت نتيجة أحد معاملات الاحتساب له صفراً. وقد يؤثر العامل المصحح للموازنة على القيمة النهائية.')] };
  };
})();
