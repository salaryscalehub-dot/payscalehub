// Frame of every performance page: sidebar with the eight steps, sign-in and access checks.
// PERPage.start(render) draws the frame at once, then calls render({ sb, org, canEdit, view, say, go }) when the user may open the tool.
// PERPage.start(render, { study: true }) is for the pages of one study: it adds study, the one named in the address or the latest.
// { editors: true } is for the pages that show the results of named employees: viewers get totals only (PER-007).
window.PERPage = (function () {
  const { sb, rpc, message, el } = PSH;
  // file: null = not built yet, shown but not clickable
  const PAGES = [
    { id: 'home', title: 'ملخص الدراسات', file: './' },
    { id: 'settings', title: 'إعدادات الدراسة', file: 'settings.html' },
    { id: 'employees', title: 'الموظفون والهيكل', file: 'employees.html' },
    { id: 'competencies', title: 'إدارة الجدارات', file: 'competencies.html', subs: [['guide', 'منهجية إدارة الجدارات'], ['', 'تحديد الجدارات']] },
    { id: 'goals', title: 'إدارة الأهداف', file: 'goals.html' },
    { id: 'evaluations', title: 'دورة التقييم', file: 'evaluations.html' },
    { id: 'objections', title: 'الاعتراضات', file: 'objections.html' },
    { id: 'reports', title: 'النتائج والتقارير', file: 'reports.html' }
  ];
  const HOME = '../', current = document.body.dataset.page, query = new URLSearchParams(location.search), asked = query.get('org');
  const orgName = el('strong'), who = el('span', { dir: 'ltr' }), msg = el('div', { role: 'alert', class: 'noprint say' }), view = el('div'), steps = el('ol'), back = el('a', { class: 'side-btn all-studies', 'aria-current': current === 'home' && 'page' }, el('i', { 'aria-hidden': true }), 'الدراسات'), shownView = query.get('view') || '';
  const address = (file, org, study) => file + (org ? '?org=' + encodeURIComponent(org) + (study ? '&study=' + encodeURIComponent(study) : '') : '');
  let done = [];
  // On a phone the steps are one row: bring the current one into view, without moving the page.
  function centre() { const now = steps.querySelector('.side-sub.is-active') || steps.querySelector('.is-active'); if (now && steps.scrollWidth > steps.clientWidth) steps.scrollLeft += now.getBoundingClientRect().left + now.offsetWidth / 2 - innerWidth / 2; }
  let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; centre(); } });
  const withView = (url, view) => url + (view ? (url.includes('?') ? '&' : '?') + 'view=' + view : '');
  function drawSteps(org, study) {
    back.href = address('./', org);
    steps.replaceChildren(...PAGES.map((p, i) => el('li', {}, el(p.file ? 'a' : 'span', {
      class: 'side-item' + (p.id === current ? ' is-active' : p.file ? '' : ' is-off'), href: p.file && address(p.file, org, study), 'aria-current': p.id === current && 'page'
    }, el('b', { 'aria-hidden': 'true' }, String(i + 1)), el('span', {}, p.title), done.includes(p.id) && el('i', { class: 'side-done', role: 'img', 'aria-label': 'مكتملة' }, '✓'), !p.file && el('small', {}, 'قيد التجهيز')),
      p.subs && el('ol', { class: 'side-subs' }, p.subs.map(([id, title], n) => el('li', {}, el('a', { class: 'side-sub' + (p.id === current && id === shownView ? ' is-active' : ''), href: withView(address(p.file, org, study), id) }, el('b', { 'aria-hidden': 'true' }, (i + 1) + '.' + (n + 1)), title)))))));
    centre();
  }
  // Green marks beside the finished steps, close to the rules of the original: any saved change counts for the settings, and goals are finished once the cycle was opened. Two one-row reads, after the page is drawn.
  async function markDone(org, study) {
    const has = async q => { try { const { data } = await q.eq('study_id', study.id).limit(1); return !!(data && data.length); } catch { return false; } };
    const [people, chosen] = await Promise.all([has(sb.from('per_employees').select('study_id')), has(sb.from('per_competencies').select('study_id'))]);
    done = ['home', (study.version > 1 || study.status !== 'مسودة') && 'settings', people && 'employees', chosen && 'competencies', study.cycle_opened_at && 'goals']; drawSteps(org.id, study.id);
  }
  // A message appears beside the button that was pressed (docs/design.md, 70), or at the top when no button led to it.
  let pressed;
  document.addEventListener('click', ev => { const b = ev.target.closest('main button'); if (b && !b.closest('dialog')) { const list = b.closest('.list'); pressed = list ? { list } : { row: b.closest('.head, .tools, .inline, .row') }; } }, true);
  function say(text, kind) {
    msg.replaceChildren(text ? el('p', { class: 'msg ' + (kind || 'err') }, text) : ''); const { list, row } = pressed || {};
    if (text && list && list.isConnected) list.before(msg); else if (text && row && row.isConnected) row.after(msg); else view.before(msg);
    if (text) msg.scrollIntoView({ block: 'nearest' });
  }
  function stop(title, text, ...actions) { say(''); view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', {}, text), el('div', { class: 'row' }, actions))); }
  const home = text => el('a', { class: 'btn', href: HOME }, text);

  // A question in the page itself; resolves to true or false. text is one paragraph or a list of them.
  function confirm(title, text, yes, no, tone) {
    return new Promise(done => {
      const box = el('dialog', { 'aria-label': title }, el('h2', {}, title), [].concat(text).map(t => el('p', {}, t)), el('div', { class: 'row end' }, el('button', { class: 'alt', onclick: () => box.close() }, no || 'إلغاء'), el('button', { class: tone && 'solid ' + tone, onclick: () => box.close('yes') }, yes)));
      box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'yes'); });
      document.body.append(box); box.showModal();
    });
  }
  let context;
  // Title of a study page, with the study it shows and a way to change it.
  function heading(title, lead) {
    const { org, study, studies } = context;
    const pick = el('select', { id: 'studyPick', onchange: () => { location.href = withView(address(location.pathname, org.id, pick.value), shownView); } }, studies.map(x => el('option', { value: x.id, selected: x.id === study.id }, x.study_name)));
    return el('div', { class: 'head top' }, el('div', {}, crumb(title), el('h1', {}, title), el('p', { class: 'lead' }, lead)),
      el('div', { class: 'pick' }, el('label', { for: 'studyPick' }, 'الدراسة'), pick, el('span', { class: 'tag ' + (study.status === 'نشطة' ? 'paid' : 'trial') }, study.status), study.is_demo && el('span', { class: 'tag info' }, 'بيانات تجريبية')));
  }

  const crumb = title => el('div', { class: 'crumb' }, 'إدارة الأداء / ', el('strong', {}, title));
  const icon = (name, tone) => el('i', { class: 'ico i-' + name + ' ' + tone, 'aria-hidden': 'true' });
  // A numbered part of a page, as in the Google version.
  const step = (n, title, lead) => el('div', { class: 'numbered' }, el('span', { class: 'num', 'aria-hidden': 'true' }, String(n)), el('div', {}, el('h2', {}, title), lead && el('p', { class: 'lead' }, lead)));
  // The colour of each part of the evaluation, the same on every page.
  const KINDS = [['سلوكية', 'green', 'chat'], ['قيادية', 'blue', 'flag'], ['فنية', 'purple', 'gear'], ['', 'amber', 'target']], kind = text => KINDS.find(k => String(text).includes(k[0]) || !k[0]), type = text => el('span', { class: 'tag kind ' + kind(text)[1] }, text);
  const show = (...nodes) => view.replaceChildren(...nodes.flat(Infinity).filter(Boolean));       // leaves out what a viewer must not see
  // tone colours the whole card; without it only the icon has a colour
  const kpi = (label, value, note, name, color, tone) => el('div', { class: 'card kpi' + (color ? ' ' + color : '') + (tone ? ' t-' + color : '') }, name && icon(name, color), el('span', {}, label), el('strong', {}, String(value)), note && el('small', {}, note));
  const options = (all, list, value) => [el('option', { value: '' }, all), ...list.map(x => { const [v, t] = [].concat(x); return el('option', { value: v, selected: v === value }, t || v); })];

  // A table that draws 50 rows at a time. head: titles; draw(rows) shows a new list; row(item) returns the cells of one item.
  function table(head, row, empty, SIZE = 50) {
    const body = el('tbody'), count = el('span', { class: 'hint' }), prev = el('button', { class: 'alt', type: 'button', onclick: () => show(at - SIZE) }, 'السابق'), next = el('button', { class: 'alt', type: 'button', onclick: () => show(at + SIZE) }, 'التالي'), foot = el('div', { class: 'pager' }, prev, count, next);
    const scroll = el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, head.map(h => el('th', { scope: 'col' }, h)))), body));
    let items = [], at = 0;
    function show(from) {
      at = Math.max(0, Math.min(from, Math.floor(Math.max(0, items.length - 1) / SIZE) * SIZE));
      body.replaceChildren(...(items.length ? items.slice(at, at + SIZE).map(x => el('tr', {}, row(x).map(c => c instanceof Node && c.tagName === 'TD' ? c : el('td', {}, c)))) : [el('tr', {}, el('td', { colspan: head.length, class: 'empty' }, typeof empty === 'function' ? empty() : empty))]));
      scroll.scrollTop = 0; prev.disabled = !at; next.disabled = at + SIZE >= items.length; foot.hidden = items.length <= SIZE;
      count.textContent = (at + 1) + ' إلى ' + Math.min(at + SIZE, items.length) + ' من ' + items.length;
    }
    return { node: el('div', { class: 'card list' }, scroll, foot), draw: (rows, keep) => { items = rows; show(keep ? at : 0); } };
  }

  // Excel file. sheet: { rows: arrays of cells, first the titles; merges }. The library is loaded only when someone exports.
  let library;
  async function excel(file, name, sheet) {
    library = library || new Promise((done, failed) => document.head.append(el('script', { src: 'vendor/xlsx.mini.min.js', onload: done, onerror: () => { library = null; failed(new Error('تعذر تحميل مكوّن إكسل. حاول مرة أخرى.')); } })));
    await library;
    const book = XLSX.utils.book_new(), page = XLSX.utils.aoa_to_sheet(sheet.rows);
    page['!cols'] = sheet.rows[0].map((t, i) => ({ wch: Math.min(40, Math.max(12, ...sheet.rows.slice(0, 200).map(r => String(r[i] ?? '').length + 2))) }));
    if (sheet.merges) page['!merges'] = sheet.merges;
    book.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(book, page, name);
    XLSX.writeFile(book, file.replace(/[\\/:*?"<>|]/g, ' ') + '.xlsx');
  }

  async function start(render, need) {
    drawSteps(asked, query.get('study'));
    document.body.classList.add('per-app');
    document.body.append(
      el('aside', { class: 'side' },
        el('a', { class: 'side-head', href: HOME }, el('i', { 'aria-hidden': 'true' }, 'أ'), el('strong', {}, 'إدارة الأداء'), el('span', {}, 'PayScale Hub')),
        el('div', { class: 'side-top' }, el('a', { class: 'side-btn all-tools', href: HOME }, el('i', { 'aria-hidden': true }), 'كل الأدوات'), back),
        el('p', { class: 'side-title' }, 'مراحل الدراسة'),
        el('nav', { 'aria-label': 'مراحل الدراسة' }, steps),
        el('div', { class: 'side-foot' }, orgName, who, el('div', {}, el('a', { href: HOME }, 'لوحة الشركة'), el('button', { class: 'link', onclick: async () => { await sb.auth.signOut(); location.replace(HOME); } }, 'تسجيل الخروج')))),
      el('main', {}, msg, view));
    drawSteps(asked, query.get('study'));                                     // again, now that it has a size
    if (!view.childNodes.length) view.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return location.replace(HOME);
      who.textContent = session.user.email;
      const ws = await rpc('my_workspace'), org = asked ? ws.orgs.find(o => o.id === asked) : ws.orgs[0];
      if (!org) return stop('تعذر فتح الأداة', 'هذه الشركة غير مرتبطة بحسابك.', home('العودة إلى لوحة الشركة'));
      orgName.textContent = org.name; drawSteps(org.id);
      if (org.suspended) return stop('حساب الشركة موقوف', 'بياناتك محفوظة. تواصل مع إدارة المنصة لإعادة فتح الحساب.', home('العودة إلى لوحة الشركة'));
      const tool = org.tools.find(t => t.code === 'PERFORMANCE_MGT');
      if (!tool || (tool.state !== 'trial' && tool.state !== 'paid')) return stop('إدارة الأداء مقفلة حالياً', 'لا يوجد اشتراك سارٍ في هذه الأداة، وبياناتك السابقة محفوظة. تفتحها من لوحة الشركة.', home('الانتقال إلى لوحة الشركة'));
      const canEdit = org.role === 'owner' || org.role === 'editor';
      const go = (id, note, study) => { if (note) sessionStorage.setItem('perNote', note); location.href = address(PAGES.find(p => p.id === id).file || './', org.id, study || (context && context.study.id)); };
      const note = sessionStorage.getItem('perNote'); sessionStorage.removeItem('perNote');
      const page = { sb, org, canEdit, view, say, go };
      if (need && need.editors && !canEdit) return stop('هذه الصفحة لمن له صلاحية التعديل', 'فيها نتائج الموظفين بأسمائهم. تجد الأعداد والمتوسطات في ملخص الدراسات.', el('a', { class: 'btn', href: address('./', org.id) }, 'ملخص الدراسات'));
      if (need && need.study) {
        const studies = await PERData.studies(sb, org.id), id = query.get('study'), study = id ? studies.find(x => x.id === id) : studies[studies.length - 1];
        if (!study) return stop(id ? 'الدراسة غير موجودة' : 'لا توجد دراسات حتى الآن', id ? 'ربما حُذفت، أو أنها لشركة أخرى.' : 'أنشئ دراسة من ملخص الدراسات أولاً.', el('a', { class: 'btn', href: address('./', org.id) }, 'ملخص الدراسات'));
        page.study = study; context = { org, study, studies }; drawSteps(org.id, study.id);
      }
      await render(page); if (page.study) markDone(org, page.study);
      if (note) say(note, 'ok'); else if (page.study && !canEdit) say('صلاحيتك للاطلاع فقط، دون تعديل.', 'info');
    } catch (e) { stop('تعذر تحميل البيانات', message(e), el('button', { onclick: () => location.reload() }, 'إعادة المحاولة')); }
  }
  return { start, show, confirm, heading, crumb, icon, step, kind, type, table, kpi, options, excel };
})();
