// Creating a study: the checks of createStudy in tools/annual-incentives/Code.js. A whole year is stored as its first and last day.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.INCCore = root.INCCore || {}).study = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

function prepareStudy(payload) {
  const data = payload || {}, text = k => String(data[k] || '').trim();
  const studyName = text('studyName'), studyType = text('studyType'), periodMode = text('periodMode'), year = text('entitlementYear');
  let periodStart = text('periodStart'), periodEnd = text('periodEnd');
  if (!studyName) throw new Error('أدخل اسم الدراسة.');
  if (studyType !== 'Bonus' && studyType !== 'Increment') throw new Error('اختر نوع الحافز.');
  if (periodMode !== 'year' && periodMode !== 'range') throw new Error('اختر طريقة تحديد فترة الاستحقاق.');
  if (periodMode === 'year') {
    if (!/^\d{4}$/.test(year)) throw new Error('اختر سنة استحقاق صحيحة.');
    if (Number(year) < 1900 || Number(year) > 2100) throw new Error('اختر سنة استحقاق ضمن النطاق المتاح.');
    periodStart = year + '-01-01'; periodEnd = year + '-12-31';
  } else {
    if (!periodStart || !periodEnd) throw new Error('أدخل بداية ونهاية فترة الاستحقاق.');
    if (periodEnd < periodStart) throw new Error('يجب أن تكون نهاية فترة الاستحقاق بعد بدايتها.');
  }
  return { studyName, studyType, periodMode, periodStart, periodEnd };
}

return { prepareStudy };
});
