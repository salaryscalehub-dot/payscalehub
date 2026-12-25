// Frame of every employee engagement page: sidebar with the study stages, sign-in and access checks.
// EngPage.start(render) draws the frame at once, then calls render({ sb, org, view, say }) when the user may open the tool.
window.EngPage = (function () {
  const { sb, rpc, message, el } = PSH, HOME = '../', current = document.body.dataset.page, asked = new URLSearchParams(location.search).get('org');
  // The stages of the original tool, in its order. Pages are added here as they are built.
  const STAGES = ['إنشاء الدراسة', 'إعداد الاستبيان', 'تصميم صفحة البداية', 'توزيع الاستبيان', 'متابعة المشاركة', 'نتائج الدراسة', 'الفجوات والتوصيات', 'المبادرات', 'التقرير النهائي'];
  const STATUS = { draft: ['مسودة', ''], published: ['منشور', 'info'], closed: ['مغلق', 'paid'] };
  const link = org => './' + (org ? '?org=' + encodeURIComponent(org) : '');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert' }), view = el('div'), list = el('a', { class: 'side-item', href: link(asked), 'aria-current': current === 'studies' && 'page' }, 'الدراسات');
  const say = (text, kind) => msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : '');
  function stop(title, text, action) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, action))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  async function start(render) {
    document.body.classList.add('eng');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('strong', {}, 'PayScale Hub'), el('span', {}, 'ارتباط الموظفين')),
        el('nav', { 'aria-label': 'صفحات الأداة' }, list, el('div', { class: 'side-title' }, 'مراحل الدراسة'),
          el('ol', {}, STAGES.map((s, i) => el('li', {}, el('span', { class: 'side-item is-off', title: 'اختر دراسة أولاً' }, el('b', {}, String(i + 1)), s))))),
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
      await render({ sb, org, view, say });
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, view, say, link, STATUS };
})();
