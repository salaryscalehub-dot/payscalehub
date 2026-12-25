// Progress of the evaluation, one state per employee. Replaces the counts of getEvaluationPageData, which are wrong in the original:
// an employee counted as done after one manager of two (quirk 17), and "waiting for the employee" was always zero (quirk 18).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.PERCore = root.PERCore || {}).progress = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
// db: rows by sheet name, as PERData.load gives them; top: number of the top manager.
return function progress(db, top) {
  const by = sheet => { const m = new Map(); (db[sheet] || []).forEach(r => { const n = r['الرقم الوظيفي للموظف']; m.set(n, (m.get(n) || []).concat(r)); }); return n => m.get(n) || []; };
  const evaluations = by('التقييمات'), results = by('النتائج النهائية'), responses = by('متابعة التقييم'), groups = new Map(), stats = { total: 0, notStarted: 0, inProgress: 0, employeeReview: 0, completed: 0 };
  db['الموظفون'].forEach(e => {
    const number = e['الرقم الوظيفي'], department = e['الإدارة'].trim() || 'إدارة غير محددة', manager = e['اسم المدير المباشر'], mine = evaluations(number);
    if (e['الحالة'] === 'متوقف' || (top && number === top)) return;
    const done = results(number).some(r => r['حالة اكتمال التقييم'] === 'مكتمل'), sent = mine.some(r => r['حالة إرسال النتيجة'] === 'تم الإرسال');
    const state = !done ? (mine.length ? 'inProgress' : 'notStarted') : sent && !responses(number).length ? 'employeeReview' : 'completed';
    if (!groups.has(department)) groups.set(department, { department, managers: new Map(), total: 0, notStarted: 0, inProgress: 0, employeeReview: 0, completed: 0 });
    const g = groups.get(department); [g, stats].forEach(x => { x.total++; x[state]++; });
    if (manager) g.managers.set(manager, (g.managers.get(manager) || 0) + 1);
  });
  // The manager shown is the one most of the department reports to (the original showed the manager of its first employee, quirk 20).
  const departments = [...groups.values()].sort((a, b) => a.department.localeCompare(b.department, 'ar')).map(({ managers, ...g }) => ({ ...g, managerName: [...managers].sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || 'غير محدد' }));
  return { stats, departments };
};
});
