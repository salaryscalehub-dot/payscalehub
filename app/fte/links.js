// Sending by email or by copying: asks which, shows links once right after they are created, and puts the state of the emails in words.
window.FTELinks = (function () {
  const { el, message } = PSH;
  const address = token => new URL('answer.html', location.href).href + '#' + token;
  async function copy(button, text) {
    const old = button.dataset.text = button.dataset.text || button.textContent;
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const t = el('textarea', { readonly: true, class: 'offscreen' }); t.value = text; button.after(t); t.select(); const done = document.execCommand('copy'); t.remove(); if (!done) { button.textContent = 'تعذر النسخ'; return; } }
    button.textContent = 'تم النسخ'; setTimeout(() => { button.textContent = old; }, 2000);
  }
  // items: [{ unit, to, email, link, subject, body }]. Resolves when the dialog closes.
  function show(title, items) {
    const copyButton = (label, text, cls) => el('button', { type: 'button', class: cls || '', onclick: ev => copy(ev.currentTarget, text) }, label);
    const one = items.length === 1 && items[0], msg = el('div', { role: 'alert' });
    const file = () => FTEExcel.save({ fileName: 'روابط الاستبانة.xlsx', sheets: [{ name: 'الروابط', head: 0, formats: {}, rows: [['الوحدة التنظيمية', 'اسم المسؤول', 'البريد الإلكتروني', 'الرابط', 'عنوان الرسالة', 'نص الرسالة'], ...items.map(x => [x.unit, x.to, x.email, x.link, x.subject, x.body])] }] })
      .catch(e => msg.replaceChildren(el('p', { class: 'msg err' }, message(e))));
    const text = one && el('textarea', { readonly: true, rows: 9, 'aria-label': 'نص الرسالة' }); if (one) text.value = one.body;
    const box = el('dialog', { class: 'wide', 'aria-labelledby': 'linksTitle' }, el('h2', { id: 'linksTitle' }, title),
      el('p', { class: 'msg warn' }, 'يظهر الرابط هنا مرة واحدة. انسخ الرسالة وأرسلها من بريدك. إن فقدت الرابط فأنشئ غيره من صفحة متابعة الردود، ويتوقف السابق.'), msg,
      one ? [el('p', {}, 'المستلم: ', el('strong', {}, one.to || one.unit), ' ', el('bdi', {}, one.email)), el('p', {}, 'العنوان: ', el('strong', {}, one.subject)), text]
        : el('div', { class: 'frame tall' }, el('table', { class: 'stack lines' }, el('thead', {}, el('tr', {}, ['الوحدة التنظيمية', 'المستلم', 'النسخ'].map(t => el('th', { scope: 'col' }, t)))),
          el('tbody', {}, items.map(x => el('tr', {}, el('td', {}, el('strong', {}, x.unit)), el('td', { 'data-label': 'المستلم' }, x.to, el('br'), el('bdi', {}, x.email)), el('td', {}, el('div', { class: 'foot' }, copyButton('نسخ العنوان', x.subject, 'alt'), copyButton('نسخ الرسالة', x.body, 'alt'), copyButton('نسخ الرابط', x.link, 'alt')))))))),
      el('div', { class: 'actions' }, one ? [copyButton('نسخ الرسالة', one.body, 'first'), copyButton('نسخ العنوان', one.subject, 'alt'), copyButton('نسخ الرابط فقط', one.link, 'alt')] : el('button', { type: 'button', onclick: file }, 'تنزيل الروابط في ملف إكسل'), el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إغلاق')));
    // the link is shown once, so Escape does not close it by mistake
    box.addEventListener('cancel', ev => ev.preventDefault()); box.addEventListener('keydown', ev => { if (ev.key === 'Escape') ev.preventDefault(); });
    document.body.append(box); box.showModal(); box.querySelector('.first')?.focus();
    return new Promise(done => box.addEventListener('close', () => { box.remove(); done(); }));
  }
  // Email or copy. Resolves to 'mail', 'copy' or null.
  function choose(title, ...text) {
    let answer = null; const pick = v => () => { answer = v; box.close(); };
    const box = el('dialog', { 'aria-labelledby': 'chooseTitle' }, el('h2', { id: 'chooseTitle' }, title), text.map(t => el('p', {}, t)),
      el('div', { class: 'row' }, el('button', { onclick: pick('mail') }, 'إرسال بالبريد'), el('button', { class: 'alt', onclick: pick('copy') }, 'إنشاء الرابط ونسخه'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    document.body.append(box); box.showModal();
    return new Promise(done => box.addEventListener('close', () => { box.remove(); done(answer); }));
  }
  // What happened to the emails, in words. count: messages asked for; the rest of them went to test addresses.
  function outcome(mail, count) {
    const test = count - mail.queued - mail.invalid;
    return [mail.today && 'رسائل ستُرسل اليوم: ' + mail.today + '.', mail.later && 'رسائل تنتظر الأيام التالية: ' + mail.later + '، لأن الحد اليومي ' + mail.daily_limit + '.',
      mail.invalid && 'تعذر الإرسال لأن البريد غير صحيح: ' + mail.invalid + '.', test && 'عناوين تجريبية لا يُرسل إليها: ' + test + '.'].filter(Boolean).join(' ');
  }
  // Message after sending by email, with the links one press away for whoever wants to copy them too.
  const sent = (text, made, title) => el('div', { class: 'msg ' + (made.mail.invalid ? 'warn' : 'ok') }, text + ' ' + outcome(made.mail, made.items.length), ' ', el('button', { type: 'button', class: 'alt small', onclick: () => show(title, made.items) }, 'عرض الرابط لنسخه'));
  const STATE = { waiting: 'البريد بالانتظار', sent: 'أُرسل البريد', failed: 'تعذر إرسال البريد', skipped: 'بريد تجريبي لا يُرسل إليه', cancelled: 'أُلغي البريد' };
  const state = m => m && el('div', { class: m.status === 'failed' ? 'field-error' : 'hint' }, STATE[m.status] + (m.status === 'sent' ? ' ' + PSH.date(m.at) : ''));
  // href: where to send a new one, when it is not on the same page
  const stopped = href => el('div', { class: 'task-note' }, 'الرابط متوقف. ', href ? el('a', { href }, 'أرسل رابطاً جديداً من متابعة الردود') : 'أرسل رابطاً جديداً.');
  return { address, show, choose, sent, state, stopped };
})();
