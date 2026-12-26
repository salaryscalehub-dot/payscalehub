// Publishable key: safe in the browser; access is enforced by row level security in the database.
window.PSH = (function () {
  const sb = supabase.createClient('https://uraubuuuzzmorphyzwjy.supabase.co', 'sb_publishable___goeHWkzvItToV1LRUbJw_hcIA2kqo');
  const AR = [
    [/invalid login credentials/i, 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'],
    [/email not confirmed/i, 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التأكيد في بريدك.'],
    [/rate limit|too many|security purposes/i, 'محاولات كثيرة خلال وقت قصير. حاول مرة أخرى بعد قليل.'],
    [/password should|weak password|weak_password/i, 'كلمة المرور ضعيفة: 10 أحرف على الأقل، وفيها حروف وأرقام.'],
    [/different from the old/i, 'اختر كلمة مرور مختلفة عن السابقة.'],
    [/failed to fetch|network/i, 'تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.'],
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
  return { sb, rpc, message, busy, el, date, money };
})();
