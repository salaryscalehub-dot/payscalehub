// Frame of every workforce planning page: sidebar with the study stages, sign-in and access checks.
// FTEPage.start(render) draws the frame at once, then calls render({ sb, org, view, say, study }) when the user may open the tool.
// Every page but the list belongs to one study (?study=...): it is read here, shown in the sidebar and passed to render.
window.FTEPage = (function () {
  const { sb, rpc, message, el } = PSH;
  const STAGES = [['create', 'إنشاء الدراسة'], ['methodology', 'المنهجية', 'methodology.html'], ['builder', 'إعداد الاستبانة', 'builder.html'], ['preview', 'معاينة الاستبانة', 'preview.html'], ['units', 'إعداد الرسالة والوحدات التنظيمية', 'units.html'],
    ['send', 'إرسال الاستبانات', 'send.html'], ['followup', 'متابعة وتدقيق الردود', 'followup.html'], ['report', 'التقرير النهائي', 'report.html']].map(([id, title, file]) => ({ id, title, file }));
  const HOME = '../', current = document.body.dataset.page, query = new URLSearchParams(location.search), asked = query.get('org'), studyId = query.get('study'), TAG = { 'مكتملة': 'paid', 'قيد الجمع': 'collect', 'مسودة': 'trial' };
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), stages = el('ol'), card = el('div', { class: 'side-study', hidden: true }),
    jump = el('select', { class: 'side-jump', hidden: true, 'aria-label': 'مراحل الدراسة', onchange: () => location.assign(jump.value) }),   // in place of the list on small screens
    list = current === 'studies' ? el('a', { class: 'side-item', 'aria-current': 'page' }, 'الدراسات') : el('a', { class: 'side-back' }, el('span', { class: 'ico i-back' }), 'العودة إلى الدراسات');
  const link = (org, file, study) => (file || './') + (org ? '?org=' + encodeURIComponent(org) : '') + (study ? '&study=' + encodeURIComponent(study) : '');
  // A stage opens when a study is chosen. Creating one is a dialog on the studies page.
  function drawStages(org, study) {
    const at = study ? STAGES.findIndex(s => s.id === current) : 0;   // the tick means "before this page", not "data complete" (ف24)
    stages.replaceChildren(...STAGES.map((s, i) => {
      const past = i < at, inside = [el('b', {}, past ? '✓' : i ? String(i) : '+'), s.title], open = study && s.file, done = past ? ' is-done' : '';   // numbered as in the original: creating the study comes before stage 1
      return el('li', {}, open ? el('a', { class: 'side-item' + done, href: link(org, s.file, study.id), 'aria-current': s.id === current && 'page' }, inside)
        : el('span', { class: 'side-item' + (done || ' is-off'), title: study ? null : 'اختر دراسة أولاً' }, inside));
    }));
  }
  function drawJump(org, study) {
    jump.hidden = false; jump.replaceChildren(...STAGES.filter(s => s.file).map(s => el('option', { value: link(org, s.file, study.id), selected: s.id === current }, STAGES.indexOf(s) + '. ' + s.title)));
  }
  const say = (text, kind) => msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : '');
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  function drawCard(study) {
    card.hidden = false;
    card.replaceChildren(el('div', { class: 'side-title' }, 'الدراسة الحالية'), el('strong', {}, study.name), el('span', {}, study.period_label), el('bdi', {}, study.code), el('span', { class: 'tag ' + (TAG[study.status] || '') }, study.status));
  }

  async function start(render) {
    list.href = link(asked); drawStages();
    document.body.classList.add('fte');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'تخطيط القوى العاملة')),
        el('a', { class: 'all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات'),
        el('nav', { 'aria-label': 'صفحات الأداة' }, list, el('div', { class: 'side-title' }, 'مراحل الدراسة'),
          stages, jump), card,
        el('div', { class: 'side-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; list.href = link(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'بياناتك محفوظة. تواصل مع إدارة المنصة لإعادة فتح الحساب.', home('العودة إلى لوحة الشركة'));
      const tool = org.tools.find(t => t.code === 'FTE'), state = tool ? tool.state : 'none';
      if (state === 'expired') return stop('تخطيط القوى العاملة مقفل حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      if (state !== 'trial' && state !== 'paid') return stop('الأداة غير مفعّلة', 'تخطيط القوى العاملة غير مفعّل لهذه الشركة.', home('العودة إلى لوحة الشركة'));
      let study;
      if (current !== 'studies') {
        study = await FTEData.readStudy(sb, org.id, studyId);
        if (!study) return stop('تعذر فتح الدراسة', 'لم يتم العثور على الدراسة المطلوبة.', el('a', { class: 'btn', href: link(org.id) }, 'العودة إلى الدراسات'));
        drawStages(org.id, study); drawJump(org.id, study); drawCard(study);
      }
      await render({ sb, org, view, say, study });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  const stage = () => el('span', { class: 'pill' }, 'المرحلة ' + STAGES.findIndex(s => s.id === current));
  return { start, view, link, drawCard, stage, TAG };
})();
