// Page 6: progress of the evaluation. The state of the cycle comes from getEvaluationPageData (core), the counts from core/progress.js.
PERPage.start(async ({ sb, study, say, go }) => {
  const { el, rpc, busy, message } = PSH, db = await PERData.load(sb, study, ['employees', 'evaluations', 'results', 'responses']), data = PERCore.server(db).getEvaluationPageData(study.id), now = PERCore.progress(db, study.top_manager), open = data.status === 'مفتوحة';
  const list = PERPage.table(['الإدارة', 'المدير المباشر', 'عدد الموظفين', 'لم يبدأ', 'قيد التقييم', 'بانتظار رد الموظف', 'مكتمل', 'التقييمات المنجزة', 'اعتراضات مفتوحة'], d => {
    const share = Math.round((d.completed + d.employeeReview) / d.total * 100);
    return [el('strong', {}, d.department), d.managerName, String(d.total), String(d.notStarted), String(d.inProgress), String(d.employeeReview), String(d.completed), share + '%', d.openObjections ? el('button', { class: 'link', type: 'button', onclick: () => go('objections') }, String(d.openObjections)) : '0'];
  }, 'لا توجد إدارات مرتبطة بهذه الدراسة.');
  const start = async () => {
    if (!await PERPage.confirm('فتح دورة التقييم', 'تُتاح دورة التقييم لمديري "' + study.study_name + '".', 'فتح الدورة')) return;
    say(''); try { await busy('جارٍ فتح دورة التقييم', () => rpc('per_open_cycle', { p_study: study.id, p_version: study.version })); go('evaluations', 'فُتحت دورة التقييم.'); } catch (e) { say(message(e)); }
  };
  PERPage.show(PERPage.heading('دورة التقييم', 'متابعة إنجاز المديرين والموظفين. المسؤول الأعلى غير محسوب.'),
    el('div', { class: 'card inline' }, el('div', {}, el('strong', {}, 'دورة التقييم '), el('span', { class: 'tag ' + (open ? 'paid' : 'trial') }, data.status), el('p', { class: 'hint' }, (data.openedAt ? 'فُتحت في ' + PSH.date(study.cycle_opened_at) + '. ' : '') + 'إرسال روابط التقييم إلى المديرين قيد التجهيز.')), el('button', { type: 'button', disabled: open, onclick: start }, 'فتح دورة التقييم')),
    el('div', { class: 'kpis gap' }, PERPage.kpi('لم يبدأ', now.stats.notStarted, 'من أصل ' + now.stats.total + ' مشمولين في الدورة'), PERPage.kpi('قيد التقييم', now.stats.inProgress, 'لم يكتمل تقييم كل المديرين'), PERPage.kpi('بانتظار رد الموظف', now.stats.employeeReview, 'صدرت النتيجة ولم يرد الموظف'), PERPage.kpi('مكتمل', now.stats.completed, 'صدرت النتيجة وانتهى الرد')),
    el('section', {}, el('h2', {}, 'متابعة الإدارات'), list.node));
  const objections = new Map(data.departments.map(d => [d.department, d.openObjections]));
  list.draw(now.departments.map(d => ({ ...d, openObjections: objections.get(d.department) || 0 })));
}, { study: true, editors: true });
