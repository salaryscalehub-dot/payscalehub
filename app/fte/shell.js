// Frame of every workforce planning page: sidebar with the study stages, sign-in and access checks.
// FTEPage.start(render) draws the frame at once, then calls render({ sb, org, view, say }) when the user may open the tool.
window.FTEPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // file: null = not built yet, shown but not clickable
  const STAGES = [['create', 'إنشاء الدراسة'], ['methodology', 'المنهجية'], ['builder', 'إعداد الاستبانة'], ['preview', 'معاينة الاستبانة'], ['units', 'إعداد الرسالة والوحدات التنظيمية'],
    ['send', 'إرسال الاستبانات'], ['followup', 'متابعة وتدقيق الردود'], ['report', 'التقرير النهائي']].map(([id, title]) => ({ id, title, file: null }));
  const HOME = '../', current = document.body.dataset.page, asked = new URLSearchParams(location.search).get('org');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), list = el('a', { class: 'side-item', 'aria-current': current === 'studies' && 'page' }, 'الدراسات');
  const link = org => './' + (org ? '?org=' + encodeURIComponent(org) : '');
  const say = (text, kind) => msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : '');
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    list.href = link(asked);
    document.body.classList.add('fte');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'تخطيط القوى العاملة')),
        el('nav', { 'aria-label': 'صفحات الأداة' }, list, el('div', { class: 'side-title' }, 'مراحل الدراسة'),
          el('ol', {}, STAGES.map((s, i) => el('li', { class: 'side-item is-off', title: 'اختر دراسة أولاً' }, el('b', {}, String(i + 1)), s.title)))),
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
      await render({ sb, org, view, say });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, view };
})();
