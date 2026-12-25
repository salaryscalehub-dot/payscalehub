(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const TOOL_URL = { SALARY_SCALE: 'salary-scale/' };   // tools that are live
  const here = location.origin + location.pathname;
  let recovering = /type=recovery/.test(location.hash);
  let openSignup = location.hash === '#signup';   // the public site's request button lands here; used once
  // #password opens the change-password screen (tools link to it), then goes back to the page it was opened from, inside this app only.
  let changing = location.hash === '#password';
  const appRoot = new URL('./', location.href).href, back = document.referrer.startsWith(appRoot) && ![appRoot, appRoot + 'index.html'].includes(document.referrer.split(/[?#]/)[0]) ? document.referrer : null;
  const linkError = new URLSearchParams(location.hash.slice(1)).get('error_description');

  function say(text, ok) { $('msg').replaceChildren(text ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, text) : ''); }
  function show(narrow, ...nodes) { $('loading').hidden = true; $('main').className = narrow ? 'narrow' : ''; $('view').replaceChildren(...nodes); }
  function field(label, attrs, hint) {
    const id = 'f_' + attrs.name;
    return [el('label', { for: id }, label), el('input', { id, required: true, ...attrs }), hint && el('p', { class: 'hint' }, hint)];
  }
  // One submit path for every form: disables the button, shows errors, never submits twice.
  function form(title, lead, fields, button, wait, onSubmit, ...after) {
    const btn = el('button', { class: 'full', type: 'submit' }, button);
    const f = el('form', { class: 'card', onsubmit: async ev => {
      ev.preventDefault(); say(''); btn.disabled = true;
      try { await busy(wait, () => onSubmit(Object.fromEntries(new FormData(f)))); } catch (e) { say(message(e)); } finally { btn.disabled = false; }
    } }, el('h1', {}, title), lead && el('p', { class: 'lead' }, lead), fields, btn, after);
    return f;
  }
  const swap = (text, fn) => el('button', { type: 'button', class: 'link', onclick: () => { say(''); fn(); } }, text);
  const must = ({ data, error }) => { if (error) throw error; return data; };
  const PW = { name: 'password', type: 'password', autocomplete: 'new-password', minlength: 10 };

  function login() {
    show(true, form('تسجيل الدخول', null, [
      field('البريد الإلكتروني', { name: 'email', type: 'email', autocomplete: 'email' }),
      field('كلمة المرور', { name: 'password', type: 'password', autocomplete: 'current-password' })
    ], 'تسجيل الدخول', 'جارٍ تسجيل الدخول', async v => { must(await sb.auth.signInWithPassword(v)); await route(); },
    el('div', { class: 'row' }, swap('إنشاء حساب جديد', signup), swap('نسيت كلمة المرور', forgot))));
  }
  function signup() {
    show(true, form('ابدأ تجربتك المجانية', '14 يوماً، دون دفع مسبق.', [
      field('الاسم الكامل', { name: 'full_name', minlength: 2, maxlength: 80, autocomplete: 'name' }),
      field('رقم الجوال', { name: 'phone', type: 'tel', dir: 'ltr', autocomplete: 'tel', pattern: '[+]?[0-9\u0660-\u0669 ]{9,16}', title: 'اكتب رقم الجوال بالأرقام فقط، مثل 0500000000' }),
      field('البريد الإلكتروني للعمل', { name: 'email', type: 'email', autocomplete: 'email' }),
      field('كلمة المرور', PW, '10 أحرف على الأقل، وفيها حروف وأرقام.')
    ], 'إنشاء الحساب', 'جارٍ إنشاء الحساب', async v => {
      const full_name = v.full_name.trim(), phone = v.phone.replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/ /g, '');
      if (full_name.length < 2) throw new Error('اكتب اسمك الكامل.');
      if (!/^[+]?[0-9]{9,15}$/.test(phone)) throw new Error('رقم الجوال غير صحيح. اكتبه بالأرقام فقط، مثل 0500000000.');
      const d = must(await sb.auth.signUp({ email: v.email, password: v.password, options: { emailRedirectTo: here, data: { full_name, phone } } }));
      if (d.session) return route();
      show(true, el('div', { class: 'card' }, el('h1', {}, 'تحقق من بريدك'),
        el('p', {}, 'أرسلنا رابط التأكيد إلى ', el('bdi', {}, v.email), '. افتح الرابط لإكمال التسجيل.'),
        el('p', { class: 'hint' }, 'إن كان لديك حساب بهذا البريد، فلن تصلك رسالة جديدة. سجّل الدخول مباشرة.'),
        el('div', { class: 'row' }, swap('العودة إلى تسجيل الدخول', login))));
    }, el('div', { class: 'row' }, swap('لدي حساب بالفعل', login))));
  }
  function forgot() {
    show(true, form('استعادة كلمة المرور', 'أدخل بريدك وسنرسل لك رابطاً لاختيار كلمة مرور جديدة.', [
      field('البريد الإلكتروني', { name: 'email', type: 'email', autocomplete: 'email' })
    ], 'إرسال رابط الاستعادة', 'جارٍ إرسال الرابط', async v => {
      must(await sb.auth.resetPasswordForEmail(v.email, { redirectTo: here }));
      login(); say('إن كان البريد مسجلاً لدينا، فسيصلك رابط الاستعادة خلال دقائق.', true);
    }, el('div', { class: 'row' }, swap('العودة إلى تسجيل الدخول', login))));
  }
  function newPassword() {
    const chosen = changing;                          // opened by the user, not by a reset link
    const leave = async () => { changing = false; history.replaceState(null, '', location.pathname); if (back) return location.replace(back); await route(); };
    show(true, form(chosen ? 'تغيير كلمة المرور' : 'كلمة مرور جديدة', null, [field('كلمة المرور الجديدة', PW, '10 أحرف على الأقل، وفيها حروف وأرقام.')], 'حفظ كلمة المرور', 'جارٍ حفظ كلمة المرور',
      async v => { must(await sb.auth.updateUser(v)); recovering = false; if (chosen) await leave(); else await route(); if (!chosen || !back) say('تم تغيير كلمة المرور.', true); },
      chosen && el('div', { class: 'row' }, swap(back ? 'العودة دون تغيير' : 'إلغاء', leave))));
  }
  function company() {
    show(true, form('بيانات الشركة', 'خطوة أخيرة، ثم تبدأ تجربتك لمدة 14 يوماً.', [
      field('اسم الشركة', { name: 'name', minlength: 2, maxlength: 120, autocomplete: 'organization' }),
      field('القطاع (اختياري)', { name: 'sector', maxlength: 80, required: false })
    ], 'بدء التجربة المجانية', 'جارٍ تجهيز حساب الشركة', async v => { await rpc('create_org_with_trial', { p_name: v.name, p_sector: v.sector || null }); await route(); }));
  }

  const STATE = {
    trial: t => ['trial', 'تجربة مجانية: ' + (t.days_left === 1 ? 'اليوم الأخير' : t.days_left === 2 ? 'باقي يومان' : t.days_left <= 10 ? 'باقي ' + t.days_left + ' أيام' : 'باقي ' + t.days_left + ' يوماً')],
    paid: t => ['paid', t.ends_at ? 'مشترك حتى ' + date(t.ends_at) : 'مشترك'],
    expired: () => ['expired', 'انتهت المدة'],
    none: t => ['', t.available ? 'غير مفعّلة' : 'قريباً']
  };
  function toolCard(org, t) {
    const [cls, text] = STATE[t.state](t), open = t.state === 'trial' || t.state === 'paid';
    return el('article', { class: 'card tool', 'data-tool': t.code },
      el('div', { class: 'top' }, el('h2', {}, t.name), el('span', { class: 'tag ' + cls }, text)), t.description && el('p', {}, t.description),
      t.state === 'expired' && el('p', {}, 'الأداة مقفلة حالياً، وبياناتك محفوظة. اشترِ الأداة لفتحها من جديد.'),
      el('div', { class: 'foot' },
        open && (TOOL_URL[t.code] ? el('a', { class: 'btn', href: TOOL_URL[t.code] + '?org=' + org.id }, 'فتح الأداة') : el('span', { class: 'hint' }, 'الأداة قيد التجهيز وستُفتح هنا.')),
        t.available && t.state !== 'paid' && (t.pending_request ? el('span', { class: 'hint' }, 'طلب الشراء قيد المراجعة.')
          : org.role === 'owner' && el('button', { class: open ? 'alt' : '', onclick: () => buy(org, t) }, 'شراء: ' + money(t.price)))));
  }
  function dashboard(ws) {
    show(false, ...ws.orgs.map(o => el('section', {}, el('h1', {}, o.name), o.suspended
      ? el('div', { class: 'card' }, el('h2', {}, 'حساب الشركة موقوف'), el('p', {}, 'الأدوات مقفلة حالياً، وبياناتك محفوظة. تواصل مع إدارة المنصة لإعادة التفعيل.'), el('a', { class: 'btn', href: '../#contact' }, 'تواصل معنا'))
      : [el('p', { class: 'lead' }, 'أدوات شركتك وحالة اشتراكها.'), el('div', { class: 'grid' }, o.tools.map(t => toolCard(o, t)))])));
  }
  function buy(org, t) {
    const err = el('div', { role: 'alert' }), btn = el('button', { type: 'submit' }, 'إرسال طلب الشراء');
    const f = el('form', { onsubmit: async ev => {
      ev.preventDefault(); btn.disabled = true; err.replaceChildren();
      const v = Object.fromEntries(new FormData(f));
      try {
        await busy('جارٍ إرسال طلب الشراء', () => rpc('request_purchase', { p_org: org.id, p_tool: t.code, p_reference: v.reference || null, p_note: v.note || null }));
        $('buy').close(); await route(); say('وصل طلبك. نراجعه ونفعّل الأداة بعد تأكيد الحوالة.', true);
      } catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); btn.disabled = false; }
    } }, el('h2', { id: 'buyTitle' }, 'شراء ' + t.name), el('p', {}, 'المبلغ: ' + money(t.price) + ' بحوالة بنكية. تُفعّل الأداة بعد تأكيد الحوالة.'), err,
      field('رقم مرجع الحوالة (اختياري)', { name: 'reference', maxlength: 100, required: false }),
      field('ملاحظة (اختياري)', { name: 'note', maxlength: 500, required: false }),
      el('div', { class: 'row' }, btn, el('button', { type: 'button', class: 'alt', onclick: () => $('buy').close() }, 'إلغاء')));
    $('buy').replaceChildren(f); $('buy').showModal();
  }

  async function route() {
    const { data: { session } } = await sb.auth.getSession();
    const first = openSignup; openSignup = false;
    $('nav').hidden = !session;
    if (!session) return first ? signup() : login();
    $('who').textContent = session.user.email;
    if (recovering || changing) return newPassword();
    try {
      const ws = await rpc('my_workspace');
      $('adminLink').hidden = !ws.is_admin;
      if (ws.orgs.length) dashboard(ws);
      else if (ws.is_admin) location.replace('admin.html');
      else if (ws.trial_used) show(true, el('div', { class: 'card' }, el('h1', {}, 'لا توجد شركة مرتبطة بحسابك'), el('p', {}, 'تواصل معنا لإعادة ربط الحساب.')));
      else company();
    } catch (e) { show(true, el('div', { class: 'card' }, el('p', {}, message(e)), el('button', { onclick: route }, 'إعادة المحاولة'))); }
  }
  addEventListener('hashchange', () => { if (location.hash === '#password') { changing = true; say(''); route(); } });
  $('logout').addEventListener('click', async () => { await sb.auth.signOut(); say(''); route(); });
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' && !recovering) { recovering = true; setTimeout(route, 0); } });
  route().then(() => { if (linkError) say(message(linkError)); });
})();
