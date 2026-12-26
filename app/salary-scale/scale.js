// Step 5: target positioning and salary scales. Same layout, figures and exported workbook as SalaryScale.html in the Google tool;
// all calculations are in core/scale.js. Two changes approved by the owner (SAL-014): the impact follows the spread at once, and the settings are kept.
(function () {
  const { el } = PSH, core = SSCore.scale, LEVELS = ['P10', 'P25', 'P50', 'P75', 'P90'], SCALES = [['saudi', 'Saudi'], ['arab', 'Arab'], ['eastern', 'Eastern'], ['western', 'Western']];
  const num = core.formatNumber, sar = v => num(v) + ' ريال', wait = () => el('div', { class: 'skeleton' });
  let session, say, store, rows = {}, chosen = {};

  const card = (title, ...rest) => el('div', { class: 'panel' }, el('h2', {}, title), rest);
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية');
  const print = el('button', { type: 'button', class: 'alt', disabled: true, onclick: () => window.print() }, 'طباعة سلالم الرواتب'), save = el('button', { type: 'button', disabled: true, onclick: exportAll }, 'تصدير سلالم الرواتب والأثر المالي');
  // Only 1 to 50 is calculated and saved, as the field itself says (SAL-024); anything else goes back to the last usable value.
  const usable = v => v !== '' && Number(v) >= 1 && Number(v) <= 50; let good = '20';
  const spread = el('input', { id: 'spreadPercent', type: 'number', value: 20, min: 1, max: 50, disabled: true, oninput: () => { if (!usable(spread.value)) return; good = spread.value; session.setSpreadPercent(good); refresh(); keep(600); }, onchange: () => { spread.value = good; keep(0); } });
  const steps = el('select', { id: 'stepCount', disabled: true, onchange: () => { session.setStepCount(steps.value); refresh(); keep(0); } }, [3, 5, 7, 9].map(n => el('option', { value: n, selected: n === 5 }, n + ' قفزات')));
  const families = el('tbody', { id: 'positioningTableBody' }, el('tr', {}, el('td', { colspan: 6 }, wait())));

  function svg(...paths) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.setAttribute('viewBox', '0 0 24 24');
    paths.forEach(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); n.append(p); }); return n;
  }
  const PERSON = ['M12 12C14.2 12 16 10.2 16 8C16 5.8 14.2 4 12 4C9.8 4 8 5.8 8 8C8 10.2 9.8 12 12 12Z', 'M4 21C4.8 17.4 7.8 15 12 15C16.2 15 19.2 17.4 20 21'];
  const impact = (kind, label, id, unit, icon) => el('div', { class: 'impact-card ' + kind }, el('div', { class: 'impact-content' }, el('div', { class: 'impact-label' }, label), el('div', { class: 'impact-value', id }, wait()), el('div', { class: 'impact-unit' }, unit)), el('div', { class: 'impact-icon', 'aria-hidden': 'true' }, icon));
  const set = (id, v) => { document.getElementById(id).textContent = v; };

  SSPage.view.append(
    el('div', { class: 'panel scale-head' }, el('div', { class: 'title-row' }, el('h1', {}, 'سلم الرواتب المقترح'), badge), el('p', {}, 'تعرض هذه الصفحة السلالم المقترحة للرواتب حسب مجموعات الجنسيات الأربع، بناءً على التموضع السوقي المستقبلي لكل عائلة وظيفية ونسبة التفاوت حول المتوسط وعدد القفزات داخل كل درجة.'), el('div', { class: 'print-actions' }, print, save)),
    card('إعدادات بناء السلم', el('div', { class: 'settings-grid' }, el('div', { class: 'setting-box' }, el('label', { for: 'spreadPercent' }, 'نسبة التفاوت حول المتوسط'), spread, el('span', {}, '%')), el('div', { class: 'setting-box' }, el('label', { for: 'stepCount' }, 'عدد القفزات داخل الدرجة'), steps)),
      el('p', { class: 'helper-text' }, 'يتم احتساب الحد الأدنى والحد الأعلى تلقائيًا حول المتوسط، ثم يتم توزيع القفزات داخل الدرجة بشكل تصاعدي خفيف، بحيث تمثل أول نقطة الحد الأدنى وتمثل النقطة الوسطية المتوسط وتمثل آخر نقطة الحد الأعلى.')),
    card('التموضع السوقي المستقبلي', el('div', { class: 'table-wrap' }, el('table', { class: 'positioning-table' }, el('thead', {}, el('tr', {}, ['العائلة الوظيفية', 'التموضع الحالي', 'عدد الموظفين في العائلة', 'التموضع المستقبلي', 'عدد الموظفين المتأثرين', 'قيمة الزيادة'].map(h => el('th', { scope: 'col' }, h)))), families))),
    card('الأثر المالي المتوقع', el('div', { class: 'impact-grid' }, impact('bad', 'عدد الموظفين أقل من الحد الأدنى', 'belowMinCount', 'موظف', svg(...PERSON, 'M8 2L16 2')), impact('bad', 'قيمة الزيادة الشهرية المطلوبة', 'belowMinImpact', 'ريال', svg('M5 7H19V20H5V7Z', 'M9 7V5C9 3.9 9.9 3 11 3H13C14.1 3 15 3.9 15 5V7', 'M8 13H16', 'M12 9V17')),
      impact('good', 'عدد الموظفين أعلى من الحد الأعلى', 'aboveMaxCount', 'موظف', svg(...PERSON)), impact('good', 'قيمة التجاوز فوق الحد الأعلى', 'aboveMaxAmount', 'ريال', svg('M4 17L10 11L14 15L21 8', 'M15 8H21V14')))),
    ...SCALES.map(([key, name]) => card('سلم الرواتب — ' + name, el('div', { class: 'table-wrap' }, el('table', { class: 'scale-table' }, el('thead', { id: key + 'ScaleHead' }), el('tbody', { id: key + 'ScaleBody' }, el('tr', {}, el('td', {}, wait()))))))),
    card('ملاحظات توضيحية', el('div', { class: 'scale-note' }, ['يتم بناء السلالم بحيث تظهر كل درجة مرة واحدة فقط، مع تضمين جميع العائلات الوظيفية الواقعة ضمن نفس الدرجة.', 'يتم احتساب التموضع السوقي النهائي لكل درجة بناءً على متوسط التموضع المستهدف للعائلات الوظيفية التابعة لها.', 'يتم تحويل التموضع السوقي إلى قيمة مرجعية موحدة قبل احتساب المتوسط العام للدرجة.',
      'يتم تقريب التموضع النهائي إلى أقرب Percentile متاح ضمن بيانات السوق المعتمدة.', 'في حال تساوي المسافة بين فئتين سوقيتين، يتم اعتماد الفئة الأعلى دعمًا للتوجهات المستقبلية للسلم.'].map(t => el('p', {}, '• ' + t)))));
  SSPage.view.querySelectorAll('.scale-table').forEach(t => t.closest('.panel').classList.add('scale-card'));

  function drawScales() {
    const n = Number(steps.value), mid = Math.ceil(n / 2), all = session.getScales(), heads = ['الدرجة', 'مصدر البيانات', ...Array.from({ length: n }, (_, i) => i === 0 ? 'Min' : i + 1 === mid ? 'Med' : i + 1 === n ? 'Max' : 'Step ' + (i + 1))];
    SCALES.forEach(([key]) => {
      document.getElementById(key + 'ScaleHead').replaceChildren(el('tr', {}, heads.map(h => el('th', { scope: 'col' }, h))));
      document.getElementById(key + 'ScaleBody').replaceChildren(...all[key].map(r => el('tr', {}, el('td', { class: 'grade-cell' }, r.grade), el('td', {}, el('span', { class: 'source-badge source-' + r.source }, r.source === 'actual' ? 'سوقـي' : 'تقديري')), Array.from({ length: n }, (_, i) => el('td', {}, r.steps ? num(r.steps[i]) : '-')))));
    });
  }
  function drawImpact() {
    const all = session.getImpact();
    Object.entries(rows).forEach(([family, r]) => { r.count.textContent = num(all.byFamily[family].belowMinCount); r.amount.textContent = sar(all.byFamily[family].belowMinImpact); });
    set('belowMinCount', num(all.belowMinCount)); set('belowMinImpact', sar(all.belowMinImpact)); set('aboveMaxCount', num(all.aboveMaxCount)); set('aboveMaxAmount', sar(all.aboveMaxAmount));
  }
  function drawFamilies() {
    const positioning = session.getPositioning(); rows = {};
    families.replaceChildren(...session.getFamilies().map(f => {
      const count = el('td'), amount = el('td'); rows[f.family] = { count, amount };
      const pick = el('select', { class: 'positioning-select', 'data-family': f.family, 'aria-label': 'التموضع المستقبلي: ' + f.family, onchange: () => { chosen[f.family] = pick.value; session.setPositioning(f.family, pick.value); drawScales(); drawImpact(); keep(0); } }, LEVELS.map(p => el('option', { value: p, selected: p === positioning[f.family] }, p)));
      return el('tr', {}, el('td', {}, f.family), el('td', {}, el('span', { class: 'position-badge at-' + f.dominant.toLowerCase() }, f.dominant)), el('td', {}, String(f.employeeCount)), el('td', {}, pick), count, amount);
    }));
  }

  function refresh() { session.updateImpact(); drawScales(); drawImpact(); }

  // Settings are saved shortly after each change, one request at a time. A viewer can try values, but nothing is saved.
  let timer, dirty = false, saving = null;
  function keep(delay) { if (!store || !dirty && !changed()) return; dirty = true; clearTimeout(timer); timer = setTimeout(send, delay); }
  const state = () => ({ spread: good, steps: steps.value, positioning: Object.assign({}, chosen) }); let last;
  const changed = () => JSON.stringify(state()) !== last;
  function send() { clearTimeout(timer); return saving = saving || run().finally(() => { saving = null; }); }
  async function run() {
    try {
      while (dirty) { dirty = false; const now = state(); await store(now); last = JSON.stringify(now); }
      say(''); return true;
    } catch (e) { say('لم تُحفظ إعدادات السلم. ' + PSH.message(e)); scrollTo(0, 0); return false; }
  }
  // A page link clicked while a value is still being saved waits for it; closing the tab asks first.
  addEventListener('click', async e => {
    const a = e.target.closest('a[href]'); if (!a || a.download || !dirty && !saving || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); if (await send()) location.href = a.href;
  }, true);
  addEventListener('beforeunload', e => { if (dirty || saving) e.preventDefault(); });

  // The workbook library is loaded on the first export only.
  let library;
  const loadLibrary = () => library = library || new Promise((done, failed) => document.head.append(el('script', { src: 'vendor/xlsx.mini.min.js', onload: done, onerror: () => { library = null; failed(new Error('تعذر تجهيز ملف التصدير. حاول مرة أخرى.')); } })));
  async function exportAll() {
    save.disabled = true; say('');
    try {
      await loadLibrary();
      const book = XLSX.utils.book_new(), add = (name, sheet, widths) => { sheet['!cols'] = widths.map(wch => ({ wch })); XLSX.utils.book_append_sheet(book, sheet, name); }, positioning = session.getPositioning();
      add('Settings', XLSX.utils.aoa_to_sheet([['إعدادات بناء السلم', ''], ['نسبة التفاوت حول المتوسط', spread.value + '%'], ['عدد القفزات داخل الدرجة', steps.value], ['', ''], ['التموضع السوقي المستقبلي', ''], ...session.getFamilies().map(f => [f.family, positioning[f.family]])]), [35, 22]);
      SCALES.forEach(([key, name]) => add(name, XLSX.utils.table_to_sheet(document.getElementById(key + 'ScaleHead').parentNode), [12, 16, 14, 14, 14, 14, 14, 14, 14, 14, 14]));
      add('Affected Employees', XLSX.utils.aoa_to_sheet([['Employee ID', 'Employee Name', 'Job Title', 'Nationality', 'Job Family', 'Grade', 'Current Salary', 'Scale Min', 'Scale Max', 'Impact Type', 'Impact Amount'], ...session.getAffectedEmployeesForExport()]), [15, 30, 30, 15, 20, 12, 18, 18, 18, 15, 18]);
      XLSX.writeFile(book, 'Salary_Scales.xlsx');
    } catch (e) { say(PSH.message(e)); scrollTo(0, 0); } finally { save.disabled = false; }
  }

  SSPage.start(async ({ sb, org, say: show }) => {
    say = show;
    const loaded = await SSData.load(sb, org.id), server = SSCore.server, values = loaded ? loaded.values : [server.HEADERS], benchmark = server.getBenchmarkData(values);
    if (benchmark.data.length && !SSPage.hasMarket(benchmark.data)) say(SSPage.noMarket, 'info');
    badge.hidden = !(loaded && loaded.study.is_demo);
    session = core.createScaleSession(server.getSalaryScaleData(benchmark), benchmark.data);
    const kept = loaded ? loaded.study.scale_settings : {};
    if (usable(kept.spread || '')) { good = spread.value = String(kept.spread); session.setSpreadPercent(spread.value); }
    if (kept.steps) { steps.value = kept.steps; session.setStepCount(steps.value); }
    session.getFamilies().forEach(f => { const p = (kept.positioning || {})[f.family]; if (p) { chosen[f.family] = p; session.setPositioning(f.family, p); } });
    session.updateImpact(); last = JSON.stringify(state());
    if (loaded && org.role !== 'viewer') store = now => SSData.saveScaleSettings(sb, loaded.study, now);
    [spread, steps, print, save].forEach(n => { n.disabled = false; });
    drawFamilies(); drawScales(); drawImpact();
  });
})();
