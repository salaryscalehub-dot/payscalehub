// Step 3: review and update employees. Same rules and messages as EmployeeReview.html in the Google tool.
// Edits stay in this page until "save all"; market values and the change log are produced by core/server.js and the database.
(function () {
  const { el, busy, message } = PSH, core = SSCore.server;
  const NATIONALITIES = ['Saudi', 'Arab', 'Eastern', 'Western'], PART = 100;
  const str = v => String(v || '').trim(), low = v => str(v).toLowerCase();
  const salary = v => { const s = String(v || '').replace(/[,٬]/g, '').trim(), n = Number(s); return s === '' || isNaN(n) ? '' : n; };
  const show = v => { const n = salary(v); return n === '' ? '' : n.toLocaleString('en-US'); };

  let optionalGrade = false;   // a study with employees without grades accepts an empty grade
  let state = { rows: [], jobFamilies: [], grades: [] }, loaded = null, shown = [], added = 0, saving = false;

  const upload = el('a', { class: 'btn alt upload', hidden: true }, 'رفع ملف الموظفين');
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية');
  const ack = el('input', { type: 'checkbox', id: 'acknowledgeCheckbox', disabled: true });
  const add = el('button', { class: 'secondary', id: 'addEmployeeBtn', type: 'button', disabled: true }, el('span', { 'aria-hidden': 'true' }, '👤+'), 'إضافة موظف جديد');
  const save = el('button', { id: 'saveAllBtn', type: 'button', disabled: true }, el('span', { 'aria-hidden': 'true' }, '💾'), 'حفظ جميع التعديلات');
  const search = el('input', { type: 'text', id: 'employeeSearchInput', 'aria-label': 'البحث في الموظفين', placeholder: 'ابحث بكود الموظف أو الاسم أو المسمى الوظيفي' });
  const feedback = el('div', { class: 'feedback', 'aria-live': 'polite' }), body = el('tbody', {}, el('tr', {}, el('td', { colspan: 8 }, el('div', { class: 'skeleton' })))), more = el('div');
  const table = el('fieldset', { class: 'table-lock', disabled: true }, el('div', { class: 'table-wrap' }, el('table', { class: 'employee-review-table' },
    el('thead', {}, el('tr', {}, ['كود الموظف', 'اسم الموظف', 'المسمى الوظيفي', 'الجنسية', 'العائلة الوظيفية', 'الدرجة الوظيفية', 'الراتب الحالي', 'الإجراء'].map(t => el('th', { scope: 'col' }, t)))), body)));
  const lockTitle = el('strong', {}, 'يجب الإقرار أولاً قبل بدء التعديل'), lockText = el('span', {}, 'ضع علامة على الإقرار أعلاه لفتح بيانات الموظفين والسماح بالتعديل والإضافة والحذف.'), lock = el('div', { class: 'locked-layer' }, el('div', { class: 'locked-box' }, lockTitle, lockText));

  SSPage.view.append(
    el('div', { class: 'panel' }, el('div', { class: 'title-row' }, el('h1', {}, 'مراجعة وتحديث بيانات الموظفين'), badge), el('p', { class: 'employee-review-subtitle' }, 'يمكنك من هذه الصفحة مراجعة بيانات الموظفين الأساسية وتحديثها قبل الانتقال إلى صفحة بيانات الموظفين والتموضع السوقي.'), upload),
    el('div', { class: 'panel note-wrap' }, el('div', { class: 'note-title-row' }, el('span', { class: 'note-icon', 'aria-hidden': 'true' }, 'i'), el('h2', {}, 'ملاحظات مهمة قبل التعديل')), el('ul', { class: 'note-list' },
      el('li', {}, 'تعديل المسمى الوظيفي لا يؤدي تلقائياً إلى تعديل الدرجة الوظيفية.'),
      el('li', {}, 'تعديل الدرجة الوظيفية يتم من ضمن الدرجات المعتمدة في الدراسة فقط.'),
      el('li', {}, 'تحديث القيم السوقية الناتج عن تعديل الدرجة أو الجنسية سيظهر في الصفحة التالية: بيانات الموظفين والتموضع السوقي.'),
      el('li', {}, 'تعديل العائلة الوظيفية لا يغير القيم السوقية الحالية، لكنه يؤثر لاحقاً على تطوير سلم الرواتب.'),
      el('li', {}, 'إضافة موظف جديد تتطلب إدخال كافة بياناته الأساسية، والجنسية تكون من الخيارات: ', el('bdi', {}, 'Saudi / Arab / Eastern / Western'), '.'),
      el('li', {}, 'لن يتم حفظ أي تعديل على ', el('strong', {}, 'قاعدة بيانات الموظفين'), ' إلا بعد الضغط على زر ', el('strong', {}, 'حفظ جميع التعديلات'), '، وسيتم تسجيل جميع الإضافات والتعديلات والحذف في ', el('strong', {}, 'سجل التغييرات'), '.')),
      el('div', { class: 'note-divider' }), el('label', { class: 'employee-review-ack' }, ack, el('span', {}, 'أقر بأني قرأت الملاحظات أعلاه وفهمت أثر التعديلات على نتائج الدراسة.'))),
    el('div', { class: 'panel table-card' }, lock, el('div', { class: 'table-head' }, el('h2', {}, 'قاعدة بيانات الموظفين'), el('div', { class: 'table-actions' }, add, save)), feedback,
      el('div', { class: 'search' }, el('span', { 'aria-hidden': 'true' }, '⌕'), search), el('p', { class: 'search-note' }, 'يمكنك البحث السريع قبل التعديل أو الحذف أو الإضافة.'), table, more));

  // The code and the name stay in view while the table scrolls sideways (SAL-031); the name sits right after the code, whatever its width.
  const codeHead = table.querySelector('th'), grid = table.querySelector('table'); new ResizeObserver(() => grid.style.setProperty('--code', codeHead.offsetWidth + 'px')).observe(codeHead);

  function say(text, kind) { feedback.replaceChildren(text ? el('p', { class: kind || 'err' }, text) : ''); }
  const dropped = r => r._isNew && r._markedForDelete;   // added, then removed before any save: it never existed
  function dirty(r) {
    if (dropped(r)) return false;
    const o = r._original;
    return r._isNew || r._markedForDelete || ['jobTitle', 'jobFamily', 'nationality', 'grade'].some(k => String(r[k] || '') !== String(o[k] || '')) || salary(r.currentSalary) !== salary(o.currentSalary);
  }
  function accept(data) {
    state = data; optionalGrade = state.rows.some(r => !r.grade);
    state.rows.forEach(r => { r._original = Object.assign({}, r); r._isNew = r._markedForDelete = false; });
  }
  const matching = () => { const q = low(search.value); return state.rows.filter(r => !q || [r.employeeId, r.employeeName, r.jobTitle].map(low).join(' ').includes(q)); };
  function enable() { const on = ack.checked && !saving; table.disabled = add.disabled = save.disabled = !on; lock.hidden = ack.checked; }

  function drawRow(r) {
    const tr = el('tr', { 'data-row-key': r._clientKey, class: (r._isNew ? 'row-new ' : '') + (r._markedForDelete ? 'row-deleted' : '') });
    const change = (k, v) => { r[k] = v; say(''); };
    const text = (k, label) => el('input', { type: 'text', 'data-field': k, 'aria-label': label, placeholder: label, value: r[k] || '', oninput: ev => change(k, ev.target.value) });
    const pick = (k, label, options) => {
      const s = el('select', { 'data-field': k, 'aria-label': label, onchange: ev => change(k, ev.target.value) }, options.map(o => el('option', { value: o }, o || 'بلا درجة')));
      if (!options.includes(r[k])) s.prepend(el('option', { value: r[k] || '' }, r[k] || 'اختر'));   // show the stored value, not the first option
      s.value = r[k] || ''; return s;
    };
    const pay = el('input', { type: 'text', inputmode: 'decimal', 'data-field': 'currentSalary', 'aria-label': 'الراتب الحالي', placeholder: '0', value: show(r.currentSalary),
      oninput: ev => change('currentSalary', ev.target.value.replace(/[,٬]/g, '')), onblur: ev => { r.currentSalary = salary(ev.target.value); ev.target.value = show(r.currentSalary); } });
    tr.append(...[r._isNew ? text('employeeId', 'كود الموظف') : el('div', { class: 'readonly' }, el('bdi', {}, r.employeeId)), r._isNew ? text('employeeName', 'اسم الموظف') : el('div', { class: 'readonly' }, r.employeeName), text('jobTitle', 'المسمى الوظيفي'),
      pick('nationality', 'الجنسية', NATIONALITIES), pick('jobFamily', 'العائلة الوظيفية', state.jobFamilies), pick('grade', 'الدرجة الوظيفية', optionalGrade ? ['', ...state.grades] : state.grades), pay,
      el('button', { type: 'button', class: 'delete-btn' + (r._markedForDelete ? ' is-marked' : ''), 'data-action': 'toggleDelete', onclick: () => {
        r._markedForDelete = !r._markedForDelete; const fresh = drawRow(r); tr.replaceWith(fresh); fresh.querySelector('button').focus();
      } }, el('span', { 'aria-hidden': 'true' }, '🗑'), r._markedForDelete ? 'تراجع' : 'حذف')].map(c => el('td', {}, c)));
    return tr;
  }
  // Every row holds three lists, so rows are added in parts as the user scrolls down; the table reads as one long list.
  function draw() {
    shown = matching(); body.replaceChildren();
    if (!shown.length) body.append(el('tr', {}, el('td', { colspan: 8 }, state.rows.length ? 'لا توجد سجلات مطابقة للبحث الحالي.' : 'لا توجد بيانات موظفين.'))); else grow();
  }
  function grow(until) {
    const from = shown.length && body.children.length, to = Math.max(from + PART, until || 0);
    if (from < shown.length) body.append(...shown.slice(from, to).map(drawRow));
    watch.unobserve(more); if (to < shown.length) watch.observe(more);   // observing again reports at once if the end is still in view
  }
  const watch = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) grow(); }, { rootMargin: '1500px' });

  // Returns null, or { text, row, field } for the first problem.
  function problem() {
    const active = state.rows.filter(r => !r._markedForDelete), seen = new Set();
    if (!active.length) return { text: 'لا يمكن حفظ الصفحة بدون أي موظف فعال.' };
    for (let i = 0; i < active.length; i++) {
      const row = active[i], name = row.employeeId ? 'الموظف ' + row.employeeId : 'السجل الجديد رقم ' + (i + 1), bad = (text, field) => ({ text, row, field }), id = str(row.employeeId).toUpperCase();
      if (!id) return bad('يوجد موظف جديد بدون كود موظف.', 'employeeId');
      if (!str(row.employeeName)) return bad('يرجى إدخال اسم الموظف في ' + name + '.', 'employeeName');
      if (!str(row.jobTitle)) return bad('يرجى إدخال المسمى الوظيفي في ' + name + '.', 'jobTitle');
      if (!str(row.jobFamily)) return bad('يرجى اختيار العائلة الوظيفية في ' + name + '.', 'jobFamily');
      if (!str(row.nationality)) return bad('يرجى اختيار الجنسية في ' + name + '.', 'nationality');
      if (!str(row.grade) && !optionalGrade) return bad('يرجى اختيار الدرجة الوظيفية في ' + name + '.', 'grade');
      const pay = salary(row.currentSalary);
      if (pay === '' || pay < 0) return bad('الراتب الحالي غير صحيح في ' + name + '.', 'currentSalary');
      if (seen.has(id)) return bad('يوجد تكرار في كود الموظف: ' + id + '.', 'employeeId');
      seen.add(id);
      if (!NATIONALITIES.includes(str(row.nationality))) return bad('الجنسية غير صحيحة في ' + name + '.', 'nationality');
      if (str(row.grade) && !state.grades.includes(str(row.grade))) return bad('الدرجة الوظيفية غير معتمدة في ' + name + '.', 'grade');
      if (!state.jobFamilies.includes(str(row.jobFamily))) return bad('العائلة الوظيفية غير معتمدة في ' + name + '.', 'jobFamily');
    }
    return null;
  }
  // The row may be on another page or hidden by the search: bring it into view.
  function goTo(row, field) {
    const i = state.rows.indexOf(row); search.value = ''; draw(); if (i >= body.children.length) grow(i + 1);
    const cell = body.children[i].querySelector(`[data-field=${field}]`); if (cell) { cell.setAttribute('aria-invalid', 'true'); cell.focus({ preventScroll: true }); cell.scrollIntoView({ block: 'center' }); }
  }

  ack.addEventListener('change', () => { enable(); say(''); });
  search.addEventListener('input', draw);
  add.addEventListener('click', () => {
    state.rows.unshift({ _clientKey: 'NEW_' + ++added, _isNew: true, _markedForDelete: false, employeeId: '', employeeName: '', jobTitle: '', jobFamily: state.jobFamilies[0] || '', nationality: 'Saudi', grade: state.grades[0] || '', currentSalary: '', _original: {} });
    search.value = ''; say(''); draw(); body.querySelector('input').focus();
  });
  window.addEventListener('beforeunload', ev => { if (state.rows.some(dirty)) ev.preventDefault(); });

  SSPage.start(async ({ sb, org }) => {
    loaded = await SSData.load(sb, org.id);
    badge.hidden = !(loaded && loaded.study.is_demo);
    if (loaded) accept(core.getEmployeeEditorData(loaded.values));
    draw();
    const mayEdit = org.role === 'owner' || org.role === 'editor';
    upload.href = 'import.html?org=' + encodeURIComponent(org.id); upload.hidden = !(mayEdit && loaded);
    ack.disabled = !state.rows.length || !mayEdit;
    if (!mayEdit) { lockTitle.textContent = 'صلاحيتك للاطلاع فقط'; lockText.textContent = 'صلاحيتك في هذه الشركة لا تسمح بتعديل بيانات الموظفين.'; } else if (!state.rows.length) { lockTitle.textContent = 'لا توجد بيانات موظفين'; lockText.textContent = 'لم تُضف بيانات موظفين لهذه الشركة بعد.'; }
    save.addEventListener('click', async () => {
      const wrong = problem();
      if (wrong) { if (wrong.row) goTo(wrong.row, wrong.field); return say(wrong.text); }
      const rows = state.rows.filter(r => !dropped(r)).map(r => ({ _clientKey: r._clientKey, _isNew: r._isNew, _markedForDelete: r._markedForDelete, employeeId: str(r.employeeId), employeeName: str(r.employeeName), jobTitle: str(r.jobTitle),
        jobFamily: str(r.jobFamily), nationality: str(r.nationality), grade: str(r.grade), currentSalary: salary(r.currentSalary) }));
      say(''); saving = true; enable();
      try {
        loaded = await busy('جارٍ حفظ التعديلات', () => SSData.save(sb, loaded, { rows }));
        accept(core.getEmployeeEditorData(loaded.values)); draw(); say('تم حفظ جميع التعديلات بنجاح.', 'ok');
      } catch (e) { say('تعذر حفظ التعديلات: ' + message(e)); }
      finally { saving = false; enable(); }
    });
  });
})();
