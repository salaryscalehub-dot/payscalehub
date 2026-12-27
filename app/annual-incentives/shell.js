// Frame of every annual incentives page: sidebar, sign-in and access checks.
// INCPage.start(render) draws the frame at once, then calls render({ sb, org, view, say, nav }) when the user may open the tool.
window.INCPage = (function () {
  const { sb, rpc, message, el } = PSH, HOME = '../', asked = new URLSearchParams(location.search).get('org');
  const orgName = el('span'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), inStudy = /study\.html$/.test(location.pathname);
  const studies = el('a', { class: inStudy && 'back', 'aria-current': !inStudy && 'page' }, inStudy ? 'العودة إلى الدراسات' : 'الدراسات'), nav = el('nav', { 'aria-label': 'صفحات الأداة' }, studies);
  const setOrg = id => studies.setAttribute('href', './' + (id ? '?org=' + encodeURIComponent(id) : ''));

  function say(text, kind) { msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); }
  function stop(title, text, action) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, action))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    setOrg(asked); document.body.classList.toggle('in-study', inStudy);
    document.body.append(
      el('aside', { class: 'side' },
        el('div', { class: 'side-brand' }, el('b', { 'aria-hidden': true }, 'ح'), el('div', {}, el('strong', {}, 'الحوافز السنوية'), el('span', {}, 'دراسات البونص والزيادة السنوية'))),
        el('a', { class: 'all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات'),   // owner's request, 2026-12-27: tried here first, then in every tool
        nav,
        el('div', { class: 'side-foot' }, orgName, who, el('div', { class: 'links' }, el('a', { href: HOME }, 'لوحة الشركة'),
          el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view));
    view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; setOrg(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'بياناتك محفوظة. تواصل مع إدارة المنصة لإعادة فتح الحساب.', home('الانتقال إلى لوحة الشركة'));
      const { state } = org.tools.find(t => t.code === 'ANNUAL_INCENTIVES');
      if (state === 'expired') return stop('الحوافز السنوية مقفلة حالياً', 'انتهت المدة، وبياناتك محفوظة. اشترِ الأداة من لوحة الشركة لفتحها من جديد.', home('الانتقال إلى لوحة الشركة'));
      if (state !== 'trial' && state !== 'paid') return stop('الحوافز السنوية غير مفعّلة', 'هذه الأداة غير مفعّلة لشركتك.', home('الانتقال إلى لوحة الشركة'));
      await render({ sb, org, view, say, nav });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start };
})();
