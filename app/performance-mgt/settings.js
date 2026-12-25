// Page 2: what is evaluated and by whom. Saved by per_save_settings, which checks everything again.
PERPage.start(async ({ study, say, canEdit, go }) => {
  const { el, rpc, busy, message } = PSH, BOTH = 'المدير المباشر + المدير الثاني', ONE = 'المدير المباشر فقط';
  const AXES = [
    ['goals', 'الأهداف', 'النتائج المطلوب تحقيقها خلال دورة الأداء'],
    ['behavioral', 'الجدارات السلوكية', 'السلوكيات والمهارات العامة المطلوبة'],
    ['leadership', 'الجدارات القيادية', 'المهارات المرتبطة بالقيادة والإدارة'],
    ['technical', 'الجدارات الفنية', 'المعارف والمهارات الفنية الخاصة بالعمل']
  ];
  const number = (id, value, label) => el('input', { id, type: 'number', min: 0, max: 100, step: 'any', value: String(value), 'aria-label': label, required: true, disabled: !canEdit });
  const percent = input => el('span', { class: 'percent' }, input, el('b', { 'aria-hidden': 'true' }, '%'));
  const total = () => ({ value: el('strong'), note: el('span', { class: 'tag' }) });
  const paint = (t, sum) => { const good = Math.abs(sum - 100) < 0.001; t.value.textContent = +sum.toFixed(3) + '%'; t.note.className = 'tag ' + (good ? 'paid' : 'expired'); t.note.textContent = good ? 'المجموع صحيح' : 'يجب أن يكون المجموع 100%'; return good; };
  const axes = AXES.map(([key, title, note]) => {
    const on = el('input', { type: 'checkbox', id: 'on_' + key, checked: study['axis_' + key], disabled: !canEdit }), weight = number('w_' + key, study['axis_' + key] ? study['weight_' + key] : 0, 'وزن ' + title);
    on.addEventListener('change', () => { if (!on.checked) weight.value = 0; check(); }); weight.addEventListener('input', check);
    return { key, on, weight, row: el('div', { class: 'axis' }, on, el('label', { for: 'on_' + key }, title, el('small', {}, note)), percent(weight)) };
  });
  const methods = [[ONE, 'المدير المباشر فقط'], [BOTH, 'المدير المباشر والمدير الثاني']].map(([value, text]) => {
    const input = el('input', { type: 'radio', name: 'method', value, checked: study.method === value, disabled: !canEdit });
    input.addEventListener('change', () => { const pair = +direct.value === 100 && +second.value === 0; if (value === ONE) { direct.value = 100; second.value = 0; } else if (pair) { direct.value = 70; second.value = 30; } check(); });
    return { input, row: el('label', { class: 'choice' }, input, text) };
  });
  const direct = number('w_direct', study.weight_direct, 'وزن المدير المباشر'), second = number('w_second', study.weight_second, 'وزن المدير الثاني');
  direct.addEventListener('input', check); second.addEventListener('input', check);
  const axesTotal = total(), managersTotal = total(), method = () => methods.find(m => m.input.checked).input.value;
  function check() {
    axes.forEach(a => { a.weight.disabled = !canEdit || !a.on.checked; a.row.classList.toggle('is-off', !a.on.checked); });
    direct.disabled = second.disabled = !canEdit || method() === ONE;
    const a = paint(axesTotal, axes.reduce((s, x) => s + (x.on.checked ? +x.weight.value : 0), 0)), b = paint(managersTotal, +direct.value + +second.value);
    return a && b;
  }
  const form = el('form', { novalidate: true, onsubmit: async ev => {
    ev.preventDefault(); say('');
    if (!check() || !form.checkValidity()) return say('راجع الأوزان: كل وزن بين 0 و100، ومجموع كل قسم 100%.');
    const settings = { method: method(), direct: +direct.value, second: +second.value };
    axes.forEach(a => { settings[a.key] = a.on.checked ? +a.weight.value : null; });
    const open = study.cycle_status === 'مفتوحة', closed = study.goal_links_status === 'مغلقة';
    if ((open || closed) && !await PERPage.confirm('حفظ الإعدادات', 'حفظ الإعدادات ' + [open && 'يغلق دورة التقييم المفتوحة', closed && 'يعيد فتح روابط الأهداف المغلقة'].filter(Boolean).join('، و') + '.', 'حفظ الإعدادات')) return;
    try { await busy('جارٍ حفظ الإعدادات', () => rpc('per_save_settings', { p_study: study.id, p_version: study.version, p_settings: settings })); go('employees', 'تم حفظ الإعدادات.'); }
    catch (e) { say(message(e)); }
  } },
    el('div', { class: 'card' }, el('h2', {}, 'عناصر التقييم'), el('p', { class: 'lead' }, 'فعّل العناصر المطلوبة في هذه الدورة. العنصر غير المفعّل وزنه صفر.'), axes.map(a => a.row), el('div', { class: 'total' }, 'مجموع الأوزان', axesTotal.value, axesTotal.note)),
    el('div', { class: 'card' }, el('h2', {}, 'من يقيّم الموظف'), el('p', { class: 'lead' }, 'الوزن هو نسبة مساهمة كل مقيّم في النتيجة النهائية.'), el('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'من يقيّم الموظف' }, methods.map(m => m.row)),
      el('div', { class: 'axis' }, el('label', { for: 'w_direct' }, 'وزن المدير المباشر'), percent(direct)), el('div', { class: 'axis' }, el('label', { for: 'w_second' }, 'وزن المدير الثاني'), percent(second)), el('div', { class: 'total' }, 'مجموع أوزان المقيّمين', managersTotal.value, managersTotal.note)),
    canEdit && el('div', { class: 'row end' }, el('button', {}, 'حفظ الإعدادات والانتقال للموظفين')));
  PERPage.show(PERPage.heading('إعدادات الدراسة', 'ما الذي يُقيَّم في هذه الدورة، ومن يقيّم.'), form);
  check();
}, { study: true });
