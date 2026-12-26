(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const TOOL_URL = { SALARY_SCALE: 'salary-scale/', ANNUAL_INCENTIVES: 'annual-incentives/', PERFORMANCE_MGT: 'performance-mgt/', EMP_ENGAGEMENT: 'emp-engagement/', MATURITY_ASSESS: 'maturity-assess/', FTE: 'fte/' };   // a card links here only while tools.is_available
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
  // The account is ready at once (edge function create-account): no approval and no confirmation email. Owner's decision, plan section 11.
  function signup() {
    show(true, form('ابدأ تجربتك المجانية', '14 يوماً، دون دفع مسبق.', [
      field('اسم الشركة', { name: 'company', minlength: 2, maxlength: 120, autocomplete: 'organization' }),
      field('الاسم الكامل', { name: 'name', minlength: 2, maxlength: 80, autocomplete: 'name' }),
      field('رقم الجوال', { name: 'phone', type: 'tel', dir: 'ltr', autocomplete: 'tel', pattern: '[+]?[0-9\u0660-\u0669 ]{9,16}', title: 'اكتب رقم الجوال بالأرقام فقط، مثل 0500000000' }),
      field('البريد الإلكتروني للعمل', { name: 'email', type: 'email', maxlength: 200, autocomplete: 'email' }, 'هو اسم المستخدم للدخول، فتأكد من كتابته صحيحاً.')
    ], 'إنشاء الحساب والدخول', 'جارٍ إنشاء حساب الشركة', async v => {
      if (v.company.trim().length < 2) throw new Error('اكتب اسم الشركة.');
      if (v.name.trim().length < 2) throw new Error('اكتب اسمك الكامل.');
      const { data, error } = await sb.functions.invoke('create-account', { body: v });
      if (error) { const reply = await (error.context && error.context.json ? error.context.json().catch(() => null) : null); throw new Error((reply && reply.error) || error.message); }
      must(await sb.auth.signInWithPassword({ email: data.email, password: data.password }));
      await route(); say('حسابك جاهز. كلمة المرور الأولى: ' + data.password + '، ويمكنك تغييرها من الرابط أعلى الصفحة.', true);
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
  // Shrinks a chosen picture in the browser to what the database accepts (data URL, 200,000 characters at most).
  async function smallLogo(file) {
    let pic; try { pic = await createImageBitmap(file); } catch { throw new Error('تعذر فتح الصورة. اختر ملف PNG أو JPG.'); }
    for (const [side, type] of [[320, 'image/png'], [320, 'image/webp'], [200, 'image/png'], [200, 'image/jpeg']]) {
      const k = Math.min(1, side / Math.max(pic.width, pic.height)), c = el('canvas', { width: Math.max(1, Math.round(pic.width * k)), height: Math.max(1, Math.round(pic.height * k)) }), g = c.getContext('2d');
      if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(pic, 0, 0, c.width, c.height); const url = c.toDataURL(type, .85);
      if (url.length <= 200000) return url;
    }
    throw new Error('الصورة كبيرة. اختر صورة أصغر.');
  }
  // Company information, shared by all tools. Shown after the first sign-in; "later" still needs the company name.
  async function profile(org) {
    const o = await rpc('org_profile', { p_org: org.id }); let logo = o.logo;
    const pic = el('div', { class: 'row' }), draw = () => pic.replaceChildren(...(logo ? [el('img', { src: logo, height: 64, alt: 'شعار الشركة' }), el('button', { type: 'button', class: 'link', onclick: () => { logo = null; draw(); } }, 'إزالة الشعار')] : []));
    const file = el('input', { type: 'file', hidden: true, accept: 'image/png,image/jpeg,image/webp', onchange: async () => { say(''); try { if (file.files[0]) { logo = await smallLogo(file.files[0]); draw(); } } catch (e) { say(message(e)); } file.value = ''; } });
    const name = v => { if (v.trim().length < 2) throw new Error('اكتب اسم الشركة.'); return v.trim(); };
    const save = (v, all) => rpc('save_org_profile', all ? { p_org: org.id, p_name: name(v.name), p_sector: v.sector, p_city: v.city, p_employee_count: v.employee_count ? Number(v.employee_count) : null, p_logo: logo }
      : { p_org: org.id, p_name: name(v.name), p_sector: o.sector, p_city: o.city, p_employee_count: o.employee_count, p_logo: o.logo });
    const later = o.done ? swap('العودة إلى الأدوات', () => busy('جارٍ التحميل', route)) : el('button', { type: 'button', class: 'link', onclick: async () => {
      say(''); try { await busy('جارٍ حفظ اسم الشركة', async () => { await save({ name: f.querySelector('#f_name').value }, false); await route(); }); } catch (e) { say(message(e)); } } }, 'لاحقاً');
    const f = form('معلومات الشركة', 'تظهر في كل الأدوات، ويمكنك تعديلها في أي وقت.', [
      field('اسم الشركة', { name: 'name', minlength: 2, maxlength: 120, value: o.name }), field('القطاع (اختياري)', { name: 'sector', maxlength: 80, required: false, value: o.sector }),
      field('المدينة (اختياري)', { name: 'city', maxlength: 80, required: false, value: o.city }), field('عدد الموظفين (اختياري)', { name: 'employee_count', type: 'number', min: 1, max: 1000000, step: 1, required: false, value: o.employee_count }),
      el('label', { for: 'f_logo' }, 'الشعار (اختياري)'), pic, el('div', { class: 'row' }, el('button', { type: 'button', id: 'f_logo', class: 'btn alt', onclick: () => file.click() }, 'اختيار صورة')), file
    ], 'حفظ المعلومات', 'جارٍ حفظ المعلومات', async v => { await save(v, true); await route(); say('تم حفظ معلومات الشركة.', true); }, el('div', { class: 'row' }, later));
    draw(); show(true, f);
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
        open && (t.available && TOOL_URL[t.code] ? el('a', { class: 'btn', href: TOOL_URL[t.code] + '?org=' + org.id }, 'فتح الأداة') : el('span', { class: 'hint' }, 'الأداة قيد التجهيز وستُفتح هنا.')),
        t.available && t.state !== 'paid' && (t.pending_request ? el('span', { class: 'hint' }, 'طلب الشراء قيد المراجعة.')
          : org.role === 'owner' && el('button', { class: open ? 'alt' : '', onclick: () => buy(org, t) }, 'شراء: ' + money(t.price) + ' سنوياً'))));
  }
  function dashboard(ws, info) {
    const openInfo = o => async () => { say(''); try { await busy('جارٍ التحميل', () => profile(o)); } catch (e) { say(message(e)); } };
    const missing = o => { const i = o.role === 'owner' && !o.suspended && info.find(x => x.id === o.id); return i && (!i.sector || !i.city || !i.employee_count); };
    show(false, ...ws.orgs.map(o => el('section', {}, el('h1', {}, o.name), o.suspended
      ? el('div', { class: 'card' }, el('h2', {}, 'حساب الشركة موقوف'), el('p', {}, 'الأدوات مقفلة حالياً، وبياناتك محفوظة. تواصل مع إدارة المنصة لإعادة التفعيل.'), el('a', { class: 'btn', href: '../#contact' }, 'تواصل معنا'))
      : [el('p', { class: 'lead' }, 'أدوات شركتك وحالة اشتراكها. ', o.role === 'owner' && el('button', { type: 'button', class: 'link', onclick: openInfo(o) }, 'معلومات الشركة')),
        missing(o) && el('p', { class: 'hint', id: 'remind' }, 'معلومات الشركة غير مكتملة. ', el('button', { type: 'button', class: 'link', onclick: openInfo(o) }, 'إكمالها الآن')), el('div', { class: 'grid' }, o.tools.map(t => toolCard(o, t)))])));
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
    } }, el('h2', { id: 'buyTitle' }, 'شراء ' + t.name), el('p', {}, 'المبلغ: ' + money(t.price) + ' لاشتراك سنة واحدة، بحوالة بنكية. تُفعّل الأداة بعد تأكيد الحوالة.'), err,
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
      const [ws, more] = await Promise.all([rpc('my_workspace'), sb.from('organizations').select('id,sector,city,employee_count')]);   // more only feeds the reminder
      $('adminLink').hidden = !ws.is_admin;
      const fresh = ws.orgs.find(o => o.role === 'owner' && !o.profile_done && !o.suspended);
      if (fresh) await profile(fresh);
      else if (ws.orgs.length) dashboard(ws, more.data || []);
      else if (ws.is_admin) location.replace('admin.html');
      else show(true, el('div', { class: 'card' }, el('h1', {}, 'لا توجد شركة مرتبطة بحسابك'), el('p', {}, 'تواصل معنا لربط الحساب بشركتك.'), el('a', { class: 'btn', href: '../#contact' }, 'تواصل معنا')));
    } catch (e) { show(true, el('div', { class: 'card' }, el('p', {}, message(e)), el('button', { onclick: route }, 'إعادة المحاولة'))); }
  }
  addEventListener('hashchange', () => { if (location.hash === '#password') { changing = true; say(''); route(); } });
  $('logout').addEventListener('click', async () => { await sb.auth.signOut(); say(''); route(); });
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY' && !recovering) { recovering = true; setTimeout(route, 0); } });
  route().then(() => { if (linkError) say(message(linkError)); });
})();
