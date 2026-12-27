// Frame of every employee engagement page: sidebar with the study stages, sign-in and access checks.
// EngPage.start(render) draws the frame at once, then calls render({ sb, org, view, say, study, canEdit }) when the user may open the tool.
// Every page but the list belongs to one study (?study=...): it is read here, shown in the sidebar and passed to render.
window.EngPage = (function () {
  const { sb, rpc, message, el } = PSH, HOME = '../', current = document.body.dataset.page, query = new URLSearchParams(location.search), asked = query.get('org');
  // The stages of the original tool, in its order. needs: the study must be published first.
  const STAGES = [['create', 'إنشاء الدراسة'], ['builder', 'إعداد الاستبيان'], ['start', 'تصميم صفحة البداية'], ['distribution', 'توزيع الاستبيان'], ['participation', 'متابعة المشاركة', true], ['results', 'نتائج الدراسة', true],
    ['recommendations', 'الفجوات والتوصيات', true], ['initiatives', 'المبادرات', true], ['report', 'التقرير النهائي', true]];
  const STATUS = { draft: ['مسودة', 'trial'], published: ['منشور', 'paid'], closed: ['مغلق', 'expired'] };
  const link = (org, page, study) => (page ? page + '.html' : './') + (org ? '?org=' + encodeURIComponent(org) : '') + (study ? '&study=' + encodeURIComponent(study) : '');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), stages = el('ol'), card = el('div', { class: 'side-study', hidden: true }), list = el('a', { class: 'side-btn all-studies', href: link(asked), 'aria-current': current === 'studies' && 'page' }, el('i', { 'aria-hidden': true }), 'الدراسات');
  function drawStages(org, study) {
    stages.replaceChildren(...STAGES.map(([id, title, needs], i) => {
      const done = study && i < STAGES.findIndex(x => x[0] === current), inside = [el('b', { class: done && 'is-done' }, done ? '✓' : String(i + 1)), title], open = study && id !== 'create' && !(needs && study.status === 'draft');
      return el('li', {}, open ? el('a', { class: 'side-item', href: link(org, id, study.id), 'aria-current': id === current && 'page' }, inside)
        : el('span', { class: 'side-item is-off', title: !study ? 'اختر دراسة أولاً' : needs ? 'تُفتح بعد نشر الاستبيان' : null }, inside));
    }));
    const here = stages.querySelector('[aria-current]'); if (here) here.scrollIntoView({ block: 'nearest', inline: 'center' });   // phone: the stages are one scrolling row
  }
  const badge = status => el('span', { class: 'tag ' + STATUS[status][1] }, STATUS[status][0]);
  function drawStudy(org, study) {   // called again when the status changes
    drawStages(org, study); card.hidden = false;
    card.replaceChildren(el('div', { class: 'side-title' }, 'الدراسة الحالية'), el('strong', {}, EngCore.periodLabel(study.period)), el('bdi', {}, study.code), el('div', { class: 'tags' }, badge(study.status), study.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية')));
  }
  const say = (text, kind) => msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : '');
  function stop(title, text, action) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, action))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    drawStages(); if (!view.hasChildNodes()) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ تحميل الصفحة' }));   // replaced by the page's first drawing
    document.body.classList.add('eng');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'ارتباط الموظفين')),
        el('div', { class: 'side-top' }, el('a', { class: 'side-btn all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات'), list),
        el('nav', { 'aria-label': 'صفحات الأداة' }, el('div', { class: 'side-title' }, 'مراحل الدراسة'),
          stages), card,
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
      const tool = org.tools.find(t => t.code === 'EMP_ENGAGEMENT'), state = tool ? tool.state : 'none';
      if (state === 'expired') return stop('ارتباط الموظفين مقفل حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      if (state !== 'trial' && state !== 'paid') return stop('الأداة غير مفعّلة', 'ارتباط الموظفين غير مفعّل لهذه الشركة.', home('العودة إلى لوحة الشركة'));
      let study;
      if (current !== 'studies') {
        study = await EngData.readStudy(sb, org.id, query.get('study'));
        const back = el('a', { class: 'btn', href: link(org.id) }, 'العودة إلى الدراسات');
        if (!study) return stop('تعذر فتح الدراسة', 'لم يتم العثور على الدراسة المطلوبة.', back);
        drawStudy(org.id, study);
        if (study.status === 'draft' && STAGES.find(x => x[0] === current)[2]) return stop('الدراسة لم تُنشر بعد', 'تُفتح هذه الصفحة بعد نشر الاستبيان من صفحة التوزيع.', el('a', { class: 'btn', href: link(org.id, 'distribution', study.id) }, 'الانتقال إلى التوزيع'));
      }
      await render({ sb, org, view, say, study, canEdit: org.role !== 'viewer', go: page => link(org.id, page, study && study.id) });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, view, say, link, badge, drawStudy };
})();
