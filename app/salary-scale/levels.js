// Job levels: the company confirms or corrects one level per job title. Used by the internal comparison.
(function () {
  const { el, busy, message } = PSH, core = SSCore.levels, PART = 100;
  const num = v => Number(v).toLocaleString('en-US'), plain = v => String(v).trim().toLowerCase();
  let rows = [], shown = [], approved = {}, dirty = false, mayEdit = false;

  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), summary = el('p', { class: 'section-sub' }), feedback = el('div', { class: 'feedback', 'aria-live': 'polite' }), more = el('div');
  const search = el('input', { type: 'text', id: 'titleSearch', 'aria-label': 'البحث في المسميات', placeholder: 'ابحث بالمسمى الوظيفي', oninput: draw });
  const only = el('select', { id: 'levelFilter', 'aria-label': 'تصفية المسميات', onchange: draw }, el('option', { value: '' }, 'كل المسميات'), el('option', { value: '0' }, 'بلا مستوى'), core.LEVELS.map(([n], i) => el('option', { value: i + 1 }, n)));
  const save = el('button', { type: 'button', id: 'saveLevels', disabled: true }, 'اعتماد المستويات');
  const body = el('tbody', { id: 'titlesBody' }, el('tr', {}, el('td', { colspan: 4 }, el('div', { class: 'skeleton' }))));
  const table = (heads, tbody) => el('div', { class: 'own-wrap' }, el('table', { class: 'own-table' }, el('thead', {}, el('tr', {}, heads.map(t => el('th', { scope: 'col' }, t)))), tbody));

  SSPage.view.append(
    el('div', { class: 'panel' }, el('div', { class: 'title-row' }, el('h1', {}, 'المستويات الوظيفية'), badge), el('p', { class: 'subtitle' }, 'حدد مستوى كل مسمى وظيفي، لا كل موظف. اقترحنا المستوى من اسم المسمى، فراجعه وصحح ما يلزم ثم اعتمده.')),
    el('div', { class: 'panel' }, el('h2', {}, 'دليل المستويات الثمانية'), el('p', { class: 'section-sub' }, 'اختر المستوى حسب مسؤولية الوظيفة في شركتك، لا حسب الراتب.'),
      table(['المستوى', 'المسؤولية', 'أمثلة'], el('tbody', {}, core.LEVELS.map(([name, what, like], i) => el('tr', {}, el('td', {}, `${name} (${i + 1})`), el('td', {}, what), el('td', {}, like)))))),
    el('div', { class: 'panel' }, el('h2', {}, 'مسميات شركتك'), summary, feedback, el('div', { class: 'level-tools' }, search, only, save), table(['المسمى الوظيفي', 'عدد الموظفين', 'المستوى', 'الحالة'], body), more));

  function say(text, kind, ...rest) { feedback.replaceChildren(text ? el('p', { class: kind || 'err' }, text, rest) : ''); }
  function state(r) { return !r.level ? ['todo', 'اختر المستوى'] : Object.hasOwn(approved, r.title) && approved[r.title] === r.level ? ['done', 'معتمد'] : ['', 'غير معتمد بعد']; }
  function count() {
    const todo = rows.filter(r => !r.level).length;
    summary.textContent = rows.length ? `عدد المسميات: ${num(rows.length)}. ` + (todo ? `بلا مستوى: ${num(todo)}.` : 'لكل مسمى مستوى.') : 'لا توجد بيانات موظفين لهذه الشركة بعد.';
  }
  function drawRow(r) {
    const tag = el('span', { class: 'few state' }), mark = () => { const [cls, text] = state(r); tag.className = 'few state ' + cls; tag.textContent = text; };
    const pick = el('select', { 'aria-label': 'مستوى ' + r.title, disabled: !mayEdit, onchange: () => { r.level = Number(pick.value); dirty = true; say(''); mark(); count(); } }, el('option', { value: 0 }, 'اختر المستوى'), core.LEVELS.map(([n], i) => el('option', { value: i + 1 }, n)));
    pick.value = r.level; mark();
    return el('tr', {}, el('td', {}, el('bdi', {}, r.title)), el('td', {}, num(r.count)), el('td', {}, pick), el('td', {}, tag));
  }
  function draw() {
    const q = plain(search.value); shown = rows.filter(r => (!q || plain(r.title).includes(q)) && (!only.value || r.level === Number(only.value)));
    body.replaceChildren(); watch.unobserve(more);
    if (!shown.length) body.append(el('tr', {}, el('td', { colspan: 4 }, rows.length ? 'لا توجد مسميات مطابقة.' : 'لا توجد بيانات موظفين.'))); else grow();
  }
  function grow() {
    const from = body.children.length; body.append(...shown.slice(from, from + PART).map(drawRow));
    watch.unobserve(more); if (from + PART < shown.length) watch.observe(more);
  }
  const watch = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) grow(); }, { rootMargin: '1500px' });
  addEventListener('beforeunload', ev => { if (dirty) ev.preventDefault(); });

  SSPage.start(async ({ sb, org }) => {
    const loaded = await SSData.load(sb, org.id); mayEdit = org.role === 'owner' || org.role === 'editor';
    badge.hidden = !(loaded && loaded.study.is_demo);
    if (loaded) {
      approved = await SSData.readLevels(sb, loaded.study.id);
      rows = core.titles(SSCore.server.getBenchmarkData(loaded.values).data).map(t => Object.assign(t, { level: Object.hasOwn(approved, t.title) ? approved[t.title] : t.suggested }));
      rows.sort((a, b) => !!a.level - !!b.level);   // titles that need a decision come first
    }
    count(); draw(); save.disabled = !rows.length || !mayEdit;
    if (!mayEdit) say('صلاحيتك في هذه الشركة للاطلاع فقط.', 'info');
    save.addEventListener('click', async () => {
      const chosen = Object.fromEntries(rows.filter(r => r.level).map(r => [r.title, r.level])), todo = rows.length - Object.keys(chosen).length;
      if (todo === rows.length) return say('اختر مستوى مسمى واحد على الأقل.');
      save.disabled = true; say('');
      try {
        await busy('جارٍ حفظ المستويات الوظيفية', () => SSData.saveLevels(sb, loaded.study, chosen)); approved = chosen; dirty = false; draw();
        say('تم اعتماد المستويات.' + (todo ? ` بقي ${num(todo)} من المسميات بلا مستوى، ولن يدخل موظفوها في المقارنة.` : ''), 'ok', el('div', { class: 'import-actions' }, el('a', { class: 'btn', href: 'internal.html?org=' + encodeURIComponent(org.id) }, 'عرض المقارنة الداخلية')));
      } catch (e) { say('تعذر حفظ المستويات: ' + message(e)); } finally { save.disabled = false; }
    });
  });
})();
