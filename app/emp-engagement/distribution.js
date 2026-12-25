// The public link: preview, publish, copy, replace (Distribution.html in the Google tool). Sending by email will be a shared service of the platform.
EngPage.start(async ({ org, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, draft = study.status === 'draft';
  const url = el('input', { id: 'link', dir: 'ltr', readonly: true, value: EngData.surveyLink(study.link_token) }), copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url.value); say('نُسخ رابط الاستبيان.', 'ok'); } catch { url.select(); say('تعذر النسخ تلقائياً. الرابط محدد، فانسخه يدوياً.', 'warn'); } } }, 'نسخ الرابط');
  let seen = false; const note = el('p', { class: 'hint' }, 'عاين الاستبيان أولاً ثم انشره.');
  const preview = el('a', { class: 'btn alt', target: '_blank', href: go('survey'), onclick: () => { seen = true; note.textContent = 'تمت المعاينة، ويمكنك النشر الآن.'; if (publish) publish.disabled = false; } }, 'معاينة الاستبيان');
  const publish = draft && canEdit && el('button', { id: 'next', disabled: !seen, onclick: async () => {
    try { await busy('جارٍ نشر الاستبيان', () => EngData.setStatus(study.id, 'published')); location.assign(go('participation')); } catch (e) { say(message(e)); scrollTo(0, 0); }
  } }, 'نشر الاستبيان ومتابعة المشاركة');
  function replace() {
    const box = el('dialog', { 'aria-labelledby': 'replaceTitle' }, el('h2', { id: 'replaceTitle' }, 'استبدال رابط الاستبيان'), el('p', {}, 'يتوقف الرابط الحالي فوراً، ومن وصله لن يستطيع الإجابة إلا بالرابط الجديد. الإجابات المحفوظة لا تتأثر.'),
      el('div', { class: 'row' }, el('button', { onclick: async () => { box.close(); try { url.value = EngData.surveyLink(await busy('جارٍ استبدال الرابط', () => EngData.replaceLink(study.id))); say('استُبدل الرابط. انسخ الرابط الجديد وشاركه.', 'ok'); } catch (e) { say(message(e)); } } }, 'استبدال الرابط'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  const status = { draft: ['الرابط لا يستقبل الإجابات قبل نشر الاستبيان.', 'info'], published: ['الاستبيان منشور ويستقبل الإجابات.', 'ok'], closed: ['الدراسة مغلقة، والرابط لا يستقبل إجابات جديدة.', 'warn'] }[study.status];
  view.replaceChildren(el('h1', {}, 'توزيع الاستبيان'), el('p', { class: 'lead' }, 'شارك رابطاً عاماً واحداً مع الموظفين عبر البريد الداخلي أو أي قناة تستخدمها الجهة.'), el('p', { class: 'msg ' + status[1] }, status[0]),
    el('section', { class: 'card' }, el('h2', {}, 'رابط الاستبيان العام'), el('label', { for: 'link' }, 'الرابط'), el('div', { class: 'link-row' }, url, copy),
      el('ul', { class: 'points' }, ['يستطيع أي شخص لديه الرابط المشاركة، دون حساب.', 'يعبئ الموظف الحقول المطلوبة بنفسه.', 'لا تُعرف نسبة المشاركة، لأن النظام لا يعرف عدد من وصلهم الرابط.', 'لا يمنع الرابط العام من يتعمد الإجابة أكثر من مرة.'].map(t => el('li', {}, t))),
      canEdit && !draft && el('button', { type: 'button', class: 'alt', onclick: replace }, 'استبدال الرابط')),
    el('section', { class: 'card' }, el('h2', {}, 'المعاينة'), el('p', { class: 'hint' }, 'تفتح الاستبيان كما يراه الموظف، ولا تحفظ أي إجابة.'), el('div', { class: 'row start' }, preview)),
    el('div', { class: 'next' }, publish && note, publish || !draft && el('a', { class: 'btn', href: go('participation') }, 'متابعة المشاركة')));
});
