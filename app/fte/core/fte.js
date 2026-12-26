// Workload calculations of the FTE tool, moved from tools/fte (Code.js, Methodology.html). Two results differ: the rounding of an exact .30 (ف3) and several changes on one task (ف4).
// Input rows have the column names of the fte_ tables; results have the field names of the original functions, so both can be compared.
// Behaviours ف1 to ف25 in docs/tools/fte.md are kept on purpose. platform/tests/fte/core.test.cjs runs the original next to this file.
// annualHours, methodology and round2 also exist in SQL (private.fte_*), because answers arrive from people without an account.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FTECore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const text = v => String(v || '').trim(), num = v => Number(v || 0), sum = (list, key) => list.reduce((t, x) => t + num(x[key]), 0);
const round2 = v => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const FREQUENCY = { daily: 'يومي', monthly: 'شهري', quarterly: 'ربع سنوي', annual: 'سنوي' };
const TIME_UNIT = { minute: 'دقيقة', hour: 'ساعة' };
const IMPACT = { new: 'عمل / مهمة جديدة', existing: 'تغيير على عمل حالي' };
const SENT = ['أُرسل', 'رد', 'لم يرد'];

// ---------- methodology: capacity of one employee ----------
const DEFAULTS = { daily_hours: 8, weekly_days: 5, annual_leave_days: 30, departure_minutes: 120, public_holidays_days: 10, productivity_rate: 90 };

function methodology(m) {
  const daily = Number(m.daily_hours), monthlyDays = Math.max(30 - ((7 - Number(m.weekly_days)) * 4), 0);   // ف1
  const annualScheduledHours = daily * monthlyDays * 12;
  const annualLeaveHours = Number(m.annual_leave_days) * daily;
  const annualDepartureHours = (Number(m.departure_minutes) / 60) * 12;
  const publicHolidayHours = Number(m.public_holidays_days) * daily;
  const actualAnnualHours = Math.max(annualScheduledHours - annualLeaveHours - annualDepartureHours - publicHolidayHours, 0);
  const annualWorkingDays = monthlyDays * 12, rate = Number(m.productivity_rate) / 100;
  const actualDailyHours = annualWorkingDays > 0 ? actualAnnualHours / annualWorkingDays : 0;
  return { monthlyDays, annualWorkingDays, netDailyHours: daily, annualScheduledHours, annualLeaveHours, annualDepartureHours, publicHolidayHours,
    actualAnnualHours, actualDailyHours, productiveDailyHours: actualDailyHours * rate, productiveAnnualHours: actualAnnualHours * rate };
}

// Message for the first wrong value, or '' when all are right. Same limits and texts as the original server.
function checkMethodology(m) {
  const v = k => Number(m[k]), bad = (k, ok) => !Number.isFinite(v(k)) || !ok(v(k));
  if (bad('daily_hours', x => x > 0 && x <= 24)) return 'ساعات الدوام اليومية غير صحيحة.';
  if (bad('weekly_days', x => x >= 1 && x <= 7)) return 'عدد أيام العمل الأسبوعية غير صحيح.';
  if (bad('annual_leave_days', x => x >= 0)) return 'عدد أيام الإجازة السنوية غير صحيح.';
  if (bad('departure_minutes', x => x >= 0)) return 'دقائق المغادرة الشهرية غير صحيحة.';
  if (bad('public_holidays_days', x => x >= 0)) return 'عدد أيام الإجازات الرسمية غير صحيح.';
  if (bad('productivity_rate', x => x > 0 && x <= 100)) return 'نسبة الإنتاجية يجب أن تكون بين 1% و100%.';
  return methodology(m).productiveAnnualHours <= 0 ? 'الطاقة الإنتاجية السنوية الناتجة يجب أن تكون أكبر من صفر.' : '';
}

// ---------- survey tasks ----------
// Days per year used for daily tasks; a study without an approved methodology falls back to its week, then to 5 days (ف7).
const workingDays = s => (Number(s.monthly_days) > 0 ? Number(s.monthly_days) : Math.max(30 - ((7 - Number(s.weekly_days || 5)) * 4), 0)) * 12;

// frequency_type here is the survey key: daily, monthly, quarterly or annual.
function annualHours(t, annualWorkingDays) {
  const count = Number(t.frequency_count), time = Number(t.time_per_occurrence);
  const times = { daily: count * annualWorkingDays, monthly: count * 12, quarterly: count * 4, annual: count }[t.frequency_type] || 0;
  return times * (t.time_unit === 'hour' ? time : time / 60);
}

