// Links for people without an account, on the pages of the study manager. purpose: goals, evaluation or employee.
// people: rows of employees (original column names) who may have such a link. ready: false with a reason when links cannot be made now.
// A link is shown once, when it is made: the database keeps only its hash. It is sent by the shared mail service (docs/tool-mail.md) or copied by hand.
window.PERLinks = async function ({ sb, study, purpose, people, reason, say }) {
  const { el, rpc, busy, message, date } = PSH, TITLE = { goals: 'روابط المديرين لإدخال الأهداف', evaluation: 'روابط المديرين للتقييم', employee: 'روابط الموظفين' }[purpose];
  const NOTE = { goals: 'يفتح المدير رابطه ويدخل أهداف من يتبعه مباشرة، دون حساب.', evaluation: 'يفتح المدير رابطه ويقيّم من هم في قائمته، دون حساب.', employee: 'يرى الموظف أهدافه، ثم نتيجته عند صدورها، ويرد عليها.' }[purpose];
  const saved = new Map(), mails = new Map(), num = n => Number(n).toLocaleString('en-US'), BATCH = 200;
  // "sent" means the mail service accepted it, not that it arrived.
  const MAIL = { waiting: ['trial', 'بالانتظار'], sent: ['paid', 'أُرسلت'], failed: ['expired', 'تعذر الإرسال'], skipped: ['', 'بريد تجريبي، لا يُرسل إليه'], cancelled: ['', 'أُلغيت'] };
  const read = async () => { const list = await rpc('per_mail_status', { p_study: study.id, p_purpose: purpose }); mails.clear(); list.forEach(x => mails.set(x.number, x)); saved.clear(); for (let from = 0; ; from += 1000) { const { data, error } = await sb.from('per_links').select('employee_number, created_at, expires_at, last_opened_at').eq('study_id', study.id).eq('purpose', purpose).order('employee_number').range(from, from + 999); if (error) throw error; data.forEach(x => saved.set(x.employee_number, x)); if (data.length < 1000) return; } };
  const alive = x => x && new Date(x.expires_at) > new Date(), address = token => new URL('portal.html#' + token, location.href).href.replace(/\?[^#]*/, '');
  const copy = async (text, button) => { try { await navigator.clipboard.writeText(text); const old = button.textContent; button.textContent = 'تم النسخ'; setTimeout(() => { button.textContent = old; }, 1500); } catch (e) { say('تعذر النسخ. حدد الرابط وانسخه بنفسك.'); } };
  // made: links just issued. mail: what the mail service answered, or undefined when the links are only to be copied.
  function deliver(made, mail) {
    if (mail !== undefined) return delivered(made, mail);
    const box = el('dialog', { class: 'wide', 'aria-label': 'الروابط الجديدة' }, el('h2', {}, 'الروابط الجديدة (' + made.length + ')'), el('p', { class: 'msg info' }, 'انسخ الروابط أو صدّرها الآن، فلن تظهر مرة أخرى. أرسل لكل شخص رابطه وحده، لأن من يملك الرابط يدخل باسم صاحبه.'), copies(made),
      el('div', { class: 'row end' }, el('button', { type: 'button', onclick: () => box.close() }, 'تم')));
    open(box);
  }
  function delivered(made, mail) {
    const left = made.filter(x => x.status !== 'waiting'), gone = made.filter(x => x.status === 'waiting');
    const text = !mail ? '' : [mail.today && 'ستُرسل اليوم رسائل عددها ' + num(mail.today) + '.', mail.later && 'وتنتظر الأيام التالية رسائل عددها ' + num(mail.later) + '. الحد اليومي ' + num(mail.daily_limit) + ' رسالة.', mail.invalid && 'تعذر إرسال ' + num(mail.invalid) + ' لأن البريد غير صحيح.'].filter(Boolean).join(' ');
    const box = el('dialog', { class: 'wide', 'aria-label': 'نتيجة الإرسال' }, el('h2', {}, 'نتيجة الإرسال'), el('p', { class: 'msg ' + (gone.length ? 'ok' : 'info') }, text || 'لم تُرسل أي رسالة.'),
      left.length ? [el('h3', {}, 'لم يُرسل إليهم (' + left.length + ')'), el('p', {}, 'بريدهم ناقص أو غير صحيح أو تجريبي. انسخ روابطهم الآن وأرسلها بنفسك، فلن تظهر مرة أخرى.'), copies(left)] : '',
      gone.length ? el('details', {}, el('summary', {}, 'نسخ روابط من ستصلهم رسالة (' + gone.length + ')'), copies(gone)) : '', el('div', { class: 'row end' }, el('button', { type: 'button', onclick: () => box.close() }, 'تم')));
    open(box);
  }
  const open = box => { box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal(); };
  function copies(made) {
    const t = PERPage.table(['الاسم', 'البريد الإلكتروني', 'الرابط', 'نسخ'], x => [[el('strong', {}, x.name), ' ', el('small', {}, el('bdi', {}, x.number))], el('bdi', {}, x.email || '—'), el('input', { readonly: true, dir: 'ltr', value: address(x.token), 'aria-label': 'رابط ' + x.name, onfocus: ev => ev.target.select() }), el('button', { class: 'alt', type: 'button', onclick: ev => copy(address(x.token), ev.target) }, 'نسخ')], '');
    t.draw(made);
    return el('div', {}, t.node, el('div', { class: 'row' }, el('button', { class: 'alt', type: 'button', onclick: async () => { try { await busy('جارٍ تجهيز الملف', () => PERPage.excel(TITLE + ' ' + study.study_name, 'الروابط', { rows: [['الاسم', 'الرقم الوظيفي', 'البريد الإلكتروني', 'الإدارة', 'الرابط'], ...made.map(x => [x.name, x.number, x.email, x.department, address(x.token)])] })); } catch (e) { say(message(e)); } } }, 'تصدير إلى إكسل')));
  }
  // numbers: whom to send to. Each gets a new link; one that works now stops.
  function send(numbers, title) {
    title = title || (numbers.length === 1 ? 'إرسال الرابط بالبريد' : 'إرسال الروابط بالبريد');
    const by = new Map(people.map(p => [p['الرقم الوظيفي'], p])), bare = numbers.filter(n => !by.get(n)['البريد الإلكتروني']), old = numbers.filter(n => alive(saved.get(n))), names = list => list.slice(0, 8).map(n => by.get(n)['اسم الموظف'] || n).join('، ') + (list.length > 8 ? '، وغيرهم' : ''), many = numbers.length > BATCH;
    const err = el('div', { role: 'alert' }), note = el('textarea', { id: 'mailNote', maxlength: 2000, rows: 4 }), count = many && el('input', { id: 'mailCount', type: 'number', min: 1, max: Math.min(numbers.length, 1000), value: BATCH });
    const one = numbers.length === 1 && by.get(numbers[0]);
    const box = el('dialog', { 'aria-label': title }, el('h2', {}, title), err,
      el('p', {}, one ? 'المستلم: ' + (one['اسم الموظف'] || numbers[0]) + (one['البريد الإلكتروني'] ? '، ' + one['البريد الإلكتروني'] : '') + '.' : 'عدد المستلمين: ' + num(numbers.length) + (bare.length ? '. من له بريد تصله رسالة فيها رابطه وحده.' : '. لكل منهم رسالة فيها رابطه وحده.')),
      bare.length > 0 && el('p', { class: 'msg warn' }, one ? 'لا بريد له. سيظهر رابطه لتنسخه.' : 'بلا بريد، وستظهر روابطهم لتنسخها (' + num(bare.length) + '): ' + names(bare) + '.'), old.length > 0 && el('p', { class: 'msg warn' }, one ? 'رابطه الحالي سيتوقف، ويحل محله الجديد.' : 'ستتوقف روابطهم الحالية وتحل محلها الجديدة (' + num(old.length) + '): ' + names(old) + '.'),
      many && [el('label', { for: 'mailCount' }, 'عدد هذه الدفعة'), count, el('p', { class: 'hint' }, 'أرسل على دفعات. من لم تشمله الدفعة يبقى بلا رابط حتى ترسل إليه.')],
      el('label', { for: 'mailNote' }, 'نص تضيفه إلى الرسالة (اختياري)'), note, el('p', { class: 'hint' }, 'زر الرابط يضاف تلقائياً، وتُحذف أي روابط تكتبها.'),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء'), el('button', { type: 'button', id: 'mailSend', onclick: async () => {
        const n = many ? Math.floor(Number(count.value)) : numbers.length; err.replaceChildren();
        if (!(n >= 1 && n <= Math.min(numbers.length, 1000))) return err.replaceChildren(el('p', { class: 'msg err' }, 'أدخل عدداً من 1 إلى ' + num(Math.min(numbers.length, 1000)) + '.'));
        try { const r = await busy('جارٍ تجهيز الرسائل', () => rpc('per_send_links', { p_study: study.id, p_purpose: purpose, p_numbers: numbers.slice(0, n), p_note: note.value.trim() || null })); box.close(); say(''); deliver(r.links, r.mail); await read(); draw(); }
        catch (e) { if (box.open) err.replaceChildren(el('p', { class: 'msg err' }, message(e))); else say(message(e)); }
      } }, 'إرسال')));
    open(box);
  }
  async function make(numbers) {
    say('');
    try { const made = await busy('جارٍ إنشاء الروابط', async () => { const r = await rpc('per_issue_links', { p_study: study.id, p_purpose: purpose, p_numbers: numbers }); await read(); return r; }); draw(); if (made.length) deliver(made); else say('لكل شخص في القائمة رابط ساري. أنشئ رابطاً جديداً من سطره إن فقده.', 'info'); }
    catch (e) { say(message(e)); }
  }
  const again = async (n, who) => { if (alive(saved.get(n)) && !await PERPage.confirm('رابط جديد', 'يتوقف الرابط السابق لـ' + who + ' عن العمل.', 'إنشاء رابط جديد')) return; make([n]); };
  const cancel = async (n, who) => { if (!await PERPage.confirm('إلغاء الرابط', 'لن يستطيع ' + who + ' الدخول بهذا الرابط. ما حفظه يبقى.', 'إلغاء الرابط', 'رجوع')) return; say(''); try { await busy('جارٍ إلغاء الرابط', async () => { await rpc('per_cancel_link', { p_study: study.id, p_purpose: purpose, p_number: n }); await read(); }); draw(); say('أُلغي الرابط.', 'ok'); } catch (e) { say(message(e)); } };
  const mailCell = (n, p) => { const m = mails.get(n), [kind, text] = !m ? [] : m.status === 'sent' && !saved.has(n) ? ['', 'أُرسلت، ثم أُلغي الرابط'] : MAIL[m.status]; return m ? [el('span', { class: 'tag ' + kind }, text), ' ', el('small', {}, date(m.at))] : p['البريد الإلكتروني'] ? 'لم تُرسل' : 'بلا بريد'; };
  const list = PERPage.table(['الاسم', 'الإدارة', 'الرابط', 'البريد', 'آخر فتح', 'الإجراءات'], p => {
    const n = p['الرقم الوظيفي'], who = p['اسم الموظف'] || n, x = saved.get(n), m = mails.get(n);
    return [[el('strong', {}, who), ' ', el('small', {}, el('bdi', {}, n))], p['الإدارة'] || '—', alive(x) ? el('span', { class: 'tag paid' }, 'ساري حتى ' + date(x.expires_at)) : el('span', { class: 'tag ' + (x ? 'expired' : '') }, x ? 'انتهت مدته' : 'لا يوجد رابط'), mailCell(n, p), !x ? '—' : x.last_opened_at ? date(x.last_opened_at) : 'لم يُفتح',
      el('div', { class: 'foot' }, p['البريد الإلكتروني'] && el('button', { class: 'alt blue', type: 'button', disabled: !!reason, onclick: () => send([n]) }, m ? 'إعادة الإرسال' : 'إرسال بالبريد'), el('button', { class: 'alt', type: 'button', disabled: !!reason, onclick: () => again(n, who) }, x ? 'رابط جديد' : 'إنشاء رابط'), x && el('button', { class: 'alt red', type: 'button', onclick: () => cancel(n, who) }, 'إلغاء'))];
  }, 'لا يوجد أشخاص لهذه الروابط. أكمل بيانات الموظفين ومديريهم أولاً.');
  const all = el('button', { type: 'button', class: 'alt green', onclick: () => make(null) }, 'إنشاء الروابط الناقصة'), post = el('button', { type: 'button', class: 'solid blue', onclick: () => send(lacking()) }, 'إرسال الروابط الناقصة بالبريد'), state = el('div', { class: 'hint lines' });
  const lacking = () => people.map(p => p['الرقم الوظيفي']).filter(n => !alive(saved.get(n)));
  function draw() {
    list.draw(people, true); all.disabled = post.disabled = !!reason || !lacking().length;
    const n = k => [...mails.values()].filter(m => m.status === k).length, full = !reason && people.length > 0 && !lacking().length;
    const lines = [full && 'لكل شخص في القائمة رابط ساري، فلا روابط ناقصة.', mails.size && 'البريد: أُرسلت ' + num(n('sent')) + '، وبالانتظار ' + num(n('waiting')) + '، وتعذر إرسال ' + num(n('failed')) + '.'].filter(Boolean); state.replaceChildren(...lines.map(t => el('div', {}, t))); state.hidden = !lines.length;
  }
  try { await read(); } catch (e) { return el('section', { class: 'noprint' }, el('h2', {}, TITLE), el('p', { class: 'msg err' }, 'تعذر تحميل الروابط. ' + message(e))); }
  draw();
  const node = el('section', { class: 'noprint' }, el('div', { class: 'head' }, el('div', {}, el('h2', {}, TITLE), el('p', { class: 'lead' }, reason || NOTE)), el('div', { class: 'foot' }, all, post)), state, list.node);
  // For buttons elsewhere on the page. mailed: the link works, and either a message went after that moment, or the person has no address and got the link by hand.
  return Object.assign(node, { send, has: n => people.some(p => p['الرقم الوظيفي'] === n), mailed: (n, since) => { const m = mails.get(n); if (!alive(saved.get(n))) return false; if (!people.find(p => p['الرقم الوظيفي'] === n)['البريد الإلكتروني']) return true; return !!m && !['failed', 'cancelled'].includes(m.status) && new Date(m.at) >= new Date(since); } });
};
// Who may have each kind of link: the same rules as per_issue_links.
PERLinks.people = function (purpose, employees, study) {
  const top = study.top_manager, on = employees.filter(e => e['الحالة'] !== 'متوقف'), rated = on.filter(e => e['الرقم الوظيفي'] !== top), wanted = new Set();
  if (purpose === 'employee') return rated;
  rated.forEach(e => { const n = e['الرقم الوظيفي'], a = e['الرقم الوظيفي للمدير المباشر'], b = e['الرقم الوظيفي للمدير الثاني']; if (a !== n && (purpose === 'goals' || study.weight_direct > 0)) wanted.add(a); if (purpose === 'evaluation' && study.weight_second > 0 && b !== n && b !== a) wanted.add(b); });
  return on.filter(e => wanted.has(e['الرقم الوظيفي']));
};
