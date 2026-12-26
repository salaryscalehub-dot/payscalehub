// Publishable key: safe in the browser; access is enforced by row level security in the database.
window.PSH = (function () {
  // Every tab has its own account: the platform admin in one tab, a company in another. Each account's session is stored under its own name and
  // the tab remembers which one is its own. A new tab starts with the account used last, so a link opened from a page keeps that page's account.
  // Signing out leaves the tab without an account: it never slides into another one.
  // A browser that blocks storage (some respondents of the surveys) gets a memory of its own for the page, as the library itself does.
  const memory = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; };
  const open = name => { try { const s = window[name]; s.setItem('psh-try', '1'); s.removeItem('psh-try'); return s; } catch (e) { return memory(); } };
  const localStorage = open('localStorage'), sessionStorage = open('sessionStorage');
  const AUTH = 'sb-uraubuuuzzmorphyzwjy-auth-token', LAST = AUTH + '-last', OUT = 'out', of = id => AUTH + '-' + id;
  const tab = { get: () => { const v = sessionStorage.getItem(LAST); return v && v !== OUT ? v : null; }, set: v => sessionStorage.setItem(LAST, v) };
  const used = () => { const id = tab.get(); if (id && localStorage.getItem(of(id)) && localStorage.getItem(LAST) !== id) localStorage.setItem(LAST, id); };
  const storage = {
    getItem: k => k !== AUTH ? localStorage.getItem(k) : tab.get() ? localStorage.getItem(of(tab.get())) : null,
    setItem: (k, v) => { if (k !== AUTH) return localStorage.setItem(k, v); const id = JSON.parse(v).user.id, fresh = tab.get() !== id; localStorage.setItem(of(id), v); if (fresh) { tab.set(id); used(); } },
    removeItem: k => { if (k !== AUTH) return localStorage.removeItem(k); const id = tab.get(); if (id) { localStorage.removeItem(of(id)); if (localStorage.getItem(LAST) === id) localStorage.removeItem(LAST); } tab.set(OUT); }
  };
  try { const old = localStorage.getItem(AUTH); if (old) { localStorage.removeItem(AUTH); const id = JSON.parse(old).user.id; localStorage.setItem(of(id), old); localStorage.setItem(LAST, id); } } catch (e) { /* a session from before, unreadable: sign in again */ }
  if (!sessionStorage.getItem(LAST) && localStorage.getItem(LAST)) tab.set(localStorage.getItem(LAST));
  ['pointerdown', 'keydown', 'focus'].forEach(t => addEventListener(t, used, true));
  // A server that is down may never answer, and the waiting window would stay for ever. The longest save allowed by the database is 30 seconds. The name AbortError stops the library from repeating the request three times.
  const limited = (url, o = {}) => { if (o.signal) return fetch(url, o); const c = new AbortController(); setTimeout(() => c.abort(new DOMException('request timed out', 'AbortError')), 60000); return fetch(url, { ...o, signal: c.signal }); };
  const sb = supabase.createClient('https://uraubuuuzzmorphyzwjy.supabase.co', 'sb_publishable___goeHWkzvItToV1LRUbJw_hcIA2kqo', { auth: { storageKey: AUTH, storage }, global: { fetch: limited } });
  // The account was signed out in another tab: this one must not keep showing its data. A page with unsaved work asks first, as for any other leaving.
  addEventListener('storage', ev => { const id = tab.get(); if (id && ev.key === of(id) && ev.newValue === null) location.reload(); });
  // Signing out ends the account in this browser only. The library's default ends it on every device, which then falls back to the sign-in screen for no visible reason.
  const signOut = sb.auth.signOut.bind(sb.auth); sb.auth.signOut = o => signOut({ scope: 'local', ...o });
  // Accounts still signed in on this browser besides this tab's: closing a tab does not sign out, so the sign-in screen names them.
  const others = () => Object.keys(localStorage).filter(k => k.startsWith(AUTH + '-') && k !== of(tab.get())).map(k => { try { const s = JSON.parse(localStorage.getItem(k)); return s.user.id && { id: s.user.id, key: k, email: s.user.email, token: s.access_token }; } catch (e) { return null; } }).filter(Boolean);
  const leaveOthers = () => Promise.all(others().map(async o => { localStorage.removeItem(o.key); try { await sb.auth.admin.signOut(o.token, 'local'); } catch (e) { /* gone from this browser anyway */ } }));
  // For a second account beside the first: this tab goes to the sign-in screen, and the account stays open in the other tabs. use: this tab takes an account that is still open.
  const leaveTab = () => tab.set(OUT), use = o => { tab.set(o.id); used(); };
  const AR = [
    [/invalid login credentials/i, 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'],
    [/email not confirmed/i, 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد في بريدك.'],
    [/rate limit|too many|security purposes/i, 'محاولات كثيرة خلال وقت قصير. حاول مرة أخرى بعد قليل.'],
    [/password should|weak password|weak_password/i, 'كلمة المرور ضعيفة: 10 خانات على الأقل، وفيها حروف إنجليزية وأرقام.'],
    [/different from the old/i, 'اختر كلمة مرور مختلفة عن السابقة.'],
    [/timed out|timeout|aborted/i, 'الخادم لا يستجيب الآن، وقد لا تكون العملية اكتملت. انتظر بضع دقائق، ثم حدّث الصفحة وتأكد قبل إعادة المحاولة.'],
    [/failed to fetch|failed to send a request|network/i, 'تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.'],
    [/expired|invalid.*(token|link|otp)/i, 'انتهت صلاحية الرابط. اطلب رابطاً جديداً.'],
    [/not authorized|sending.*email/i, 'تعذر إرسال رسالة البريد. تواصل مع الدعم.']
  ];
  function message(e) {
    const m = String((e && e.message) || e || '');
    if (/[\u0600-\u06FF]/.test(m)) return m;            // our own database messages are already Arabic
    const hit = AR.find(x => x[0].test(m));
    return hit ? hit[1] : 'حدث خطأ غير متوقع. حاول مرة أخرى.';
  }
  async function rpc(fn, args) {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data;
  }
  // el('div', {class:'x', onclick:fn}, child, 'text') - text is never parsed as HTML
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(Infinity).forEach(k => { if (k != null && k !== false) n.append(k); });
    return n;
  }
  // Waiting overlay for any operation that is not instant. Always closes, including on error.
  let waiting = 0, box;
  async function busy(text, work) {
    if (!box) {
      box = el('dialog', { class: 'busy', 'aria-live': 'polite' }, el('div', { class: 'spin' }), el('strong'), el('p', { class: 'hint' }, 'يرجى الانتظار، قد يستغرق ذلك عدة ثوان.'));
      box.addEventListener('cancel', ev => ev.preventDefault());
      document.body.append(box);
    }
    box.querySelector('strong').textContent = text;
    if (waiting++ === 0) box.showModal();
    try { return await work(t => { box.querySelector('strong').textContent = t; }); } finally { if (--waiting === 0) box.close(); }
  }
  const date = v => v ? new Date(v).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Riyadh' }) : '';
  const money = v => Number(v).toLocaleString('en-US') + ' ريال';
  // The browser checks required fields, numbers and addresses itself, but speaks its own language. The same checks stay; the words become ours.
  // Works for every form of the platform and the tools. A page that sets its own message (setCustomValidity) keeps it.
  const spoken = new Set(), quiet = () => { spoken.forEach(n => n.setCustomValidity('')); spoken.clear(); };
  function wrong(n) {
    const v = n.validity, limit = x => n.type === 'date' ? date(x) : Number(x).toLocaleString('en-US');
    if (v.valueMissing) return n.type === 'checkbox' || n.type === 'radio' ? 'حدد هذا الخيار للمتابعة.' : n.type === 'file' ? 'اختر ملفاً.' : n.tagName === 'SELECT' ? 'اختر من القائمة.' : 'هذا الحقل مطلوب.';
    if (v.badInput) return n.type === 'number' ? 'اكتب رقماً صحيحاً.' : n.type === 'date' ? 'اكتب تاريخاً صحيحاً.' : 'القيمة غير صحيحة.';
    if (v.typeMismatch) return n.type === 'email' ? 'اكتب بريداً إلكترونياً صحيحاً، مثل name@example.com.' : 'اكتب رابطاً صحيحاً.';
    if (v.rangeUnderflow) return (n.type === 'date' ? 'أقرب تاريخ مسموح: ' : 'أقل قيمة مسموحة: ') + limit(n.min) + '.';
    if (v.rangeOverflow) return (n.type === 'date' ? 'أبعد تاريخ مسموح: ' : 'أكبر قيمة مسموحة: ') + limit(n.max) + '.';
    if (v.stepMismatch) return Number.isInteger(Number(n.step || 1)) ? 'اكتب رقماً صحيحاً دون كسور.' : 'عدد المنازل العشرية أكبر من المسموح.';
    if (v.tooShort) return 'النص قصير. أقل عدد من الأحرف: ' + n.minLength + '.';
    if (v.tooLong) return 'النص طويل. أكبر عدد من الأحرف: ' + n.maxLength + '.';
    return n.title || 'القيمة غير صحيحة.';
  }
  document.addEventListener('invalid', ev => { const n = ev.target; if (n.validity.customError) return; n.setCustomValidity(wrong(n)); spoken.add(n); }, true);
  // Forgotten as soon as something changes or a button is pressed (Enter presses the form's button), so a corrected value is checked afresh.
  ['input', 'change', 'click'].forEach(t => document.addEventListener(t, quiet, true));
  return { sb, rpc, message, busy, el, date, money, tabUser: () => tab.get(), others, leaveOthers, leaveTab, use };
})();
