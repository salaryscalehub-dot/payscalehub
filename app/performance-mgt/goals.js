// Page 5: who has goals and who does not. Figures come from getGoalsPageData (core).
PERPage.start(async ({ sb, study, say, canEdit, go }) => {
  const { el, rpc, busy, message } = PSH, db = await PERData.load(sb, study, ['employees', 'goals']), core = PERCore.server(db), data = core.getGoalsPageData(study.id), missing = core.getPendingGoalEmployees_(core.buildGoalsContext_(study.id));
  const departments = PERPage.table(['الإدارة', 'المدير المباشر', 'عدد الموظفين', 'لم تُحدد لهم أهداف', 'تم تحديد أهدافهم'], d => [el('strong', {}, d.department), d.managerName, String(d.employeeCount), el('b', { class: d.noGoalsCount ? 'low' : '' }, String(d.noGoalsCount)), el('b', { class: 'good' }, String(d.completedCount))], 'لا توجد بيانات موظفين لهذه الدراسة.');
  const people = PERPage.table(['الرقم الوظيفي', 'اسم الموظف', 'الإدارة', 'المدير المباشر'], p => [el('bdi', {}, p.number), el('strong', {}, p.name), p.department, p.managerName || 'غير محدد'], 'كل الموظفين حُددت أهدافهم.');
  const pick = el('select', { id: 'department', onchange: () => draw() }, PERPage.options('جميع الإدارات', data.departments.map(d => d.department)));
  const draw = () => { const of = x => !pick.value || x.department === pick.value; departments.draw(data.departments.filter(of)); people.draw(missing.filter(of)); };
  const close = async () => {
    if (!await PERPage.confirm('إغلاق روابط الأهداف', 'يتوقف المديرون عن تعديل الأهداف، ويبقى الاطلاع متاحاً لهم ولموظفيهم. يمكنك فتحها مرة أخرى.', 'إغلاق الروابط', null, 'red')) return;
    say(''); try { await busy('جارٍ إغلاق الروابط', () => rpc('per_close_goal_links', { p_study: study.id, p_version: study.version })); go('goals', 'أُغلقت روابط الأهداف.'); } catch (e) { say(message(e)); }
  };
  const open = async () => { say(''); try { await busy('جارٍ فتح الروابط', () => rpc('per_open_goal_links', { p_study: study.id, p_version: study.version })); go('goals', 'فُتحت روابط الأهداف.'); } catch (e) { say(message(e)); } };
  const links = canEdit && await PERLinks({ sb, study, say, purpose: 'goals', people: PERLinks.people('goals', db['الموظفون'], study), reason: !data.goalLinksOpen && 'صلاحية التعديل مغلقة. افتحها لإنشاء روابط جديدة.' });
  PERPage.show(PERPage.heading('إدارة الأهداف', 'متابعة تحديد أهداف الموظفين من مديريهم المباشرين. المسؤول الأعلى غير محسوب.'),
    el('div', { class: 'kpis three' }, PERPage.kpi('إجمالي الموظفين', data.stats.totalEmployees, null, 'users', 'blue', true), PERPage.kpi('لم تُحدد لهم أهداف', data.stats.noGoals, null, 'alert', 'red', data.stats.noGoals > 0), PERPage.kpi('تم تحديد أهدافهم', data.stats.completed, null, 'check', 'green', true)),
    el('div', { class: 'card inline banner tone ' + (data.goalLinksOpen ? 'green' : 'amber') }, PERPage.icon('link', data.goalLinksOpen ? 'green' : 'amber'), el('div', {}, el('strong', {}, 'روابط الأهداف '), el('span', { class: 'tag ' + (data.goalLinksOpen ? 'paid' : '') }, data.goalLinksOpen ? 'مفتوحة' : 'مغلقة'), el('p', { class: 'hint' }, 'عند الإغلاق يتوقف المديرون عن التعديل، ويبقى الاطلاع متاحاً.')), canEdit && el('button', { class: 'solid ' + (data.goalLinksOpen ? 'red' : 'green'), type: 'button', onclick: data.goalLinksOpen ? close : open }, data.goalLinksOpen ? 'إغلاق صلاحية التعديل' : 'فتح صلاحية التعديل')),
    el('section', {}, el('div', { class: 'head' }, el('h2', {}, 'متابعة الإدارات'), el('div', { class: 'pick' }, el('label', { for: 'department' }, 'الإدارة'), pick)), departments.node),
    el('section', { class: 'red' }, el('h2', {}, 'موظفون لم تُحدد لهم أهداف'), people.node), links);
  draw();
}, { study: true });
