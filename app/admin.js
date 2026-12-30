(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const say = (t, ok) => $('msg').replaceChildren(t ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t) : '');
  const STATUS = { pending: ['trial', 'بانتظار المراجعة'], approved: ['paid', 'مفعّل'], rejected: ['expired', 'مرفوض'] };
  const ACTION = { ORG_CREATED_WITH_TRIAL: 'تسجيل شركة جديدة', PURCHASE_REQUESTED: 'إرسال طلب شراء', PURCHASE_APPROVED: 'تفعيل اشتراك', PURCHASE_REJECTED: 'رفض طلب شراء', REJECTION_EMAIL_SENT: 'إرسال إيميل رفض طلب الشراء', REJECTION_EMAIL_FAILED: 'تعذر إرسال إيميل رفض طلب الشراء', ACCOUNT_CREATED: 'إنشاء حساب شركة', ACCESS_EMAIL_SENT: 'إرسال بيانات الدخول بالإيميل', ACCESS_EMAIL_FAILED: 'تعذر إرسال بيانات الدخول بالإيميل', ACTIVATION_EMAIL_SENT: 'إرسال إيميل تفعيل الاشتراك', ACTIVATION_EMAIL_FAILED: 'تعذر إرسال إيميل تفعيل الاشتراك', TOOL_MAIL_QUEUED: 'إرسال دعوات من أداة', STUDY_DELETED: 'حذف دراسة', TRIAL_EMAIL_SENT: 'إرسال تنبيه قرب انتهاء التجربة', TRIAL_EMAIL_FAILED: 'تعذر إرسال تنبيه قرب انتهاء التجربة', INTEREST_EMAIL_FAILED: 'تعذر إرسال إيميل طلب اهتمام', TRIAL_STARTED: 'أول دخول وبدء التجربة', SEED_FAILED: 'تعذر تجهيز البيانات التجريبية', TRIAL_EXTENDED: 'تمديد التجربة', TOOL_ACTIVATED: 'تفعيل أداة دون طلب', ORG_SUSPENDED: 'إيقاف حساب شركة', ORG_REACTIVATED: 'إعادة تفعيل حساب شركة', TOOL_UPDATED: 'تعديل سعر أداة أو وصفها', BANK_UPDATED: 'تعديل الحساب البنكي', OFFER_UPDATED: 'تعديل عرض الشراء', PLATFORM_ADMIN_GRANTED: 'منح صلاحية إدارة المنصة' };
  const STATE = { trial: ['trial', 'تجربة'], paid: ['paid', 'مشترك'], expired: ['expired', 'منتهية'], none: ['', 'غير مفعّلة'] };
  const WAITING = ['', 'لم يدخل بعد'];
  const SUSPENDED = ['expired', 'موقوفة'];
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

  // One dialog for every admin form. work(values) runs the call; done is shown after the screen reloads, then the function work returned, if any.
  function ask({ title, lead, fields, ok, wait, done, work }) {
    const err = el('div', { role: 'alert' }), btn = el('button', { type: 'submit' }, ok);
    const f = el('form', { onsubmit: async ev => {
      ev.preventDefault(); btn.disabled = true;
      const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim()]));
      try { const next = await busy(wait, () => work(v)); $('decide').close(); await open(); say(done, true); if (typeof next === 'function') next(); }
      catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); btn.disabled = false; }
    } }, el('h2', { id: 'dTitle' }, title), el('p', {}, lead), err, fields, el('div', { class: 'row' }, btn, el('button', { type: 'button', class: 'alt', onclick: () => $('decide').close() }, 'إلغاء')));
    $('decide').replaceChildren(f); $('decide').showModal();
  }
  const noteField = label => [el('label', { for: 'note' }, label), el('input', { id: 'note', name: 'note', maxlength: 500 })];
  const periodField = () => [el('label', { for: 'period' }, 'مدة الاشتراك'), el('select', { id: 'period', name: 'period' }, el('option', { value: 'year' }, 'سنة واحدة'), el('option', { value: 'lifetime' }, 'دون تاريخ انتهاء'))];
  const need = (v, text) => { if (!v) throw new Error(text); return v; };

  const decide = (r, approve) => ask({ title: (approve ? 'تفعيل ' : 'رفض طلب ') + r.tool_name, lead: r.org_name + '، ' + money(r.amount_sar) + (r.tool_codes.length > 1 ? '. يشمل القرار كل أدوات الطلب (' + r.tool_codes.length + ').' : ''),
    fields: approve ? [periodField(), noteField('ملاحظة (اختياري)')] : noteField('سبب الرفض (يظهر للعميل ويصله بالإيميل)'), ok: approve ? 'تأكيد التفعيل' : 'تأكيد الرفض',
    wait: approve ? 'جارٍ التفعيل' : 'جارٍ حفظ القرار', done: !approve ? 'تم رفض الطلب.' : r.tool_codes.length > 1 ? 'تم تفعيل أدوات الطلب للشركة.' : 'تم تفعيل الأداة للشركة.',
    work: v => rpc('admin_decide_request', { p_request: r.id, p_approve: approve, p_period: approve ? v.period : null, p_note: (approve ? v.note : need(v.note, 'اكتب سبب الرفض قبل التأكيد.')) || null }) });
  const activate = (o, t) => ask({ title: 'تفعيل ' + t.name, lead: o.name + '، دون طلب شراء.' + (t.state === 'paid' ? ' تُضاف السنة بعد نهاية الاشتراك الحالي.' : ''),
    fields: [periodField(), noteField('ملاحظة (اختياري)')], ok: 'تأكيد التفعيل', wait: 'جارٍ تفعيل الأداة', done: 'تم تفعيل الأداة للشركة.',
    work: v => rpc('admin_activate_tool', { p_org: o.id, p_tool: t.code, p_period: v.period, p_note: v.note || null }) });
  const extend = (o, t) => ask({ title: 'تمديد تجربة ' + t.name, lead: o.name + '. ' + (t.state === 'trial' ? left(t.days_left) + '، وتُضاف أيام التمديد إلى المتبقي.' : 'انتهت التجربة، ويبدأ التمديد من اليوم.'),
    fields: [el('label', { for: 'days' }, 'عدد أيام التمديد (من 1 إلى 60)'), el('input', { id: 'days', name: 'days', type: 'number', min: 1, max: 60, step: 1, value: 14, required: true }), noteField('ملاحظة (اختياري)')],
    ok: 'تأكيد التمديد', wait: 'جارٍ تمديد التجربة', done: 'تم تمديد التجربة.',
    work: v => rpc('admin_extend_trial', { p_org: o.id, p_tool: t.code, p_days: Number(v.days), p_note: v.note || null }) });
  const suspend = (o, on) => ask(on
    ? { title: 'إيقاف حساب الشركة', lead: o.name + '. تُقفل كل الأدوات فوراً، وتبقى البيانات محفوظة.', fields: noteField('سبب الإيقاف (لا تراه الشركة)'), ok: 'تأكيد الإيقاف', wait: 'جارٍ إيقاف الحساب', done: 'تم إيقاف حساب الشركة.',
        work: v => rpc('admin_set_org_suspended', { p_org: o.id, p_suspended: true, p_reason: need(v.note, 'اكتب سبب الإيقاف قبل التأكيد.') }) }
    : { title: 'إعادة تفعيل حساب الشركة', lead: o.name + '. تعود الأدوات التي ما زالت مدتها سارية.', fields: noteField('ملاحظة (اختياري)'), ok: 'تأكيد إعادة التفعيل', wait: 'جارٍ إعادة تفعيل الحساب', done: 'تمت إعادة تفعيل حساب الشركة.',
        work: v => rpc('admin_set_org_suspended', { p_org: o.id, p_suspended: false, p_reason: v.note || null }) });

  // Edge function call; its { error } is already Arabic.
  async function server(name, body) {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (!error) return data;
    const reply = await (error.context && error.context.json ? error.context.json().catch(() => null) : null);
    throw new Error((reply && reply.error) || (error.context && error.context.message) || error.message);
  }
  // wa.me needs the international number without signs. A local Saudi mobile (05 or 5) gets 966.
  const waNumber = v => { const n = (v || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/\D/g, '').replace(/^00/, ''); return /^0?5\d{8}$/.test(n) ? '966' + n.replace(/^0/, '') : n; };
  // Sign-in details, ready to send. password is null when the customer has already chosen their own.
  function access({ id, org, name, email, phone, password, first }) {
    const url = 'https://payscalehub.com/app/', status = el('div', { role: 'status' }), tell = (t, ok) => status.replaceChildren(el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t));
    // first: nobody has entered yet, so the message introduces the platform (owner's wording). The same words as trialLetter in functions/send-access.
    const text = (first && password ? ['مرحباً' + (name ? ' ' + name : '') + '،', '', 'معك PayScale Hub، منصة عربية متخصصة في التطوير التنظيمي والموارد البشرية.', '', 'جهّزنا لك نسخة تجريبية باسم ' + org + '، لتجرب أدواتنا الست بنفسك: سلم الرواتب، والحوافز السنوية، وإدارة الأداء، وارتباط الموظفين، وتقييم النضج، وتخطيط القوى العاملة.', '',
      'المدة 14 يوماً مجاناً، وتبدأ من أول دخول لك.', '', 'رابط الدخول: ' + url, 'اسم المستخدم: ' + email, 'كلمة المرور: ' + password, '', 'يسعدنا أن نساعدك في أي خطوة.'] : ['مرحباً' + (name ? ' ' + name : '') + '،', 'حساب ' + org + ' في منصة PayScale Hub جاهز.', '', 'رابط الدخول: ' + url, 'اسم المستخدم: ' + email,
      password ? 'كلمة المرور: ' + password : 'كلمة المرور: التي اخترتها. وإن نسيتها فاضغط "نسيت كلمة المرور".', ...(password ? ['', 'يمكنك تغيير كلمة المرور بعد الدخول.'] : [])]).join('\n');
    const wa = 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text);
    const mail = async () => { status.replaceChildren(); try { const r = await busy('جارٍ إرسال الإيميل', () => server('send-access', { org_id: id })); tell('أُرسلت الرسالة إلى ' + r.email + '.', true); } catch (e) { tell(message(e)); } };
    const waLink = (label, more) => el('a', { class: 'btn' + (more.cls || ''), id: more.id, target: '_blank', rel: 'noopener', href: wa, onclick: more.onclick }, label);
    $('decide').replaceChildren(el('h2', { id: 'dTitle' }, 'بيانات الدخول'), el('p', {}, org), el('pre', { class: 'letter' }, text), status,
      el('div', { class: 'sends' }, el('button', { type: 'button', id: 'byMail', onclick: mail }, 'إرسال بالإيميل'), waLink('إرسال بالواتساب', { id: 'wa' }), waLink('إرسال بالاثنين معاً', { id: 'both', cls: ' alt', onclick: mail }),
        el('button', { type: 'button', class: 'alt', onclick: () => navigator.clipboard.writeText(text).then(() => tell('تم نسخ الرسالة.', true), () => tell('تعذر النسخ. حدد النص وانسخه يدوياً.')) }, 'نسخ الرسالة')),
      el('button', { type: 'button', class: 'link', onclick: () => $('decide').close() }, 'إغلاق'),
      phone ? '' : hint('لا يوجد رقم جوال، فيطلب منك الواتساب اختيار المحادثة.'));
    $('decide').showModal();
  }
  const input = (label, name, o = {}) => [el('label', { for: name }, label), el('input', { id: name, name, required: true, ...o })];
  const addCompany = () => ask({ title: 'إضافة شركة', lead: 'يعمل الحساب فوراً، وتبدأ التجربة (14 يوماً) من أول دخول.', ok: 'إنشاء الحساب', wait: 'جارٍ إنشاء حساب الشركة', done: 'تم إنشاء حساب الشركة.',
    fields: [input('اسم الشركة', 'company', { minlength: 2, maxlength: 120 }), input('القطاع (اختياري)', 'sector', { maxlength: 80, required: false }), input('اسم المسؤول (اختياري)', 'name', { maxlength: 80, required: false }),
      input('البريد الإلكتروني', 'email', { type: 'email', maxlength: 200, dir: 'ltr' }), input('الجوال (اختياري، للواتساب)', 'phone', { type: 'tel', maxlength: 20, dir: 'ltr', required: false })],
    work: async v => {
      const data = await server('create-account', v);
      return () => access({ id: data.org_id, org: v.company, name: v.name, email: data.email, phone: v.phone, password: data.password, first: true });
    } });

  const HEADS = ['الشركة', 'الأداة', 'المبلغ', 'مرجع الحوالة', 'التاريخ', 'الحالة', 'الإجراء'];
  const approveText = r => r.tool_codes.length > 1 ? 'تفعيل الأدوات' : 'تفعيل الأداة';
  const requestRow = r => el('tr', {},
    td(r.org_name, hint(r.contact_name && r.contact_name + '، ', el('bdi', {}, r.requested_by || '')), r.contact_phone && hint(el('bdi', {}, r.contact_phone))),
    td(r.tool_name), td(money(r.amount_sar), r.discount > 0 && hint('بعد خصم العرض: ' + money(r.discount))), td(r.transfer_reference || 'لم يُذكر', r.note && hint(r.note)), td(date(r.requested_at)), td(tag(STATUS[r.status])),
    td(r.status === 'pending' ? el('div', { class: 'foot' }, el('button', { onclick: () => decide(r, true) }, approveText(r)), el('button', { class: 'alt', onclick: () => decide(r, false) }, 'رفض الطلب')) : (r.decision_note || '')));

  function home(d) {
    const c = d.counts;
    return [
      d.bank_missing && el('p', { class: 'msg warn' }, 'بيانات الحساب البنكي غير مكتملة، فلا يعرف العميل أين يحوّل. ', el('a', { href: '#settings' }, 'إضافة البيانات')),
      el('section', { class: 'kpis' }, [['إجمالي الشركات', c.orgs, 'orgs', ''], ['شركات في التجربة', c.trial, 'orgs', 'info', 'trial'], ['شركات مشتركة', c.paid, 'orgs', 'ok', 'paid'], ['شركات تنتهي خلال 30 يوماً', c.expiring, 'orgs', 'warn', 'soon'], ['طلبات تنتظر المراجعة', c.pending, 'requests', 'warn'], ['طلبات اهتمام جديدة', c.interests, 'interests', 'info']]
        .map(([t, n, to, cls, state]) => el('a', { class: 'card ' + cls, href: '#' + to, onclick: () => { if (to === 'orgs') Object.assign(orgList, { q: '', sector: '', page: 1, state: state || '' }); else if (to === 'interests') Object.assign(interestList, { q: '', product: '', kind: '', page: 1, status: 'new' }); else Object.assign(requestList, { q: '', tool: '', page: 1, status: 'pending' }); } }, el('b', {}, String(n)), el('span', {}, t)))),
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

  const requestList = {}, orgList = {}, interestList = {};
  const requests = d => listing(requestList, { rows: d.requests, total: d.total, search: 'ابحث باسم الشركة أو البريد أو مرجع الحوالة', heads: HEADS, row: requestRow, none: 'لا توجد طلبات شراء.',
    words: r => [r.org_name, r.requested_by, r.contact_name, r.contact_phone, r.transfer_reference],
    filters: [{ key: 'status', label: 'الحالة', options: [['', 'كل الحالات'], ...Object.entries(STATUS).map(([k, v]) => [k, v[1]])], test: (r, v) => r.status === v },
      { key: 'tool', label: 'الأداة', options: [['', 'كل الأدوات'], ...distinct(d.requests.flatMap(r => r.tool_codes.map((code, i) => ({ code, name: r.tool_name.split('، ')[i] }))), x => x.code, x => x.name)], test: (r, v) => r.tool_codes.includes(v) }] });

  // Sent from the form at the bottom of the public site.
  async function interestDone(i, done) {
    try { await busy('جارٍ الحفظ', () => rpc('web_admin_interest_done', { p_id: i.id, p_done: done })); await open(); say(done ? 'سُجّل أنك تواصلت مع ' + i.company + '.' : 'عاد الطلب إلى الجديدة.', true); } catch (e) { say(message(e)); }
  }
  const interests = d => listing(interestList, { rows: d.interests, total: d.total, search: 'ابحث باسم الشركة أو الاسم أو الهاتف أو البريد', none: 'لا توجد طلبات اهتمام.',
    heads: ['الشركة', 'النوع', 'المنتج', 'الهاتف والبريد', 'الملاحظات', 'التاريخ', 'الحالة', 'الإجراء'], words: i => [i.company, i.name, i.phone, i.email],
    row: i => el('tr', {}, td(i.company, hint(i.name)), td(i.wants_call ? 'طلب اتصال' : 'اهتمام'), td(i.product), td(el('bdi', {}, i.phone), i.email && hint(el('bdi', {}, i.email))), td(i.note || ''), td(time(i.at)), td(tag(i.done_at ? ['paid', 'تم التواصل'] : ['trial', 'جديد'])),
      td(el('div', { class: 'foot' }, el('a', { class: 'btn', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + waNumber(i.phone) }, 'فتح الواتساب'), el('button', { class: 'alt', onclick: () => interestDone(i, !i.done_at) }, i.done_at ? 'إعادة إلى الجديدة' : 'تم التواصل')))),
    filters: [{ key: 'status', label: 'الحالة', options: [['', 'كل الحالات'], ['new', 'جديد'], ['done', 'تم التواصل']], test: (i, v) => (i.done_at ? 'done' : 'new') === v },
      { key: 'kind', label: 'النوع', options: [['', 'كل الأنواع'], ['interest', 'اهتمام'], ['call', 'طلب اتصال']], test: (i, v) => (i.wants_call ? 'call' : 'interest') === v },
      { key: 'product', label: 'المنتج', options: [['', 'كل المنتجات'], ...distinct(d.interests, i => i.product)], test: (i, v) => i.product === v }] });

  const until = x => x.state === 'none' ? '' : !x.ends_at ? 'دون تاريخ انتهاء' : [date(x.ends_at), hint(x.days_left == null ? 'انتهت' : left(x.days_left))];
  const soon = x => x.days_left != null && x.days_left <= 30;
  const orgs = d => listing(orgList, { rows: d.orgs, total: d.total, search: 'ابحث باسم الشركة أو المالك أو البريد أو الجوال', none: 'لا توجد شركات مسجلة.',
    heads: ['الشركة', 'المالك', 'تاريخ التسجيل', 'المستخدمون', 'الحالة', 'تاريخ الانتهاء', 'الإجراء'],
    words: o => [o.name, o.owner_name, o.owner_email, o.owner_phone],
    row: o => el('tr', {}, td(o.name, o.sector && hint(o.sector)), td(o.owner_name, o.owner_name ? hint(el('bdi', {}, o.owner_email || '')) : el('bdi', {}, o.owner_email || 'لا يوجد مالك')),
      td(date(o.created_at)), td(String(o.members)), td(tag(o.suspended ? SUSPENDED : o.waiting ? WAITING : STATE[o.state])), td(o.waiting ? hint('تبدأ من أول دخول') : until(o)), td(el('a', { class: 'btn alt', href: '#org/' + o.id }, 'عرض الشركة'))),
    filters: [{ key: 'state', label: 'الحالة', options: [['', 'كل الحالات'], ['trial', 'تجربة'], ['paid', 'مشترك'], ['soon', 'تنتهي خلال 30 يوماً'], ['expired', 'منتهية'], ['waiting', 'لم يدخل بعد'], ['none', 'غير مفعّلة'], ['suspended', 'موقوفة']], test: (o, v) => v === 'suspended' ? o.suspended : v === 'waiting' ? o.waiting : v === 'none' && o.waiting ? false : v === 'soon' ? soon(o) : o.state === v },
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
    return [o.suspended_at && el('p', { class: 'msg err' }, 'حساب الشركة موقوف منذ ' + date(o.suspended_at) + '. السبب: ' + (o.suspend_reason || 'غير مسجّل')), el('div', { class: 'split' },
      el('div', { class: 'stack' },
        el('div', { class: 'card' }, el('h2', {}, 'بيانات الشركة'), el('div', { class: 'facts' }, kv('القطاع', o.sector), kv('المالك', owner.name), kv('البريد', owner.email && el('bdi', {}, owner.email)),
          kv('الجوال', owner.phone && el('bdi', {}, owner.phone)), kv('تاريخ التسجيل', date(o.created_at)), kv('آخر دخول', last && time(last)))),
        el('div', {}, el('h2', {}, 'الأدوات والاشتراك'), table(['الأداة', 'الحالة', 'تاريخ الانتهاء', 'الإجراء'], d.tools.map(t => el('tr', {}, td(t.name),
          td(tag(t.state === 'none' && !t.available ? ['', 'قريباً'] : t.free ? ['paid', 'مجانية'] : STATE[t.state])), td(t.free ? 'دون تاريخ انتهاء' : o.waiting && t.available && t.state === 'none' ? hint('تبدأ من أول دخول') : until(t)),
          td(t.request ? [hint('مرجع الحوالة: ' + (t.request.transfer_reference || 'لم يُذكر') + (t.request.tool_codes.length > 1 ? '. ضمن طلب من ' + (t.request.tool_codes.length === 2 ? 'أداتين' : t.request.tool_codes.length + ' أدوات') : '')), el('div', { class: 'foot' }, el('button', { onclick: () => decide(t.request, true) }, approveText(t.request)), el('button', { class: 'alt', onclick: () => decide(t.request, false) }, 'رفض الطلب'))] : el('div', { class: 'foot' }, t.available && !(t.state === 'paid' && !t.ends_at) && el('button', { class: 'alt', onclick: () => activate(o, t) }, t.state === 'paid' ? 'تجديد الاشتراك' : 'تفعيل دون طلب')),
            t.has_trial && !t.free && t.state !== 'paid' && el('div', { class: 'foot' }, el('button', { class: 'alt', onclick: () => extend(o, t) }, 'تمديد التجربة'))))), 'لا توجد أدوات.')),
        el('div', {}, el('h2', {}, 'المستخدمون'), table(['الاسم', 'البريد', 'الدور', 'آخر دخول'], d.members.map(m => el('tr', {}, td(m.name || 'غير مسجّل'), td(el('bdi', {}, m.email)), td(ROLE[m.role]), td(m.last_sign_in_at ? time(m.last_sign_in_at) : 'لم يدخل بعد'))), 'لا يوجد مستخدمون.'))),
      el('div', { class: 'stack' }, el('a', { class: 'btn alt', href: '#preview/' + o.id }, 'معاينة بوابة العميل'),
        el('div', { class: 'card' }, el('h2', {}, 'حساب الدخول'), hint(o.waiting ? 'لم يدخل العميل بعد. تبدأ التجربة من أول دخول.' : o.first_password ? 'ما زال العميل يستعمل كلمة المرور الأولى.' : 'اختار العميل كلمة مروره، ولا تظهر لأحد.'),
          owner.email && el('button', { class: 'full', type: 'button', onclick: () => access({ id: o.id, org: o.name, name: owner.name, email: owner.email, phone: owner.phone, password: o.first_password, first: o.waiting && d.tools.every(t => t.state !== 'paid') }) }, 'إرسال بيانات الدخول'),
          owner.email ? action('إرسال رابط كلمة المرور', 'alt', 'جارٍ إرسال الرابط', 'أُرسل الرابط إلى بريد المالك.', async () => {
            const { error } = await sb.auth.resetPasswordForEmail(owner.email, { redirectTo: new URL('./', location.href).href }); if (error) throw error; }) : hint('لا يوجد مالك مرتبط بالشركة.')),
        el('div', { class: 'card' }, el('h2', {}, 'ملاحظات داخلية'), d.note && hint('آخر تعديل: ' + time(d.note.at)), note,
          action('حفظ الملاحظة', '', 'جارٍ حفظ الملاحظة', 'تم حفظ الملاحظة.', () => rpc('web_admin_save_note', { p_org: o.id, p_note: note.value }))),
        el('div', { class: 'card' }, el('h2', {}, 'حالة الحساب'), hint(o.suspended_at ? 'أدوات الشركة مقفلة، وبياناتها محفوظة.' : 'الإيقاف يقفل كل أدوات الشركة فوراً، ولا يحذف بياناتها.'),
          el('button', { class: 'full alt', type: 'button', onclick: () => suspend(o, !o.suspended_at) }, o.suspended_at ? 'إعادة تفعيل الحساب' : 'إيقاف الحساب'))))];
  }

  function editTool(t) {
    const price = input('السعر السنوي بالريال', 'price', { type: 'number', min: 1, max: 1000000, step: 1, value: t.price || '' }), about = hint('تُفتح الأداة لكل الشركات دون شراء ودون تاريخ انتهاء. وإذا أعدت لها سعراً، عادت كل شركة إلى تجربتها أو اشتراكها.');
    const free = el('input', { type: 'checkbox', id: 'is_free', name: 'is_free', checked: t.price === 0, onchange: () => sync() }), sync = () => { price[1].disabled = free.checked; about.hidden = !free.checked; }; sync();
    ask({ title: 'تعديل ' + t.name, lead: 'يظهر السعر الجديد للعملاء فوراً، ولا يغيّر الطلبات المرسلة.', ok: 'حفظ التعديل', wait: 'جارٍ حفظ التعديل', done: 'تم حفظ التعديل.',
    fields: [price, el('label', { class: 'check' }, free, 'أداة مجانية'), about, input('الوصف الذي يراه العميل', 'description', { maxlength: 160, value: t.description })],
    work: v => rpc('web_admin_save_tool', { p_code: t.code, p_price: v.is_free ? 0 : Number(v.price), p_description: v.description }) });
  }
  const tools = d => [table(['الأداة', 'السعر السنوي', 'شركات في التجربة', 'شركات مشتركة', 'الحالة', 'الإجراء'], d.tools.map(t => el('tr', {}, td(t.name, hint(t.description || 'لا يوجد وصف')), td(t.price === 0 ? tag(['paid', 'مجانية']) : money(t.price)), td(String(t.trial || 0)), td(String(t.paid || 0)),
    td(tag(t.available ? ['paid', 'متاحة للعملاء'] : ['', 'قريباً'])), td(el('button', { class: 'alt', onclick: () => editTool(t) }, 'تعديل السعر والوصف')))), 'لا توجد أدوات.')];

  // Two forms on one page. A saved message appears inside the form that was saved.
  function settings(s) {
    const form = (title, lead, fields, ok, work) => { const box = el('div', { role: 'alert' }), b = el('button', { type: 'submit' }, ok);
      const f = el('form', { class: 'card', onsubmit: async ev => { ev.preventDefault(); b.disabled = true; box.replaceChildren(); let text = 'تم الحفظ.', good = true;
        try { await busy('جارٍ الحفظ', () => work(Object.fromEntries(new FormData(f)))); } catch (e) { text = message(e); good = false; } b.disabled = false; box.replaceChildren(el('p', { class: 'msg ' + (good ? 'ok' : 'err') }, text)); } },
        el('h2', {}, title), hint(lead), fields, el('div', { class: 'row' }, b), box); return f; };
    const text = (label, name, value, o = {}) => input(label, name, { required: false, maxlength: 120, value: value || '', ...o }), on = el('select', { id: 'on', name: 'on' }, el('option', { value: '' }, 'متوقف'), el('option', { value: '1' }, 'مفعّل')); on.value = s.offer_on ? '1' : '';
    return [el('div', { class: 'pair' },
      form('الحساب البنكي', s.iban ? 'يظهر للعميل في مربع الشراء.' : 'غير مضاف. تظهر للعميل عبارة "سنتواصل معك ببيانات التحويل".', [text('اسم المستفيد', 'beneficiary', s.beneficiary), text('اسم البنك', 'bank', s.bank),
        text('رقم الآيبان', 'iban', s.iban, { dir: 'ltr', maxlength: 45, autocomplete: 'off' }), text('رقم الحساب (اختياري)', 'account', s.account_number, { dir: 'ltr', maxlength: 40, autocomplete: 'off' })], 'حفظ الحساب البنكي',
        v => rpc('web_admin_save_bank', { p_beneficiary: v.beneficiary, p_bank: v.bank, p_iban: v.iban, p_account: v.account })),
      form('عرض شراء أكثر من أداة', 'مثال: 2 مدفوعة و1 مجانية تعني أن الأداة الثالثة مجاناً، والسادسة أيضاً. المجانية هي الأقل سعراً.', [el('label', { for: 'on' }, 'حالة العرض'), on,
        input('عدد الأدوات المدفوعة', 'buy', { type: 'number', min: 1, max: 10, step: 1, value: s.offer_buy }), input('عدد الأدوات المجانية', 'free', { type: 'number', min: 1, max: 10, step: 1, value: s.offer_free })], 'حفظ العرض',
        v => rpc('web_admin_save_offer', { p_on: !!v.on, p_buy: Number(v.buy), p_free: Number(v.free) })))];
  }

  const logList = {};
  const log = d => listing(logList, { rows: d.log, total: d.total, search: 'ابحث باسم الشركة أو بريد المنفّذ', none: 'لا توجد عمليات مسجلة.', heads: ['العملية', 'الشركة', 'المنفّذ', 'التفاصيل', 'الوقت'],
    words: x => [x.org_name, x.actor],
    row: x => el('tr', {}, td(ACTION[x.action] || 'عملية أخرى'), td(x.org_id && x.org_name ? el('a', { href: '#org/' + x.org_id }, x.org_name) : ''), td(x.actor ? el('bdi', {}, x.actor) : 'المنصة'),
      td([x.tool_name, x.study && 'الدراسة: ' + x.study, x.days && 'الأيام: ' + x.days, x.reason && 'السبب: ' + x.reason, x.note && 'ملاحظة: ' + x.note].filter(Boolean).join('، ')), td(time(x.at))),
    filters: [{ key: 'action', label: 'العملية', options: [['', 'كل العمليات'], ...distinct(d.log, x => ACTION[x.action] && x.action, x => ACTION[x.action])], test: (x, v) => x.action === v }] });

  // What the customer sees on their own page, read only. No studies, employees or salaries are loaded here.
  const previewList = {};
  const preview = d => d.orgs ? listing(previewList, { rows: d.orgs, total: d.total, search: 'ابحث باسم الشركة أو البريد', none: 'لا توجد شركات مسجلة.', heads: ['الشركة', 'المالك', 'الحالة', 'الإجراء'], words: o => [o.name, o.owner_name, o.owner_email], filters: [],
      row: o => el('tr', {}, td(o.name), td(el('bdi', {}, o.owner_email || 'لا يوجد مالك')), td(tag(o.suspended ? SUSPENDED : o.waiting ? WAITING : STATE[o.state])), td(el('a', { class: 'btn alt', href: '#preview/' + o.id }, 'معاينة'))) })
    : [el('p', { class: 'msg info' }, 'معاينة فقط: الأزرار لا تعمل، ولا تظهر هنا بيانات الدراسات أو الموظفين.'), d.org.suspended_at
      ? el('div', { class: 'card' }, el('h2', {}, 'حساب الشركة موقوف'), el('p', {}, 'الأدوات مقفلة حالياً، وبياناتك محفوظة. تواصل مع إدارة المنصة لإعادة التفعيل.'))
      : el('div', { class: 'tools' }, d.tools.map(t => { const on = t.free || t.state === 'trial' || t.state === 'paid'; return el('article', { class: 'card tool', 'data-tool': t.code }, el('div', { class: 'pic' }, t.code && el('img', { src: 'img/' + t.code + '.webp', alt: '' })), el('div', { class: 'body' },
        el('div', { class: 'top' }, el('h2', {}, t.name), tag(t.free ? ['paid', 'مجانية'] : t.state === 'none' ? ['', t.available ? (d.org.waiting ? 'تبدأ من أول دخول' : 'غير مفعّلة') : 'قريباً'] : t.state === 'trial' ? [t.days_left <= 3 ? 'trial soon' : 'trial', 'تجربة: ' + left(t.days_left)] : t.state === 'paid' ? ['paid', t.ends_at ? 'مشترك حتى ' + date(t.ends_at) : 'مشترك'] : ['expired', 'انتهت المدة'])),
        el('div', { class: 'foot' }, on && t.available && el('button', { disabled: true }, 'فتح الأداة'), t.request ? hint('طلب الشراء قيد المراجعة.') : t.available && !t.free && (t.state !== 'paid' || soon(t)) && el('button', { class: 'alt', disabled: true }, t.state === 'paid' ? 'تجديد' : 'شراء')))); }))];

  const SCREENS = {
    home: ['نظرة عامة', 'ملخص المنصة وما يحتاج إلى إجراء منك.', 'web_admin_home', home, d => d.counts.pending],
    requests: ['طلبات الشراء', 'راجع الحوالة، ثم فعّل الأداة أو ارفض الطلب مع ذكر السبب.', 'web_admin_requests', requests, d => d.requests.filter(r => r.status === 'pending').length],
    interests: ['طلبات الاهتمام', 'ما يرسله الزوار من نموذج الاهتمام أسفل الموقع، ومن "طلب اتصال" في صفحات المنتجات.', 'web_admin_interests', interests, d => d.pending],
    orgs: ['الشركات', 'الشركات المسجلة وحالة اشتراكها.', 'web_admin_orgs', orgs, d => d.pending],
    org: ['تفاصيل الشركة', '', 'web_admin_org', company, d => d.pending],
    tools: ['الأدوات', 'أسعار الأدوات ووصفها وعدد الشركات في كل أداة.', 'web_admin_tools', tools, d => d.pending],
    preview: ['معاينة بوابة العميل', 'اختر شركة لترى صفحتها كما يراها العميل.', 'web_admin_orgs', preview, d => d.pending],
    settings: ['الإعدادات', 'الحساب البنكي وعرض الشراء.', 'web_admin_settings', settings, d => d.pending],
    log: ['سجل العمليات', 'أحدث العمليات في المنصة ومن نفّذها.', 'web_admin_log', log, d => d.pending]
  };
  let turn = 0;
  async function open() {
    const [name, id] = location.hash.slice(1).split('/'), key = name === 'org' && !id ? 'orgs' : SCREENS[name] ? name : 'home', [title, lead, fn, draw, pending] = SCREENS[key], mine = ++turn, one = !!id && (key === 'org' || key === 'preview');
    say(''); $('title').textContent = title; $('lead').textContent = lead; $('back').hidden = !one; $('back').href = key === 'preview' ? '#preview' : '#orgs'; $('add').hidden = key !== 'orgs';
    document.querySelectorAll('#nav a').forEach(a => a.getAttribute('href') === (key === 'org' ? '#orgs' : '#' + key) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $('view').replaceChildren(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ التحميل' }));
    try {
      const d = await rpc(one ? 'web_admin_org' : fn, one ? { p_org: id } : undefined);
      if (mine !== turn) return;                       // the admin already moved to another section
      const n = pending(d); $('pendingCount').hidden = !n; $('pendingCount').textContent = n;
      const fresh = key === 'home' ? d.counts.interests : d.new; if (fresh != null) { $('interestCount').hidden = !fresh; $('interestCount').textContent = fresh; }
      if (one) { $('title').textContent = d.org.name; if (key === 'preview') $('lead').textContent = 'أدوات شركتك وحالة اشتراكها.'; }
      $('side').hidden = false; $('view').replaceChildren(...draw(d).filter(Boolean));
    } catch (e) {
      if (mine !== turn) return;
      $('view').replaceChildren(el('button', { class: 'alt', onclick: open }, 'إعادة المحاولة')); say(message(e));
    }
  }
  $('another').addEventListener('click', () => { PSH.leaveTab(); location.replace('./'); });
  $('logout').addEventListener('click', async () => { await sb.auth.signOut(); location.replace('./'); });
  $('add').addEventListener('click', addCompany);
  addEventListener('hashchange', open);
  sb.auth.getSession().then(({ data }) => { if (!data.session) return location.replace('./'); $('who').textContent = data.session.user.email; return open(); }).catch(e => { $('view').replaceChildren(); say(message(e)); });
})();
