(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const TOOL_URL = { SALARY_SCALE: 'salary-scale/', ANNUAL_INCENTIVES: 'annual-incentives/', PERFORMANCE_MGT: 'performance-mgt/', EMP_ENGAGEMENT: 'emp-engagement/', MATURITY_ASSESS: 'maturity-assess/', FTE: 'fte/' };   // a card links here only while tools.is_available
  const here = location.origin + location.pathname;
  let recovering = /type=recovery/.test(location.hash);
  let openSignup = location.hash === '#signup';   // the public site's request button lands here; used once
  // #password opens the change-password screen (tools link to it), then goes back to the page it was opened from, inside this app only.
  let changing = location.hash === '#password';
  const appRoot = new URL('./', location.href).href, back = changing && document.referrer.startsWith(appRoot) && ![appRoot, appRoot + 'index.html'].includes(document.referrer.split(/[?#]/)[0]) ? document.referrer : null;
  const linkError = new URLSearchParams(location.hash.slice(1)).get('error_description');

  function say(text, ok) { $('msg').replaceChildren(text ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, text) : ''); }
  // narrow: one column in the middle. 'entry': the screens before entering, beside the picture of the platform.
  function show(narrow, ...nodes) { $('loading').hidden = true; $('main').className = narrow ? 'narrow' : ''; document.body.classList.toggle('entry', narrow === 'entry'); $('view').replaceChildren(...nodes); }
  function field(label, attrs, hint) {
    const id = 'f_' + attrs.name;
    const input = el('input', { id, required: true, ...attrs });
    return [el('label', { for: id }, label), attrs.type === 'password' ? secret(input) : input, hint && el('p', { class: 'hint' }, hint)];
  }
  // Password with an eye that shows what was typed. It is hidden again on submit, so the browser still offers to save it.
  function secret(input) {
    const eye = el('button', { type: 'button', class: 'eye', 'aria-controls': input.id });
    const show = on => { input.type = on ? 'text' : 'password'; const t = on ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'; eye.setAttribute('aria-label', t); eye.title = t; eye.classList.toggle('on', on); };
    input.dir = 'ltr'; input.setAttribute('autocapitalize', 'none'); input.setAttribute('spellcheck', 'false'); show(false);
    eye.addEventListener('click', () => { show(input.type === 'password'); input.focus(); });
    const box = el('div', { class: 'secret' }, input, eye); setTimeout(() => input.form && input.form.addEventListener('submit', () => show(false)));
    return box;
  }
  // The conditions of a new password, ticked while typing. Same rules as the server (Auth settings): length, a Latin letter, a digit 0-9.
  const RULES = [['10 خانات على الأقل', v => v.length >= 10], ['حرف إنجليزي واحد على الأقل', v => /[a-z]/i.test(v)], ['رقم واحد على الأقل', v => /[0-9]/.test(v)]];
  function newSecret(label) {
    const parts = field(label, { name: 'password', type: 'password', autocomplete: 'new-password', 'aria-describedby': 'rules' }), input = parts[1].querySelector('input');
    const items = RULES.map(([t]) => el('li', {}, t, el('span', { class: 'sr' })));
    const check = () => { const met = RULES.map(r => r[1](input.value)); items.forEach((li, i) => { li.classList.toggle('met', met[i]); li.lastChild.textContent = met[i] ? '، مكتمل' : '، غير مكتمل'; });
      input.setCustomValidity(input.value && met.includes(false) ? 'أكمل الشروط المكتوبة تحت كلمة المرور.' : ''); };
    input.addEventListener('input', check); check();
    return [parts[0], parts[1], el('ul', { class: 'rules', id: 'rules' }, items)];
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

  function login() {
    const open = PSH.others(), note = el('div', { class: 'msg info', id: 'others' }, el('div', {}, open.length > 1 ? 'حسابات أخرى ما زالت مفتوحة في هذا المتصفح: ' : 'حساب آخر ما زال مفتوحاً في هذا المتصفح: ', open.map((o, i) => [i ? '، ' : '', el('button', { type: 'button', class: 'link', dir: 'ltr', title: 'فتح هذا الحساب في هذا التبويب', onclick: () => { PSH.use(o); say(''); route(); } }, o.email)])),
      el('button', { type: 'button', class: 'link', onclick: async () => { await busy('جارٍ تسجيل الخروج', PSH.leaveOthers); login(); say('تم الخروج من كل الحسابات في هذا المتصفح.', true); } }, 'الخروج من كل الحسابات'));
    show('entry', open.length ? note : '', form('تسجيل الدخول', 'أدخل بيانات حسابك لتصل إلى أدوات شركتك.', [
      field('البريد الإلكتروني', { name: 'email', type: 'email', autocomplete: 'email' }),
      field('كلمة المرور', { name: 'password', type: 'password', autocomplete: 'current-password' })
    ], 'تسجيل الدخول', 'جارٍ تسجيل الدخول', async v => { must(await sb.auth.signInWithPassword(v)); await route(); },
    el('div', { class: 'row' }, swap('إنشاء حساب جديد', signup), swap('نسيت كلمة المرور', forgot))));
  }
  // The account is ready at once (edge function create-account): no approval and no confirmation email. Owner's decision, plan section 11.
  function signup() {
    show('entry', form('ابدأ تجربتك المجانية', '14 يوماً، دون دفع مسبق.', [
      field('اسم الشركة', { name: 'company', minlength: 2, maxlength: 120, autocomplete: 'organization' }),
      field('الاسم الكامل', { name: 'name', minlength: 2, maxlength: 80, autocomplete: 'name' }),
      field('رقم الجوال', { name: 'phone', type: 'tel', dir: 'ltr', autocomplete: 'tel', pattern: '[+]?[0-9\u0660-\u0669 ]{9,16}', title: 'اكتب رقم الجوال بالأرقام فقط، مثل 0500000000' }),
      field('البريد الإلكتروني للعمل', { name: 'email', type: 'email', maxlength: 200, autocomplete: 'email' }, 'هو اسم المستخدم للدخول، فتأكد من كتابته صحيحاً.')
    ], 'إنشاء الحساب والدخول', 'جارٍ إنشاء حساب الشركة', async v => {
      if (v.company.trim().length < 2) throw new Error('اكتب اسم الشركة.');
      if (v.name.trim().length < 2) throw new Error('اكتب اسمك الكامل.');
      const { data, error } = await sb.functions.invoke('create-account', { body: v });
      if (error) { const reply = await (error.context && error.context.json ? error.context.json().catch(() => null) : null); throw new Error((reply && reply.error) || (error.context && error.context.message) || error.message); }
      must(await sb.auth.signInWithPassword({ email: data.email, password: data.password }));
      await route(); say('حسابك جاهز. كلمة المرور الأولى: ' + data.password + '، ويمكنك تغييرها من الرابط أعلى الصفحة.', true);
    }, el('div', { class: 'row' }, swap('لدي حساب بالفعل', login))));
  }
  function forgot() {
    show('entry', form('استعادة كلمة المرور', 'أدخل بريدك وسنرسل لك رابطاً لاختيار كلمة مرور جديدة.', [
      field('البريد الإلكتروني', { name: 'email', type: 'email', autocomplete: 'email' })
    ], 'إرسال رابط الاستعادة', 'جارٍ إرسال الرابط', async v => {
      must(await sb.auth.resetPasswordForEmail(v.email, { redirectTo: here }));
      login(); say('إن كان البريد مسجلاً لدينا، فسيصلك رابط الاستعادة خلال دقائق.', true);
    }, el('div', { class: 'row' }, swap('العودة إلى تسجيل الدخول', login))));
  }
  function newPassword() {
    const chosen = changing;                          // opened by the user, not by a reset link
    const leave = async () => { changing = false; history.replaceState(null, '', location.pathname); if (back) return location.replace(back); await route(); };
    show(chosen || 'entry', form(chosen ? 'تغيير كلمة المرور' : 'كلمة مرور جديدة', null, [newSecret('كلمة المرور الجديدة')], 'حفظ كلمة المرور', 'جارٍ حفظ كلمة المرور',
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
  // Unsaved company information: the browser asks before the page closes, and we ask before moving inside it.
  let unsaved = () => false;
  addEventListener('beforeunload', ev => { if (unsaved()) ev.preventDefault(); });
  const mayLeave = (is = unsaved) => !is() || new Promise(done => {
    const go = v => () => { box.close(); box.remove(); done(v); }, box = el('dialog', { 'aria-labelledby': 'leaveTitle' }, el('h2', { id: 'leaveTitle' }, 'تعديلات غير محفوظة'), el('p', {}, 'في معلومات الشركة تعديلات لم تُحفظ. إن غادرت الآن فستفقدها.'),
      el('div', { class: 'row' }, el('button', { type: 'button', onclick: go(false) }, 'البقاء في الصفحة'), el('button', { type: 'button', class: 'alt', onclick: go(true) }, 'المغادرة دون حفظ')));
    box.addEventListener('cancel', ev => { ev.preventDefault(); go(false)(); }); document.body.append(box); box.showModal();
  });
  // Company information, shared by all tools. Shown after the first sign-in; "later" still needs the company name.
  async function profile(org) {
    const o = await rpc('org_profile', { p_org: org.id }); let logo = o.logo;
    const pic = el('div', { class: 'row' }), draw = () => pic.replaceChildren(...(logo ? [el('img', { src: logo, height: 64, alt: 'شعار الشركة' }), el('button', { type: 'button', class: 'link', onclick: () => { logo = null; draw(); } }, 'إزالة الشعار')] : []));
    const file = el('input', { type: 'file', hidden: true, accept: 'image/png,image/jpeg,image/webp', onchange: async () => { say(''); try { if (file.files[0]) { logo = await smallLogo(file.files[0]); draw(); } } catch (e) { say(message(e)); } file.value = ''; } });
    const name = v => { if (v.trim().length < 2) throw new Error('اكتب اسم الشركة.'); return v.trim(); };
    const save = (v, all) => rpc('save_org_profile', all ? { p_org: org.id, p_name: name(v.name), p_sector: v.sector, p_city: v.city, p_employee_count: v.employee_count ? Number(v.employee_count) : null, p_logo: logo }
      : { p_org: org.id, p_name: name(v.name), p_sector: o.sector, p_city: o.city, p_employee_count: o.employee_count, p_logo: o.logo });
    const later = o.done ? swap('العودة إلى الأدوات', async () => { if (await mayLeave()) await busy('جارٍ التحميل', route); }) : el('button', { type: 'button', class: 'link', onclick: async () => {
      if (!await mayLeave(() => dirty(true))) return;                  // the name is saved on this way, the rest is not
      say(''); try { await busy('جارٍ حفظ اسم الشركة', async () => { await save({ name: f.querySelector('#f_name').value }, false); await route(); }); } catch (e) { say(message(e)); } } }, 'لاحقاً');
    const f = form('معلومات الشركة', 'تظهر في كل الأدوات، ويمكنك تعديلها في أي وقت.', [
      field('اسم الشركة', { name: 'name', minlength: 2, maxlength: 120, value: o.name }), field('القطاع (اختياري)', { name: 'sector', maxlength: 80, required: false, value: o.sector }),
      field('المدينة (اختياري)', { name: 'city', maxlength: 80, required: false, value: o.city }), field('عدد الموظفين (اختياري)', { name: 'employee_count', type: 'number', min: 1, max: 1000000, step: 1, required: false, value: o.employee_count }),
      el('label', { for: 'f_logo' }, 'الشعار (اختياري)'), pic, el('div', { class: 'row' }, el('button', { type: 'button', id: 'f_logo', class: 'btn alt', onclick: () => file.click() }, 'اختيار صورة')), file
    ], 'حفظ المعلومات', 'جارٍ حفظ المعلومات', async v => { await save(v, true); start = now(); await route(); say('تم حفظ معلومات الشركة.', true); }, el('div', { class: 'row' }, later));
    const now = () => JSON.stringify([...new FormData(f), ['logo', logo]]), other = x => JSON.stringify(JSON.parse(x).slice(1));   // the name comes first
    let start = now(); const dirty = butName => f.isConnected && (butName ? other(now()) !== other(start) : now() !== start); unsaved = () => dirty();
    draw(); show(true, f);
  }

  const STATE = {
    trial: t => [t.days_left <= 3 ? 'trial soon' : 'trial', 'تجربة: ' + (t.days_left === 1 ? 'اليوم الأخير' : t.days_left === 2 ? 'باقي يومان' : t.days_left <= 10 ? 'باقي ' + t.days_left + ' أيام' : 'باقي ' + t.days_left + ' يوماً')],
    paid: t => ['paid', t.free ? 'مجانية' : t.ends_at ? 'مشترك حتى ' + date(t.ends_at) : 'مشترك'],
    expired: () => ['expired', 'انتهت المدة'],
    none: t => ['', t.available ? 'غير مفعّلة' : 'قريباً']
  };
  const picture = code => TOOL_URL[code] && el('img', { src: 'img/' + code + '.webp', alt: '' });
  // The company's logo, or the first letter of its name without the words most names start with.
  const badge = (name, logo) => logo ? el('img', { class: 'logo', src: logo, alt: '' }) : el('span', { class: 'logo', 'aria-hidden': 'true' }, [...(name.split(/\s+/).find(w => w && !/^(ال)?(شركة|مؤسسة|مجموعة|مصنع|مكتب)$/.test(w)) || name).replace(/^ال(?=..)/, '')][0]);
  const count = n => n === 1 ? 'أداة واحدة' : n === 2 ? 'أداتان' : n <= 10 ? n + ' أدوات' : n + ' أداة';
  const summary = tools => [['trial', 'في التجربة المجانية'], ['paid', 'باشتراك سنوي'], ['free', 'مجاناً'], ['expired', 'انتهت مدتها']].map(([s, t]) => [tools.filter(x => (x.free ? 'free' : x.state) === s).length, t]).filter(x => x[0]).map(([n, t]) => count(n) + ' ' + t).join('، ');
  function toolCard(org, t) {
    const [cls, text] = STATE[t.state](t), open = t.state === 'trial' || t.state === 'paid';
    const buyable = t.available && !t.free && !t.pending_request && (t.state !== 'paid' || t.can_renew) && org.role === 'owner';
    return el('article', { class: 'card tool', 'data-tool': t.code }, el('div', { class: 'pic' }, picture(t.code)), el('div', { class: 'body' },
      el('div', { class: 'top' }, el('h2', {}, t.name), el('span', { class: 'tag ' + cls }, text)), t.description && el('p', {}, t.description),
      t.state === 'expired' && el('p', {}, 'الأداة مقفلة حالياً، وبياناتك محفوظة. اشترِ الأداة لفتحها من جديد.'),
      buyable && el('div', { class: 'price' }, el('span', {}, 'الاشتراك السنوي'), el('b', {}, money(t.price))),
      t.available && t.pending_request && el('div', { class: 'price' }, el('span', {}, 'طلب الشراء قيد المراجعة.'), org.role === 'owner' && el('button', { type: 'button', class: 'link', onclick: () => pendingBox(org) }, 'بيانات التحويل')),
      el('div', { class: 'foot' },
        open && (t.available && TOOL_URL[t.code] ? el('a', { class: 'btn', href: TOOL_URL[t.code] + '?org=' + org.id }, 'فتح الأداة') : el('span', { class: 'hint' }, 'الأداة قيد التجهيز وستُفتح هنا.')),
        buyable && el('button', { class: open ? 'alt' : '', onclick: () => buy(org, t) }, t.can_renew ? 'تجديد' : 'شراء'))));
  }
  // Decisions on purchase requests: a note while the latest one stands rejected, and the list of all.
  const ORDER = { pending: ['trial', 'قيد المراجعة'], approved: ['paid', 'مقبول'], rejected: ['expired', 'مرفوض'] };
  const rejected = r => r && r.status === 'rejected' && Date.now() - new Date(r.decided_at) < 30 * 864e5 && el('div', { class: 'msg err', id: 'rejected' }, el('b', {}, 'لم يُقبل طلب الشراء: ' + r.tools + '.'), r.reason && el('div', {}, 'السبب: ' + r.reason), el('div', {}, 'إن أرسلت الحوالة فاضغط "شراء" مرة أخرى، واكتب رقم مرجعها.'));
  const orderList = list => list.length > 0 && el('section', { class: 'orders' }, el('h2', {}, 'طلبات الشراء'), el('div', { class: 'card scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['الطلب', 'الحالة'].map(h => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, list.map(r => el('tr', {}, el('td', {}, el('b', {}, r.tools), el('p', { class: 'hint' }, date(r.at) + '، ' + money(r.total))), el('td', {}, el('span', { class: 'tag ' + ORDER[r.status][0] }, ORDER[r.status][1]), r.reason && el('p', { class: 'hint' }, r.reason))))))));
  function dashboard(ws, info, orders) {
    const openInfo = o => async () => { say(''); try { await busy('جارٍ التحميل', () => profile(o)); } catch (e) { say(message(e)); } };
    const missing = o => { const i = o.role === 'owner' && !o.suspended && info.find(x => x.id === o.id); return i && (!i.sector || !i.city || !i.employee_count); };
    show(false, ...ws.orgs.map(o => el('section', {}, el('div', { class: 'hero' }, el('div', { class: 'co' }, badge(o.name, (info.find(x => x.id === o.id) || {}).logo), el('div', {}, el('h1', {}, o.name), el('p', {}, 'أدوات شركتك وحالة اشتراكها'))), el('img', { class: 'art', src: 'img/hero.webp', width: 560, height: 395, alt: '' }),
        o.role === 'owner' && !o.suspended && el('button', { type: 'button', class: 'info', onclick: openInfo(o) }, 'معلومات الشركة')), o.suspended
      ? el('div', { class: 'card' }, el('h2', {}, 'حساب الشركة موقوف'), el('p', {}, 'الأدوات مقفلة حالياً، وبياناتك محفوظة. تواصل مع إدارة المنصة لإعادة التفعيل.'), el('a', { class: 'btn', href: '../#contact' }, 'تواصل معنا'))
      : [
        missing(o) && el('p', { class: 'hint', id: 'remind' }, 'معلومات الشركة غير مكتملة. ', el('button', { type: 'button', class: 'link', onclick: openInfo(o) }, 'إكمالها الآن')), rejected(orders.find(r => r.org === o.id)), el('div', { class: 'sec' }, el('h2', {}, 'أدواتك'), el('span', {}, summary(o.tools))), el('div', { class: 'tools' }, o.tools.map(t => toolCard(o, t))), orderList(orders.filter(r => r.org === o.id))])));
  }
  const copyButton = (text, label) => { const b = el('button', { type: 'button', class: 'alt', 'aria-label': 'نسخ ' + label, onclick: async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = 'تم النسخ'; } catch { b.textContent = 'تعذر النسخ'; } setTimeout(() => { b.textContent = 'نسخ'; }, 1500); } }, 'نسخ'); return b; };
  const bankBox = b => b ? el('div', { class: 'bank' }, el('h3', {}, 'حوّل المبلغ إلى هذا الحساب'), [['اسم المستفيد', b.beneficiary], ['البنك', b.bank], ['رقم الآيبان', b.iban, true], ['رقم الحساب', b.account_number, true]].filter(x => x[1])
    .map(([k, v, ltr]) => el('div', { class: 'line' }, el('div', {}, el('span', {}, k), el('b', {}, ltr ? el('bdi', {}, k === 'رقم الآيبان' ? v.replace(/(.{4})(?=.)/g, '$1 ') : v) : v)), copyButton(v, k)))) : el('p', { class: 'msg info' }, 'سنتواصل معك ببيانات التحويل.');
  const FEW = ['', 'واحدة', 'اثنتين', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'];
  const offerText = ({ buy, free }) => { const n = buy + free; return 'العرض: اختر ' + (n === 2 ? 'أداتين' : n <= 10 ? FEW[n] + ' أدوات' : n + ' أداة') + ' وادفع ثمن ' + FEW[buy] + '. المجانية هي الأقل سعراً.'; };
  const closeBuy = text => el('button', { type: 'button', class: 'alt', onclick: () => $('buy').close() }, text);
  const openBuy = async (org, draw) => { say(''); try { const info = await busy('جارٍ التحميل', () => rpc('web_purchase_info', { p_org: org.id })); $('buy').replaceChildren(draw(info)); $('buy').showModal(); $('buy').scrollTop = 0; } catch (e) { say(message(e)); } };
  // Requests already sent: the customer may come back for the bank details.
  const pendingBox = org => openBuy(org, info => el('div', {}, el('h2', { id: 'buyTitle' }, 'طلبات قيد المراجعة'), el('div', { class: 'sum' }, info.pending.map(p => el('div', {}, el('span', {}, p.tools), el('b', {}, money(p.total))))), bankBox(info.bank), closeBuy('إغلاق')));
  const buy = (org, t) => openBuy(org, info => {
    const err = el('div', { role: 'alert' }), btn = el('button', { type: 'submit', disabled: true }, 'إرسال طلب الشراء'), sum = el('div', { class: 'sum', 'aria-live': 'polite' }); let quote = null, turn = 0;
    const boxes = info.tools.map(x => el('input', { type: 'checkbox', value: x.code, checked: x.code === t.code, onchange: () => price() })), chosen = () => boxes.filter(b => b.checked).map(b => b.value);
    // The amount always comes from the server; an answer to an older choice is ignored.
    async function price() {
      const mine = ++turn, codes = chosen(); quote = null; btn.disabled = true; err.replaceChildren();
      sum.removeAttribute('aria-busy'); if (!codes.length) return sum.replaceChildren(el('p', { class: 'hint' }, 'اختر أداة واحدة على الأقل.'));
      sum.setAttribute('aria-busy', 'true'); if (!sum.querySelector('.total')) sum.replaceChildren(el('p', { class: 'hint' }, 'جارٍ حساب المبلغ...'));   // the last amount stays, dimmed, so the box does not jump
      try {
        const q = await rpc('web_quote', { p_org: org.id, p_tools: codes }); if (mine !== turn) return;
        quote = q; btn.disabled = false; sum.removeAttribute('aria-busy'); const free = q.items.filter(x => !x.amount).map(x => x.name);
        sum.replaceChildren(...[q.discount > 0 && el('div', {}, el('span', {}, 'السعر قبل العرض'), money(q.subtotal)), q.discount > 0 && el('div', {}, el('span', {}, 'مجاناً: ' + free.join('، ')), el('span', {}, el('bdi', { dir: 'ltr' }, '-' + Number(q.discount).toLocaleString('en-US')), ' ريال')),
          el('div', { class: 'total' }, el('span', {}, 'المجموع لسنة واحدة'), el('span', {}, money(q.total)))].filter(Boolean));
      } catch (e) { if (mine !== turn) return; sum.removeAttribute('aria-busy'); sum.replaceChildren(); err.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
    }
    const f = el('form', { onsubmit: async ev => {
      ev.preventDefault(); if (!quote || btn.disabled) return; btn.disabled = true; err.replaceChildren();
      const v = Object.fromEntries(new FormData(f)), lock = on => boxes.forEach(b => { b.disabled = on; }); lock(true);
      try {
        await busy('جارٍ إرسال طلب الشراء', () => rpc('web_request_purchase', { p_org: org.id, p_tools: quote.items.map(x => x.code), p_reference: v.reference || null, p_note: v.note || null, p_total: quote.total }));
        $('buy').close(); await route(); say(info.bank ? 'وصل طلبك. نراجعه ونفعّل الأدوات بعد تأكيد الحوالة.' : 'وصل طلبك. سنتواصل معك ببيانات التحويل.', true);
      } catch (e) { const text = message(e); lock(false); await price(); err.replaceChildren(el('p', { class: 'msg err' }, text)); }
    } }, el('h2', { id: 'buyTitle' }, 'طلب شراء'), el('p', { class: 'lead' }, 'اختر الأدوات التي تريدها في طلب واحد. الاشتراك لسنة واحدة، بحوالة بنكية. السعر شامل ضريبة القيمة المضافة، وتُفتح الأدوات فور موافقتنا على الطلب.'),
      info.offer && el('p', { class: 'msg ok' }, offerText(info.offer)), err,
      el('div', { class: 'pick', role: 'group', 'aria-label': 'الأدوات' }, info.tools.map((x, i) => el('label', {}, boxes[i], el('span', {}, el('b', {}, x.name), x.until && el('span', { class: 'hint' }, 'تجديد: تبدأ السنة الجديدة في ' + date(x.until))), el('span', {}, money(x.price))))),
      sum, bankBox(info.bank), field('رقم مرجع الحوالة (اختياري)', { name: 'reference', maxlength: 100, required: false }, 'إن حوّلت المبلغ فاكتب الرقم هنا، لنجد حوالتك عند المراجعة.'), field('ملاحظة (اختياري)', { name: 'note', maxlength: 500, required: false }), el('div', { class: 'row' }, btn, closeBuy('إلغاء')));
    price(); return f;
  });

  async function route() {
    const { data: { session } } = await sb.auth.getSession();
    const first = openSignup; openSignup = false;
    $('nav').hidden = !session;
    if (!session) return first ? signup() : login();
    $('who').textContent = session.user.email;
    if (recovering || changing) return newPassword();
    try {
      const [ws, more, orders] = await Promise.all([rpc('my_workspace'), sb.from('organizations').select('id,sector,city,employee_count,logo'), rpc('web_my_orders')]);   // more feeds the reminder and the logo
      $('adminLink').hidden = !ws.is_admin;
      const fresh = ws.orgs.find(o => o.role === 'owner' && !o.profile_done && !o.suspended);
      if (fresh) await profile(fresh);
      else if (ws.orgs.length) dashboard(ws, more.data || [], orders);
      else if (ws.is_admin) location.replace('admin.html');
      else show(true, el('div', { class: 'card' }, el('h1', {}, 'لا توجد شركة مرتبطة بحسابك'), el('p', {}, 'تواصل معنا لربط الحساب بشركتك.'), el('a', { class: 'btn', href: '../#contact' }, 'تواصل معنا')));
    } catch (e) { show(true, el('div', { class: 'card' }, el('p', {}, message(e)), el('button', { onclick: route }, 'إعادة المحاولة'))); }
  }
  addEventListener('hashchange', async () => { if (location.hash !== '#password') return; if (!await mayLeave()) return history.replaceState(null, '', location.pathname); changing = true; say(''); route(); });
  $('another').addEventListener('click', async () => { if (!await mayLeave()) return; PSH.leaveTab(); say(''); route(); });
  $('logout').addEventListener('click', async () => { if (!await mayLeave()) return; await sb.auth.signOut(); say(''); route(); });
  sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY' && !recovering && session && session.user.id === PSH.tabUser()) { recovering = true; setTimeout(route, 0); } });
  route().then(() => { if (linkError) say(message(linkError)); });
})();
