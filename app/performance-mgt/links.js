// Links for people without an account, on the pages of the study manager. purpose: goals, evaluation or employee.
// people: rows of employees (original column names) who may have such a link. ready: false with a reason when links cannot be made now.
// A link is shown once, when it is made: the database keeps only its hash. Sending is by hand until the mail service exists; deliver() is the one place to change.
window.PERLinks = async function ({ sb, study, purpose, people, reason, say }) {
  const { el, rpc, busy, message, date } = PSH, TITLE = { goals: 'روابط المديرين لإدخال الأهداف', evaluation: 'روابط المديرين للتقييم', employee: 'روابط الموظفين' }[purpose];
  const NOTE = { goals: 'يفتح المدير رابطه ويدخل أهداف من يتبعه مباشرة، دون حساب.', evaluation: 'يفتح المدير رابطه ويقيّم من هم في قائمته، دون حساب.', employee: 'يرى الموظف أهدافه، ثم نتيجته عند صدورها، ويرد عليها.' }[purpose];
  const saved = new Map();
  const read = async () => { saved.clear(); for (let from = 0; ; from += 1000) { const { data, error } = await sb.from('per_links').select('employee_number, created_at, expires_at, last_opened_at').eq('study_id', study.id).eq('purpose', purpose).order('employee_number').range(from, from + 999); if (error) throw error; data.forEach(x => saved.set(x.employee_number, x)); if (data.length < 1000) return; } };
  const alive = x => x && new Date(x.expires_at) > new Date(), address = token => new URL('portal.html#' + token, location.href).href.replace(/\?[^#]*/, '');
  const copy = async (text, button) => { try { await navigator.clipboard.writeText(text); const old = button.textContent; button.textContent = 'تم النسخ'; setTimeout(() => { button.textContent = old; }, 1500); } catch (e) { say('تعذر النسخ. حدد الرابط وانسخه بنفسك.'); } };
  function deliver(made) {
    const t = PERPage.table(['الاسم', 'البريد الإلكتروني', 'الرابط', 'نسخ'], x => [[el('strong', {}, x.name), ' ', el('small', {}, el('bdi', {}, x.number))], el('bdi', {}, x.email || '—'), el('input', { readonly: true, dir: 'ltr', value: address(x.token), 'aria-label': 'رابط ' + x.name, onfocus: ev => ev.target.select() }), el('button', { class: 'alt', type: 'button', onclick: ev => copy(address(x.token), ev.target) }, 'نسخ')], '');
    const box = el('dialog', { class: 'wide', 'aria-label': 'الروابط الجديدة' }, el('h2', {}, 'الروابط الجديدة (' + made.length + ')'), el('p', { class: 'msg info' }, 'انسخ الروابط أو صدّرها الآن، فلن تظهر مرة أخرى. أرسل لكل شخص رابطه وحده، لأن من يملك الرابط يدخل باسم صاحبه.'), t.node,
      el('div', { class: 'row end' }, el('button', { class: 'alt', type: 'button', onclick: async () => { try { await busy('جارٍ تجهيز الملف', () => PERPage.excel(TITLE + ' ' + study.study_name, 'الروابط', { rows: [['الاسم', 'الرقم الوظيفي', 'البريد الإلكتروني', 'الإدارة', 'الرابط'], ...made.map(x => [x.name, x.number, x.email, x.department, address(x.token)])] })); } catch (e) { say(message(e)); } } }, 'تصدير إلى إكسل'), el('button', { type: 'button', onclick: () => box.close() }, 'تم')));
    t.draw(made); box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  async function make(numbers) {
    say('');
    try { const made = await busy('جارٍ إنشاء الروابط', async () => { const r = await rpc('per_issue_links', { p_study: study.id, p_purpose: purpose, p_numbers: numbers }); await read(); return r; }); draw(); if (made.length) deliver(made); else say('لكل شخص في القائمة رابط ساري. أنشئ رابطاً جديداً من سطره إن فقده.', 'info'); }
    catch (e) { say(message(e)); }
  }
  const again = async (n, who) => { if (alive(saved.get(n)) && !await PERPage.confirm('رابط جديد', 'يتوقف الرابط السابق لـ' + who + ' عن العمل.', 'إنشاء رابط جديد')) return; make([n]); };
  const cancel = async (n, who) => { if (!await PERPage.confirm('إلغاء الرابط', 'لن يستطيع ' + who + ' الدخول بهذا الرابط. ما حفظه يبقى.', 'إلغاء الرابط')) return; say(''); try { await busy('جارٍ إلغاء الرابط', async () => { await rpc('per_cancel_link', { p_study: study.id, p_purpose: purpose, p_number: n }); await read(); }); draw(); say('أُلغي الرابط.', 'ok'); } catch (e) { say(message(e)); } };
  const list = PERPage.table(['الاسم', 'الإدارة', 'الرابط', 'آخر فتح', 'الإجراءات'], p => {
    const n = p['الرقم الوظيفي'], who = p['اسم الموظف'] || n, x = saved.get(n);
    return [[el('strong', {}, who), ' ', el('small', {}, el('bdi', {}, n))], p['الإدارة'] || '—', alive(x) ? el('span', { class: 'tag paid' }, 'ساري حتى ' + date(x.expires_at)) : el('span', { class: 'tag ' + (x ? 'expired' : '') }, x ? 'انتهت مدته' : 'لا يوجد رابط'), x && x.last_opened_at ? date(x.last_opened_at) : 'لم يُفتح',
      el('div', { class: 'foot' }, el('button', { class: 'alt', type: 'button', disabled: !!reason, onclick: () => again(n, who) }, x ? 'رابط جديد' : 'إنشاء رابط'), x && el('button', { class: 'alt', type: 'button', onclick: () => cancel(n, who) }, 'إلغاء'))];
  }, 'لا يوجد أشخاص لهذه الروابط. أكمل بيانات الموظفين ومديريهم أولاً.');
  const all = el('button', { type: 'button', onclick: () => make(null) }, 'إنشاء الروابط الناقصة');
  function draw() { list.draw(people, true); all.disabled = !!reason || !people.some(p => !alive(saved.get(p['الرقم الوظيفي']))); }
  try { await read(); } catch (e) { return el('section', { class: 'noprint' }, el('h2', {}, TITLE), el('p', { class: 'msg err' }, 'تعذر تحميل الروابط. ' + message(e))); }
  draw();
  return el('section', { class: 'noprint' }, el('div', { class: 'head' }, el('div', {}, el('h2', {}, TITLE), el('p', { class: 'lead' }, reason || NOTE)), all), list.node);
};
// Who may have each kind of link: the same rules as per_issue_links.
PERLinks.people = function (purpose, employees, study) {
  const top = study.top_manager, on = employees.filter(e => e['الحالة'] !== 'متوقف'), rated = on.filter(e => e['الرقم الوظيفي'] !== top), wanted = new Set();
  if (purpose === 'employee') return rated;
  rated.forEach(e => { const n = e['الرقم الوظيفي'], a = e['الرقم الوظيفي للمدير المباشر'], b = e['الرقم الوظيفي للمدير الثاني']; if (a !== n && (purpose === 'goals' || study.weight_direct > 0)) wanted.add(a); if (purpose === 'evaluation' && study.weight_second > 0 && b !== n && b !== a) wanted.add(b); });
  return on.filter(e => wanted.has(e['الرقم الوظيفي']));
};
