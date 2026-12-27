// The way of distribution, the preview and publishing, then what belongs to the chosen way only (Distribution.html in the Google tool). Invitations by email are in invites.js.
EngPage.start(async ({ org, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, { icon, tile, pageHead, cardHead } = EngIcons, draft = study.status === 'draft', closed = study.status === 'closed', invites = canEdit && await EngInvites.section({ org, study, say });
  const url = el('input', { id: 'link', dir: 'ltr', readonly: true, value: EngData.surveyLink(study.link_token) }), copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url.value); say('نُسخ رابط الاستبيان.', 'ok'); } catch { url.select(); say('تعذر النسخ تلقائياً. الرابط محدد، فانسخه يدوياً.', 'warn'); } } }, 'نسخ الرابط');
  // One way is shown at a time and it can change until the study is closed (the server refuses it then). The choice is saved at once; what was already sent or shared keeps working.
  let method = study.distribution || (draft ? null : 'link'), seen = false; const note = el('p', { class: 'publish-note' }), panel = el('div');
  const preview = el('a', { class: 'btn alt outline', target: '_blank', href: go('survey'), onclick: () => { seen = true; draw(); } }, icon('eye'), 'معاينة الاستبيان');
  const publish = draft && canEdit && el('button', { id: 'next', onclick: async () => {
    if (method === 'email' && !invites.pending()) { say('أضف عناوين البريد إلى القائمة قبل النشر.'); return invites.node.scrollIntoView({ block: 'center' }); }
    try { await busy('جارٍ نشر الاستبيان', async () => { await invites.settled(); await EngData.setStatus(study.id, 'published'); }); if (method === 'link') return location.assign(go('participation')); location.hash = 'invites'; location.reload(); } catch (e) { say(message(e)); scrollTo(0, 0); }
  } }, 'نشر الاستبيان ومتابعة المشاركة');
  const METHODS = [['link', 'link', 'blue', ['paid', 'الخيار الموصى به'], 'رابط عام', 'ينشئ النظام رابطاً عاماً للاستبيان، ويشاركه مسؤول الدراسة مع الموظفين بالطريقة التي يفضلها.', ['لا يتطلب قائمة بريد إلكتروني.', 'يستطيع أي موظف لديه الرابط المشاركة.', 'الحقول المطلوبة يعبئها الموظف بنفسه.']],
    ['email', 'mail', 'violet', ['trial', 'يخضع لحدود الإرسال'], 'إرسال بواسطة النظام', 'يرسل النظام رسالة بريد إلكتروني إلى كل موظف في القائمة، وفيها رابط خاص به.', ['الرابط الخاص يُستعمل مرة واحدة.', 'تُحسب نسبة مشاركة المدعوين.', 'يمكن تعديل نص الرسالة قبل الإرسال.']]];
  const cards = METHODS.map(([id, name, tone, [badge, label], title, text, points]) => {
    const radio = el('input', { type: 'radio', name: 'method', value: id, disabled: closed || !canEdit, onchange: () => choose(id) });
    return { id, radio, node: el('label', { class: 'method ' + tone }, el('div', { class: 'method-top' }, tile(name, tone), radio), el('span', { class: 'tag flat ' + badge }, label), el('strong', {}, title), el('p', {}, text), el('ul', { class: 'checks' }, points.map(t => el('li', {}, t)))) };
  });
  async function choose(id) { say(''); try { await busy('جارٍ حفظ الطريقة', () => EngData.setDistribution(study.id, id)); method = id; } catch (e) { say(message(e)); scrollTo(0, 0); } draw(); }
  function draw() {
    for (const c of cards) { c.radio.checked = c.id === method; c.node.classList.toggle('is-chosen', c.id === method); }
    panel.replaceChildren(method === 'link' ? linkCard : method === 'email' ? (invites ? invites.node : el('p', { class: 'msg info' }, 'قائمة المدعوين تظهر لمن له صلاحية التعديل.')) : '');
    if (publish) publish.disabled = !method || !seen;
    note.textContent = !method ? 'اختر طريقة التوزيع أولاً.' : !seen ? 'يجب معاينة الاستبيان قبل النشر.' : 'تمت المعاينة، ويمكنك النشر الآن.'; note.classList.toggle('is-ready', !!method && seen);
  }
  function replace() {
    const box = el('dialog', { 'aria-labelledby': 'replaceTitle' }, el('h2', { id: 'replaceTitle' }, 'استبدال رابط الاستبيان'), el('p', {}, 'يتوقف الرابط الحالي فوراً، ومن وصله لن يستطيع الإجابة إلا بالرابط الجديد. الإجابات المحفوظة لا تتأثر.'),
      el('div', { class: 'row' }, el('button', { onclick: async () => { box.close(); try { url.value = EngData.surveyLink(await busy('جارٍ استبدال الرابط', () => EngData.replaceLink(study.id))); say('استُبدل الرابط. انسخ الرابط الجديد وشاركه.', 'ok'); } catch (e) { say(message(e)); } } }, 'استبدال الرابط'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  const status = draft ? null : { published: ['الاستبيان منشور ويستقبل الإجابات.', 'ok'], closed: ['الدراسة مغلقة، ولا تستقبل إجابات جديدة.', 'warn'] }[study.status];
  const linkCard = el('section', { class: 'card blue-card', id: 'publicLink' }, cardHead('link', 'رابط الاستبيان العام', 'انسخ الرابط وشاركه مع الموظفين عبر القناة المناسبة للجهة.'), el('label', { for: 'link' }, 'رابط الاستبيان'), el('div', { class: 'link-row' }, url, copy),
    el('ul', { class: 'checks' }, [['note', 'لا تُعرف نسبة المشاركة من هذا الرابط، لأن النظام لا يعرف عدد من وصلهم.'], ['note', 'لا يمنع الرابط العام من يتعمد الإجابة أكثر من مرة.']].map(([c, t]) => el('li', { class: c }, t))),
    canEdit && !draft && el('button', { type: 'button', class: 'alt', onclick: replace }, 'استبدال الرابط'));
  view.replaceChildren(pageHead('send', 'توزيع الاستبيان', 'اختر الطريقة التي تريد استخدامها لإتاحة الاستبيان للموظفين.'), draft ? '' : el('p', { class: 'msg ' + status[1] }, status[0]),
    draft ? el('section', { class: 'card advice' }, el('h2', {}, tile('check'), 'ننصح باستخدام الرابط العام لتوزيع الاستبيان'), el('p', {}, 'الرابط العام هو الخيار الأبسط والأكثر موثوقية. يمكنك مشاركته عبر البريد الداخلي أو أي وسيلة تواصل تستخدمها الجهة، دون التقيد بحصص إرسال البريد أو احتمال وصول الرسائل إلى البريد غير المرغوب.'),
      el('ul', { class: 'checks' }, ['لا يعتمد على حصة إرسال يومية.', 'يمكن مشاركته عبر أكثر من قناة.'].map(t => el('li', {}, t)))) : '',
    el('section', { class: 'card' }, cardHead('send', 'طريقة توزيع الاستبيان', draft ? 'اختر طريقة التوزيع. يمكنك تغييرها لاحقاً ما دامت الدراسة غير مغلقة.' : closed ? 'لا تتغير الطريقة والدراسة مغلقة.' : 'يمكنك التنقل بين الطريقتين ما دامت الدراسة غير مغلقة. ما أرسلته أو شاركته من قبل يبقى عاملاً.'), el('div', { class: 'methods', role: 'radiogroup', 'aria-label': 'طريقة توزيع الاستبيان' }, cards.map(c => c.node))),
    panel,
    el('section', { class: 'card publish-bar' }, preview, publish || !draft && el('a', { class: 'btn', href: go('participation') }, 'متابعة المشاركة'), publish && note));
  draw();
  if (invites && method === 'email' && location.hash === '#invites') invites.node.scrollIntoView();
});
