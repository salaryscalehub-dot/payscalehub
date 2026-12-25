// The 19 criteria, one axis at a time. Every choice is saved at once; a failed save is shown and taken back.
MATPage.startStudy(async ({ sb, org, canEdit, view, study, answers, to, lockBar }) => {
  const { el, busy, message } = PSH, { AXES } = MATCore.content, { missingCriteria } = MATCore.calc;
  const TOTAL = AXES.reduce((n, a) => n + a.criteria.length, 0), ORDINAL = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];
  const saved = { ...answers }, last = {}, queue = {}; let waiting = 0, at = Math.max(0, AXES.findIndex(a => a.key === new URLSearchParams(location.search).get('axis')));
  const tabs = el('div', { class: 'mat-tabs', role: 'group', 'aria-label': 'محاور التقييم' }), table = el('div'), note = el('div', { role: 'alert' }), foot = el('div'), state = el('span', { class: 'mat-state', role: 'status' });

  function progress() {
    tabs.replaceChildren(...AXES.map((a, i) => { const left = missingCriteria(a.key, answers).length;
      return el('button', { type: 'button', class: 'mat-tab', 'aria-current': i === at && 'true', onclick: () => show(i) }, a.name, el('span', {}, left ? `${a.criteria.length - left} من ${a.criteria.length}` : '✓ مكتمل')); }));
    state.textContent = waiting ? 'جارٍ الحفظ...' : `أُجيب عن ${Object.keys(answers).length} من ${TOTAL}، وكل الإجابات محفوظة`;
  }
  const mark = c => { const row = table.querySelector(`[data-criterion="${c}"]`); if (!row) return; row.querySelectorAll('input').forEach(x => { x.checked = Number(x.value) === answers[c]; }); };
  const settled = () => Promise.all(Object.values(queue));

  function choose(c, score, row) {
    answers[c] = score; row.classList.remove('is-missing'); if (!table.querySelector('.is-missing')) note.replaceChildren();
    const turn = last[c] = (last[c] || 0) + 1; waiting++; progress();
    queue[c] = (queue[c] || Promise.resolve()).then(async () => {
      try { if (turn === last[c]) { await MATData.saveResponse(sb, study.id, c, score); saved[c] = score; } }
      catch (e) {
        if (turn === last[c]) { if (saved[c]) answers[c] = saved[c]; else delete answers[c]; mark(c); }
        note.replaceChildren(el('p', { class: 'msg err' }, `لم تُحفظ إجابة المعيار ${c}. ${message(e)} اخترها مرة أخرى.`));
      } finally { waiting--; progress(); MATPage.markSteps(org, answers); }
    });
  }

  function show(i) {
    at = i; const axis = AXES[i], next = AXES[i + 1]; note.replaceChildren();
    history.replaceState(null, '', to('assessment', { axis: axis.key }));
    table.replaceChildren(...axis.criteria.map(c => {
      const row = el('fieldset', { class: 'mat-criterion card', 'data-criterion': c.id, disabled: !canEdit }, el('legend', {}, el('b', {}, c.id), ' ' + c.name),
        el('div', {}, c.levels.map((text, n) => el('label', {}, el('input', { type: 'radio', name: 'c' + c.id, value: n + 1, checked: answers[c.id] === n + 1, onchange: () => choose(c.id, n + 1, row) }),
          el('span', {}, el('b', {}, 'المستوى ' + ORDINAL[n]), el('span', {}, text))))));
      return row;
    }));
    foot.replaceChildren(MATPage.pager(
      i ? el('button', { class: 'alt', onclick: () => go(i - 1) }, 'محور ' + AXES[i - 1].name) : el('a', { class: 'btn alt', href: to('methodology') }, 'العودة إلى المنهجية'),
      next ? el('button', { onclick: () => { if (!canEdit || check(axis)) go(i + 1); } }, 'متابعة إلى محور ' + next.name)
        : !canEdit ? el('a', { class: 'btn', href: to('results') }, 'عرض النتيجة العامة') : el('button', { onclick: finish }, 'إنهاء التقييم وعرض النتيجة')));
    progress();
  }
  const go = i => { show(i); scrollTo({ top: 0 }); };

  // Points at the criteria still without an answer.
  function check(axis) {
    const missing = missingCriteria(axis.key, answers); if (!missing.length) return true;
    missing.forEach(c => table.querySelector(`[data-criterion="${c}"]`).classList.add('is-missing'));
    note.replaceChildren(el('p', { class: 'msg err' }, 'يرجى اختيار مستوى نضج لكل معيار. بقي: ' + missing.join('، ') + '.'));
    const first = table.querySelector('.is-missing'); first.scrollIntoView({ block: 'center' }); first.querySelector('input').focus({ preventScroll: true }); return false;
  }
  async function finish(ev) {
    const button = ev.currentTarget; button.disabled = true;
    try {
      await busy('جارٍ حفظ التقييم', settled);
      const open = AXES.findIndex(a => missingCriteria(a.key, answers).length);
      if (open >= 0) { if (open !== at) show(open); return void check(AXES[open]); }
      await busy('جارٍ حساب النتيجة', () => MATData.completeStudy(sb, study.id)); location.href = to('results');
    } catch (e) { note.replaceChildren(el('p', { class: 'msg err' }, 'تعذر إنهاء التقييم. ' + message(e))); }
    finally { button.disabled = false; }
  }
  addEventListener('beforeunload', ev => { if (waiting) ev.preventDefault(); });
  MATPage.beforeLeave = async () => { if (!waiting) return true; const before = JSON.stringify(answers); await busy('جارٍ حفظ الإجابات', settled); return JSON.stringify(answers) === before; };

  view.append(MATPage.head('التقييم', canEdit ? 'اختر لكل معيار المستوى الأقرب إلى واقع الجهة. تُحفظ إجابتك فور اختيارها.' : 'إجابات الدراسة للعرض فقط.', study, state), lockBar || '', tabs, table, note, foot);
  show(at);
});
