// Internal comparison: figures from the company's own salaries, per job level. Calculations are in core/levels.js.
(function () {
  const { el, message } = PSH, core = SSCore.levels, DEFAULT = 20, LIST = 200;
  const num = v => Math.round(v).toLocaleString('en-US'), dash = v => v ? num(v) : '-', name = level => core.LEVELS[level - 1][0];
  let data = [], levels = {}, store = null, say = () => {};

  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), notes = el('ul', { class: 'notes' }), results = el('div', { hidden: true }), wait = el('div', { class: 'panel' }, el('div', { class: 'skeleton' }));
  const spread = el('input', { id: 'internalSpread', type: 'number', value: DEFAULT, min: 1, max: 50, disabled: true, oninput: () => { if (valid()) { draw(); keep(600); } }, onchange: () => { if (!valid()) { spread.value = last; draw(); } keep(0); } });
  const boxes = {}, kpi = (key, label, note, pic) => { const value = el('div', { class: 'kpi-value' }), sub = el('div', { class: 'kpi-sub' }, note); boxes[key] = { value, sub }; return el('div', { class: 'kpi' }, el('div', {}, el('div', { class: 'kpi-label' }, label), value, sub), el('div', { class: 'kpi-icon', 'aria-hidden': 'true' }, pic)); };
  const five = el('tbody', { id: 'fiveBody' }), scale = el('tbody', { id: 'ownScaleBody' }), people = el('tbody', { id: 'outsideBody' }), peopleNote = el('p', { class: 'section-sub' });
  const table = (heads, body) => el('div', { class: 'own-wrap' }, el('table', { class: 'own-table' }, el('thead', {}, el('tr', {}, heads.map(t => el('th', { scope: 'col' }, t)))), body));
  const bold = t => el('b', {}, t);

  results.append(
    el('div', { class: 'panel' }, el('div', { class: 'kpis' }, kpi('count', 'عدد الموظفين', 'الداخلون في المقارنة', '👥'), kpi('low', 'أقل من الحد الأدنى', 'موظفون يحتاجون إلى تصحيح', '⬇️'), kpi('high', 'أعلى من الحد الأعلى', 'للمراجعة فقط، دون تخفيض', '⬆️'), kpi('cost', 'تكلفة التصحيح الشهرية', '', '💰'))),
    el('div', { class: 'panel' }, el('h2', {}, 'رواتب شركتك في كل مستوى'), el('p', { class: 'section-sub' }, 'خمسة أرقام لكل مستوى، محسوبة من رواتب موظفيه. مثال: ', el('bdi', {}, 'P25'), ' راتب يقل عنه ربع موظفي المستوى تقريباً. الرواتب شهرية بالريال.'), table(['المستوى الوظيفي', 'عدد الموظفين', 'P10', 'P25', 'P50 (الوسيط)', 'P75', 'P90'], five)),
    el('div', { class: 'panel' }, el('h2', {}, 'السلم المقترح وتكلفة التصحيح'), el('p', { class: 'section-sub' }, 'الحد الأدنى والأعلى بنسبة التفاوت حول الوسيط. تكلفة التصحيح هي ما يلزم لرفع من هم أقل من الحد الأدنى إليه.'),
      el('div', { class: 'setting-box spread-box' }, el('label', { for: 'internalSpread' }, 'نسبة التفاوت حول الوسيط'), spread, el('span', {}, '%')), table(['المستوى الوظيفي', 'الحد الأدنى', 'المنتصف', 'الحد الأعلى', 'أقل من الحد', 'أعلى من الحد', 'تكلفة التصحيح الشهرية'], scale)),
    el('div', { class: 'panel' }, el('h2', {}, 'الموظفون خارج الحدود'), peopleNote, table(['اسم الموظف', 'كود الموظف', 'المسمى الوظيفي', 'المستوى', 'الراتب الحالي', 'الحد', 'الفرق'], people)));
  SSPage.view.append(
    el('div', { class: 'panel' }, el('div', { class: 'title-row' }, el('h1', {}, 'المقارنة الداخلية'), badge), el('p', { class: 'subtitle' }, 'سلم مبني من رواتب موظفي شركتك في كل مستوى وظيفي.')),
    el('div', { class: 'panel notice' }, el('h2', {}, 'ملاحظات مهمة'), notes), wait, results);

  const note = (title, text) => el('li', {}, bold(title + ': '), text);
  function draw() {
    const r = core.compare(data, levels, Number(spread.value)), used = r.levels.filter(l => l.count), empty = r.levels.filter(l => !l.count);
    notes.replaceChildren(...[
      note('هذه مقارنة داخلية وليست سوقية', 'الأرقام من رواتب موظفي شركتك فقط، ولا تبيّن هل رواتبك أعلى من السوق أو أقل منه.'),
      note('الجنسية لا تدخل في هذه المقارنة', 'لكل مستوى وظيفي سلم واحد لجميع الموظفين.'),
      note('نتيجة تقريبية', 'تظهر عندما يكون في المستوى أقل من خمسة موظفين.'),
      r.noLevel && note('موظفون خارج المقارنة', `${num(r.noLevel)} من الموظفين مسمياتهم بلا مستوى معتمد. حددها من صفحة المستويات الوظيفية.`),
      r.noSalary && note('رواتب ناقصة', `${num(r.noSalary)} من الموظفين بلا راتب، فلم يدخلوا في الحساب.`),
      ...r.inverted.map(([a, b]) => note('راجع المستويات', `وسيط رواتب "${name(b)}" أقل من وسيط "${name(a)}" مع أنه مستوى أعلى.`)),
      empty.length && used.length && note('مستويات بلا موظفين', empty.map(l => name(l.level)).join('، ') + '.')].filter(Boolean));
    boxes.count.value.textContent = num(r.count); boxes.low.value.textContent = num(r.low); boxes.high.value.textContent = num(r.high); boxes.cost.value.textContent = num(r.cost) + ' ريال'; boxes.cost.sub.textContent = 'سنوياً ' + num(r.cost * 12) + ' ريال';
    const row = (...cells) => el('tr', {}, cells.map(c => el('td', {}, c))), hot = (n, cls) => n ? el('span', { class: cls }, num(n)) : '-';
    five.replaceChildren(...used.map(l => row([name(l.level), l.few ? el('span', { class: 'few' }, 'نتيجة تقريبية') : ''], num(l.count), ...l.five.map((v, i) => i === 2 ? bold(num(v)) : num(v)))));
    scale.replaceChildren(...used.map(l => row(name(l.level), num(l.min), bold(num(l.mid)), num(l.max), hot(l.low, 'lo'), hot(l.high, 'hi'), dash(l.cost))));
    peopleNote.textContent = !r.outside.length ? 'كل الرواتب داخل حدود مستوياتها.' : 'الأقل من الحد الأدنى أولاً، ثم الأعلى من الحد الأعلى.' + (r.outside.length > LIST ? ` نعرض أول ${LIST} من ${num(r.outside.length)}.` : '');
    people.closest('.own-wrap').hidden = !r.outside.length;
    people.replaceChildren(...r.outside.slice(0, LIST).map(e => row(el('bdi', {}, e.name), el('bdi', {}, e.code), el('bdi', {}, e.title), name(e.level), num(e.salary), num(e.limit), el('span', { class: e.gap < 0 ? 'lo' : 'hi' }, (e.gap < 0 ? 'أقل بـ ' : 'أعلى بـ ') + num(Math.abs(e.gap))))));
  }

  // The spread is saved shortly after a change; a viewer can try values, but nothing is saved.
  let timer, last = DEFAULT, kept = DEFAULT, saving = null;
  const valid = () => { const v = Number(spread.value); if (spread.value === '' || !(v >= 1 && v <= 50)) return false; last = v; return true; };
  const pending = () => store && last !== kept;
  function keep(delay) { clearTimeout(timer); if (pending()) timer = setTimeout(send, delay); }
  function send() { clearTimeout(timer); return saving = saving || run().finally(() => { saving = null; }); }
  async function run() {
    try { while (pending()) { const v = last; await store(v); kept = v; } say(''); return true; } catch (e) { say('لم تُحفظ نسبة التفاوت. ' + message(e)); scrollTo(0, 0); return false; }
  }
  addEventListener('click', async e => {
    const a = e.target.closest('a[href]'); if (!a || !pending() && !saving || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); if (await send()) location.href = a.href;
  }, true);
  addEventListener('beforeunload', e => { if (pending() || saving) e.preventDefault(); });

  SSPage.start(async ({ sb, org, say: show }) => {
    say = show; const loaded = await SSData.load(sb, org.id); data = loaded ? SSCore.server.getBenchmarkData(loaded.values).data : [];
    badge.hidden = !(loaded && loaded.study.is_demo);
    if (!data.length) { wait.remove(); notes.closest('.panel').hidden = true; return say('لا توجد بيانات موظفين لهذه الشركة بعد.', 'info'); }
    levels = await SSData.readLevels(sb, loaded.study.id);
    // the demo shows its result at once, with the suggested levels
    if (loaded.study.is_demo && !Object.keys(levels).length) levels = Object.fromEntries(core.titles(data).filter(t => t.suggested).map(t => [t.title, t.suggested]));
    if (!Object.keys(levels).length) {
      notes.closest('.panel').hidden = true;
      return wait.replaceChildren(el('h2', {}, 'حدد المستويات الوظيفية أولاً'), el('p', { class: 'section-sub' }, 'تُبنى المقارنة على مستوى كل مسمى وظيفي. اقترحنا المستويات، ويبقى أن تراجعها وتعتمدها.'), el('a', { class: 'btn', href: 'levels.html?org=' + encodeURIComponent(org.id) }, 'مراجعة المستويات'));
    }
    if (loaded.study.internal_spread) spread.value = last = kept = Number(loaded.study.internal_spread);
    if (org.role === 'owner' || org.role === 'editor') store = v => SSData.saveInternalSpread(sb, loaded.study, v);
    spread.disabled = false; wait.remove(); results.hidden = false; draw();
  });
})();
