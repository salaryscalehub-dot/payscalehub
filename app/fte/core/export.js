// Content of the Excel files, moved from tools/fte (Code.js): same sheets, titles, columns and values. excel.js turns them into files.
// A sheet is { name, rows, head, formats, title }: rows are all rows from the top, head is the index of the heading row, formats are number formats by column,
// title: the first row is a coloured title.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FTEExport = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const fileName = v => String(v).replace(/[\\\/:*?"<>|]/g, '-') + '.xlsx';
// dd/MM/yyyy - HH:mm, Riyadh time
function dateTime(v) {
  if (!v) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(v)).map(x => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} - ${p.hour}:${p.minute}`;
}

// study: { org, code, period_label }; units: result of FTECore.detailedUnits
function tasksSheet(study, units) {
  const rows = [], add = (u, kind, t) => rows.push([rows.length + 1, u.unitName, kind, t.taskName, ...(kind === 'حالي' ? ['', '', ''] : [t.impactTypeLabel, t.linkedTaskName, t.expectedStart]), t.frequencyCount, t.frequencyType, t.timePerOccurrence, t.timeUnitLabel, t.annualHours]);
  units.forEach(u => { u.currentTasks.forEach(t => add(u, 'حالي', t)); u.futureTasks.forEach(t => add(u, 'مستقبلي', t)); });
  return { name: 'الأعمال والمهام', title: true, head: 2, formats: { 0: '0', 7: '0', 9: '0.00', 11: '0.00' }, rows: [['الأعمال والمهام — ' + study.org], [],
    ['#', 'الوحدة التنظيمية', 'نوع العمل', 'اسم الإجراء / المهمة', 'نوع الأثر المستقبلي', 'العمل الحالي المرتبط', 'موعد البدء المتوقع', 'عدد مرات التكرار', 'دورية التكرار', 'الوقت لكل معاملة', 'وحدة الوقت', 'الساعات السنوية'],
    ...(rows.length ? rows : [['لا توجد أعمال أو مهام مسجلة.']])] };
}
function unit(study, u) {
  return { fileName: fileName('تقرير الأعمال التفصيلي - ' + u.unitName), sheets: [{ name: 'ملخص الوحدة', title: true, head: 2, formats: {}, rows: [['تقرير الأعمال التفصيلي — ' + u.unitName], [], ['البيان', 'القيمة'],
    ['الجهة', study.org], ['فترة الدراسة', study.period_label], ['الوحدة التنظيمية', u.unitName], ['مسؤول الوحدة', u.managerName], ['حالة الرد', u.responseStatus], ['تاريخ الرد', dateTime(u.responseAt)],
    ['عدد الموظفين الحاليين', u.currentHeadcount], ['عدد الأعمال الحالية', u.currentTaskCount], ['عدد الأعمال المستقبلية', u.futureTaskCount], ['إجمالي الساعات السنوية الحالية', u.totalCurrentAnnualHours]] }, tasksSheet(study, [u])] };
}
function all(study, units) {
  return { fileName: fileName('تقرير الأعمال التفصيلي - جميع الإدارات - ' + study.code), sheets: [{ name: 'ملخص الإدارات', title: true, head: 2, formats: { 6: '0', 7: '0.00' }, rows: [['ملخص الإدارات — ' + study.org], [],
    ['#', 'الوحدة التنظيمية', 'مسؤول الوحدة', 'الحالة', 'تاريخ الإرسال', 'تاريخ الرد', 'عدد الموظفين الحاليين', 'إجمالي الساعات السنوية الحالية'],
    ...units.map((u, i) => [i + 1, u.unitName, u.managerName, u.responseStatus || 'لم يُرسل', dateTime(u.sentAt), dateTime(u.responseAt), u.currentHeadcount, u.totalCurrentAnnualHours])] }, tasksSheet(study, units)] };
}
// report: result of FTECore.finalReport
function final(study, r) {
  const s = r.summary;
  return { fileName: fileName(`التقرير النهائي - ${study.org} - ${study.code}`), sheets: [
    { name: 'ملخص التقرير', head: 2, formats: {}, rows: [['التقرير النهائي لتحليل عبء العمل والاحتياج الوظيفي'], [], ['البيان', 'القيمة'], ['اسم الجهة', study.org], ['فترة الدراسة', study.period_label], ['عدد الوحدات التنظيمية', r.study.totalUnits],
      ['عدد الوحدات المستجيبة', r.study.respondedUnits], ['نسبة الاستجابة', r.study.responseRate + '%'], ['حالة الدراسة', r.study.status], ['إجمالي عدد الموظفين الحاليين', s.totalHeadcount], ['إجمالي الاحتياج الحالي FTE', s.currentFte], ['الفجوة الحالية', s.currentGap],
      ['الاحتياج المستقبلي الإضافي FTE', s.futureAdditionalFte], ['إجمالي الاحتياج بعد الأعمال المستقبلية FTE', s.futureTotalFte], ['العدد الوظيفي المقترح', s.recommendedHeadcount]] },
    { name: 'نتائج الوحدات', head: 0, formats: {}, rows: [['#', 'الوحدة التنظيمية', 'عدد الموظفين الحاليين', 'الاحتياج الحالي FTE', 'الفجوة الحالية', 'الاحتياج المستقبلي الإضافي FTE', 'الفجوة المستقبلية'],
      ...r.units.map((u, i) => [i + 1, u.unitName, u.currentHeadcount, u.currentFte, u.currentGap, u.futureAdditionalFte, u.futureGap])] },
    { name: 'أعلى مصادر عبء العمل', head: 0, formats: { 4: '0.0%' }, rows: [['#', 'الوحدة التنظيمية', 'اسم الإجراء / المهمة', 'الساعات السنوية', 'نسبة مساهمة المهمة في عبء الوحدة'], ...r.topTasks.map((t, i) => [i + 1, t.unitName, t.taskName, t.annualHours, t.unitContributionPercent / 100])] },
    { name: 'الوحدات غير المكتملة', head: 0, formats: {}, rows: [['#', 'الوحدة التنظيمية', 'الحالة'], ...r.incompleteUnits.map((u, i) => [i + 1, u.unitName, u.reason])] }] };
}
return { unit, all, final, dateTime, fileName };
});
