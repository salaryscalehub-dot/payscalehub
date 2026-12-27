// Follow-up: number of answers, answers per day, close and reopen (Participation.html in the Google tool).
EngPage.start(async ({ sb, org, view, say, study, canEdit, go }) => {
  const { el, busy, message, date } = PSH, { icon, tile, pageHead, cardHead } = EngIcons, DAY = 864e5;
  const cells = el('div', { class: 'kpis' }), chart = el('div'), total = el('strong'), chip = el('span'), actions = el('div', { class: 'actions' });
  const fact = (label, value, note, name, tone) => el('div', { class: 'card kpi ' + (tone || '') }, tile(name, tone), el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, String(value)), el('div', { class: 'hint' }, note));
  const riyadh = v => new Date(new Date(v).toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' })).getTime();

  // One bar per day. Days without answers are drawn as empty places, so the time scale is true.
  function bars(daily) {
    if (!daily.length) return el('p', { class: 'empty' }, 'لا توجد مشاركات مسجلة حتى الآن. يظهر تطور المشاركات بعد استلام أول إجابة مكتملة.');
    const by = new Map(daily.map(d => [Date.parse(d.date), d.count])), first = Date.parse(daily[0].date), n = Math.round((Date.parse(daily.at(-1).date) - first) / DAY) + 1, top = Math.max(...daily.map(d => d.count)), step = Math.ceil(n / 14);
    return el('ol', { class: 'bars' + (n > 45 ? ' dense' : '') }, Array.from({ length: n }, (_, i) => {
      const t = first + i * DAY, c = by.get(t) || 0, day = new Date(t).toISOString().slice(5, 10).split('-').reverse().join('/'), bar = el('i'); bar.style.height = c / top * 130 + 'px';
      return el('li', { title: `${day}: ${c}`, tabindex: 0, 'aria-label': `يوم ${day}، عدد المشاركات ${c}` }, el('b', {}, n <= 31 && c ? String(c) : ''), bar, el('span', {}, i % step ? '' : day));
    }));
  }
  const mailed = () => study.distribution === 'email';   // the actions follow the way chosen now; invited people are counted whenever there are any
  async function draw() {
    const [list, res, invites] = await Promise.all([EngData.questions(sb, study.id), EngData.results(study.id), EngData.inviteTotals(study.id)]), active = list.filter(q => q.active), days = study.published_at ? Math.max(0, Math.round((riyadh(Date.now()) - riyadh(study.published_at)) / DAY)) : 0;
    cells.replaceChildren(fact('المشاركات المكتملة', res.completed, 'الردود التي أُرسلت كاملة', 'check', 'green'), fact('تاريخ النشر', date(study.published_at) || '-', 'أول نشر للاستبيان', 'calendar', 'cyan'), fact('الأيام منذ النشر', days, 'المدة منذ إتاحة الاستبيان', 'clock', 'amber'),
      fact('عدد المحاور', new Set(active.map(q => q.axisNumber)).size, 'المحاور المفعلة', 'layers', 'blue'), fact('عدد الأسئلة', active.length, 'الأسئلة المتاحة للموظفين', 'question', 'violet'), ...(invites.invited ? [fact('المدعوون بالبريد', invites.invited, 'من أُنشئت لهم دعوة، وصلتهم أو لم تصل', 'mail', 'violet'), fact('أجابوا من المدعوين', invites.answered ?? 'أقل من 5', 'من روابطهم الخاصة', 'users', 'green'), fact('نسبة مشاركة المدعوين', invites.answered === null ? '-' : EngCore.participationRate(invites.answered, invites.invited) + '%', 'لا تشمل من أجاب من الرابط العام', 'percent', 'blue')]
        : [mailed() ? fact('طريقة التوزيع', 'إرسال بواسطة النظام', 'لم تُرسل الدعوات بعد', 'mail', 'violet') : fact('طريقة التوزيع', 'رابط عام', 'لا تُحسب معه نسبة المشاركة', 'link', 'blue')]));
    total.textContent = res.completed; chart.replaceChildren(bars(res.daily)); buttons();
  }
  const refresh = async () => { say(''); try { await busy('جارٍ تحديث البيانات', async () => { study = await EngData.readStudy(sb, org.id, study.id); await draw(); }); EngPage.drawStudy(org.id, study); } catch (e) { say(message(e)); } };
  function change(status) {
    const close = status === 'closed', name = close ? 'إغلاق الدراسة' : 'إعادة فتح الدراسة';
    const box = el('dialog', { 'aria-labelledby': 'changeTitle' }, el('h2', { id: 'changeTitle' }, name), el('p', {}, close ? 'يتوقف استقبال المشاركات الجديدة، وتبقى جميع الردود والبيانات محفوظة.' : 'يعود رابط الاستبيان إلى العمل ويستقبل مشاركات جديدة.'),
      el('div', { class: 'row' }, el('button', { onclick: async () => { box.close(); try { await busy('جارٍ التنفيذ', () => EngData.setStatus(study.id, status)); await refresh(); say(close ? 'أُغلقت الدراسة.' : 'أُعيد فتح الدراسة.', 'ok'); } catch (e) { say(message(e)); } } }, name), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  const copy = async () => { try { await navigator.clipboard.writeText(EngData.surveyLink(study.link_token)); say('نُسخ رابط الاستبيان.', 'ok'); } catch { say('تعذر النسخ تلقائياً. انسخ الرابط من صفحة التوزيع.', 'warn'); } };
  function buttons() {
    const closed = study.status === 'closed', card = (tone, name, title, text, act, attrs) => el(attrs.href ? 'a' : 'button', { class: 'action ' + tone, ...attrs }, tile(name, tone), el('strong', {}, title), el('span', {}, text), el('b', {}, act + ' ←'));
    chip.replaceChildren(EngPage.badge(study.status));
    actions.replaceChildren(card('blue', 'refresh', 'تحديث البيانات', 'تحميل أحدث المشاركات والمؤشرات المسجلة.', 'تحديث الآن', { onclick: refresh }), ...(closed || mailed() ? [] : [card('cyan', 'link', 'نسخ رابط الاستبيان', 'نسخ الرابط العام لمشاركته مع الموظفين.', 'نسخ الرابط', { onclick: copy })]),
      ...(canEdit && !closed && mailed() ? [card('violet', 'mail', 'الدعوات بالبريد', 'إرسال دعوات خاصة إلى الموظفين ومتابعة حالتها.', 'فتح الدعوات', { href: go('distribution') + '#invites' })] : []),
      ...(!canEdit ? [] : [closed ? card('green', 'play', 'إعادة فتح الدراسة', 'العودة إلى استقبال مشاركات جديدة من الرابط نفسه.', 'إعادة الفتح', { id: 'status', onclick: () => change('published') }) : card('red', 'stop', 'إغلاق الدراسة', 'إيقاف استقبال مشاركات جديدة مع الاحتفاظ بجميع البيانات.', 'إغلاق الدراسة', { id: 'status', onclick: () => change('closed') })]));
  }
  await draw();
  view.replaceChildren(pageHead('users', el('h1', {}, 'متابعة المشاركة ', chip), 'تابع حجم المشاركة وتطور الاستجابات، وأدر إجراءات الدراسة.'), cells,
    el('section', { class: 'card' }, cardHead('chart', 'تطور المشاركات', 'عدد الإجابات المكتملة في كل يوم.', el('div', { class: 'total' }, 'إجمالي المشاركات', total)), chart),
    el('section', { class: 'card actions-card' }, el('span', { class: 'pill dark' }, 'إجراءات تنفيذية'), el('h2', {}, 'إجراءات الدراسة'), el('p', { class: 'hint' }, 'الإجراءات المتاحة لإدارة الدراسة ومتابعة جمع الردود.'), actions), el('div', { class: 'next' }, el('a', { class: 'btn', href: go('results') }, 'الانتقال إلى نتائج الدراسة')));
});
