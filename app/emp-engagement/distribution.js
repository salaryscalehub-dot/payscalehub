// The public link: preview, publish, copy, replace (Distribution.html in the Google tool). Invitations by email are in invites.js.
EngPage.start(async ({ org, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, { icon, pageHead, cardHead } = EngIcons, draft = study.status === 'draft', invites = canEdit && await EngInvites.section({ org, study, say });
  const url = el('input', { id: 'link', dir: 'ltr', readonly: true, value: EngData.surveyLink(study.link_token) }), copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url.value); say('نُسخ رابط الاستبيان.', 'ok'); } catch { url.select(); say('تعذر النسخ تلقائياً. الرابط محدد، فانسخه يدوياً.', 'warn'); } } }, 'نسخ الرابط');
  let seen = false; const note = el('p', { class: 'hint' }, 'عاين الاستبيان أولاً ثم انشره.');
  const preview = el('a', { class: 'btn alt soft', target: '_blank', href: go('survey'), onclick: () => { seen = true; note.textContent = 'تمت المعاينة، ويمكنك النشر الآن.'; if (publish) publish.disabled = false; } }, 'معاينة الاستبيان');
  const publish = draft && canEdit && el('button', { id: 'next', disabled: !seen, onclick: async () => {
    try { await busy('جارٍ نشر الاستبيان', async () => { await invites.settled(); await EngData.setStatus(study.id, 'published'); }); if (!invites.pending()) return location.assign(go('participation')); location.hash = 'invites'; location.reload(); } catch (e) { say(message(e)); scrollTo(0, 0); }
  } }, 'نشر الاستبيان ومتابعة المشاركة');
  function replace() {
    const box = el('dialog', { 'aria-labelledby': 'replaceTitle' }, el('h2', { id: 'replaceTitle' }, 'استبدال رابط الاستبيان'), el('p', {}, 'يتوقف الرابط الحالي فوراً، ومن وصله لن يستطيع الإجابة إلا بالرابط الجديد. الإجابات المحفوظة لا تتأثر.'),
      el('div', { class: 'row' }, el('button', { onclick: async () => { box.close(); try { url.value = EngData.surveyLink(await busy('جارٍ استبدال الرابط', () => EngData.replaceLink(study.id))); say('استُبدل الرابط. انسخ الرابط الجديد وشاركه.', 'ok'); } catch (e) { say(message(e)); } } }, 'استبدال الرابط'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  const status = { draft: ['الرابط لا يستقبل الإجابات قبل نشر الاستبيان.', 'info'], published: ['الاستبيان منشور ويستقبل الإجابات.', 'ok'], closed: ['الدراسة مغلقة، والرابط لا يستقبل إجابات جديدة.', 'warn'] }[study.status];
  view.replaceChildren(pageHead('send', 'توزيع الاستبيان', 'شارك رابطاً عاماً واحداً مع الموظفين، أو أرسل إليهم دعوات بالبريد من المنصة، أو استعمل الطريقتين معاً.'), el('p', { class: 'msg ' + status[1] }, status[0]),
    el('section', { class: 'card blue-card' }, cardHead('link', 'رابط الاستبيان العام', 'انسخ الرابط وشاركه مع الموظفين عبر القناة المناسبة للجهة.', el('span', { class: 'tag paid' }, 'الأبسط')), el('label', { for: 'link' }, 'الرابط'), el('div', { class: 'link-row' }, url, copy),
      el('ul', { class: 'checks' }, [['yes', 'يستطيع أي شخص لديه الرابط المشاركة، دون حساب.'], ['yes', 'يعبئ الموظف الحقول المطلوبة بنفسه.'], ['note', 'لا تُعرف نسبة المشاركة من هذا الرابط، لأن النظام لا يعرف عدد من وصلهم.'], ['note', 'لا يمنع الرابط العام من يتعمد الإجابة أكثر من مرة.']].map(([c, t]) => el('li', { class: c }, t))),
      canEdit && !draft && el('button', { type: 'button', class: 'alt', onclick: replace }, 'استبدال الرابط')),
    el('section', { class: 'card' }, cardHead('eye', 'المعاينة', 'تفتح الاستبيان كما يراه الموظف، ولا تحفظ أي إجابة.', preview, 'cyan')),
    invites ? invites.node : '',
    el('div', { class: 'next' }, publish && note, publish || !draft && el('a', { class: 'btn', href: go('participation') }, 'متابعة المشاركة')));
  if (invites && location.hash === '#invites') invites.node.scrollIntoView();
});
