// Step 4: employees and market positioning. Same table, filters and export as Employees.html in the Google tool.
(function () {
  const { el } = PSH;
  const COLUMNS = ['Employee ID', 'Employee Name', 'Job Title', 'Nationality', 'Job Family', 'Grade', 'Current Salary', 'P90', 'P75', 'P50', 'P25', 'P10', 'Current Positioning'], PART = 200;
  // On screen only (the owner's decision, SAL-031); the exported file keeps the original names.
  const TITLES = ['كود الموظف', 'اسم الموظف', 'المسمى الوظيفي', 'الجنسية', 'العائلة الوظيفية', 'الدرجة الوظيفية', 'الراتب الحالي', 'P90', 'P75', 'P50', 'P25', 'P10', 'التموضع الحالي'];
  let data = [], shown = [];
  const filter = (id, all, column) => ({ column, node: el('select', { id, 'aria-label': all, disabled: true, onchange: draw }, el('option', { value: '' }, all)) });
  const filters = [filter('filterFamily', 'كل العائلات', 'Job Family'), filter('filterGrade', 'كل الدرجات', 'Grade'), filter('filterNationality', 'كل الجنسيات', 'Nationality'), filter('filterPositioning', 'كل التموضعات', 'Current Positioning')];
  const search = el('input', { type: 'text', id: 'employeeSearch', 'aria-label': 'البحث في الموظفين', placeholder: 'ابحث باسم الموظف أو الكود أو المسمى...', oninput: draw });
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), save = el('button', { type: 'button', disabled: true, onclick: exportAll }, 'تصدير البيانات');
  const body = el('tbody', { id: 'employeesTableBody' }, el('tr', {}, el('td', { colspan: 13 }, el('div', { class: 'skeleton' })))), more = el('div');

  SSPage.view.append(
    el('div', { class: 'employees-head' }, el('div', { class: 'title-row' }, el('h1', {}, 'بيانات الموظفين والتموضع السوقي'), badge), el('p', {}, 'عرض تفصيلي لبيانات الموظفين والرواتب والتموضع السوقي.')),
    el('div', { class: 'panel employees-card' }, el('div', { class: 'filters' }, search, filters.map(f => f.node)), el('div', { class: 'export' }, save),
      el('div', { class: 'table-wrap' }, el('table', { class: 'employees-table' }, el('thead', {}, el('tr', {}, TITLES.map(c => el('th', { scope: 'col' }, c)))), body)), more));

  const cell = (row, c) => {
    if (c !== 'Current Positioning') return el('td', {}, el('bdi', {}, String(row[c] || '')));
    const p = String(row[c] || '').trim(); return el('td', {}, el('span', { class: 'position-badge' + (/^P(10|25|50|75|90)$/.test(p) ? ' at-' + p.toLowerCase() : '') }, p));
  };
  function draw() {
    const q = search.value.toLowerCase().trim();
    shown = data.filter(r => [r['Employee ID'], r['Employee Name'], r['Job Title']].join(' ').toLowerCase().includes(q) && filters.every(f => !f.node.value || String(r[f.column]) === f.node.value));
    body.replaceChildren(); watch.unobserve(more);
    if (!shown.length) body.append(el('tr', {}, el('td', { colspan: 13 }, data.length ? 'لا توجد نتائج مطابقة' : 'لا توجد بيانات'))); else grow();
  }
  // Rows are added in parts while scrolling; the table reads as one long list.
  function grow() {
    const from = body.children.length; body.append(...shown.slice(from, from + PART).map(r => el('tr', {}, COLUMNS.map(c => cell(r, c)))));
    watch.unobserve(more); if (from + PART < shown.length) watch.observe(more);
  }
  const watch = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) grow(); }, { rootMargin: '1500px' });

  // As in the original: every employee, whatever the filters show.
  function exportAll() {
    const line = r => COLUMNS.map(c => '"' + String(r[c] || '').replace(/"/g, '""') + '"').join(',') + '\n', url = URL.createObjectURL(new Blob(['\uFEFF' + COLUMNS.join(',') + '\n' + data.map(line).join('')], { type: 'text/csv;charset=utf-8;' }));
    el('a', { href: url, download: 'Employees_Report.csv' }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  SSPage.start(async ({ sb, org, say }) => {
    const loaded = await SSData.load(sb, org.id); data = loaded ? SSCore.server.getBenchmarkData(loaded.values).data : [];
    badge.hidden = !(loaded && loaded.study.is_demo); save.disabled = !data.length;
    filters.forEach(f => { f.node.append(...[...new Set(data.map(r => r[f.column]).filter(Boolean))].sort(f.column === 'Grade' ? (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }) : undefined).map(v => el('option', { value: v }, v))); f.node.disabled = !data.length; });
    if (data.length && !SSPage.hasMarket(data)) say(SSPage.noMarket, 'info');
    draw();
  });
})();
