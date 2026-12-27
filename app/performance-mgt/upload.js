// Upload of the employee file of one study (PER-021): template, reading in the browser, preview, then one save that replaces the employees of the study.
window.PERUpload = function ({ sb, study, rows: old, save, say }) {
  const { el, busy, message } = PSH, script = PERUpload.script, core = PERCore.importer, MB = 10, num = n => Number(n).toLocaleString('en-US'), technical = study.axis_technical;
  const out = el('div', { 'aria-live': 'polite' });
  const input = el('input', { type: 'file', id: 'employeeFile', accept: '.xlsx,.csv', onchange: () => { const f = input.files[0]; input.value = ''; if (f) read(f); } });
  const drop = el('label', { class: 'drop' }, input, el('strong', {}, 'اضغط لاختيار الملف، أو اسحبه إلى هنا'), el('span', {}, 'إكسل ', el('bdi', {}, 'xlsx'), ' أو ', el('bdi', {}, 'CSV'), '، حتى 5,000 موظف و10 ميجابايت'));
  ['dragover', 'dragleave', 'drop'].forEach(t => drop.addEventListener(t, ev => { ev.preventDefault(); drop.classList.toggle('over', t === 'dragover'); if (t === 'drop' && ev.dataTransfer.files[0]) read(ev.dataTransfer.files[0]); }));
  const close = el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إغلاق'), foot = el('div', { class: 'row end' }, close);
  const box = el('dialog', { class: 'wide', 'aria-label': 'رفع ملف الموظفين' }, el('h2', {}, 'رفع ملف الموظفين'),
    el('p', {}, 'يحل الملف محل قائمة موظفي هذه الدراسة. نفحصه ونعرض النتيجة أولاً، ولا يُحفظ شيء قبل موافقتك.'),
    el('p', { class: 'hint' }, 'الأعمدة اللازمة، بأي ترتيب: ' + core.fields(technical).map(f => f[1]).join('، ') + '.'),
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'alt blue', onclick: () => PERUpload.template(technical, tell) }, 'تحميل النموذج')), drop, out,
    foot);
  box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  const tell = (text, ...more) => out.replaceChildren(...[el('p', { class: 'msg err', role: 'alert' }, text), ...more].filter(Boolean));

  async function tablesOf(file) {
    if (file.size > MB * 1048576) throw new Error('حجم الملف أكبر من 10 ميجابايت.');
    const bytes = await file.arrayBuffer(), b = new Uint8Array(bytes);
    if (!b.length) throw new Error('الملف فارغ.');
    if (b[0] === 0xD0 && b[1] === 0xCF) throw new Error('هذا ملف إكسل قديم أو محمي بكلمة مرور. احفظه من إكسل بصيغة xlsx دون كلمة مرور، ثم ارفعه.');
    if (b[0] !== 0x50 || b[1] !== 0x4B) { if (/\.xlsx?$/i.test(file.name) || b.slice(0, 1000).includes(0) && !(b[0] >= 0xFE)) throw new Error('تعذرت قراءة الملف. ارفع ملف إكسل بصيغة xlsx أو ملف CSV.'); return [core.parseCsv(core.decode(bytes))]; }
    await script('vendor/read-excel-file.min.js');
    try { return (await readXlsxFile(new Blob([bytes]))).map(s => s.data); } catch (e) { throw new Error('تعذرت قراءة ملف إكسل. افتحه في إكسل واحفظه من جديد بصيغة xlsx، ثم ارفعه.'); }
  }
  // Who has goals, evaluations or links now. The API returns at most 1000 rows per request.
  async function used() {
    const all = async (table, columns, order) => { const rows = []; for (;;) { let q = sb.from(table).select(columns).eq('study_id', study.id); order.forEach(o => { q = q.order(o); }); const { data, error } = await q.range(rows.length, rows.length + 999); if (error) throw error; rows.push(...data); if (data.length < 1000) return rows; } };
    if (!old.length) return { goals: [], evaluations: [], links: [] };
    const [goals, evaluations, links] = await Promise.all([all('per_goals', 'employee_number', ['row_no']), all('per_evaluations', 'employee_number, evaluator_number', ['row_no']), all('per_links', 'employee_number, purpose', ['employee_number', 'purpose'])]);
    return { goals: goals.map(x => x.employee_number), evaluations: evaluations.map(x => ({ employee: x.employee_number, evaluator: x.evaluator_number })), links: links.map(x => x.employee_number) };
  }
  let reading = false;
  async function read(file) {
    if (reading) return; reading = true; out.replaceChildren(); foot.replaceChildren(close);
    try {
      const [r, now] = await busy('جارٍ قراءة الملف وفحصه', async () => { const r = core.check(await tablesOf(file), technical, study.top_manager); return [r, r.problem || r.errors.length ? null : await used()]; });
      if (r.problem) tell(r.problem, r.missing.length ? el('ul', {}, r.missing.map(t => el('li', {}, t))) : ''); else preview(file.name, r, now);
      if (r.problem) out.prepend(titled(file.name));
    } catch (e) { tell(message(e)); out.prepend(titled(file.name)); } finally { reading = false; }
  }
  const titled = name => el('h3', {}, 'نتيجة فحص الملف: ', el('bdi', {}, name));
  const table = (head, items, row) => { const t = PERPage.table(head, row, '', 10); t.draw(items); return t.node; };
  const problems = list => table(['رقم الصف', 'الرقم الوظيفي', 'الاسم', 'الملاحظة'], list, x => [String(x.line), el('bdi', {}, x.number || '—'), x.name || '—', x.why.join('. ')]);

  function preview(name, r, now) {
    const total = r.rows.length, ignored = r.ignored.length > 0 && el('p', { class: 'hint' }, 'أعمدة لن تُستورد: ' + r.ignored.slice(0, 10).join('، ') + (r.ignored.length > 10 ? '، وغيرها' : '') + '.');
    if (r.errors.length) {
      tell('لم يُحفظ شيء. في الملف أخطاء تمنع الحفظ. صحّحها ثم ارفعه من جديد.', el('h3', {}, 'أخطاء تمنع الحفظ (' + num(r.errors.length) + ' من أصل ' + num(total) + ')'), problems(r.errors),
        r.warnings.length > 0 && el('h3', {}, 'تنبيهات لا تمنع الحفظ (' + num(r.warnings.length) + ')'), r.warnings.length > 0 && problems(r.warnings));
      return out.prepend(titled(name));
    }
    const c = core.compare(r.rows, old, now), who = l => l.slice(0, 8).map(x => (x.employee_name || '—') + ' (' + x.employee_number + ')').join('، ') + (l.length > 8 ? '، وغيرهم' : '');
    const top = study.top_manager && old.some(x => x.employee_number === study.top_manager) && c.removed.some(x => x.employee_number === study.top_manager);
    const effects = [
      c.zeros.length && 'أرقام تغيّرت أصفارها الأولى: ' + c.zeros.slice(0, 5).map(z => z[0] + ' صار ' + z[1]).join('، ') + '. تُعد أشخاصاً جدداً. إن كان إكسل قد حذف الأصفار فصحّح الملف قبل الحفظ.',
      c.removed.length && 'سيُحذف من الدراسة ' + num(c.removed.length) + ': ' + who(c.removed) + '.',
      top && 'منهم المسؤول الإداري الأعلى. حدد غيره بعد الحفظ.',
      (c.removedWithGoals || c.removedRated) && 'من المحذوفين ' + num(c.removedWithGoals) + ' لهم أهداف، و' + num(c.removedRated) + ' لهم تقييمات. تبقى محفوظة، وتعود إليهم إن أُعيدت أرقامهم.',
      c.replaced.length && 'أرقام صارت لأشخاص آخرين (تغيّر الاسم والبريد معاً): ' + num(c.replaced.length) + ': ' + who(c.replaced) + '.' + (c.replacedWithData ? ' منها ' + num(c.replacedWithData) + ' عليها أهداف أو تقييمات سابقة، وستظهر للشخص الجديد.' : ''),
      c.links && 'ستتوقف روابط عددها ' + num(c.links) + '، وتنشئ غيرها عند الحاجة.',
      c.lostEvaluations && 'تقييمات بدأها أو أنجزها مديرون لن يبقوا مديرين لأصحابها: ' + num(c.lostEvaluations) + '. لن تدخل في الحساب، ويُطلب التقييم من المدير الجديد. النتائج الصادرة لا تتغير حتى يُعاد التقييم.'].filter(Boolean);
    const agree = effects.length > 0 && el('input', { type: 'checkbox', id: 'agree', onchange: () => { go.disabled = !agree.checked; } });
    const go = el('button', { type: 'button', id: 'saveFile', disabled: !!agree, onclick: async () => { try { await save(r.rows, 'حُفظ ملف الموظفين، وعددهم ' + num(total) + (r.warnings.length ? '، منهم ' + num(r.warnings.length) + ' تحتاج بياناتهم إلى تصحيح أو إكمال.' : '.')); } catch (e) { note.replaceChildren(el('p', { class: 'msg err', role: 'alert' }, message(e))); } } }, 'حفظ الموظفين (' + num(total) + ')'), note = el('div');
    out.replaceChildren(...[titled(name),
      el('div', { class: 'kpis' }, PERPage.kpi('موظفون في الملف', num(total)), PERPage.kpi('جدد', num(c.added)), PERPage.kpi('تتغير بياناتهم', num(c.changed)), PERPage.kpi('سيُحذفون', num(c.removed.length))), ignored,
      r.warnings.length > 0 && [el('h3', {}, 'صفوف تحتاج إلى تصحيح أو إكمال (' + num(r.warnings.length) + ')'), el('p', { class: 'hint' }, 'يمكنك حفظها وتصحيحها في الصفحة، أو تصحيح الملف ورفعه من جديد.'), problems(r.warnings)],
      el('details', {}, el('summary', {}, 'معاينة البيانات'), table(core.fields(technical).map(f => f[1]), r.rows, x => core.fields(technical).map(([f]) => el('bdi', {}, x[f] || '—')))),
      effects.length > 0 && el('div', { class: 'msg warn', id: 'effects' }, el('strong', {}, 'قبل الحفظ، انتبه إلى أثره:'), el('ul', {}, effects.map(t => el('li', {}, t))), el('label', { class: 'choice' }, agree, 'اطلعت على الأثر وأوافق عليه')),
      note].flat().filter(Boolean));
    foot.replaceChildren(close, go); out.scrollIntoView({ block: 'nearest' });
  }
};
(function () {
  const { el } = PSH, scripts = {};
  const script = PERUpload.script = src => scripts[src] = scripts[src] || new Promise((done, failed) => document.head.append(el('script', { src, onload: done, onerror: () => { delete scripts[src]; failed(new Error('تعذر تجهيز قارئ الملفات. حاول مرة أخرى.')); } })));
  // The empty file to fill in. tell(text) shows a problem.
  PERUpload.template = async function (technical, tell) {
    try {
      await PSH.busy('جارٍ تجهيز النموذج', () => script('vendor/xlsx.mini.min.js'));
      const core = PERCore.importer, F = core.fields(technical), sheet = XLSX.utils.aoa_to_sheet([F.map(f => f[1])]), last = 500;
      // number columns are text cells, so Excel keeps zeros at the start
      F.forEach(([f], c) => { if (/_number$/.test(f)) for (let r = 1; r <= last; r++) sheet[XLSX.utils.encode_cell({ r, c })] = { t: 's', v: '', z: '@' }; });
      sheet['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: last, c: F.length - 1 } }); sheet['!cols'] = F.map(() => ({ wch: 26 }));
      const NOTE = { employee_number: 'لازم، ولا يتكرر', manager_number: 'الرقم الوظيفي للمدير كما هو في العمود الأول. يُترك فارغاً للمسؤول الإداري الأعلى فقط' };
      const help = XLSX.utils.aoa_to_sheet([['العمود', 'المطلوب', 'مثال'], ...F.map(f => [f[1], NOTE[f[0]] || 'لازم', f[3]])]); help['!cols'] = [{ wch: 28 }, { wch: 70 }, { wch: 24 }];
      const book = XLSX.utils.book_new(); book.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(book, sheet, 'الموظفون'); XLSX.utils.book_append_sheet(book, help, 'تعليمات'); XLSX.writeFile(book, 'نموذج موظفي إدارة الأداء.xlsx');
    } catch (e) { tell(PSH.message(e)); }
  };
})();
