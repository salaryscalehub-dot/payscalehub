// Employees, budget and final report pages.
(function () {
  const { el, date, busy, message } = PSH, { num, percent, people, digits, tag, icon, metric, note: remark, equation, choice, paged, ask, period, TYPES } = INCUI, checks = INCCore.checks;
  const finder = (placeholder, onsearch) => el('input', { type: 'search', placeholder, 'aria-label': placeholder, 'data-view': true, autocomplete: 'off', oninput: onsearch });
  const matches = q => { const s = digits(q).trim().toLowerCase(); return e => !s || String(e.employeeId).toLowerCase().includes(s) || String(e.employeeName).toLowerCase().includes(s); };
  const words = study => study.studyType === 'Bonus' ? { many: 'الحوافز', one: 'البونص', before: 'bonusBefore', after: 'bonusAfter', unit: ' ريال' } : { many: 'الزيادات', one: 'الزيادة', before: 'incrementBefore', after: 'incrementAfter', unit: ' ريال شهرياً' };

  // Entitled or not and, for an entitled employee who gets nothing, why
  const entitled = (e, amount, why) => el('td', {}, e.eligible ? tag('مؤهل', 'paid') : tag('غير مؤهل', 'trial'), e.eligible && amount === 0 && el('small', { class: 'why' }, why(e.employeeId)));

  // ---------- employees ----------
  INCPages.employees = ({ sb, study, canEdit, touch, say, clear }) => {
    const isBonus = study.studyType === 'Bonus', key = checks.performanceKey(study), ref = checks.reference(study), rows = study.employees.map(e => ({ ...e })), info = new Map(); let onlyBad = false;
    const search = finder('بحث بالاسم أو الرقم الوظيفي', () => show()), bad = el('button', { type: 'button', class: 'alt', 'aria-pressed': 'false', onclick: () => { onlyBad = !onlyBad; show(); } }), counts = el('p', { class: 'counts' }), reason = el('p', { class: 'reason', id: 'reason', role: 'status' });
    const select = (r, field, options) => { const known = options.some(o => o.code === r[field]); return el('select', { 'data-field': field, disabled: !canEdit }, el('option', { value: '', selected: !r[field] }, 'اختر'), r[field] && !known && el('option', { value: r[field], selected: true }, r[field] + (/محذوفة/.test(r[field]) ? '' : ' (غير معتمد)')), options.map(o => el('option', { value: o.code, selected: o.code === r[field] }, isBonus || field === 'groupCode' ? `${o.code}، ${o.label}` : o.label))); };
    const input = (r, field, attrs) => el('input', { 'data-field': field, value: r[field] == null ? '' : r[field], disabled: !canEdit, autocomplete: 'off', ...attrs });
    const head = ['الرقم الوظيفي', 'اسم الموظف', 'الدرجة / الفئة', 'الراتب الأساسي', 'تاريخ الالتحاق', 'مستوى الأداء', 'النسبة', ...(isBonus ? ['المعامل الفردي'] : []), 'الأهلية', ...(canEdit ? ['الإجراء'] : [])];
    const shown = [];   // [row, tr] pairs on the page, refreshed without rebuilding the inputs

    function mark(r, tr) {
      const x = info.get(r), cells = tr.querySelectorAll('[data-out]');
      tr.querySelectorAll('[data-field]').forEach(f => { const e = x.errors[f.dataset.field]; f.setAttribute('aria-invalid', String(!!e)); f.title = e || ''; e ? f.setAttribute('aria-describedby', 'reason') : f.removeAttribute('aria-describedby'); });
      const values = { rate: percent(x.rate), factor: num(x.factor), eligible: x.eligible === null ? '—' : x.eligible ? tag(`مؤهل ${percent(x.fraction * 100, 0)}`, 'paid') : tag('غير مؤهل', 'trial') };
      cells.forEach(c => c.replaceChildren(values[c.dataset.out]));
    }
    // The table stays compact: a wrong cell is red, and its reason shows in one line above when it is selected.
    let wrongNow = 0;
    function explain(f) { const e = f && f.title && f.getAttribute('aria-invalid') === 'true' && f.title; reason.hidden = !wrongNow; reason.textContent = e || 'الخلايا الحمراء تحتاج إلى إكمال أو تصحيح. اضغط على الخلية لمعرفة السبب.'; }
    function row(r) {
      const tr = el('tr', { oninput: ev => { const f = ev.target.dataset.field; if (f) r[f] = f === 'basicSalary' ? digits(ev.target.value) : ev.target.value; }, onchange: ev => { check(); shown.forEach(([a, b]) => mark(a, b)); explain(ev.target); }, onfocusin: ev => explain(ev.target) },
        el('td', {}, input(r, 'employeeId', { 'aria-label': 'الرقم الوظيفي' })), el('td', { class: 'wide' }, input(r, 'employeeName', { 'aria-label': 'اسم الموظف' })), el('td', {}, select(r, 'groupCode', ref.groups)), el('td', {}, input(r, 'basicSalary', { inputmode: 'decimal', class: 'num', 'aria-label': 'الراتب الأساسي' })),
        el('td', {}, input(r, 'joiningDate', { type: 'date', 'aria-label': 'تاريخ الالتحاق' })), el('td', {}, select(r, key, ref.levels)), el('td', { 'data-out': 'rate', class: 'num' }), isBonus && el('td', { 'data-out': 'factor', class: 'num' }), el('td', { 'data-out': 'eligible' }),
        canEdit && el('td', {}, el('button', { type: 'button', class: 'link danger', 'aria-label': 'حذف ' + (r.employeeName || 'الصف'), onclick: () => remove(r) }, 'حذف')));
      shown.push([r, tr]); mark(r, tr); return tr;
    }
    const grid = paged(head, row, () => rows.length ? 'لا يوجد موظفون مطابقون.' : 'لا يوجد موظفون بعد.');
    function check() {
      const result = checks.employees(study, ref, rows); rows.forEach((r, i) => info.set(r, result[i]));
      const wrong = result.filter(x => Object.keys(x.errors).length).length;
      counts.replaceChildren(...[['إجمالي الموظفين', rows.length], ['سجلات سليمة', rows.length - wrong], ['سجلات تحتاج تصحيحاً', wrong]].map(([t, n], i) => el('span', { class: 'k-' + (i === 0 ? 'blue' : i === 1 ? 'green' : n ? 'red' : 'plain') }, t + ': ', el('strong', {}, num(n))))); wrongNow = wrong; explain();
      bad.textContent = onlyBad ? 'عرض كل السجلات' : 'عرض السجلات المخالفة فقط'; bad.setAttribute('aria-pressed', String(onlyBad)); bad.hidden = !wrong && !onlyBad;
      return wrong;
    }
    function show(keep) { if (!check() && onlyBad) { onlyBad = false; check(); } shown.length = 0; const found = matches(search.value); grid.set(rows.filter(r => found(r) && (!onlyBad || Object.keys(info.get(r).errors).length)), keep); }
    async function remove(r) {
      const id = String(r.employeeId || '').trim(), name = String(r.employeeName || '').trim(), twin = id && rows.some(x => x !== r && String(x.employeeId || '').trim() === id);
      const who = name ? `الموظف «${name}»${id && ` (رقمه ${id})`}` : id ? `السجل الذي رقمه «${id}» ولا اسم فيه` : 'السجل الجديد الذي لا رقم فيه ولا اسم';
      if (await ask('حذف موظف', `سيُحذف ${who} من هذه الدراسة عند حفظ الصفحة.${twin ? ' ويبقى السجل الآخر الذي يحمل الرقم نفسه.' : ''}`, 'حذف الموظف', 'إبقاء الموظف')) { rows.splice(rows.indexOf(r), 1); touch(); show(true); } }
    function add() { rows.unshift({ employeeId: '', employeeName: '', groupCode: '', basicSalary: '', joiningDate: '', [key]: '' }); search.value = ''; onlyBad = false; touch(); show(); shown[0][1].querySelector('input').focus(); }

    // new rows from a pasted table or a file; saved only with the page
    function take(result, source) {
      if (result.rows.length > 10000) throw new Error('الحد الأقصى هو 10,000 موظف لكل دراسة.');
      rows.splice(0, rows.length, ...result.rows); search.value = ''; onlyBad = false; touch(); show(); const wrong = check();
      say([`${source}: أضيف ${num(result.added)} وحُدّث ${num(result.updated)}.`, result.absent && `بقي ${num(result.absent)} من موظفي الدراسة ليسوا في القائمة، واحذفهم إن لزم.`, wrong && `سجلات تحتاج إلى إكمال: ${num(wrong)}.`, 'لم تُحفظ الصفحة بعد.'].filter(Boolean).join(' '), 'info');
    }
    let file = null;   // a checked file that was not accepted yet
    const slot = el('div'), closeUpload = () => { file = null; slot.replaceChildren(); opener.hidden = false; }, opener = el('button', { type: 'button', onclick: () => { openUpload(); slot.scrollIntoView({ block: 'nearest' }); } }, 'رفع ملف موظفين');
    function openUpload() {
      opener.hidden = true;
      slot.replaceChildren(INCUI.upload({ sb, study, rows: () => rows, close: closeUpload, clear, waiting: f => { file = f; }, accept }));
    }
    function accept(list, name) {
        rows.splice(0, rows.length, ...list); search.value = ''; onlyBad = false; closeUpload(); touch(); const wrong = check(); onlyBad = wrong > 0; show(); scrollTo(0, 0);
        say([`انتقل إلى الجدول ${people(list.length)} من الملف «${name}».`, wrong && `يحتاج ${num(wrong)} منهم إلى تصحيح، ويظهرون الآن وحدهم.`, 'لم تُحفظ الصفحة بعد: اضغط زر الحفظ في أسفلها.'].filter(Boolean).join(' '), 'info');
    }
    if (canEdit && !rows.length) openUpload();
    function pasteBox() {
      const area = el('textarea', { id: 'paste', rows: 8, dir: 'rtl', autocomplete: 'off', spellcheck: false }), wrong = el('div', { role: 'alert' });
      const copy = async ev => { const b = ev.currentTarget; try { await navigator.clipboard.writeText(INCCore.people.toCopy(study, rows)); b.textContent = 'نُسخ الجدول'; } catch (e) { wrong.replaceChildren(el('p', { class: 'msg err' }, 'تعذر النسخ. اسمح للمتصفح باستعمال الحافظة ثم حاول مرة أخرى.')); } };
      const box = el('dialog', { class: 'wide', 'aria-labelledby': 'paste_title', onclose: () => box.remove() }, el('h2', { id: 'paste_title' }, 'إدخال جماعي من إكسل'),
        el('ol', {}, ['انسخ الجدول والصقه في ملف إكسل.', 'أكمل الناقص فيه، مثل تاريخ الالتحاق ومستوى الأداء.', 'انسخ الجدول من إكسل مع صف العناوين، والصقه هنا.'].map(t => el('li', {}, t))),
        el('p', { class: 'hint' }, 'الخانة الفارغة لا تمسح القيمة الموجودة. ومستويات الأداء المعتمدة: ' + ref.levels.map(l => isBonus ? `${l.code} (${l.label})` : l.label).join('، ') + '.'),
        el('button', { type: 'button', class: 'alt', onclick: copy }, 'نسخ الجدول'), el('label', { for: 'paste' }, 'البيانات المنسوخة من إكسل'), area, wrong,
        el('div', { class: 'row' }, el('button', { type: 'button', onclick: () => { try { take(INCCore.people.fromPaste(study, rows, area.value), 'البيانات الملصقة'); box.close(); } catch (e) { wrong.replaceChildren(el('p', { class: 'msg err' }, message(e))); } } }, 'إضافة إلى الجدول'), el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء')));
      document.body.append(box); box.showModal();
    }
    show();
    return { lead: 'موظفو هذه الدراسة ودرجاتهم ورواتبهم ومستويات أدائهم. ارفعهم من ملف، أو أدخلهم في الجدول.', body: [study.unmatched > 0 && el('p', { class: 'msg warn' }, `تغيّرت الإعدادات، ويحتاج ${people(study.unmatched)} إلى مجموعة أو مستوى أداء معتمد.`), slot,
      el('section', { class: 'card flush people' }, el('div', { class: 'bar' }, search, bad, canEdit && opener, canEdit && el('button', { type: 'button', class: 'go', onclick: add }, 'إضافة موظف'), canEdit && el('button', { type: 'button', class: 'alt', onclick: pasteBox }, 'إدخال جماعي من إكسل')), counts, reason, grid.node)],
      invalid: () => rows.length > 0 && check() > 0, saved: 'حُفظت بيانات الموظفين.', full: true,
      pending: () => file && { ...file, now: rows.length, accept: () => accept(file.rows, file.name), drop: closeUpload },
      save: ({ sb }) => { const wrong = check(); if (wrong) { onlyBad = true; search.value = ''; show(); throw new Error(`صحح السجلات المخالفة قبل الحفظ، وعددها ${num(wrong)}. تظهر الآن في الجدول وحدها.`); } return INCData.saveEmployees(sb, study, rows); } };
  };

  // ---------- budget ----------
  INCPages.budget = ({ study, canEdit }) => {
    const isBonus = study.studyType === 'Bonus', w = words(study), core = isBonus ? INCCore.bonus : INCCore.increment, calc = isBonus ? core.budgetCalculateStudy_(study) : core.incBudgetCalculate_(study), saved = study.budget, crossed = checks.crossedLimits(study, calc.employees);
    const amount = el('input', { id: 'budget_amount', inputmode: 'decimal', class: 'num', autocomplete: 'off', disabled: !canEdit, value: saved && saved.amount != null ? saved.amount : '' }), field = el('div', { class: 'short' }, el('label', { for: 'budget_amount' }, 'قيمة الموازنة بالريال' + (isBonus ? '' : ' (شهرياً)')), amount);
    const mode = el('div', { class: 'choices' }, choice('budget', 'ALLOCATED', `توجد موازنة مخصصة ${isBonus ? 'للحوافز' : 'للزيادات'}`, saved && saved.mode === 'ALLOCATED'), choice('budget', 'NONE', 'لا توجد موازنة مخصصة', saved && saved.mode === 'NONE')); if (!canEdit) mode.querySelectorAll('input').forEach(i => { i.disabled = true; });
    const payload = () => { const m = mode.querySelector(':checked'); return { budgetMode: m ? m.value : '', budgetAmount: m && m.value === 'ALLOCATED' ? digits(amount.value).trim() : null }; };
    const totals = el('div', { class: 'metrics' }), note = el('p', { class: 'hint', role: 'status' }), filter = el('select', { 'data-view': true, 'aria-label': 'عرض', onchange: () => show() }, el('option', { value: '' }, 'جميع الموظفين'), el('option', { value: 'yes' }, 'المؤهلون فقط')), search = finder('بحث بالاسم أو الرقم الوظيفي', () => show()); let factor, why = () => '';
    const grid = paged(['الرقم الوظيفي', 'اسم الموظف', 'الراتب الأساسي', 'الأهلية', `${w.one} قبل العامل المصحح`, `${w.one} بعد العامل المصحح`], e => el('tr', {}, el('td', {}, e.employeeId), el('td', {}, e.employeeName), el('td', { class: 'num' }, num(e.basicSalary)), entitled(e, factor === undefined || factor === null ? e[w.before] : e[w.before] * factor, why), el('td', { class: 'num' }, num(e[w.before])), el('td', { class: 'num' }, factor === undefined ? '—' : num(e[w.before] * (factor === null ? 1 : factor)))), 'لا توجد بيانات مطابقة.');
    function show(keep) { const found = matches(search.value); grid.set(calc.employees.filter(e => found(e) && (!filter.value || e.eligible)), keep); }
    function preview() {
      const p = payload(); field.hidden = p.budgetMode !== 'ALLOCATED'; let b = null, text;
      try { const r = core.prepareBudget(study, p); b = isBonus ? r.budget : r; text = b.mode === 'NONE' ? `لا توجد موازنة مخصصة؛ تبقى ${w.many} دون تصحيح.` : b.correctionFactor < 1 ? `الموازنة أقل من الإجمالي، فتُخفض ${w.many} لتتوافق معها.` : b.correctionFactor > 1 ? `الموازنة أكبر من الإجمالي، فترتفع ${w.many} لتوزيع كامل الموازنة، وقد تتجاوز الحد الأعلى.` : `الموازنة تساوي الإجمالي، فلا تتغير ${w.many}.`; } catch (e) { text = message(e); }
      factor = b ? b.correctionFactor : undefined; why = checks.zeroReasons(study, b); note.textContent = text;
      totals.replaceChildren(metric('الموظفون المؤهلون', `${num(calc.eligibleEmployees)} من ${num(calc.totalEmployees)}`, null, 'green', 'users'), metric(`إجمالي ${w.many} قبل العامل المصحح`, num(calc.totalBefore) + w.unit, null, 'amber', 'money'), metric('العامل المصحح', !b ? '—' : b.correctionFactor === null ? 'لا يُطبق' : num(b.correctionFactor, 6), null, 'purple', 'scale'), metric(`إجمالي ${w.many} بعد العامل المصحح`, b ? num(b.totalAfter) + w.unit : '—', null, 'blue', 'wallet'));
      show(true);
    }
    preview();
    return { lead: `مقارنة إجمالي ${w.many} بالموازنة، واحتساب العامل المصحح تلقائياً.`, body: [study.stale && el('p', { class: 'msg warn' }, 'تغيّرت الإعدادات أو بيانات الموظفين بعد آخر حفظ للموازنة. احفظ الموازنة من جديد لتحديث التقرير.'), crossed > 0 && el('p', { class: 'msg warn' }, `الحد الأدنى أكبر من الحد الأعلى لعدد من الموظفين: ${num(crossed)}. طُبق عليهم الحد الأعلى.`), totals,
      el('div', { class: 'cols' }, el('div', { class: 'card choose k-green', oninput: preview }, el('h2', {}, icon('wallet'), 'الموازنة المخصصة'), mode, field, note),
        el('div', { class: 'card' }, el('h2', {}, 'كيف يُحسب العامل المصحح؟'), equation({ t: 'العامل المصحح', k: 'blue' }, '=', { t: 'الموازنة', k: 'plain' }, '÷', { t: 'الإجمالي قبل التصحيح', k: 'plain' }),
          el('ul', {}, [['أقل من 1', 'تُخفض المبالغ لتتوافق مع الموازنة.'], ['يساوي 1', 'لا تتغير المبالغ.'], ['أكبر من 1', 'ترتفع المبالغ لتوزيع كامل الموازنة.'], ['دون موازنة', 'لا يُطبق عامل تصحيح.']].map(([t, x]) => el('li', {}, el('strong', {}, t), ': ' + x))))),
      remark('blue', 'alert', null, 'يُطبق الحد الأدنى والأعلى قبل العامل المصحح ولا يُعاد تطبيقهما بعده، فقد ينزل المبلغ النهائي عن الحد الأدنى المعتمد.'),
      el('section', { class: 'card flush' }, el('div', { class: 'bar' }, el('h2', {}, icon('users'), `تفاصيل ${w.many} للموظفين`), search, filter), grid.node)], saved: 'حُفظت الموازنة ونتائج الاحتساب.', full: true,
      invalid: () => study.stale, save: ({ sb }) => INCData.saveBudget(sb, study, payload()) };
  };

  // ---------- final report ----------
  async function exportFile(study, data, org) {
    const isBonus = study.studyType === 'Bonus', core = isBonus ? INCCore.bonus : INCCore.increment, X = await INCUI.script('xlsx.mini.min.js', 'XLSX'), sheets = core.finalReportSheets(data, isBonus ? undefined : core.getIncrementEligibilityLimits(study));
    const why = checks.zeroReasons(study, study.budget), after = words(study).after;   // two columns the original file does not have
    const details = sheets.details.map((r, i) => { const e = data.employees[i - 1]; return [...r, ...(isBonus ? [] : [e ? checks.newSalary(e) : 'الراتب الأساسي الجديد']), !e ? 'سبب المبلغ الصفري' : e.eligible && e[after] === 0 ? why(e.employeeId) : '']; });
    const summary = [[sheets.summary[0][0], ''], ['اسم المنشأة', org.name], ...sheets.summary.slice(1).map(([k, v]) => [k, v === 'Increment' ? 'زيادة سنوية' : v])];
    const book = X.utils.book_new(), add = (name, rows, widths, format) => { const s = X.utils.aoa_to_sheet(rows); s['!cols'] = widths.map(wch => ({ wch })); for (const at in s) if (at[0] !== '!' && s[at].t === 'n') s[at].z = format(rows[0][X.utils.decode_cell(at).c], rows[X.utils.decode_cell(at).r][0]); X.utils.book_append_sheet(book, s, name); };
    const shape = title => /عدد|الموظفين المؤهلين/.test(title) ? '#,##0' : /معامل|العامل المصحح|عامل الأهلية|نسبة/.test(title) ? '0.00####' : '#,##0.00';
    add('ملخص الدراسة', summary, [34, 60], (_, title) => shape(title)); add('تفاصيل الموظفين', details, details[0].map((h, i) => i === 1 ? 30 : Math.max(14, h.length + 2)), title => shape(title));
    book.Workbook = { Views: [{ RTL: true }] }; X.writeFile(book, `تقرير ${study.studyName}`.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 100) + '.xlsx');
  }

  INCPages.report = ({ study, org, say }) => {
    const isBonus = study.studyType === 'Bonus', w = words(study), data = isBonus ? INCCore.bonus.getFinalReportData(study) : INCCore.increment.getIncrementFinalReportData(study);
    const before = isBonus ? data.budget.totalBefore : data.totalBefore, after = isBonus ? data.budget.totalAfter : data.totalAfter, factor = isBonus ? data.budget.correctionFactor : study.budget.mode === 'NONE' ? null : data.correctionFactor, salaries = data.employees.reduce((s, e) => s + e.basicSalary, 0);
    const search = finder('بحث بالاسم أو الرقم الوظيفي', () => show()), show = () => grid.set(data.employees.filter(matches(search.value)));
    const why = checks.zeroReasons(study, study.budget), cell = v => el('td', { class: 'num' }, v), optional = v => v == null ? '—' : num(v);
    const grid = paged(['الرقم الوظيفي', 'اسم الموظف', 'الدرجة / الفئة', 'الراتب الأساسي الشهري', 'نسبة الاستحقاق', ...(isBonus ? ['المعامل الفردي'] : []), 'الأهلية', ...(isBonus ? [] : ['الحد الأدنى الفعلي', 'الحد الأعلى الفعلي']), `${w.one} قبل التصحيح`, `${w.one} بعد التصحيح`, ...(isBonus ? [] : ['الراتب الأساسي الجديد'])],
      e => el('tr', {}, el('td', {}, e.employeeId), el('td', {}, e.employeeName), el('td', {}, e.groupCode), cell(num(e.basicSalary)), cell(percent(e.entitlementRate)), isBonus && cell(num(e.individualFactor)), entitled(e, e[w.after], why), !isBonus && [cell(optional(e.effectiveMin)), cell(optional(e.effectiveMax))], cell(num(e[w.before])), el('td', { class: 'num final' }, num(e[w.after])), !isBonus && el('td', { class: 'num final' }, num(checks.newSalary(e)))), 'لا توجد نتائج مطابقة.');
    show();
    const all = () => { grid.set(data.employees); grid.everything(); }, back = () => show();   // printing shows every employee
    addEventListener('beforeprint', all); addEventListener('afterprint', back);
    const download = async () => { say(''); try { await busy('جارٍ تجهيز ملف التقرير', () => exportFile(study, data, org)); say('تم تجهيز ملف التقرير وتنزيله.', 'ok'); } catch (e) { say(message(e)); } };
    return { lead: 'النتائج النهائية بعد تطبيق جميع عوامل الاحتساب والموازنة المحفوظة.', close() { removeEventListener('beforeprint', all); removeEventListener('afterprint', back); },
      actions: [el('button', { type: 'button', class: 'xlsx', onclick: download }, icon('download'), 'تنزيل ملف التقرير المفصل'), el('button', { type: 'button', class: 'pdf', onclick: () => window.print() }, icon('print'), 'طباعة التقرير')],
      body: [el('p', { class: 'print-only' }, `${org.name} · ${study.studyName} · ${TYPES[study.studyType]} · ${period(study.periodMode, study.periodStart, study.periodEnd)} · تاريخ الطباعة ${date(Date.now())}`),
        el('section', { class: 'card facts no-print' }, el('h2', {}, icon('doc'), 'معلومات الدراسة'), el('dl', {}, [['اسم الدراسة', study.studyName], ['نوع الحافز', tag(TYPES[study.studyType], isBonus ? 'bonus' : 'increment')], ['فترة الاستحقاق', period(study.periodMode, study.periodStart, study.periodEnd)], ['تاريخ الإنشاء', date(study.createdAt)]].map(([t, v]) => el('div', {}, el('dt', {}, t), el('dd', {}, v))))),
        el('div', { class: 'metrics' }, metric(`إجمالي ${w.many} النهائي`, num(after) + w.unit, null, 'blue', 'wallet'), metric(`إجمالي ${w.many} قبل التصحيح`, num(before) + w.unit, null, 'amber', 'money'), metric('العامل المصحح', factor === null ? 'لا يُطبق' : num(factor, 6), factor === null ? 'لا توجد موازنة مخصصة' : 'وفق الموازنة المحفوظة', 'purple', 'scale'), metric('الموظفون المؤهلون', `${num(data.eligibleEmployees)} من ${num(data.totalEmployees)}`, null, 'green', 'users'),
          metric('إجمالي الرواتب الأساسية الشهرية', num(salaries) + ' ريال', null, 'plain', 'doc'), isBonus && metric('معامل الأداء المؤسسي', num(data.corporateFactor), 'موحد لجميع الموظفين', 'red', 'building')),
        el('section', { class: 'card flush final-last' }, el('div', { class: 'bar no-print' }, el('h2', {}, icon('users'), 'النتائج التفصيلية للموظفين'), search), grid.node),
        remark('blue', 'info', 'ملاحظة مهمة', 'المبالغ معروضة بخانتين عشريتين، والملف المفصل يحتفظ بها دون تقريب ومعها جميع عوامل الاحتساب.')] };
  };
})();
