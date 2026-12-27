// Message and units page: the text sent to unit managers, and the units of the study with their managers (OrgUnits.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, M = FTEMessages, view = FTEPage.view, MAIN = '— وحدة رئيسية —', TWICE = 'اسم الوحدة مكرر.';
  const total = el('div', { class: 'kpi-value' }, '—'), body = el('tbody'), feedback = el('div', { role: 'alert' }), rows = () => [...body.rows];
  const save = el('button', { disabled: true, onclick: submit }, 'حفظ والانتقال إلى إرسال الاستبانات'), back = el('a', { class: 'btn alt' }, 'العودة إلى معاينة الاستبانة');
  let ctx, keys = 0;

  // Names in brackets are filled in for every unit, so an edit that breaks one is undone, as in the original.
  function guarded(input, tokens) {
    let last = input.value;
    const set = v => { input.value = last = v; };
    input.addEventListener('input', () => { if (M.keeps(input.value, tokens)) { last = input.value; note(false); return; } const at = input.selectionStart; input.value = last; input.setSelectionRange(at, at); note(true); });
    const warn = el('p', { class: 'field-error', hidden: true }, 'الحقول بين الأقواس محمية، ولا يمكن حذفها أو تكرارها.'), note = on => { warn.hidden = !on; };
    return { set, warn };
  }
  const subject = el('input', { id: 'm_subject', maxlength: 300 }), text = el('textarea', { id: 'm_body', rows: 16, maxlength: 10000 }); subject.value = M.SUBJECT; text.value = M.BODY;
  const subjectBox = guarded(subject, M.SUBJECT_TOKENS), bodyBox = guarded(text, M.BODY_TOKENS);
  const HEAD = ['#', 'الوحدة التنظيمية', 'الوحدة الأعلى (إن وجدت)', 'اسم المسؤول', 'البريد الإلكتروني', 'حذف'];

  view.append(
    el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'إعداد الرسالة والوحدات التنظيمية'), el('p', { class: 'lead' }, 'أعد صيغة رسالة الاستبانة، وأضف الوحدات التنظيمية المشمولة في الدراسة، وحدد مسؤول كل وحدة وبريده الإلكتروني.')),
      FTEPage.stage()), el('div', { class: 'card kpi count' }, el('span', { class: 'ico i-grid' }), el('div', {}, el('div', { class: 'kpi-label' }, 'إجمالي الوحدات'), total)),
    el('div', { class: 'card part' }, el('div', { class: 'part-head' }, el('span', { class: 'ico i-mail' }), el('div', {}, el('h2', {}, 'صيغة رسالة الإرسال'), el('p', { class: 'lead' }, 'راجع العنوان والنص وعدلهما إذا رغبت. تُستخدم الصيغة نفسها لجميع الوحدات مع تخصيص بيانات كل مستلم تلقائيًا.')), el('span', { class: 'pill' }, 'قابلة للتعديل')), el('p', { class: 'hint' }, 'عند الإرسال بالبريد: يظهر النص بصيغة عامة لجميع الوحدات مع اسم كل مستلم ووحدته في بدايته، وعنوان الرسالة ثابت، وتُحذف الروابط، ويُضاف زر فتح الاستبانة تلقائياً. الحد الأعلى للنص 2,000 حرف.'),
      el('label', { for: 'm_subject' }, 'عنوان البريد الإلكتروني'), subject, subjectBox.warn, el('label', { for: 'm_body' }, 'نص الرسالة'), text, bodyBox.warn,
      el('p', { class: 'hint' }, 'تُستبدل هذه الحقول تلقائيًا لكل وحدة:'), el('div', { class: 'chips' }, M.BODY_TOKENS.map(t => el('span', {}, t)))),
    el('div', { class: 'card part' }, el('div', { class: 'part-head' }, el('span', { class: 'ico i-list' }), el('div', {}, el('h2', {}, 'الوحدات التنظيمية المشمولة بالدراسة'), el('p', { class: 'lead' }, 'أدخل الوحدات التنظيمية وحدد العلاقة الهرمية بينها، ثم أضف بيانات المسؤول الذي سيستلم رابط الاستبانة.')), el('span', { class: 'pill' }, 'هيكل الدراسة')),
      el('div', { class: 'frame' }, el('table', { class: 'stack fields units' }, el('thead', {}, el('tr', {}, HEAD.map(t => el('th', { scope: 'col' }, t)))), body)),
      el('div', { class: 'under' }, el('button', { type: 'button', class: 'alt add', onclick: () => { add().f.name.focus(); refresh(); } }, 'إضافة وحدة تنظيمية'), el('p', { class: 'hint' }, 'اختر "وحدة رئيسية" إذا لم تكن الوحدة تابعة لوحدة أخرى ضمن نطاق الدراسة.'))),
    feedback, el('div', { class: 'actions' }, save, back));

  function mark(input, wrong) { const td = input.parentNode; td.querySelector('.field-error')?.remove(); input.toggleAttribute('aria-invalid', !!wrong); if (wrong) td.append(el('p', { class: 'field-error' }, wrong)); }
  const name = r => r.f.name.value.trim(), byKey = k => rows().find(r => r.key === k);
  // A repeated name is marked on one line; correcting or deleting the other line settles it too.
  function settle() {
    const count = new Map(); rows().filter(name).forEach(r => count.set(key(r), (count.get(key(r)) || 0) + 1));
    rows().forEach(r => { if (r.f.name.parentNode.querySelector('.field-error')?.textContent === TWICE && !(count.get(key(r)) > 1)) mark(r.f.name, ''); });
    if (!body.querySelector('[aria-invalid]')) feedback.replaceChildren();
  }
  function refresh() { settle(); rows().forEach((r, i) => { r.cells[0].textContent = i + 1; }); total.textContent = rows().filter(name).length; }
  const key = r => name(r).replace(/\s+/g, ' ').toLowerCase();
  const under = (r, top) => { for (let p = r, n = 0; p && n < 1001; p = byKey(p.parent), n++) if (p === top) return true; return false; };
  // Choices are filled when the list opens: a thousand units would need a million of them. A unit cannot go under itself or its own branch.
  function choices(r) {
    const parent = byKey(r.parent);
    r.f.parent.replaceChildren(...[[ '', MAIN ], ...rows().filter(x => name(x) && !under(x, r)).map(x => [x.key, name(x)])].map(([v, t]) => el('option', { value: v }, t)));
    r.f.parent.value = parent && name(parent) ? r.parent : '';
  }
  const showParent = r => { const p = byKey(r.parent), t = p && name(p); r.f.parent.replaceChildren(el('option', { value: t ? r.parent : '' }, t || MAIN)); };
  function add(u = {}) {
    const f = { name: el('input', { maxlength: 200, placeholder: 'اسم الوحدة', oninput: () => { refresh(); rows().filter(x => x.parent === r.key).forEach(showParent); } }),
      parent: el('select', { onfocus: () => choices(r), onmousedown: ev => { if (document.activeElement !== ev.target) choices(r); }, onchange: ev => { r.parent = ev.target.value; } }, el('option', { value: '' }, MAIN)),
      manager: el('input', { maxlength: 150, placeholder: 'اسم المسؤول' }), email: el('input', { type: 'email', maxlength: 200, placeholder: 'name@example.com' }) };
    // an open link stops when the email changes, so the page says so before saving
    const waiting = u.id && (['أُرسل', 'لم يرد'].includes(u.response_status) || u.review_status === 'أُرسل للتعديل'), warn = el('p', { class: 'task-note', hidden: true }, 'عند الحفظ يتوقف الرابط المرسل سابقًا. أعد الإرسال من صفحة متابعة الردود.');
    if (waiting) f.email.addEventListener('input', () => { warn.hidden = f.email.value.trim().toLowerCase() === u.manager_email.toLowerCase(); });
    const sent = u.id && u.response_status !== 'لم يُرسل';
    const r = el('tr', {}, el('td', { class: 'no' }), Object.values(f).map((x, i) => { x.setAttribute('aria-label', HEAD[i + 1]); return el('td', { 'data-label': HEAD[i + 1] }, x); }),
      el('td', {}, el('button', { type: 'button', class: 'remove', disabled: !!sent, 'aria-label': 'حذف الوحدة', title: sent ? 'لا يمكن حذف وحدة تم إرسال الاستبانة لها.' : 'حذف', onclick: () => remove(r) }, '×')));
    Object.assign(r, { f, id: u.id || '', key: u.id || 'new-' + ++keys, parent: u.parent_id || '' });
    f.email.after(warn); f.name.value = u.name || ''; f.manager.value = u.manager_name || ''; f.email.value = u.manager_email || ''; body.append(r); return r;
  }
  function remove(r) {
    const branch = rows().filter(x => x.parent === r.key); r.remove(); branch.forEach(x => { x.parent = ''; showParent(x); });
    if (!body.rows.length) add(); refresh();
  }
  body.addEventListener('input', ev => { mark(ev.target, ''); feedback.replaceChildren(); });

  async function submit() {
    feedback.replaceChildren(); const say = t => feedback.replaceChildren(el('p', { class: 'msg err' }, t));
    const used = rows().filter(r => name(r) || r.f.manager.value.trim() || r.f.email.value.trim());
    rows().forEach(r => ['name', 'manager', 'email'].forEach(k => mark(r.f[k], '')));
    if (!used.length) { say('يرجى إضافة وحدة تنظيمية واحدة على الأقل.'); return rows()[0].f.name.focus(); }
    const names = used.map(key);
    used.forEach((r, i) => { mark(r.f.name, !name(r) ? 'مطلوب.' : names.indexOf(names[i]) !== i && TWICE); mark(r.f.manager, !r.f.manager.value.trim() && 'مطلوب.'); mark(r.f.email, !FTECore.isEmail(r.f.email.value) && 'بريد غير صحيح.'); });
    const first = body.querySelector('[aria-invalid]'); if (first) { say('يرجى استكمال الحقول المحددة، والتأكد من صحة البريد وعدم تكرار أسماء الوحدات.'); return first.focus(); }
    save.disabled = true;
    try { await busy('جارٍ حفظ الوحدات التنظيمية', () => FTEData.saveUnits(ctx.study, subject.value.trim(), text.value.trim(), used.map(r => ({ id: r.id, key: r.key, parent_key: r.parent, name: name(r), manager_name: r.f.manager.value.trim(), manager_email: r.f.email.value.trim() })))); }
    catch (e) { save.disabled = false; return say(message(e)); }
    location.assign(FTEPage.link(ctx.org.id, 'send.html', ctx.study.id));
  }

  FTEPage.start(async c => {
    ctx = c; back.href = FTEPage.link(c.org.id, 'preview.html', c.study.id);
    const units = await FTEData.readUnits(c.sb, c.study); units.forEach(add); if (!units.length) add(); rows().forEach(showParent); refresh();
    if (c.study.email_subject) subjectBox.set(c.study.email_subject); if (c.study.email_body) bodyBox.set(c.study.email_body);
    if (c.org.role === 'viewer') save.title = 'صلاحيتك مشاهدة فقط'; else save.disabled = false;
  });
})();
