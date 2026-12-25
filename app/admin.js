(function () {
  const { sb, rpc, message, busy, el, date, money } = PSH;
  const $ = id => document.getElementById(id);
  const say = (t, ok) => $('msg').replaceChildren(t ? el('p', { class: 'msg ' + (ok ? 'ok' : 'err') }, t) : '');
  const STATUS = { pending: ['trial', 'بانتظار المراجعة'], approved: ['paid', 'مفعّل'], rejected: ['expired', 'مرفوض'] };
  const table = (heads, rows, empty) => rows.length
    ? el('div', { class: 'card scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows)))
    : el('p', { class: 'card' }, empty);

  function decide(r, approve) {
    const err = el('div', { role: 'alert' }), btn = el('button', { type: 'submit' }, approve ? 'تأكيد التفعيل' : 'تأكيد الرفض');
    const f = el('form', { onsubmit: async ev => {
      ev.preventDefault(); btn.disabled = true;
      const v = Object.fromEntries(new FormData(f));
      try {
        await busy(approve ? 'جارٍ تفعيل الأداة' : 'جارٍ حفظ القرار', () => rpc('admin_decide_request', { p_request: r.id, p_approve: approve, p_period: approve ? v.period : null, p_note: v.note || null }));
        $('decide').close(); await load(); say(approve ? 'تم تفعيل الأداة للشركة.' : 'تم رفض الطلب.', true);
      } catch (e) { err.replaceChildren(el('p', { class: 'msg err' }, message(e))); btn.disabled = false; }
    } }, el('h2', { id: 'dTitle' }, (approve ? 'تفعيل ' : 'رفض طلب ') + r.tool_name), el('p', {}, r.org_name + '، ' + money(r.amount_sar)), err,
      approve && [el('label', { for: 'period' }, 'مدة الاشتراك'), el('select', { id: 'period', name: 'period' }, el('option', { value: 'year' }, 'سنة واحدة'), el('option', { value: 'lifetime' }, 'دون تاريخ انتهاء'))],
      el('label', { for: 'note' }, 'ملاحظة (اختياري)'), el('input', { id: 'note', name: 'note', maxlength: 500 }),
      el('div', { class: 'row' }, btn, el('button', { type: 'button', class: 'alt', onclick: () => $('decide').close() }, 'إلغاء')));
    $('decide').replaceChildren(f); $('decide').showModal();
  }
  async function load() {
    const d = await rpc('admin_overview');
    $('view').replaceChildren(
      el('section', {}, el('h2', {}, 'طلبات الشراء'), table(['الشركة', 'الأداة', 'المبلغ', 'مرجع الحوالة', 'التاريخ', 'الحالة', 'الإجراء'], d.requests.map(r => el('tr', {},
        el('td', {}, r.org_name, el('div', { class: 'hint' }, el('bdi', {}, r.requested_by || ''))), el('td', {}, r.tool_name), el('td', {}, money(r.amount_sar)),
        el('td', {}, r.transfer_reference || 'لم يُذكر', r.note && el('div', { class: 'hint' }, r.note)), el('td', {}, date(r.requested_at)),
        el('td', {}, el('span', { class: 'tag ' + STATUS[r.status][0] }, STATUS[r.status][1])),
        el('td', {}, r.status === 'pending' ? el('div', { class: 'foot' }, el('button', { onclick: () => decide(r, true) }, 'تفعيل الأداة'), ' ', el('button', { class: 'alt', onclick: () => decide(r, false) }, 'رفض الطلب')) : (r.decision_note || ''))
      )), 'لا توجد طلبات شراء.')),
      el('section', {}, el('h2', {}, 'الشركات'), table(['الشركة', 'المالك', 'تاريخ التسجيل', 'الأدوات'], d.orgs.map(o => el('tr', {},
        el('td', {}, o.name, o.sector && el('div', { class: 'hint' }, o.sector)), el('td', {}, el('bdi', {}, o.owner_email || '')), el('td', {}, date(o.created_at)),
        el('td', {}, o.entitlements.map(e => el('div', {}, e.tool + ': ' + (e.kind === 'trial' ? 'تجربة' : 'مدفوع') + (e.active ? '' : ' (منتهٍ)') + (e.ends_at ? ' حتى ' + date(e.ends_at) : ''))))
      )), 'لا توجد شركات مسجلة.')));
  }
  sb.auth.getSession().then(({ data }) => { if (!data.session) return location.replace('./'); return load(); }).catch(e => { $('view').replaceChildren(); say(message(e)); });
})();
