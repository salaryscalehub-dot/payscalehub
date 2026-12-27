// Methodology page: working time constants, and the yearly capacity of one employee calculated while typing (Methodology.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, view = FTEPage.view;
  // column in fte_studies, label, unit, min, max, step. Limits are those of the original page.
  const INPUTS = [['daily_hours', 'ساعات الدوام اليومية (باستثناء وقت الراحة)', 'ساعة', 1, 24, 0.5], ['weekly_days', 'أيام العمل الأسبوعية', 'أيام', 1, 7, 1], ['annual_leave_days', 'أيام الإجازة السنوية', 'يوم', 0, 365, 1],
    ['departure_minutes', 'المغادرة المسموحة شهرياً', 'دقيقة', 0, 10000, 1], ['public_holidays_days', 'أيام الإجازات الرسمية', 'يوم', 0, 365, 1], ['productivity_rate', 'نسبة الإنتاجية الفعلية اليومية', '%', 1, 100, 1]];
  const OUTPUTS = [['netDailyHours', 'ساعات العمل الفعلية يومياً'], ['monthlyDays', 'أيام العمل الشهرية', 0], ['annualScheduledHours', 'ساعات الدوام السنوية'], ['annualLeaveHours', 'ساعات الإجازة السنوية'],
    ['annualDepartureHours', 'ساعات المغادرة السنوية'], ['publicHolidayHours', 'ساعات الإجازات الرسمية'], ['actualAnnualHours', 'ساعات الدوام الفعلية السنوية']];
  const input = {}, note = {}, out = {}, slot = (id, attrs) => out[id] = el('dd', { ...attrs, dir: 'ltr', 'data-out': id }, '—');
  const big = (id, cls) => out[id] = el('strong', { class: cls, dir: 'ltr', 'data-out': id }, '—');
  const step = (n, title, icon, ...body) => el('section', { class: 'step' }, el('div', { class: 'step-head' }, el('div', {}, el('small', {}, 'الخطوة ' + n), el('h3', {}, title)), el('span', { class: 'ico i-' + icon })), body);
  const save = el('button', { disabled: true, onclick: approve }, 'اعتماد المنهجية والمتابعة'), feedback = el('div', { role: 'alert' }), back = el('a', { class: 'btn alt' }, 'العودة إلى الدراسات');
  const fields = el('fieldset', { disabled: true, 'aria-label': 'ثوابت الدوام' }, INPUTS.map(([id, label, unit, min, max, by]) => el('div', { class: 'field-row' }, el('label', { for: 'f_' + id }, label),
    input[id] = el('input', { id: 'f_' + id, type: 'number', min, max, step: by, dir: 'ltr', inputmode: 'decimal', 'aria-describedby': 'e_' + id, oninput: () => { mark(id, false); feedback.replaceChildren(); calculate(); } }), el('span', {}, unit),
    note[id] = el('p', { class: 'field-error', id: 'e_' + id, hidden: true }, 'القيمة المسموحة من ' + min.toLocaleString('en-US') + ' إلى ' + max.toLocaleString('en-US') + '.'))));
  let ctx;

  view.append(
    el('h1', {}, 'المنهجية ومعادلة احتساب الاحتياج'), el('p', { class: 'lead' }, 'المنهجية المستخدمة لتحليل عبء العمل، والطاقة الإنتاجية الفعلية المتاحة للموظف الواحد قبل احتساب عدد الموظفين المطلوب.'),
    el('div', { class: 'card intro' }, el('span', { class: 'ico i-info' }), el('div', {}, el('h2', {}, 'معادل الدوام الكامل'), el('p', {}, 'مقياس يحوّل حجم العمل إلى عدد مكافئ من الموظفين بدوام كامل، بهدف تحديد الاحتياج الفعلي من القوى العاملة وتوزيعها بصورة عادلة ومنهجية. رمزه في الجداول ', el('bdi', {}, 'FTE'), '.'))),
    el('div', { class: 'cards2' },
      el('div', { class: 'card method' }, el('h2', {}, el('span', { class: 'ico i-up' }), 'المنهجية التصاعدية'), el('p', {}, 'تبدأ من الأعمال والمهام الفعلية الحالية داخل الوحدة التنظيمية، من خلال حصر الأنشطة وتقدير الوقت والتكرار لكل نشاط، ثم تحويلها إلى حجم عمل سنوي واحتساب الاحتياج من الموظفين.')),
      el('div', { class: 'card method' }, el('h2', {}, el('span', { class: 'ico i-down' }), 'المنهجية التنازلية'), el('p', {}, 'تبدأ من الأعمال أو المبادرات أو الإجراءات الجديدة الناتجة عن الخطة الاستراتيجية أو التشغيلية، أو من الزيادة المتوقعة في حجم العمل أو تكراره، ثم يضاف أثرها إلى الاحتياج النهائي للوحدة التنظيمية.'))),
    el('div', { class: 'card' }, el('h2', {}, 'كيف نحسب الاحتياج؟'), el('p', { class: 'lead' }, 'أدخل ثوابت الدوام، وتُحتسب الطاقة الإنتاجية المتاحة للموظف تلقائياً.'),
      el('div', { class: 'formula' }, el('span', {}, 'إجمالي ساعات العمل السنوية المطلوبة'), el('b', {}, '÷'), el('span', {}, 'ساعات العمل السنوية المنتجة للموظف'), el('b', {}, '='), el('strong', {}, 'معادل الدوام الكامل')),
      el('div', { class: 'steps' },
        step(1, 'إدخال الثوابت', 'edit', fields, el('p', { class: 'hint' }, 'القيمة الافتراضية للإجازات الرسمية: 4 أيام لعيد الفطر، و4 أيام لعيد الأضحى، ويوم التأسيس، واليوم الوطني، بإجمالي 10 أيام.')),
        step(2, 'الاحتساب التلقائي', 'grid', el('dl', {}, OUTPUTS.map(([id, label]) => el('div', {}, el('dt', {}, label), slot(id))))),
        el('section', { class: 'step result' }, el('small', {}, 'الخطوة 3'), el('span', {}, 'ساعات الدوام اليومية المنتجة المطلوبة من الموظف'), big('productiveDailyHours', 'main'), el('small', {}, 'ساعة عمل منتجة يومياً'), el('hr'),
          el('span', {}, 'الطاقة الإنتاجية السنوية للموظف'), big('productiveAnnualHours'), el('small', {}, 'ساعة عمل منتجة سنوياً')))),
    el('div', { class: 'actions' }, save, back), feedback);

  const values = () => Object.fromEntries(INPUTS.map(([id]) => [id, Number(input[id].value)]));   // an empty box counts as 0, as in the original
  const mark = (id, wrong) => { note[id].hidden = !wrong; input[id].toggleAttribute('aria-invalid', wrong); };
  const outside = v => INPUTS.filter(([id, , , min, max]) => !Number.isFinite(v[id]) || v[id] < min || v[id] > max || input[id].validity.badInput);
  // No results while a value is outside its limits; the original showed numbers that could never be saved.
  function calculate() {
    const v = values(), m = FTECore.methodology(v), off = outside(v).length;
    Object.keys(out).forEach(id => { out[id].textContent = off ? '—' : m[id].toLocaleString('en-US', { maximumFractionDigits: id === 'monthlyDays' ? 0 : 2 }); });
    return m;
  }
  const tell = (text, kind) => { feedback.replaceChildren(el('p', { class: 'msg ' + kind }, text)); feedback.scrollIntoView({ block: 'nearest' }); };

  async function approve() {
    feedback.replaceChildren();
    const v = values(), wrong = outside(v);
    INPUTS.forEach(f => mark(f[0], wrong.includes(f)));
    if (wrong.length) { input[wrong[0][0]].focus(); return tell('يرجى مراجعة القيم المحددة بالأحمر.', 'err'); }
    if (calculate().productiveAnnualHours <= 0) return tell('ساعات العمل الفعلية الناتجة يجب أن تكون أكبر من صفر. راجع أيام الإجازات والمغادرة.', 'err');
    save.disabled = true;
    try { await busy('جارٍ اعتماد المنهجية', () => FTEData.saveMethodology(ctx.study, v)); } catch (e) { save.disabled = false; return tell(message(e), 'err'); }
    location.assign(FTEPage.link(ctx.org.id, 'builder.html', ctx.study.id));   // the next step, as in the original
  }

  FTEPage.start(async c => {
    ctx = c; back.href = FTEPage.link(c.org.id);
    INPUTS.forEach(([id]) => { input[id].value = c.study[id] ?? FTECore.DEFAULTS[id]; });
    calculate();
    if (c.org.role === 'viewer') save.title = 'صلاحيتك مشاهدة فقط'; else fields.disabled = save.disabled = false;
  });
})();