function checkTask(t, isFuture) {
  if (!text(t.name)) return 'اسم الإجراء أو المهمة مطلوب.';
  if (!Number.isInteger(Number(t.frequency_count)) || Number(t.frequency_count) <= 0) return 'عدد مرات التكرار يجب أن يكون رقمًا صحيحًا أكبر من صفر.';
  if (!Number.isFinite(Number(t.time_per_occurrence)) || Number(t.time_per_occurrence) <= 0) return 'الوقت المستغرق يجب أن يكون أكبر من صفر.';
  if (!Object.hasOwn(FREQUENCY, t.frequency_type)) return 'دورية التكرار غير صحيحة.';
  if (!Object.hasOwn(TIME_UNIT, t.time_unit)) return 'وحدة الوقت غير صحيحة.';
  if (isFuture && !text(t.expected_start)) return 'موعد البدء المتوقع مطلوب للعمل المستقبلي.';
  if (isFuture && t.impact_type === 'existing' && !text(t.linked_task_name)) return 'يجب تحديد العمل الحالي المرتبط بالتغيير المستقبلي.';
  return '';
}

// ---------- units with their tasks ----------
const reportTask = t => ({ taskId: String(t.id || ''), taskName: String(t.name || ''), taskType: String(t.kind || 'حالي'),
  frequencyCount: num(t.frequency_count), frequencyType: String(t.frequency_type || ''), timePerOccurrence: num(t.time_per_occurrence),
  timeUnit: String(t.time_unit || ''), timeUnitLabel: TIME_UNIT[t.time_unit] || String(t.time_unit || ''), annualHours: num(t.annual_hours),
  impactType: String(t.impact_type || ''), impactTypeLabel: IMPACT[t.impact_type] || '—', linkedTaskName: String(t.linked_task_name || ''),
  expectedStart: String(t.expected_start || ''), reviewNote: String(t.review_note || '') });

// units and tasks of one study, in stored order (position).
function detailedUnits(units, tasks) {
  const byUnit = new Map(units.map(u => [u.id, { current: [], future: [] }]));
  tasks.forEach(t => { const b = byUnit.get(t.unit_id); if (b) (t.kind === 'مستقبلي' ? b.future : b.current).push(reportTask(t)); });
  return units.map(u => {
    const { current, future } = byUnit.get(u.id), status = text(u.response_status);
    return { unitId: u.id, unitName: String(u.name || ''), managerName: String(u.manager_name || ''), managerEmail: String(u.manager_email || ''),
      responseStatus: status, reviewStatus: text(u.review_status), reviewerEmail: text(u.reviewer_email), responded: status === 'رد',
      sentAt: u.sent_at || null, responseAt: u.response_at || null, currentHeadcount: num(u.current_headcount),
      totalCurrentAnnualHours: round2(sum(current, 'annualHours')), currentTaskCount: current.length, futureTaskCount: future.length, currentTasks: current, futureTasks: future };
  });
}

// ---------- studies page ----------
const rate = (units, base) => { const all = units.filter(base).length; return all ? Math.round(units.filter(u => text(u.response_status) === 'رد').length / all * 100) + '%' : '—'; };
const wasSent = u => SENT.includes(text(u.response_status));
// studies and units of the company, studies in creation order; the newest comes first. The rate counts only units already sent to (ف11).
function dashboard(studies, units) {
  const mine = new Map(studies.map(s => [s.id, []])); units.forEach(u => { if (mine.has(u.study_id)) mine.get(u.study_id).push(u); });
  return { summary: { studyCount: studies.length, totalUnits: units.length, responseRate: rate(units, wasSent) },
    studies: studies.map(s => ({ study: s, unitCount: mine.get(s.id).length, responseRate: rate(mine.get(s.id), wasSent) })).reverse() };
}

// ---------- follow-up page ----------
function followup(units) {
  const list = units.map(u => { const status = text(u.response_status), responded = status === 'رد', sent = wasSent(u) || Boolean(u.sent_at);
    return { unitId: u.id, responseStatus: status || 'لم يُرسل', sent, responded, pending: sent && !responded, canResend: sent && !responded && isEmail(u.manager_email),
      reviewStatus: responded ? text(u.review_status) || 'لم يُرسل للتدقيق' : '' }; });
  const n = k => list.filter(u => u[k]).length;
  return { totalUnits: list.length, sentUnits: n('sent'), respondedUnits: n('responded'), pendingUnits: n('pending'), units: list };
}
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(v));

// ---------- final report ----------
const taskKey = v => text(v).replace(/\s+/g, ' ');

