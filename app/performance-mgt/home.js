// Page 1: the company's studies, and the results of the chosen one. All figures come from per_study_summary in the database; nothing is calculated here.
PERPage.start(async ({ sb, org, say, canEdit, go }) => {
  const { el, message, rpc, busy } = PSH, all = await PERData.studies(sb, org.id);
  const month = d => d ? d.slice(5, 7) + '/' + d.slice(0, 4) : '—';
  const badge = s => el('span', { class: 'tag ' + (s === 'نشطة' ? 'paid' : 'trial') }, s);
  const kpi = PERPage.kpi;
  const count = s => all.filter(x => x.status === s).length;
  const results = el('section', { class: 'plain', 'aria-live': 'polite' }), body = el('tbody');

  // One hue: the bars show size only. Each bar carries its value as text, so colour is never needed to read it.
  const bars = (title, rows, max, tone) => el('div', { class: 'card' }, el('h3', {}, title), rows.length
    ? el('ul', { class: 'bars ' + tone }, rows.map(r => { const fill = el('i'); fill.style.width = Math.max(0, Math.min(100, r.value / max * 100)) + '%'; return el('li', { title: r.label + ': ' + r.display }, el('span', {}, r.label), el('div', { class: 'track', 'aria-hidden': 'true' }, fill), el('b', {}, String(r.display))); }))
    : el('p', { class: 'hint' }, 'لا توجد نتائج مكتملة حتى الآن.'));

  let asked = 0;
  async function show(study) {
    const turn = ++asked;
    body.querySelectorAll('tr').forEach(r => r.classList.toggle('is-current', r.dataset.id === study.id));
    results.replaceChildren(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const r = await rpc('per_study_summary', { p_study: study.id });
      if (turn !== asked) return;                       // another study was chosen meanwhile
      const s = r.stats, scores = s.completed && r.scores || [], share = s.total ? Math.round(s.completed / s.total * 100) : 0;
      results.replaceChildren(
        el('div', { class: 'head' }, el('div', {}, el('h2', {}, 'نتائج: ' + study.study_name), el('p', { class: 'lead' }, 'النتائج النهائية المحفوظة لهذه الدراسة.')), study.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية')),
        el('div', { class: 'kpis' }, kpi('الموظفون المشمولون', s.total, 'دون المسؤول الإداري الأعلى', 'users', 'blue', true), kpi('التقييمات المكتملة', s.completed, share + '% من المشمولين', 'check', 'green', true), kpi('التقييمات غير المكتملة', s.incomplete, 'لم تصدر نتيجتها النهائية', 'clock', 'red', true), kpi('الاعتراضات المفتوحة', s.openObjections, 'مفتوحة أو قيد المعالجة', 'alert', 'amber', true)),
        el('div', { class: 'charts' }, bars('متوسط النتيجة حسب الإدارة', r.departments.map(x => ({ ...x, display: x.value === null ? 'محجوب' : x.value.toFixed(1) + '%' })), 100, 'green'),
          bars('عدد الموظفين حسب النتيجة', scores.map(x => ({ ...x, display: String(x.value) })), Math.max(1, ...scores.map(x => x.value)), 'blue')),
        !r.departments.some(x => x.value === null) ? '' : el('p', { class: 'hint' }, 'يُحجب متوسط الإدارة التي فيها أقل من ثلاث نتائج، حفاظاً على خصوصية الموظفين.'));
    } catch (e) { if (turn === asked) results.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
  }

  function create() {
    const field = (id, label, attrs) => [el('label', { for: id }, label), el('input', { id, name: id, ...attrs })];
    const err = el('div', { role: 'alert' }), box = el('dialog', { 'aria-label': 'إنشاء دراسة جديدة' }, el('h2', {}, 'إنشاء دراسة جديدة'), err, el('form', { onsubmit: async ev => {
      ev.preventDefault(); err.replaceChildren();
      const f = Object.fromEntries(new FormData(ev.target));
      if (f.start && f.end && f.end < f.start) { err.replaceChildren(el('p', { class: 'msg err' }, 'تاريخ النهاية يجب ألا يسبق تاريخ البداية.')); return document.getElementById('end').focus(); }
      try { const id = await busy('جارٍ إنشاء الدراسة', () => rpc('per_create_study', { p_org: org.id, p_name: f.name, p_cycle: f.cycle, p_start: f.start || null, p_end: f.end || null })); go('settings', 'أُنشئت الدراسة. حدد الآن عناصر التقييم ومن يقيّم.', id); }
      catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
    } }, field('name', 'اسم الدراسة', { required: true, maxlength: 200 }), field('cycle', 'اسم دورة الأداء', { required: true, maxlength: 200, placeholder: 'مثال: الدورة السنوية' }),
      el('div', { class: 'pair' }, el('div', {}, field('start', 'تاريخ البداية', { type: 'date' })), el('div', {}, field('end', 'تاريخ النهاية', { type: 'date' }))),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', {}, 'إنشاء الدراسة'))));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }

  // Owner only, and for good. The database checks both again.
  async function remove(x) {
    if (!await PERPage.confirm('حذف الدراسة نهائياً', ['ستُحذف الدراسة «' + x.study_name + '» مع موظفيها وأهدافها وتقييماتها ونتائجها واعتراضاتها. تتوقف كل روابطها، وتُلغى رسائلها التي لم تُرسل بعد.', 'لا يمكن استرجاعها بعد الحذف. إن أردت نسخة من النتائج فصدّرها إلى إكسل أولاً.'], 'حذف الدراسة نهائياً', 'إبقاء الدراسة', 'red')) return;
    say('');
    try { await busy('جارٍ حذف الدراسة', () => rpc('per_delete_study', { p_study: x.id, p_version: x.version })); go('home', 'حُذفت الدراسة «' + x.study_name + '».'); }
    catch (e) { say(e.code === 'PT409' ? 'لم تُحذف الدراسة «' + x.study_name + '»، لأنها عُدّلت بعد أن فتحت القائمة. حدّث الصفحة وراجع الدراسة، ثم احذفها إن أردت.' : message(e)); }
  }

  body.append(...all.map(x => el('tr', { 'data-id': x.id },
    el('td', {}, el('strong', {}, x.study_name)), el('td', {}, x.cycle_name || '—'), el('td', {}, el('bdi', { dir: 'ltr' }, month(x.start_date)), ' إلى ', el('bdi', { dir: 'ltr' }, month(x.end_date))),
    el('td', {}, badge(x.status)), el('td', {}, el('div', { class: 'foot' }, el('button', { class: 'alt green', onclick: () => show(x) }, 'عرض النتائج'), el('button', { class: 'alt blue', onclick: () => go('settings', '', x.id) }, 'فتح الدراسة'), org.role === 'owner' && el('button', { class: 'alt red danger', 'aria-label': 'حذف الدراسة «' + x.study_name + '»', onclick: () => remove(x) }, 'حذف'))))));
  PERPage.show(
    el('div', { class: 'head top' }, el('div', {}, PERPage.crumb('ملخص الدراسات'), el('h1', {}, 'ملخص الدراسات'), el('p', { class: 'lead' }, 'متابعة دورات الأداء ونتائجها من مكان واحد.')), canEdit && el('button', { onclick: create }, 'إنشاء دراسة')),
    el('div', { class: 'kpis three' }, kpi('إجمالي الدراسات', all.length, 'كل الدراسات المسجلة', 'folder', 'blue', true), kpi('الدراسات النشطة', count('نشطة'), 'دورات قيد التنفيذ', 'play', 'green', true), kpi('الدراسات المسودة', count('مسودة'), 'بانتظار الإعداد', 'pencil', 'amber', true)),
    all.length ? el('section', {}, el('h2', {}, 'الدراسات'), el('div', { class: 'card scroll studies' }, el('table', {}, el('thead', {}, el('tr', {}, ['الدراسة', 'دورة الأداء', 'الفترة', 'الحالة', 'الإجراءات'].map(t => el('th', { scope: 'col' }, t)))), body))) : el('div', { class: 'card empty-box' }, PERPage.icon('folder', 'blue'), el('p', {}, 'لا توجد دراسات حتى الآن.' + (canEdit ? ' اضغط على «إنشاء دراسة» للبدء.' : ''))),
    results);
  if (all.length) await show(all[all.length - 1]);
});
