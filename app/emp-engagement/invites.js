// Invitations by email: the list, the message, its preview, sending and sending again (the "sent by the system" part of Distribution.html in the Google tool).
// Every person gets a personal link that works once. The server never says who answered, but a total that grows by one after a single invitation can suggest it, and the page says so.
window.EngInvites = (function () {
  const { el, busy, message } = PSH, SHOWN = 100, VALID = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/;
  const STATUS = { new: ['لم تُرسل', ''], waiting: ['بالانتظار', 'info'], sent: ['أُرسلت', 'paid'], failed: ['تعذر الإرسال', 'expired'], cancelled: ['أُلغيت', 'trial'], skipped: ['بريد تجريبي لا يُرسل إليه', ''] };
  // Pasted text to addresses: any separator, repeated ones once.
  function parse(text) {
    const all = text.split(/[\s,;،؛]+/).filter(Boolean), good = all.filter(x => VALID.test(x) && x.length <= 254).map(x => x.toLowerCase()), valid = [...new Set(good)];
    return { total: all.length, valid, invalid: all.filter(x => !VALID.test(x) || x.length > 254), repeated: good.length - valid.length };
  }
  function dialog(id, title, ...body) {
    const box = el('dialog', { 'aria-labelledby': id }, el('h2', { id }, title), body);
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal(); return box;
  }

  // until: when the same person can be sent another; the mail service refuses it for two minutes
  const read = async id => { const d = await EngData.inviteList(id); for (const p of d.people) p.until = Date.now() + (p.wait || 0) * 1000; return d; };
  async function section({ org, study, say }) {
    const live = study.status === 'published'; let data = await read(study.id), saved = null, timer;   // saved: the text is kept when the field is left, one save after another
   
    const pending = () => data.people.filter(p => ['new', 'failed', 'cancelled'].includes(p.status)).length, msg = el('div', { role: 'status' }), tell = (t, kind) => msg.replaceChildren(t ? el('p', { class: 'msg ' + (kind || 'err') }, t) : '');
    const emails = el('textarea', { id: 'i_emails', rows: 5, dir: 'ltr', placeholder: 'employee1@company.com\nemployee2@company.com', oninput: count }), check = el('p', { class: 'hint' }), wrong = el('p', { class: 'field-error' });
    const add = el('button', { type: 'button', class: 'alt', disabled: true, onclick: addAll }, 'إضافة إلى القائمة'), note = el('textarea', { id: 'i_note', rows: 8, maxlength: 2000, onchange: () => { saved = Promise.resolve(saved).then(() => EngData.saveInviteNote(study.id, note.value)).catch(e => tell(message(e))); } }); note.value = study.invite_note;
    const filter = el('input', { type: 'search', placeholder: 'البحث في القائمة', 'aria-label': 'البحث في قائمة المدعوين', oninput: draw }), totals = el('p', { class: 'hint' }), days = el('p', { class: 'hint' }), people = el('ul', { class: 'people' }), meaning = el('p', { class: 'hint', id: 'sentMeaning' });
    const why = el('p', { class: 'locked', id: 'whyLocked' }), sendAll = el('button', { type: 'button', id: 'sendInvites', 'aria-describedby': 'whyLocked', onclick: () => confirm(null) }), refresh = el('button', { type: 'button', class: 'alt', onclick: () => act('جارٍ تحديث القائمة', async () => {}) }, 'تحديث الحالة');

    function count() {
      const p = parse(emails.value); add.disabled = !p.valid.length || p.invalid.length > 0;
      check.textContent = p.total ? `العناوين الصحيحة: ${p.valid.length}، غير الصحيحة: ${p.invalid.length}، المكررة: ${p.repeated}` : 'الصق عمود البريد من إكسل، أو اكتب كل بريد في سطر.';
      wrong.textContent = p.invalid.length ? 'صحّح هذه القيم أو احذفها: ' + p.invalid.slice(0, 10).join('، ') + (p.invalid.length > 10 ? ' وغيرها' : '') : '';
    }
    function draw() {
      const word = filter.value.trim().toLowerCase(), found = data.people.filter(p => p.email.includes(word)), by = k => data.people.filter(p => p.status === k).length, n = pending();
      totals.textContent = `في القائمة: ${data.people.length}` + Object.entries(STATUS).filter(([k]) => by(k)).map(([k, [t]]) => `، ${t}: ${by(k)}`).join('') + (found.length > SHOWN ? `. تظهر أول ${SHOWN} نتيجة، فاستعمل البحث.` : '');
      people.hidden = !data.people.length; filter.hidden = data.people.length < 10;
      people.replaceChildren(...(found.length ? found.slice(0, SHOWN).map(p => el('li', {}, el('bdi', { dir: 'ltr' }, p.email), el('span', { class: 'tag ' + STATUS[p.status][1] }, STATUS[p.status][0]),
        p.status === 'new' ? el('button', { type: 'button', class: 'alt', 'aria-label': 'حذف ' + p.email, onclick: () => act('جارٍ الحذف', () => EngData.removeInvite(study.id, p.id)) }, 'حذف')
          : live && el('button', { type: 'button', class: 'alt', 'aria-label': 'إعادة الإرسال إلى ' + p.email, disabled: p.until > Date.now(), onclick: () => confirm(p) }, p.until > Date.now() ? 'أُرسلت قبل قليل' : 'إعادة الإرسال'))) : [el('li', {}, 'لا يوجد بريد مطابق.')]));
      const next = Math.min(...data.people.map(p => p.until).filter(t => t > Date.now())); clearTimeout(timer); if (next < Infinity) timer = setTimeout(draw, next - Date.now() + 500);
      meaning.hidden = !by('sent'); meaning.textContent = '«أُرسلت» تعني أن الرسالة خرجت من المنصة. قد تتأخر دقائق، أو تصل إلى البريد غير المرغوب.' + (next < Infinity ? ' يمكن إعادة الإرسال إلى الشخص نفسه بعد دقيقتين من إرسالها.' : '');
      sendAll.textContent = n ? `إرسال الدعوات (${n})` : 'إرسال الدعوات'; sendAll.disabled = !live || !n;
      why.textContent = study.status === 'draft' ? 'الزر مقفل لأن الاستبيان لم يُنشر بعد. جهّز القائمة، ثم انشر الاستبيان من الزر أسفل الصفحة، وبعدها أرسل الدعوات من هنا.' : !live ? 'الزر مقفل لأن الدراسة مغلقة. أعد فتحها من صفحة متابعة المشاركة لإرسال الدعوات.' : 'الزر مقفل لأن القائمة فارغة. أضف عناوين البريد أولاً.'; why.hidden = live && data.people.length > 0; days.textContent = n ? `الحد اليومي لشركتك ${data.daily_limit} رسالة. ` + (n > data.daily_limit ? `عدد الأيام اللازمة لإرسال القائمة: ${Math.ceil(n / data.daily_limit)} على الأقل.` : '') : ''; refresh.hidden = !data.people.some(p => p.status === 'waiting');
    }
    async function act(text, work) {   // does the work, then reads the list again
      tell(''); try { const r = await busy(text, async () => { const x = await work(); data = await read(study.id); return x; }); draw(); return { r }; } catch (e) { tell(message(e)); }
    }
    async function addAll() {
      const p = parse(emails.value), x = await act('جارٍ حفظ القائمة', () => EngData.addInvites(study.id, p.valid)); if (!x) return;
      emails.value = ''; count(); say(''); tell(`أُضيف إلى القائمة: ${x.r}` + (p.valid.length > x.r ? `، وموجود من قبل: ${p.valid.length - x.r}` : '') + '.', 'ok');
    }
    // The wording of the mail service (EMP_ENGAGEMENT:survey in send-mail/index.ts), with a button that leads nowhere
    const LINK = /(?:https?:\/\/|www\.)\S+/gi, sent = () => note.value.replace(LINK, '').trim();   // as plain() there
    const letter = () => el('div', { class: 'letter' }, el('p', { class: 'hint' }, 'العنوان: استبيان ارتباط الموظفين'), el('p', {}, 'مرحباً،'), el('p', {}, `تدعوك ${org.name} إلى المشاركة في استبيان ارتباط الموظفين.`), el('p', {}, 'الدراسة: ' + study.survey_title), sent() && el('p', {}, sent()), el('span', { class: 'btn' }, 'بدء الاستبيان'), el('p', { class: 'hint' }, 'إن لم يعمل الزر فانسخ هذا الرابط إلى المتصفح: (الرابط الخاص بالموظف)'), el('p', { class: 'hint' }, `أُرسلت هذه الرسالة بطلب من ${org.name} عبر المنصة. الرابط خاص بك فلا ترسله إلى غيرك.`));
    const ready = () => { if (note.value.trim()) return true; tell('اكتب نص الرسالة أولاً.'); note.focus(); };
    function preview() { if (!ready()) return; const box = dialog('letterTitle', 'معاينة الرسالة', el('p', { class: 'hint' }, 'المعنى والترتيب كما تصل، وقد يختلف الشكل قليلاً بين برامج البريد.'), sent() !== note.value.trim() && el('p', { class: 'msg warn' }, 'في النص رابط، ولن يصل مع الرسالة.'), letter(), el('div', { class: 'row' }, el('button', { onclick: () => box.close() }, 'العودة للتعديل'))); }
    function confirm(one) {
      if (!ready()) return; const n = pending();
      const box = dialog('sendTitle', one ? 'إعادة إرسال الدعوة' : 'إرسال الدعوات', el('p', {}, one ? ['تُرسل دعوة جديدة إلى ', el('bdi', { dir: 'ltr' }, one.email), '، ويتوقف رابطه السابق.'] : `تُرسل الدعوة إلى من لم تُرسل إليهم بعد. عددهم: ${n}.`),
        el('p', { class: 'hint' }, `الحد اليومي لشركتك ${data.daily_limit} رسالة، والباقي ينتظر دوره في الأيام التالية تلقائياً.` + (!one && n > data.daily_limit * 10 ? ` وتقبل الخدمة ${data.daily_limit * 10} رسالة في الانتظار، فأرسل الباقي لاحقاً، أو شارك الرابط العام.` : '')), letter(),
        el('div', { class: 'row' }, el('button', { id: 'confirmSend', onclick: async () => {
          box.close(); const x = await act('جارٍ إرسال الدعوات', async () => { await saved; return EngData.sendInvites(study.id, one ? [one.id] : null, note.value); }); if (!x) return; const r = x.r;
          tell([r.today && `ستُرسل اليوم: ${r.today}. إن لم يجدها الموظف فليتفقد البريد غير المرغوب.`, r.later && `تنتظر الأيام التالية: ${r.later}.`, r.invalid && `تعذر الإرسال لأن البريد غير صحيح: ${r.invalid}.`, !r.queued && !r.invalid && 'لا توجد رسائل تخرج، فالعناوين تجريبية.', pending() && `لم تُرسل بعد: ${pending()}.`].filter(Boolean).join(' '), r.invalid || pending() ? 'warn' : 'ok');
        } }, one ? 'إعادة الإرسال' : 'إرسال الدعوات'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    }

    count(); draw();
    const node = el('section', { class: 'card violet-card', id: 'invites' }, EngIcons.cardHead('mail', 'الدعوات بالبريد', 'رسالة خاصة لكل موظف من المنصة.', el('span', { class: 'tag trial' }, 'لها حد إرسال يومي'), 'violet'), el('p', { class: 'hint' }, 'تصل كل موظف رسالة فيها رابط خاص به، يُستعمل مرة واحدة. تُحسب نسبة المشاركة، ولا تعرض الأداة من أجاب ومن لم يُجب. إذا دعوت عدداً قليلاً، أو زادت الإجابات واحدة بعد دعوة شخص، فقد تُعرف إجابته. الأفضل دعوة الجميع دفعة واحدة، وتصدير الإجابات بعد إغلاق الدراسة.'),
      el('div', { class: 'invites' }, el('div', {}, el('label', { for: 'i_emails' }, 'عناوين البريد'), emails, check, wrong, add), el('div', {}, el('label', { for: 'i_note' }, 'نص الرسالة'), note, el('p', { class: 'hint' }, 'تُحذف الروابط من النص، ويُضاف زر الاستبيان تلقائياً. عنوان الرسالة ثابت.'), el('button', { type: 'button', class: 'alt', onclick: preview }, 'معاينة الرسالة'))),
      msg, el('div', { class: 'axis-head' }, totals, refresh), filter, people, meaning, days, el('div', { class: 'send-row' }, sendAll, why));
    return { node, pending, settled: () => saved };
  }
  return { section, parse };
})();
