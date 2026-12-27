// "Upload your employees' file" on the employees page. The file is read and checked in the browser, and nothing is stored before the page is saved.
// ctx: { sb, study, rows(): the rows in the table now, accept(rows, name), close(), clear(): removes the page's last error }
INCUI.upload = function ({ sb, study, rows, accept, close, clear }) {
  const { el, busy, message } = PSH, { num, script } = INCUI, people = INCCore.people, checks = INCCore.checks, isBonus = study.studyType === 'Bonus', ref = checks.reference(study), key = checks.performanceKey(study), MB = 10;
  const titles = Object.values(people.FIELDS).map(f => f[0]), feedback = el('div', { class: 'feedback', role: 'alert' }), result = el('div', { class: 'file-result' }); let reading = false;
  const say = (text, kind, ...more) => feedback.replaceChildren(text ? el('div', { class: 'msg ' + (kind || 'err') }, text, more) : '');

  const input = el('input', { type: 'file', id: 'employeeFile', accept: '.xlsx,.csv', onchange: () => { const f = input.files[0]; input.value = ''; if (f) read(f); } });
  const drop = el('label', { class: 'drop' }, input, INCUI.icon('upload'), el('strong', {}, 'اضغط لاختيار الملف، أو اسحبه إلى هنا'), el('span', {}, 'ملف إكسل بامتداد ', el('bdi', {}, 'xlsx'), ' أو ملف ', el('bdi', {}, 'CSV'), '، حتى 10,000 موظف و10 ميجابايت'));
  for (const t of ['dragover', 'dragleave', 'drop']) drop.addEventListener(t, ev => { ev.preventDefault(); drop.classList.toggle('over', t === 'dragover'); if (t === 'drop' && ev.dataTransfer.files[0]) read(ev.dataTransfer.files[0]); });

  async function tablesOf(file) {
    if (file.size > MB * 1048576) throw new Error('حجم الملف أكبر من 10 ميجابايت.');
    const bytes = await file.arrayBuffer(), b = new Uint8Array(bytes);
    if (!b.length) throw new Error('الملف فارغ.');
    if (b[0] === 0xD0 && b[1] === 0xCF) throw new Error('هذا ملف إكسل قديم أو محمي بكلمة مرور. احفظه من إكسل بصيغة xlsx دون كلمة مرور، ثم ارفعه.');
    if (b[0] !== 0x50 || b[1] !== 0x4B) { if (/\.xlsx?$/i.test(file.name) || (b.slice(0, 1000).includes(0) && b[0] < 0xFE)) throw new Error('تعذرت قراءة الملف. ارفع ملف إكسل بصيغة xlsx أو ملف CSV.'); return [people.parseCsv(people.decode(bytes))]; }
    const readXlsx = await script('read-excel-file.min.js', 'readXlsxFile');
    try { return (await readXlsx(new Blob([bytes]))).map(s => s.data); } catch (e) { throw new Error('تعذرت قراءة ملف إكسل. افتحه في إكسل واحفظه من جديد بصيغة xlsx، ثم ارفعه.'); }
  }
  async function read(file) {
    if (reading) return; reading = true; say(''); clear(); result.replaceChildren();
    try {
      if (await INCData.needsNewPassword(sb)) return say('لحماية بيانات موظفيك، غيّر كلمة المرور الأولى مرة واحدة قبل رفع الملف، ثم عد إلى هذه الصفحة. ', 'info', el('a', { href: '../#password' }, 'تغيير كلمة المرور'));
      const r = await busy('جارٍ قراءة الملف وفحصه', async () => people.fromFile(study, await tablesOf(file)));
      if (r.problem) say(r.problem, 'err', r.missing.length > 0 && el('ul', { class: 'columns' }, r.missing.map(t => el('li', {}, t)))); else draw(file.name, r);
    } catch (e) { say(message(e)); } finally { reading = false; (feedback.textContent ? feedback : result).scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }

  function draw(name, { list, notes }) {
    const good = list.filter(x => !x.why.length), bad = list.filter(x => x.why.length), now = rows(), count = (label, n, cls) => el('div', { class: 'count ' + (cls || '') }, el('b', {}, num(n)), label);
    const spread = (options, field) => options.map(o => [o, good.filter(x => x.row[field] === o.code).length]).filter(x => x[1]).map(([o, n]) => `${o.label} (${num(n)})`).join('، ');
    const put = (label, chosen, cls) => el('button', { type: 'button', class: cls, onclick: () => accept(chosen.map(x => x.row), name) }, label), diff = people.compare(list.map(x => x.row), now, key);
    result.replaceChildren(...[el('h3', {}, 'نتيجة فحص الملف'), el('p', { class: 'hint' }, 'الملف: ', el('bdi', {}, name)),
      el('div', { class: 'file-counts' }, count('سجل في الملف', list.length), count('سجل سليم', good.length, 'ok'), count('سجل يحتاج تصحيحاً', bad.length, bad.length ? 'bad' : ''), count('في الجدول الآن', now.length)),
      notes.length > 0 && el('ul', { class: 'msg warn file-notes' }, notes.map(t => el('li', {}, t))),
      good.length > 0 && el('dl', { class: 'spread' }, el('dt', {}, 'الدرجات أو الفئات'), el('dd', {}, spread(ref.groups, 'groupCode')), el('dt', {}, 'مستويات الأداء'), el('dd', {}, spread(ref.levels, key))),
      bad.length > 0 && [el('h3', {}, 'السجلات التي تحتاج تصحيحاً'), el('p', { class: 'hint' }, 'صحّحها في ملفك وارفعه من جديد، أو انقلها إلى الجدول وصحّحها هناك.' + (bad.length > 200 ? ` نعرض أول 200 من ${num(bad.length)}.` : '')),
        el('div', { class: 'scroll wrong-rows' }, INCUI.table(['رقم الصف', 'الرقم الوظيفي', 'اسم الموظف', 'السبب'], el('tbody', {}, bad.slice(0, 200).map(x => el('tr', {}, el('td', {}, String(x.line)), el('td', {}, el('bdi', {}, x.row.employeeId || '-')), el('td', {}, el('bdi', {}, x.row.employeeName || '-')), el('td', {}, x.why.join('، ').replace(/-?[A-Za-z]*\d(?:[\dA-Za-z.,/-]*[\dA-Za-z])?/g, '\u2066$&\u2069')))))))],
      el('p', {}, now.length ? `سيحل الملف محل الموظفين في الجدول: إضافة ${num(diff.added)}، وتغيير ${num(diff.changed)}، وحذف ${num(diff.removed)} غير موجودين في الملف.` : 'سينتقل موظفو الملف إلى الجدول.', ' ولا يُحفظ شيء قبل أن تحفظ الصفحة.'),
      el('div', { class: 'row' }, put(bad.length ? `نقل كل السجلات (${num(list.length)}) وتصحيحها في الجدول` : `اعتماد ${INCUI.people(good.length, true)}`, list), bad.length > 0 && good.length > 0 && put(`نقل السليمة فقط (${num(good.length)})`, good, 'alt'))].flat().filter(Boolean));
  }

  async function template() {
    try {
      const X = await busy('جارٍ تجهيز النموذج', () => script('xlsx.mini.min.js', 'XLSX')), book = X.utils.book_new(), sheet = X.utils.aoa_to_sheet([titles]), sample = [ref.groups[0].code, ref.levels[0]];
      const help = X.utils.aoa_to_sheet([['العمود', 'المطلوب', 'مثال'], [titles[0], 'لازم، ولا يتكرر', '1001'], [titles[1], 'لازم', 'موظف 1'], [titles[2], 'لازم: كود من القائمة أدناه', sample[0]], [titles[3], 'لازم: الراتب الشهري بالريال، أكبر من صفر', '9500'],
        [titles[4], 'لازم: سنة ثم شهر ثم يوم بالميلادي', '2020-03-25'], [titles[5], 'لازم: ' + (isBonus ? 'رمز' : 'مستوى') + ' من القائمة أدناه', isBonus ? sample[1].code : sample[1].label], [],
        ['الدرجات أو الفئات المعتمدة في هذه الدراسة', 'الوصف'], ...ref.groups.map(g => [g.code, g.label]), [], ['مستويات الأداء المعتمدة في هذه الدراسة', 'الوصف'], ...ref.levels.map(p => isBonus ? [p.code, p.label] : [p.label, ''])]);
      sheet['!cols'] = titles.map((t, i) => ({ wch: i === 1 ? 30 : 20 })); help['!cols'] = [{ wch: 42 }, { wch: 44 }, { wch: 16 }];
      book.Workbook = { Views: [{ RTL: true }] }; X.utils.book_append_sheet(book, sheet, 'الموظفون'); X.utils.book_append_sheet(book, help, 'تعليمات'); X.writeFile(book, isBonus ? 'نموذج_موظفي_البونص.xlsx' : 'نموذج_موظفي_الزيادة.xlsx');
    } catch (e) { say(message(e)); }
  }

  return el('section', { class: 'card upload-box', 'data-view': true, 'aria-labelledby': 'upload_title' }, el('div', { class: 'head' }, el('h2', { id: 'upload_title' }, INCUI.icon('upload'), 'ارفع ملف موظفيك'), el('div', { class: 'row' }, el('button', { type: 'button', class: 'alt', onclick: template }, 'تحميل النموذج'), study.employees.length > 0 && el('button', { type: 'button', class: 'alt', onclick: close }, 'إغلاق'))),
    el('p', { class: 'hint' }, 'نفحص الملف ونعرض عليك النتيجة أولاً. الأعمدة المطلوبة بأي ترتيب:'), el('ul', { class: 'columns' }, titles.map(t => el('li', {}, t))), drop, feedback, result);
};
