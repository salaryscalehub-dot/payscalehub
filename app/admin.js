(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const say = (t, ok) => $('msg').replaceChildren(t ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t) : '');
  const STATUS = { pending: ['trial', 'بانتظار المراجعة'], approved: ['paid', 'مفعّل'], rejected: ['expired', 'مرفوض'] };
  const ACTION = { ORG_CREATED_WITH_TRIAL: 'تسجيل شركة جديدة', PURCHASE_REQUESTED: 'إرسال طلب شراء', PURCHASE_APPROVED: 'تفعيل اشتراك', PURCHASE_REJECTED: 'رفض طلب شراء', PLATFORM_ADMIN_GRANTED: 'منح صلاحية إدارة المنصة' };
  const PAGE = 20;
  const tag = ([cls, text]) => el('span', { class: 'tag ' + cls }, text);
  const hint = (...k) => el('div', { class: 'hint' }, ...k);
  const td = (...k) => el('td', {}, ...k);
  const table = (heads, rows, empty) => rows.length
    ? el('div', { class: 'card scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows)))
    : el('p', { class: 'card' }, empty);
  const time = v => new Date(v).toLocaleString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' });
  const left = n => n <= 1 ? 'اليوم الأخير' : n === 2 ? 'باقي يومان' : 'باقي ' + n + (n <= 10 ? ' أيام' : ' يوماً');

  function decide(r, approve) {
    const err = el('div', { role: 'alert' }), btn = el('button', { type: 'submit' }, approve ? 'تأكيد التفعيل' : 'تأكيد الرفض');
    const f = el('form', { onsubmit: async ev => {
      ev.preventDefault(); btn.disabled = true;
      const v = Object.fromEntries(new FormData(f)), note = v.note.trim();
      try {
        if (!approve && !note) throw new Error('اكتب سبب الرفض قبل التأكيد.');
        await busy(approve ? 'جارٍ تفعيل الأداة' : 'جارٍ حفظ القرار', () => rpc('admin_decide_request', { p_request: r.id, p_approve: approve, p_period: approve ? v.period : null, p_note: note || null }));
        $('decide').close(); await open(); say(approve ? 'تم تفعيل الأداة للشركة.' : 'تم رفض الطلب.', true);
      } catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); btn.disabled = false; }
    } }, el('h2', { id: 'dTitle' }, (approve ? 'تفعيل ' : 'رفض طلب ') + r.tool_name), el('p', {}, r.org_name + '، ' + money(r.amount_sar)), err,
      approve && [el('label', { for: 'period' }, 'مدة الاشتراك'), el('select', { id: 'period', name: 'period' }, el('option', { value: 'year' }, 'سنة واحدة'), el('option', { value: 'lifetime' }, 'دون تاريخ انتهاء'))],
      el('label', { for: 'note' }, approve ? 'ملاحظة (اختياري)' : 'سبب الرفض'), el('input', { id: 'note', name: 'note', maxlength: 500 }),
      el('div', { class: 'row' }, btn, el('button', { type: 'button', class: 'alt', onclick: () => $('decide').close() }, 'إلغاء')));
    $('decide').replaceChildren(f); $('decide').showModal();
  }

  const HEADS = ['الشركة', 'الأداة', 'المبلغ', 'مرجع الحوالة', 'التاريخ', 'الحالة', 'الإجراء'];
  const requestRow = r => el('tr', {},
    td(r.org_name, hint(r.contact_name && r.contact_name + '، ', el('bdi', {}, r.requested_by || '')), r.contact_phone && hint(el('bdi', {}, r.contact_phone))),
    td(r.tool_name), td(money(r.amount_sar)), td(r.transfer_reference || 'لم يُذكر', r.note && hint(r.note)), td(date(r.requested_at)), td(tag(STATUS[r.status])),
    td(r.status === 'pending' ? el('div', { class: 'foot' }, el('button', { onclick: () => decide(r, true) }, 'تفعيل الأداة'), el('button', { class: 'alt', onclick: () => decide(r, false) }, 'رفض الطلب')) : (r.decision_note || '')));

  function home(d) {
    const c = d.counts;
    return [
      el('section', { class: 'kpis' }, [['إجمالي الشركات', c.orgs, 'orgs', ''], ['شركات في التجربة', c.trial, 'orgs', 'info'], ['شركات مشتركة', c.paid, 'orgs', 'ok'], ['شركات تنتهي خلال 30 يوماً', c.expiring, 'orgs', 'warn'], ['طلبات تنتظر المراجعة', c.pending, 'requests', 'warn']]
        .map(([t, n, to, cls]) => el('a', { class: 'card ' + cls, href: '#' + to }, el('b', {}, String(n)), el('span', {}, t)))),
      el('section', {}, el('h2', {}, 'طلبات تنتظر المراجعة'), table(HEADS, d.pending.map(requestRow), 'لا توجد طلبات تنتظر المراجعة.'),
        c.pending > d.pending.length && el('p', { class: 'hint' }, 'تظهر هنا أحدث ' + d.pending.length + ' طلباً. ', el('a', { href: '#requests' }, 'عرض كل الطلبات'))),
      el('section', { class: 'pair' },
        el('div', { class: 'card' }, el('h2', {}, 'تنتهي قريباً'), d.expiring.length ? d.expiring.map(x => el('div', { class: 'item' }, el('div', {}, el('b', {}, x.org_name), hint(x.tool_name + '، ' + left(x.days_left) + '، حتى ' + date(x.ends_at))), tag(x.paid ? ['paid', 'مشترك'] : ['trial', 'تجربة']))) : hint('لا شيء ينتهي خلال 30 يوماً.')),
        el('div', { class: 'card' }, el('h2', {}, 'آخر العمليات'), d.log.length ? d.log.map(x => el('div', { class: 'item' }, el('div', {}, el('b', {}, ACTION[x.action] || 'عملية أخرى'), x.org_name && hint(x.org_name)), hint(time(x.at)))) : hint('لا توجد عمليات مسجلة.')))
    ];
  }

  // Filters stay as they are when the list reloads after a decision.
  const filter = { q: '', status: '', tool: '', page: 1 };
  function requests(d) {
    const list = el('div'), tools = [...new Map(d.requests.map(r => [r.tool_code, r.tool_name]))];
    if (!tools.some(t => t[0] === filter.tool)) filter.tool = '';
    const pick = (key, label, options) => { const s = el('select', { 'aria-label': label, onchange: () => { filter[key] = s.value; filter.page = 1; draw(); } }, options.map(([v, t]) => el('option', { value: v }, t))); s.value = filter[key]; return s; };
    const q = el('input', { type: 'search', placeholder: 'ابحث باسم الشركة أو البريد أو مرجع الحوالة', 'aria-label': 'بحث في الطلبات', oninput: () => { filter.q = q.value; filter.page = 1; draw(); } }); q.value = filter.q;
    function draw() {
      const s = filter.q.trim().toLowerCase();
      const rows = d.requests.filter(r => (!filter.status || r.status === filter.status) && (!filter.tool || r.tool_code === filter.tool)
        && (!s || [r.org_name, r.requested_by, r.contact_name, r.contact_phone, r.transfer_reference].some(x => (x || '').toLowerCase().includes(s))));
      const pages = Math.max(1, Math.ceil(rows.length / PAGE)); filter.page = Math.min(filter.page, pages);
      const move = n => { filter.page += n; draw(); };
      list.replaceChildren(table(HEADS, rows.slice((filter.page - 1) * PAGE, filter.page * PAGE).map(requestRow), d.requests.length ? 'لا توجد نتائج مطابقة. غيّر البحث أو المرشحات.' : 'لا توجد طلبات شراء.'),
        el('div', { class: 'pager' }, el('span', {}, 'عدد النتائج: ' + rows.length + (d.total > d.requests.length ? ' (من أحدث ' + d.requests.length + ' طلب)' : '')),
          pages > 1 && el('div', {}, el('button', { class: 'alt', disabled: filter.page === 1, onclick: () => move(-1) }, 'الصفحة السابقة'), el('button', { class: 'alt', disabled: filter.page === pages, onclick: () => move(1) }, 'الصفحة التالية')),
          el('span', {}, 'صفحة ' + filter.page + ' من ' + pages)));
    }
    draw();
    return [el('div', { class: 'card filters' }, q, pick('status', 'الحالة', [['', 'كل الحالات'], ...Object.entries(STATUS).map(([k, v]) => [k, v[1]])]), pick('tool', 'الأداة', [['', 'كل الأدوات'], ...tools])), list];
  }

  const orgs = d => [table(['الشركة', 'المالك', 'تاريخ التسجيل', 'الأدوات'], d.orgs.map(o => el('tr', {},
    td(o.name, o.sector && hint(o.sector)), td(el('bdi', {}, o.owner_email || '')), td(date(o.created_at)),
    td(o.entitlements.map(e => el('div', {}, e.tool + ': ' + (e.kind === 'trial' ? 'تجربة' : 'مدفوع') + (e.active ? '' : ' (منتهٍ)') + (e.ends_at ? ' حتى ' + date(e.ends_at) : '')))))), 'لا توجد شركات مسجلة.')];

  const SCREENS = {
    home: ['نظرة عامة', 'ملخص المنصة وما يحتاج إلى إجراء منك.', 'web_admin_home', home, d => d.counts.pending],
    requests: ['طلبات الشراء', 'راجع الحوالة، ثم فعّل الأداة أو ارفض الطلب مع ذكر السبب.', 'web_admin_requests', requests, d => d.requests.filter(r => r.status === 'pending').length],
    orgs: ['الشركات', 'الشركات المسجلة وحالة اشتراكها.', 'admin_overview', orgs, d => d.requests.filter(r => r.status === 'pending').length]
  };
  let turn = 0;
  async function open() {
    const key = SCREENS[location.hash.slice(1)] ? location.hash.slice(1) : 'home', [title, lead, fn, draw, pending] = SCREENS[key], mine = ++turn;
    say(''); $('title').textContent = title; $('lead').textContent = lead;
    document.querySelectorAll('#nav a').forEach(a => a.getAttribute('href') === '#' + key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('view').replaceChildren(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const d = await rpc(fn);
      if (mine !== turn) return;                       // the admin already moved to another section
      const n = pending(d); $('pendingCount').hidden = !n; $('pendingCount').textContent = n;
      $('side').hidden = false; $('view').replaceChildren(...draw(d));
    } catch (e) {
      if (mine !== turn) return;
      $('view').replaceChildren(el('button', { class: 'alt', onclick: open }, 'إعادة المحاولة')); say(message(e));
    }
  }
  $('logout').addEventListener('click', async () => { await sb.auth.signOut(); location.replace('./'); });
  addEventListener('hashchange', open);
  sb.auth.getSession().then(({ data }) => { if (!data.session) return location.replace('./'); $('who').textContent = data.session.user.email; return open(); }).catch(e => { $('view').replaceChildren(); say(message(e)); });
})();
