// First page: the company's studies. Same content as the Google tool's dashboard (Page_Dashboard.html).
(function () {
  const { el, date } = PSH;
  const DONE = 'مكتملة';
  const scope = s => s.assessment_target === 'إدارة محددة' ? 'إدارة محددة - ' + s.department_name : s.assessment_target;
  // A button that leads to a page, or a disabled one while that page is not built.
  const go = (text, page, org, id, cls) => {
    const href = MATPage.url(page, org.id, id);
    return href ? el('a', { class: 'btn ' + (cls || ''), href }, text) : el('button', { class: cls, disabled: true, title: 'قيد التجهيز' }, text);
  };
  const kpi = (title, value) => el('div', { class: 'card mat-kpi' }, el('span', {}, title), el('strong', {}, value));

  const summary = el('div', { class: 'mat-kpis' }), body = el('div', { class: 'card scroll' }), action = el('div');
  summary.append(...['إجمالي الدراسات', 'قيد التقييم', 'مكتملة', 'آخر دراسة'].map(t => kpi(t, '—')));
  body.append(el('div', { class: 'skeleton', role: 'status', 'aria-label': 'جارٍ تحميل الدراسات' }));
  MATPage.view.append(
    el('div', { class: 'mat-head' }, el('div', {}, el('h1', {}, 'لوحة الدراسات'), el('p', { class: 'lead' }, 'إدارة وإنشاء ومتابعة تقييمات النضج التشغيلي.')), action),
    summary, el('section', {}, el('h2', {}, 'الدراسات'), body));

  MATPage.start(async ({ sb, org, canEdit }) => {
    if (canEdit) action.replaceChildren(go('إنشاء دراسة جديدة', 'setup', org));
    const studies = await MATData.listStudies(sb, org.id), count = status => String(studies.filter(s => s.status === status).length);
    summary.replaceChildren(kpi('إجمالي الدراسات', String(studies.length)), kpi('قيد التقييم', count('قيد التقييم')), kpi('مكتملة', count(DONE)), kpi('آخر دراسة', studies.length ? studies[0].study_name : '—'));
    if (!studies.length) return body.replaceChildren(el('p', { class: 'mat-empty' }, 'لا توجد دراسات حتى الآن.'));
    body.replaceChildren(el('table', {},
      el('thead', {}, el('tr', {}, ['اسم الدراسة', 'المنظمة', 'نطاق التقييم', 'تاريخ التقييم', 'الحالة', 'إجراء'].map(t => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, studies.map(s => el('tr', {},
        el('td', {}, el('strong', {}, s.study_name), s.is_demo && el('span', { class: 'mat-demo' }, 'بيانات تجريبية')),
        el('td', {}, org.name), el('td', {}, scope(s)), el('td', { class: 'mat-nowrap' }, date(s.assessment_date)),
        el('td', {}, el('span', { class: 'tag ' + (s.status === DONE ? 'paid' : 'trial') }, s.status)),
        el('td', {}, el('div', { class: 'foot' }, go('فتح', 'setup', org, s.id, 'alt'), s.status === DONE && go('النتيجة العامة', 'results', org, s.id, 'alt'))))))));
  });
})();