// Up from a decimal part of 0.30. Changed from the original (ف3): it gave 2 for 2.30, because 2.30 - 2 is slightly under 0.30 in the computer.
function recommendedHeadcount(value) { const cents = Math.round(Math.max(num(value), 0) * 100), rest = cents % 100; return (cents - rest) / 100 + (rest >= 30 ? 1 : 0); }
const roundedEmployees = value => recommendedHeadcount(Math.abs(num(value)));   // the number in brackets on the report cards (ف5)

function unitResult(unit, available) {
  const total = sum(unit.currentTasks, 'annualHours'), current = unit.responded ? total / available : 0;
  const headcount = unit.responded ? num(unit.currentHeadcount) : 0, hoursByName = {};
  unit.currentTasks.forEach(t => { const k = taskKey(t.taskName); if (k) hoursByName[k] = num(t.annualHours); });   // same name twice: the last one counts (ف4)
  // Changed from the original (ف4): several changes on one task take away its current hours once, not once each.
  let extra = 0; const taken = new Set();
  unit.futureTasks.forEach(t => { const k = taskKey(t.linkedTaskName); extra += num(t.annualHours);
    if (text(t.impactType) === 'existing' && Object.hasOwn(hoursByName, k) && !taken.has(k)) { taken.add(k); extra -= hoursByName[k]; } });
  const extraFte = unit.responded ? extra / available : 0, future = Math.max(current + extraFte, 0);
  return { unitId: unit.unitId, unitName: unit.unitName, responded: unit.responded, responseStatus: unit.responseStatus, reviewStatus: unit.reviewStatus,
    currentHeadcount: round2(headcount), totalCurrentAnnualHours: round2(total), currentFte: round2(current), currentGap: round2(headcount - current),
    futureAdditionalAnnualHours: round2(extra), futureAdditionalFte: round2(extraFte), futureTotalFte: round2(future), futureGap: round2(headcount - future), currentTasks: unit.currentTasks };
}

const topTasks = units => units.flatMap(u => u.currentTasks.map(t => ({ unitName: u.unitName, taskName: t.taskName, annualHours: round2(t.annualHours),
  unitContributionPercent: round2(u.totalCurrentAnnualHours > 0 ? t.annualHours / u.totalCurrentAnnualHours * 100 : 0) }))).sort((a, b) => b.annualHours - a.annualHours).slice(0, 10);

function incompleteReason(u) {
  if (!u.responded) return !u.responseStatus || u.responseStatus === 'لم يُرسل' ? 'لم يتم إرسال الاستبانة' : 'لم يتم الرد حتى الآن';
  return { 'يحتاج تعديل': 'أُعيدت للتعديل', 'أُرسل للتعديل': 'أُعيدت للتعديل', 'قيد التدقيق': 'قيد التدقيق' }[u.reviewStatus] || '';
}

// units: result of detailedUnits. Totals add the rounded unit values, as in the original (ف2).
function finalReport(study, units) {
  const available = num(study.available_annual_hours);
  if (!Number.isFinite(available) || available <= 0) throw new Error('لا يمكن احتساب التقرير النهائي قبل اعتماد منهجية الدراسة واحتساب الطاقة السنوية المتاحة للموظف.');
  const all = units.map(u => unitResult(u, available)), done = all.filter(u => u.responded);
  const headcount = sum(done, 'currentHeadcount'), current = sum(done, 'currentFte'), future = sum(done, 'futureTotalFte');
  return {
    study: { status: study.status || 'قيد الجمع', totalUnits: all.length, respondedUnits: done.length, responseRate: round2(all.length ? done.length / all.length * 100 : 0) },
    summary: { totalHeadcount: round2(headcount), currentFte: round2(current), currentGap: round2(headcount - current), futureAdditionalFte: round2(sum(done, 'futureAdditionalFte')),
      futureTotalFte: round2(future), recommendedHeadcount: recommendedHeadcount(future) },
    units: done.map(({ unitId, unitName, currentHeadcount, currentFte, currentGap, futureAdditionalFte, futureGap }) => ({ unitId, unitName, currentHeadcount, currentFte, currentGap, futureAdditionalFte, futureGap })),
    topTasks: topTasks(done),
    incompleteUnits: all.map(u => ({ unitId: u.unitId, unitName: u.unitName, reason: incompleteReason(u) })).filter(u => u.reason)
  };
}

return { DEFAULTS, FREQUENCY, TIME_UNIT, IMPACT, round2, methodology, checkMethodology, workingDays, annualHours, checkTask, isEmail, detailedUnits, dashboard, followup, recommendedHeadcount, roundedEmployees, finalReport };
});
