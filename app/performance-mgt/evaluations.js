// Page 6: progress of the evaluation. Figures come from getEvaluationPageData (core).
PERPage.start(async ({ sb, study, say, go }) => {
  const { el, rpc, busy, message } = PSH, data = PERCore.server(await PERData.load(sb, study, ['employees', 'evaluations', 'responses'])).getEvaluationPageData(study.id), open = data.status === 'مفتوحة';
  const list = PERPage.table(['الإدارة', 'المدير المباشر', 'عدد الموظفين', 'لم يبدأ التقييم', 'التقييمات المكتملة', 'بانتظار مراجعة الموظف', 'الإنجاز', 'اعتراضات مفتوحة'], d => {
    const share = d.employeeCount ? Math.round((d.completed + d.employeeReview) / d.employeeCount * 100) : 0;
    return [el('strong', {}, d.department), d.managerName, String(d.employeeCount), String(d.notStarted), String(d.completed), String(d.employeeReview), share + '%', d.openObjections ? el('button', { class: 'link', type: 'button', onclick: () => go('objections') }, String(d.openObjections)) : '0'];
  }, 'لا توجد إدارات مرتبطة بهذه الدراسة.');
  const start = async () => {
    if (!await PERPage.confirm('فتح دورة التقييم', 'تُتاح دورة التقييم لمديري "' + study.study_name + '".', 'فتح الدورة')) return;
    say(''); try { await busy('جارٍ فتح دورة التقييم', () => rpc('per_open_cycle', { p_study: study.id, p_version: study.version })); go('evaluations', 'فُتحت دورة التقييم.'); } catch (e) { say(message(e)); }
  };
  PERPage.show(PERPage.heading('دورة التقييم', 'متابعة إنجاز المديرين والموظفين. المسؤول الأعلى غير محسوب.'),
    el('div', { class: 'card inline' }, el('div', {}, el('strong', {}, 'دورة التقييم '), el('span', { class: 'tag ' + (open ? 'paid' : 'trial') }, data.status), el('p', { class: 'hint' }, (data.openedAt ? 'فُتحت في ' + PSH.date(study.cycle_opened_at) + '. ' : '') + 'إرسال روابط التقييم إلى المديرين قيد التجهيز.')), el('button', { type: 'button', disabled: open, onclick: start }, 'فتح دورة التقييم')),
    el('div', { class: 'kpis gap' }, PERPage.kpi('إجمالي الموظفين', data.stats.total, 'المشمولون في الدورة'), PERPage.kpi('لم يبدأ التقييم', data.stats.notStarted, 'لم يرسل أي مدير تقييمه بعد'), PERPage.kpi('التقييمات المكتملة', data.stats.completed, 'أكمل مدير واحد على الأقل'), PERPage.kpi('بانتظار مراجعة الموظف', data.stats.employeeReview, 'أُرسلت النتائج للموظفين')),
    el('section', {}, el('h2', {}, 'متابعة الإدارات'), list.node));
  list.draw(data.departments);
}, { study: true, editors: true });
