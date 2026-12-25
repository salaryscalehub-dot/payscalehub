(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const say = (t, ok) => $('msg').replaceChildren(t ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t) : '');
  const STATUS = { pending: ['trial', 'بانتظار المراجعة'], approved: ['paid', 'مفعّل'], rejected: ['expired', 'مرفوض'] };
  const ACTION = { ORG_CREATED_WITH_TRIAL: 'تسجيل شركة جديدة', PURCHASE_REQUESTED: 'إرسال طلب شراء', PURCHASE_APPROVED: 'تفعيل اشتراك', PURCHASE_REJECTED: 'رفض طلب شراء', PLATFORM_ADMIN_GRANTED: 'منح صلاحية إدارة المنصة' };
  const STATE = { trial: ['trial', 'تجربة'], paid: ['paid', 'مشترك'], expired: ['expired', 'منتهية'], none: ['', 'غير مفعّلة'] };
  const ROLE = { owner: 'مالك', editor: 'محرر', viewer: 'مطّلع' };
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
      el('section', { class: 'kpis' }, [['إجمالي الشركات', c.orgs, 'orgs', ''], ['شركات في التجربة', c.trial, 'orgs', 'info', 'trial'], ['شركات مشتركة', c.paid, 'orgs', 'ok', 'paid'], ['شركات تنتهي خلال 30 يوماً', c.expiring, 'orgs', 'warn', 'soon'], ['طلبات تنتظر المراجعة', c.pending, 'requests', 'warn']]
        .map(([t, n, to, cls, state]) => el('a', { class: 'card ' + cls, href: '#' + to, onclick: () => { if (to === 'orgs') Object.assign(orgList, { q: '', sector: '', page: 1, state: state || '' }); else Object.assign(requestList, { q: '', tool: '', page: 1, status: 'pending' }); } }, el('b', {}, String(n)), el('span', {}, t)))),
      el('section', {}, el('h2', {}, 'طلبات تنتظر المراجعة'), table(HEADS, d.pending.map(requestRow), 'لا توجد طلبات تنتظر المراجعة.'),
        c.pending > d.pending.length && el('p', { class: 'hint' }, 'تظهر هنا أحدث ' + d.pending.length + ' طلباً. ', el('a', { href: '#requests' }, 'عرض كل الطلبات'))),
      el('section', { class: 'pair' },
        el('div', { class: 'card' }, el('h2', {}, 'تنتهي قريباً'), d.expiring.length ? d.expiring.map(x => el('div', { class: 'item' }, el('div', {}, el('b', {}, x.org_name), hint(x.tool_name + '، ' + left(x.days_left) + '، حتى ' + date(x.ends_at))), tag(x.paid ? ['paid', 'مشترك'] : ['trial', 'تجربة']))) : hint('لا شيء ينتهي خلال 30 يوماً.')),
        el('div', { class: 'card' }, el('h2', {}, 'آخر العمليات'), d.log.length ? d.log.map(x => el('div', { class: 'item' }, el('div', {}, el('b', {}, ACTION[x.action] || 'عملية أخرى'), x.org_name && hint(x.org_name)), hint(time(x.at)))) : hint('لا توجد عمليات مسجلة.')))
    ];
  }

  // Search, filters and pages over rows already loaded. The state object outlives a reload, so filters stay after an action.
  function listing(state, { rows, total, search, filters, heads, row, words, none }) {
    const list = el('div');
    const q = el('input', { type: 'search', placeholder: search, 'aria-label': search, oninput: () => { state.q = q.value; state.page = 1; draw(); } }); q.value = state.q || '';
    const picks = filters.map(({ key, label, options }) => {
      const s = el('select', { 'aria-label': label, onchange: () => { state[key] = s.value; state.page = 1; draw(); } }, options.map(([v, t]) => el('option', { value: v }, t)));
      if (!options.some(o => o[0] === (state[key] || ''))) state[key] = '';
      s.value = state[key] || ''; return s;
    });
    function draw() {
      const t = (state.q || '').trim().toLowerCase();
      const hits = rows.filter(r => filters.every(f => !state[f.key] || f.test(r, state[f.key])) && (!t || words(r).some(x => (x || '').toLowerCase().includes(t))));
      const pages = Math.max(1, Math.ceil(hits.length / PAGE)); state.page = Math.min(state.page || 1, pages);
      const move = n => { state.page += n; draw(); };
      list.replaceChildren(table(heads, hits.slice((state.page - 1) * PAGE, state.page * PAGE).map(row), rows.length ? 'لا توجد نتائج مطابقة. غيّر البحث أو المرشحات.' : none),
        el('div', { class: 'pager' }, el('span', {}, 'عدد النتائج: ' + hits.length + (total > rows.length ? ' (من أحدث ' + rows.length + ')' : '')),
          pages > 1 && el('div', {}, el('button', { class: 'alt', disabled: state.page === 1, onclick: () => move(-1) }, 'الصفحة السابقة'), el('button', { class: 'alt', disabled: state.page === pages, onclick: () => move(1) }, 'الصفحة التالية')),
          el('span', {}, 'صفحة ' + state.page + ' من ' + pages)));
    }
    draw();
    return [el('div', { class: 'card filters' }, q, picks), list];
  }
  const distinct = (rows, value, text = value) => [...new Map(rows.filter(value).map(r => [value(r), text(r)]))];

  const requestList = {}, orgList = {};
  const requests = d => listing(requestList, { rows: d.requests, total: d.total, search: 'ابحث باسم الشركة أو البريد أو مرجع الحوالة', heads: HEADS, row: requestRow, none: 'لا توجد طلبات شراء.',
    words: r => [r.org_name, r.requested_by, r.contact_name, r.contact_phone, r.transfer_reference],
    filters: [{ key: 'status', label: 'الحالة', options: [['', 'كل الحالات'], ...Object.entries(STATUS).map(([k, v]) => [k, v[1]])], test: (r, v) => r.status === v },
      { key: 'tool', label: 'الأداة', options: [['', 'كل الأدوات'], ...distinct(d.requests, r => r.tool_code, r => r.tool_name)], test: (r, v) => r.tool_code === v }] });

  const until = x => x.state === 'none' ? '' : !x.ends_at ? 'دون تاريخ انتهاء' : [date(x.ends_at), hint(x.days_left == null ? 'انتهت' : left(x.days_left))];
  const soon = x => x.days_left != null && x.days_left <= 30;
  const orgs = d => listing(orgList, { rows: d.orgs, total: d.total, search: 'ابحث باسم الشركة أو المالك أو البريد أو الجوال', none: 'لا توجد شركات مسجلة.',
    heads: ['الشركة', 'المالك', 'تاريخ التسجيل', 'المستخدمون', 'الحالة', 'تاريخ الانتهاء', 'الإجراء'],
    words: o => [o.name, o.owner_name, o.owner_email, o.owner_phone],
    row: o => el('tr', {}, td(o.name, o.sector && hint(o.sector)), td(o.owner_name, o.owner_name ? hint(el('bdi', {}, o.owner_email || '')) : el('bdi', {}, o.owner_email || 'لا يوجد مالك')),
      td(date(o.created_at)), td(String(o.members)), td(tag(STATE[o.state])), td(until(o)), td(el('a', { class: 'btn alt', href: '#org/' + o.id }, 'عرض الشركة'))),
    filters: [{ key: 'state', label: 'الحالة', options: [['', 'كل الحالات'], ['trial', 'تجربة'], ['paid', 'مشترك'], ['soon', 'تنتهي خلال 30 يوماً'], ['expired', 'منتهية'], ['none', 'غير مفعّلة']], test: (o, v) => v === 'soon' ? soon(o) : o.state === v },
      { key: 'sector', label: 'القطاع', options: [['', 'كل القطاعات'], ...distinct(d.orgs, o => o.sector)], test: (o, v) => o.sector === v }] });

  function company(d) {
    const o = d.org, owner = d.members.find(m => m.role === 'owner') || {}, done = (box, t, ok) => box.replaceChildren(el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t));
    const kv = (k, v) => el('div', {}, el('span', {}, k), v || 'غير مسجّل');
    // Messages appear next to the button that caused them.
    const action = (text, cls, wait, okText, work) => { const box = el('div', { role: 'alert' }), b = el('button', { class: 'full ' + cls, type: 'button', onclick: async () => {
      box.replaceChildren(); b.disabled = true;
      try { await busy(wait, work); done(box, okText, true); } catch (e) { done(box, message(e)); } finally { b.disabled = false; }
    } }, text); return [b, box]; };
    const note = el('textarea', { rows: 5, maxlength: 2000, 'aria-label': 'ملاحظات داخلية', placeholder: 'ملاحظة لا تراها الشركة' }); note.value = d.note ? d.note.text : '';
    const last = d.members.map(m => m.last_sign_in_at).filter(Boolean).sort().pop();
    return [el('div', { class: 'split' },
      el('div', { class: 'stack' },
        el('div', { class: 'card' }, el('h2', {}, 'بيانات الشركة'), el('div', { class: 'facts' }, kv('القطاع', o.sector), kv('المالك', owner.name), kv('البريد', owner.email && el('bdi', {}, owner.email)),
          kv('الجوال', owner.phone && el('bdi', {}, owner.phone)), kv('تاريخ التسجيل', date(o.created_at)), kv('آخر دخول', last && time(last)))),
        el('div', {}, el('h2', {}, 'الأدوات والاشتراك'), table(['الأداة', 'الحالة', 'تاريخ الانتهاء', 'طلب الشراء'], d.tools.map(t => el('tr', {}, td(t.name),
          td(tag(t.state === 'none' && !t.available ? ['', 'قريباً'] : STATE[t.state])), td(until(t)),
          td(t.request ? [hint('مرجع الحوالة: ' + (t.request.transfer_reference || 'لم يُذكر')), el('div', { class: 'foot' }, el('button', { onclick: () => decide(t.request, true) }, 'تفعيل الأداة'), el('button', { class: 'alt', onclick: () => decide(t.request, false) }, 'رفض الطلب'))] : hint('لا يوجد طلب معلق')))), 'لا توجد أدوات.')),
        el('div', {}, el('h2', {}, 'المستخدمون'), table(['الاسم', 'البريد', 'الدور', 'آخر دخول'], d.members.map(m => el('tr', {}, td(m.name || 'غير مسجّل'), td(el('bdi', {}, m.email)), td(ROLE[m.role]), td(m.last_sign_in_at ? time(m.last_sign_in_at) : 'لم يدخل بعد'))), 'لا يوجد مستخدمون.'))),
      el('div', { class: 'stack' },
        el('div', { class: 'card' }, el('h2', {}, 'حساب الدخول'), hint('يُرسل الرابط إلى بريد المالك، ولا تظهر كلمة المرور لأحد.'),
          owner.email ? action('إرسال رابط كلمة المرور', 'alt', 'جارٍ إرسال الرابط', 'أُرسل الرابط إلى بريد المالك.', async () => {
            const { error } = await sb.auth.resetPasswordForEmail(owner.email, { redirectTo: new URL('./', location.href).href }); if (error) throw error; }) : hint('لا يوجد مالك مرتبط بالشركة.')),
        el('div', { class: 'card' }, el('h2', {}, 'ملاحظات داخلية'), d.note && hint('آخر تعديل: ' + time(d.note.at)), note,
          action('حفظ الملاحظة', '', 'جارٍ حفظ الملاحظة', 'تم حفظ الملاحظة.', () => rpc('web_admin_save_note', { p_org: o.id, p_note: note.value })))))];
  }

  const SCREENS = {
    home: ['نظرة عامة', 'ملخص المنصة وما يحتاج إلى إجراء منك.', 'web_admin_home', home, d => d.counts.pending],
    requests: ['طلبات الشراء', 'راجع الحوالة، ثم فعّل الأداة أو ارفض الطلب مع ذكر السبب.', 'web_admin_requests', requests, d => d.requests.filter(r => r.status === 'pending').length],
    orgs: ['الشركات', 'الشركات المسجلة وحالة اشتراكها.', 'web_admin_orgs', orgs, d => d.pending],
    org: ['تفاصيل الشركة', '', 'web_admin_org', company, d => d.pending]
  };
  let turn = 0;
  async function open() {
    const [name, id] = location.hash.slice(1).split('/'), key = name === 'org' && !id ? 'orgs' : SCREENS[name] ? name : 'home', [title, lead, fn, draw, pending] = SCREENS[key], mine = ++turn;
    say(''); $('title').textContent = title; $('lead').textContent = lead; $('back').hidden = key !== 'org';
    document.querySelectorAll('#nav a').forEach(a => a.getAttribute('href') === (key === 'org' ? '#orgs' : '#' + key) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('view').replaceChildren(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const d = await rpc(fn, key === 'org' ? { p_org: id } : undefined);
      if (mine !== turn) return;                       // the admin already moved to another section
      const n = pending(d); $('pendingCount').hidden = !n; $('pendingCount').textContent = n;
      if (key === 'org') $('title').textContent = d.org.name;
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
