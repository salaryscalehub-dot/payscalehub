// Page 6: progress of the evaluation. The state of the cycle comes from getEvaluationPageData (core), the counts from core/progress.js.
PERPage.start(async ({ sb, study, say, go }) => {
  const { el, rpc, busy, message } = PSH, db = await PERData.load(sb, study, ['employees', 'evaluations', 'results', 'responses']), data = PERCore.server(db).getEvaluationPageData(study.id), now = PERCore.progress(db, study.top_manager), open = data.status === 'مفتوحة';
  const bar = share => { const n = el('i'); n.style.width = share + '%'; return n; };
  const list = PERPage.table(['الإدارة', 'المدير المباشر', 'عدد الموظفين', 'لم يبدأ', 'قيد التقييم', 'بانتظار رد الموظف', 'مكتمل', 'التقييمات المنجزة', 'اعتراضات مفتوحة'], d => {
    const share = Math.round((d.completed + d.employeeReview) / d.total * 100);
    return [el('strong', {}, d.department), d.managerName, String(d.total), String(d.notStarted), String(d.inProgress), String(d.employeeReview), String(d.completed), el('div', { class: 'progress' }, el('div', { class: 'track', 'aria-hidden': 'true' }, bar(share)), share + '%'), d.openObjections ? el('button', { class: 'link pill', type: 'button', onclick: () => go('objections') }, String(d.openObjections)) : '0'];
  }, 'لا توجد إدارات مرتبطة بهذه الدراسة.');
  const start = async () => {
    if (!await PERPage.confirm('فتح دورة التقييم', 'تُتاح دورة التقييم لمديري "' + study.study_name + '".', 'فتح الدورة')) return;
    say(''); try { await busy('جارٍ فتح دورة التقييم', () => rpc('per_open_cycle', { p_study: study.id, p_version: study.version })); go('evaluations', 'فُتحت دورة التقييم.'); } catch (e) { say(message(e)); }
  };
  const close = async () => {
    if (!await PERPage.confirm('إغلاق دورة التقييم', 'يتوقف استقبال التقييمات من المديرين. ما أُرسل يبقى محفوظاً، ويمكنك فتح الدورة مرة أخرى.', 'إغلاق الدورة', null, 'red')) return;
    say(''); try { await busy('جارٍ إغلاق دورة التقييم', () => rpc('per_close_cycle', { p_study: study.id, p_version: study.version })); go('evaluations', 'أُغلقت دورة التقييم.'); } catch (e) { say(message(e)); }
  };
  const links = await PERLinks({ sb, study, say, purpose: 'evaluation', people: PERLinks.people('evaluation', db['الموظفون'], study), reason: !open && 'افتح دورة التقييم لإنشاء الروابط.' });
  PERPage.show(PERPage.heading('دورة التقييم', 'متابعة إنجاز المديرين والموظفين. المسؤول الأعلى غير محسوب.'),
    el('div', { class: 'card inline banner tone ' + (open ? 'green' : 'amber') }, PERPage.icon(open ? 'play' : 'clock', open ? 'green' : 'amber'), el('div', {}, el('strong', {}, 'دورة التقييم '), el('span', { class: 'tag ' + (open ? 'paid' : 'trial') }, data.status), el('p', { class: 'hint' }, data.openedAt ? 'فُتحت في ' + PSH.date(study.cycle_opened_at) + '.' : 'لا يستطيع المديرون التقييم قبل فتحها.')), el('button', { type: 'button', class: 'big solid ' + (open ? 'red' : 'green'), onclick: open ? close : start }, open ? 'إغلاق دورة التقييم' : 'فتح دورة التقييم')),
    el('div', { class: 'kpis gap' }, PERPage.kpi('لم يبدأ', now.stats.notStarted, 'من أصل ' + now.stats.total + ' مشمولين في الدورة', 'clock', 'red', true), PERPage.kpi('قيد التقييم', now.stats.inProgress, 'لم يكتمل تقييم كل المديرين', 'pencil', 'amber', true), PERPage.kpi('بانتظار رد الموظف', now.stats.employeeReview, 'صدرت النتيجة ولم يرد الموظف', 'eye', 'blue', true), PERPage.kpi('مكتمل', now.stats.completed, 'صدرت النتيجة وانتهى الرد', 'check', 'green', true)),
    el('section', {}, el('h2', {}, 'متابعة الإدارات'), list.node), links);
  const objections = new Map(data.departments.map(d => [d.department, d.openObjections]));
  list.draw(now.departments.map(d => ({ ...d, openObjections: objections.get(d.department) || 0 })));
}, { study: true, editors: true });
