// Page 4: which competencies are evaluated. Lists come from getCompetencyPageData (core).
PERPage.start(async ({ sb, study, say, canEdit, go }) => {
  const { el, rpc, busy, message } = PSH;
  // Part 4.1 of the Google version: the methodology, on a page of its own.
  if (new URLSearchParams(location.search).get('view') === 'guide') {
    const [[, [[, what]]], [kinds, types], [rules, principles]] = PERGuide, TONES = ['green', 'blue', 'purple'];
    const cards = (list, icons) => el('div', { class: 'trio' }, list.map(([title, text], i) => el('article', { class: 'card ' + TONES[i % 3] }, icons ? PERPage.icon(icons[i], TONES[i]) : el('span', { class: 'num', 'aria-hidden': 'true' }, String(i + 1)), el('div', {}, el('h3', {}, title), el('p', {}, text)))));
    return PERPage.show(PERPage.heading('منهجية إدارة الجدارات', 'ما هي الجدارات، وما أنواعها، وكيف تختارها.'), el('div', { class: 'guide-page' },
      el('div', { class: 'card banner tone green intro' }, PERPage.icon('medal', 'green'), el('div', {}, el('h2', {}, 'ما هي الجدارات؟'), el('p', {}, what))),
      el('section', {}, el('h2', {}, kinds), cards(types, ['chat', 'flag', 'gear'])), el('section', {}, el('h2', {}, rules), cards(principles)),
      el('div', { class: 'row end' }, el('button', { type: 'button', onclick: () => go('competencies') }, 'الانتقال إلى تحديد الجدارات'))));
  }
  const data = PERCore.server(await PERData.load(sb, study, ['employees', 'competencies', 'proposals'])).getCompetencyPageData(study.id);
  const lists = { behavioral: data.behavioral, leadership: data.leadership }, families = data.technicalFamilies, NAMES = { behavioral: 'الجدارات السلوكية', leadership: 'الجدارات القيادية', technical: 'الجدارات الفنية' };
  let dirty = false; addEventListener('beforeunload', ev => { if (dirty) ev.preventDefault(); });
  const kpis = Object.keys(NAMES).map(k => ({ k, node: PERPage.kpi(NAMES[k], 0, data.active[k] ? 'مفعّلة في الإعدادات' : 'غير مفعّلة في الإعدادات', PERPage.kind(NAMES[k])[2], PERPage.kind(NAMES[k])[1], !!data.active[k]) }));
  const count = k => k === 'technical' ? families.reduce((n, f) => n + f.competencies.filter(c => c.name.trim()).length, 0) : lists[k].filter(c => c.selected && c.name.trim()).length;
  const totals = () => kpis.forEach(x => { x.node.querySelector('strong').textContent = count(x.k); });
  let short = '';          // the section named in the message on screen: the message goes once it has a competency
  const touch = () => { dirty = true; totals(); if (short && count(short)) { short = ''; say(''); } };
  const cell = (item, key, label) => { const n = el(key === 'name' ? 'input' : 'textarea', { 'aria-label': label, maxlength: key === 'name' ? 200 : 2000, rows: key === 'name' ? false : 2, disabled: !canEdit, oninput: () => { item[key] = n.value; touch(); } }); n.value = item[key]; return n; };
  // One editable list. selectable: each item is switched on or off for this study.
  function editor(items, selectable) {
    const body = el('tbody');
    const draw = () => body.replaceChildren(...(items.length ? items.map((item, i) => el('tr', { class: selectable && !item.selected && 'is-off' },
      selectable && el('td', {}, el('input', { type: 'checkbox', checked: item.selected, disabled: !canEdit, 'aria-label': 'تفعيل ' + (item.name || 'الجدارة'), onchange: ev => { item.selected = ev.target.checked; ev.target.closest('tr').classList.toggle('is-off', !item.selected); touch(); } })),
      el('td', {}, cell(item, 'name', 'اسم الجدارة')), el('td', {}, cell(item, 'description', 'وصف الجدارة')),
      canEdit && el('td', {}, el('button', { type: 'button', class: 'alt red', onclick: async () => { if (selectable && !await PERPage.confirm('حذف جدارة', 'ستُحذف "' + (item.name || 'الجدارة') + '" من قائمة المقترحات في كل دراسات الشركة. إن أردت استبعادها من هذه الدراسة فقط، فألغِ تفعيلها.', 'حذف', null, 'red')) return; items.splice(i, 1); draw(); touch(); } }, 'حذف'))))
      : [el('tr', {}, el('td', { colspan: 4, class: 'empty' }, selectable ? 'لا توجد جدارات مقترحة حالياً.' : 'أضف الجدارات الفنية لهذه العائلة الوظيفية.'))]));
    draw();
    return { table: el('div', { class: 'scroll edit' }, el('table', {}, el('thead', {}, el('tr', {}, [selectable && 'مفعّلة', 'اسم الجدارة', 'وصف الجدارة', canEdit && 'الإجراءات'].filter(Boolean).map(t => el('th', { scope: 'col' }, t)))), body)),
      add: canEdit && el('button', { type: 'button', class: 'alt green', onclick: () => { items.push({ id: '', name: '', description: '', selected: true }); draw(); touch(); body.lastChild.querySelector('input:not([type=checkbox])').focus(); } }, 'إضافة جدارة') };
  }
  const block = (title, note, e) => el('section', { class: 'card cat ' + PERPage.kind(title)[1] }, el('div', { class: 'head' }, el('div', {}, el('h2', {}, title), el('p', { class: 'lead' }, note)), e.add), e.table);
  async function save(next) {
    say('');
    const missing = Object.keys(NAMES).find(k => data.active[k] && !count(k));
    short = missing || ''; if (missing) return say('يجب اختيار جدارة واحدة على الأقل في قسم ' + NAMES[missing] + '.');
    if (!dirty) return next && go('goals');
    try {
      await busy('جارٍ حفظ الجدارات', () => rpc('per_save_competencies', { p_study: study.id, p_version: study.version, p_data: { behavioral: lists.behavioral, leadership: lists.leadership, technical: families.flatMap(f => f.competencies.map(c => ({ ...c, family: f.family }))) } }));
      dirty = false; go(next ? 'goals' : 'competencies', 'تم حفظ الجدارات.');
    } catch (e) { say(message(e)); }
  }
  PERPage.show(PERPage.heading('إدارة الجدارات', 'اختر الجدارات المناسبة لهذه الدراسة، وعدّل المقترح أو أضف جديداً.'),
    el('div', { class: 'card banner tone green intro' }, PERPage.icon('medal', 'green'), el('div', {}, el('strong', {}, 'ما هي الجدارات؟ وكيف أختارها؟'), el('p', { class: 'hint' }, 'تعريف الجدارات وأنواعها ومبادئ تصميمها في صفحة المنهجية.')), el('a', { class: 'btn', href: location.pathname + '?org=' + study.org_id + '&study=' + study.id + '&view=guide' }, 'عرض المنهجية')),
    el('div', { class: 'kpis three gap' }, kpis.map(x => x.node)),
    data.active.behavioral && block(NAMES.behavioral, 'تُقيَّم لكل الموظفين.', editor(lists.behavioral, true)),
    data.active.leadership && block(NAMES.leadership, 'تُقيَّم لمن له مرؤوس مباشر واحد على الأقل.', editor(lists.leadership, true)),
    data.active.technical && el('section', { class: 'card cat purple' }, el('div', { class: 'head' }, el('div', {}, el('h2', {}, NAMES.technical), el('p', { class: 'lead' }, 'لكل عائلة وظيفية جداراتها. العائلات مأخوذة من بيانات الموظفين.'))),
      families.length ? families.map(f => { const e = editor(f.competencies, false); return el('div', { class: 'family' }, el('div', { class: 'head' }, el('h3', {}, 'العائلة الوظيفية: ' + f.family), e.add), e.table); }) : el('p', { class: 'hint' }, 'لا توجد عائلات وظيفية مدخلة للموظفين.')),
    !data.active.behavioral && !data.active.leadership && !data.active.technical && el('div', { class: 'card' }, 'لا توجد جدارات مفعّلة في إعدادات هذه الدراسة.'),
    canEdit && el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt green', onclick: () => save(false) }, 'حفظ الجدارات'), el('button', { type: 'button', onclick: () => save(true) }, 'حفظ والانتقال للأهداف')));
  totals();
}, { study: true });
