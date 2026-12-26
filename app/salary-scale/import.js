// Upload of the employee file, opened from step 3. The file is read and checked in the browser; nothing is stored before the user approves the result.
(function () {
  const { el, busy, message } = PSH, core = SSCore.importer, MB = 10;
  // "5 موظفين" but "15 موظفاً" and "100 موظف"
  const people = n => { const r = n % 100; return n === 1 ? 'موظف واحد' : n === 2 ? 'موظفين اثنين' : num(n) + (r > 2 && r < 11 ? ' موظفين' : r > 10 ? ' موظفاً' : ' موظف'); };
  const num = v => Number(v).toLocaleString('en-US'), panel = (title, ...rest) => el('div', { class: 'panel' }, el('h2', {}, title), rest);
  let sb, org, loaded = null, reading = false;

  const back = el('a', { class: 'btn alt', href: 'review.html' }, 'العودة إلى المراجعة'), feedback = el('div', { class: 'feedback', 'aria-live': 'polite' }), result = el('div');
  const input = el('input', { type: 'file', id: 'employeeFile', accept: '.xlsx,.csv', disabled: true, onchange: () => { const f = input.files[0]; input.value = ''; if (f) read(f); } });
  const dropTitle = el('strong', {}, 'جارٍ تجهيز الصفحة...'), drop = el('label', { class: 'drop off' }, input, dropTitle, el('span', {}, 'ملف إكسل بامتداد ', el('bdi', {}, 'xlsx'), ' أو ملف ', el('bdi', {}, 'CSV'), '، حتى 5,000 موظف و10 ميجابايت'));
  ['dragover', 'dragleave', 'drop'].forEach(t => drop.addEventListener(t, ev => { ev.preventDefault(); drop.classList.toggle('over', t === 'dragover' && !input.disabled); if (t === 'drop' && !input.disabled && ev.dataTransfer.files[0]) read(ev.dataTransfer.files[0]); }));

  SSPage.view.append(
    el('div', { class: 'panel' }, el('h1', {}, 'رفع ملف الموظفين'), el('p', { class: 'employee-review-subtitle' }, 'ارفع بيانات موظفي شركتك مرة واحدة. نفحص الملف ونعرض عليك النتيجة أولاً، ولا يتغير شيء قبل اعتمادك.'),
      el('div', { class: 'import-actions' }, el('button', { type: 'button', class: 'alt', onclick: template }, 'تحميل النموذج'), back)),
    el('div', { class: 'panel' }, el('h2', {}, 'اختيار الملف'), el('p', { class: 'import-text' }, 'الأعمدة بأي ترتيب، وذات الإطار المتقطع اختيارية:'), el('ul', { class: 'columns' }, core.FIELDS.map(f => el('li', { class: core.REQUIRED.includes(f) ? null : 'optional' }, f[1]))),
      el('p', { class: 'import-text' }, 'الأعمدة ', el('bdi', {}, 'P10'), ' إلى ', el('bdi', {}, 'P90'), ' هي قيم السوق، وهي اختيارية، وكذلك الدرجة الوظيفية. الجنسية إحدى أربع مجموعات: ', el('bdi', {}, 'Saudi / Arab / Eastern / Western'), '، أو بالعربية: سعودي، عربي، شرقي، غربي.'), drop),
    feedback, result);

  function say(text, kind, ...more) { feedback.replaceChildren(text ? el('p', { class: kind || 'err' }, text, more) : ''); }
  const scripts = {};
  const script = src => scripts[src] = scripts[src] || new Promise((done, failed) => document.head.append(el('script', { src, onload: done, onerror: () => { delete scripts[src]; failed(new Error('تعذر تجهيز قارئ الملفات. حاول مرة أخرى.')); } })));

  async function tablesOf(file) {
    if (file.size > MB * 1048576) throw new Error('حجم الملف أكبر من 10 ميجابايت.');
    const bytes = await file.arrayBuffer(), b = new Uint8Array(bytes);
    if (!b.length) throw new Error('الملف فارغ.');
    if (b[0] === 0xD0 && b[1] === 0xCF) throw new Error('هذا ملف إكسل قديم أو محمي بكلمة مرور. احفظه من إكسل بصيغة xlsx دون كلمة مرور، ثم ارفعه.');
    if (b[0] !== 0x50 || b[1] !== 0x4B) { if (/\.xlsx?$/i.test(file.name) || b.slice(0, 1000).includes(0) && !(b[0] >= 0xFE)) throw new Error('تعذرت قراءة الملف. ارفع ملف إكسل بصيغة xlsx أو ملف CSV.'); return [core.parseCsv(core.decode(bytes))]; }
    await script('vendor/read-excel-file.min.js');
    try { return (await readXlsxFile(new Blob([bytes]))).map(s => s.data); } catch (e) { throw new Error('تعذرت قراءة ملف إكسل. افتحه في إكسل واحفظه من جديد بصيغة xlsx، ثم ارفعه.'); }
  }
  async function read(file) {
    if (reading) return; reading = true; say(''); result.replaceChildren();
    try {
      const checked = await busy('جارٍ قراءة الملف وفحصه', async () => core.check(await tablesOf(file)));
      if (checked.problem) say(checked.problem, 'err', el('span', { class: 'file-name' }, ' الملف: ', el('bdi', {}, file.name)), checked.missing.length ? el('ul', { class: 'columns' }, checked.missing.map(t => el('li', {}, t))) : ''); else draw(file.name, checked);
    } catch (e) { say(message(e), 'err', el('span', { class: 'file-name' }, ' الملف: ', el('bdi', {}, file.name))); } finally { reading = false; }
    (feedback.firstChild && feedback.textContent ? feedback : result).scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function draw(name, r) {
    const demo = loaded.study.is_demo, now = loaded.values.length - 1, ok = r.accepted.length, bad = r.rejected.length, count = (label, n, cls) => el('div', { class: 'count ' + (cls || '') }, el('b', {}, num(n)), label);
    const values = ok ? core.toValues(r, loaded.values, demo) : null, diff = ok && !demo ? core.compare(values, loaded.values) : null, notes = r.notes.slice(), bare = ok ? values.slice(1).filter(v => v.slice(7, 12).every(x => x === '')).length : 0;
    if (bare && !r.hasMarket) notes.unshift(bare === ok ? 'الملف لا يحتوي على قيم السوق (P10 إلى P90). لا يمنع ذلك المقارنة الداخلية من رواتب شركتك، أما المقارنة السوقية فتحتاج هذه القيم.' : `لا توجد قيم سوق محفوظة لدرجة وجنسية ${num(bare)} من الموظفين، ولن يظهر لهم تموضع سوقي.`);
    else if (ok && !r.hasMarket) notes.unshift('الملف لا يحتوي على قيم السوق، فستبقى القيم المحفوظة حالياً لكل درجة وجنسية.');
    if (r.ignored.length) notes.push('أعمدة لن تُستورد: ' + r.ignored.slice(0, 10).join('، ') + (r.ignored.length > 10 ? '، وغيرها' : '') + '.');
    const group = (title, list) => [el('dt', {}, title), el('dd', {}, list.slice(0, 30).flatMap(([k, n], i) => [i ? '، ' : '', el('bdi', {}, k), ` (${num(n)})`]), list.length > 30 ? '، وغيرها' : '')];

    result.replaceChildren(panel('نتيجة فحص الملف', el('p', { class: 'import-text' }, 'الملف: ', el('bdi', {}, name)),
      el('div', { class: 'counts' }, count('السجلات في الملف', r.total), count('السجلات المقبولة', ok, 'ok'), count('السجلات المرفوضة', bad, bad ? 'bad' : ''), count(demo ? 'الموظفون التجريبيون، وسيُحذفون' : 'الموظفون المحفوظون حالياً', now)),
      notes.length ? el('ul', { class: 'import-notes' }, notes.map(t => el('li', {}, t))) : null,
      ok ? el('dl', { class: 'groups' }, group('العائلات الوظيفية', r.families), group('الجنسيات', r.nationalities), r.grades.length ? group('الدرجات', r.grades) : null) : null));
    if (bad) result.append(panel('السجلات المرفوضة', el('p', { class: 'import-text' }, 'صحّح هذه الصفوف في ملفك ثم ارفعه من جديد.' + (bad > 200 ? ` نعرض أول 200 من ${num(bad)}.` : '')), el('div', { class: 'rejected-wrap' }, el('table', { class: 'rejected-table' }, el('thead', {}, el('tr', {}, ['رقم الصف', 'كود الموظف', 'اسم الموظف', 'سبب الرفض'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, r.rejected.slice(0, 200).map(x => el('tr', {}, el('td', {}, String(x.line)), el('td', {}, el('bdi', {}, x.code || '-')), el('td', {}, el('bdi', {}, x.name || '-')), el('td', {}, x.why.join('، ')))))))));
    if (!ok) return say('لا يوجد في الملف أي سجل مقبول، فلا يمكن اعتماده.');

    const effect = demo ? `ستُحذف البيانات التجريبية (${people(now)} والقطاعات المرجعية وإعدادات السلم)، وتحل محلها بيانات ${people(ok)} من الملف.`
      : `سيحل الملف محل بيانات الموظفين الحالية: إضافة ${num(diff.added)}، وتغيير ${num(diff.changed)}، وحذف ${num(diff.removed)} غير موجودين بين السجلات المقبولة. ويُسجل ذلك في سجل التغييرات.`;
    const agree = el('input', { type: 'checkbox', id: 'agree', onchange: () => { approve.disabled = !agree.checked; } }), approve = el('button', { type: 'button', id: 'approve', disabled: true, onclick: () => store(values, approve) }, `اعتماد ${people(ok)}`);
    result.append(el('div', { class: 'panel approve' }, el('h2', {}, 'اعتماد الملف'), el('p', { class: 'import-text' }, effect), el('label', {}, agree, el('span', {}, (bad ? `أوافق على اعتماد السجلات المقبولة فقط وترك ${num(bad)} مرفوضة، ` : 'أوافق على اعتماد الملف، ') + 'وأعلم أن البيانات المستبدلة لا يمكن استرجاعها من هذه الصفحة.')), approve));
  }
  async function store(values, button) {
    button.disabled = true; say('');
    try {
      await busy('جارٍ حفظ بيانات الموظفين', () => SSData.importEmployees(sb, loaded.study, values));
      result.replaceChildren(); drop.closest('.panel').hidden = true; const q = '?org=' + encodeURIComponent(org.id);
      say(`تم حفظ بيانات ${people(values.length - 1)} بنجاح.`, 'ok'); feedback.append(el('div', { class: 'import-actions' }, el('a', { class: 'btn', href: 'levels.html' + q }, 'تحديد المستويات الوظيفية'), el('a', { class: 'btn alt', href: 'review.html' + q }, 'مراجعة البيانات')));
      back.hidden = true;
    } catch (e) { say('تعذر حفظ الملف: ' + message(e)); button.disabled = false; }
    feedback.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  async function template() {
    try {
      await script('vendor/xlsx.mini.min.js');
      const book = XLSX.utils.book_new(), titles = core.FIELDS.map(f => f[1]), sheet = XLSX.utils.aoa_to_sheet([titles]); sheet['!cols'] = titles.map((t, i) => ({ wch: i > 6 ? 10 : 22 }));
      const help = XLSX.utils.aoa_to_sheet([['العمود', 'المطلوب', 'مثال'], ['كود الموظف', 'لازم، ولا يتكرر', '1001'], ['اسم الموظف', 'إن تُرك فارغاً يظهر الكود مكانه', 'موظف 1'], ['المسمى الوظيفي', 'لازم', 'محاسب'], ['العائلة الوظيفية', 'لازم، وبكتابة موحدة لكل عائلة', 'المالية'], ['الجنسية', 'لازم: Saudi أو Arab أو Eastern أو Western', 'Saudi'],
        ['الدرجة الوظيفية', 'اختياري: رقم الدرجة إن كان لدى الشركة درجات', 'G7'], ['الراتب الحالي', 'لازم: الراتب الشهري بالريال', '9500'], ['P10 إلى P90', 'اختياري: قيم السوق الشهرية لدرجة الموظف وجنسيته، من الأصغر إلى الأكبر', '']]); help['!cols'] = [{ wch: 20 }, { wch: 62 }, { wch: 14 }];
      book.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(book, sheet, 'الموظفون'); XLSX.utils.book_append_sheet(book, help, 'تعليمات'); XLSX.writeFile(book, 'نموذج_الموظفين.xlsx');
    } catch (e) { say(message(e)); }
  }

  SSPage.start(async c => {
    ({ sb, org } = c); back.href = 'review.html?org=' + encodeURIComponent(org.id);
    // When uploading is closed the box is taken away, so the reason stands in its place and is not missed below it.
    const closed = (...why) => { drop.closest('.panel').hidden = true; say(...why); };
    if (org.role !== 'owner' && org.role !== 'editor') return closed('صلاحيتك في هذه الشركة لا تسمح برفع بيانات الموظفين.');
    if (await SSData.needsNewPassword(sb)) return closed('رفع الملف مغلق حتى تغيّر كلمة المرور الأولى. هذه خطوة واحدة لحماية رواتب موظفيك، وبعدها نعيدك إلى هذه الصفحة لرفع الملف.', 'info', el('div', { class: 'import-actions' }, el('a', { class: 'btn', href: '../#password' }, 'تغيير كلمة المرور')));
    loaded = await SSData.load(sb, org.id); if (!loaded) return closed('لا توجد دراسة لهذه الشركة بعد.');
    input.disabled = false; drop.classList.remove('off'); dropTitle.textContent = 'اضغط لاختيار الملف، أو اسحبه إلى هنا';
  });
})();
