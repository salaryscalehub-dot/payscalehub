// Performance management calculations: settings, employee checks, goals progress, evaluation scores, final result, reports.
// Moved unchanged from tools/performance-mgt (Code.js; the LAST definition of each function, the one Google actually runs).
// Known behaviours are listed in docs/tools/performance-mgt.md and kept on purpose.
// Functions marked VERBATIM must stay identical to the original: platform/tests/performance-mgt/core.test.cjs compares their source.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.PERCore = root.PERCore || {}).server = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// db: rows of one company by sheet name, each row an object with the sheet's Arabic column names, in saved order.
return function create(db) {

// ===== ADAPTED: sheets are replaced by db =====

const APP_CONFIG = { SHEETS: { STUDIES: 'الدراسات', SETTINGS: 'إعدادات الدراسات', EMPLOYEES: 'الموظفون', COMPETENCIES: 'الجدارات', BEHAVIORAL_PROPOSALS: 'مقترحات الجدارات السلوكية', LEADERSHIP_PROPOSALS: 'مقترحات الجدارات القيادية', GOALS: 'أهداف الموظفين', EVALUATIONS: 'التقييمات' } };
const getSheet_ = name => name;
const evaluationSheetV2_ = names => names[0];
const ensureEvaluationSettingsColumns_ = () => 'إعدادات الدراسات';
const ensureEvaluationObjectionColumns_ = () => 'متابعة التقييم';
const ensureEvaluationFinalResultsV2_ = () => 'النتائج النهائية';
const serializeValue_ = value => value;
const readObjects_ = name => db[name] || [];
const readObjectsForStudy_ = (name, studyId) => readObjects_(name).filter(row => String(row['معرّف الدراسة'] || '') === String(studyId));
const findRowObject_ = (name, key, value) => readObjects_(name).find(row => String(row[key]) === String(value)) || null;
const evaluationRowsV2_ = name => ({ rows: readObjects_(name).map((row, index) => Object.assign({ __rowNumber: index + 2 }, row)) });

function buildGoalsContext_(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  const study = findRowObject_('الدراسات', 'معرّف الدراسة', studyId);
  if (!study) throw new Error('الدراسة غير موجودة.');
  const settings = findRowObject_('إعدادات الدراسات', 'معرّف الدراسة', studyId) || {};
  const employees = readObjectsForStudy_('الموظفون', studyId).filter(row => row['الحالة'] !== 'متوقف');
  const goalRows = readObjectsForStudy_('أهداف الموظفين', studyId);
  const byNumber = {}, goalsByEmployee = {};
  employees.forEach(row => { byNumber[clean_(row['الرقم الوظيفي'])] = row; });
  goalRows.forEach(row => { const number = clean_(row['الرقم الوظيفي للموظف']); (goalsByEmployee[number] = goalsByEmployee[number] || []).push(row); });
  return { study, settings, employees, goalRows, byNumber, goalsByEmployee };
}

function getEmployeePageData(studyId) {
  const study = findRowObject_('الدراسات', 'معرّف الدراسة', studyId), settings = findRowObject_('إعدادات الدراسات', 'معرّف الدراسة', studyId) || {};
  if (!study) throw new Error('الدراسة غير موجودة.');
  return buildEmployeePageData_(study, readObjectsForStudy_('الموظفون', studyId), toBoolean_(settings['الجدارات الفنية مفعلة'], true), clean_(settings['المسؤول الإداري الأعلى']));
}

// Same as buildGoalsPageData_ without the Google link.
function getGoalsPageData(studyId) {
  const context = buildGoalsContext_(studyId);
  const groups = {};
  let noGoals = 0;
  let completed = 0;
  const topManagerNumber = clean_(context.settings['المسؤول الإداري الأعلى']);
  const trackedEmployees = context.employees.filter(function(employee) {
    return !topManagerNumber || clean_(employee['الرقم الوظيفي']) !== topManagerNumber;
  });
  trackedEmployees.forEach(function(employee) {
    const number = clean_(employee['الرقم الوظيفي']);
    const department = clean_(employee['الإدارة']) || 'إدارة غير محددة';
    const goals = context.goalsByEmployee[number] || [];
    const hasGoals = goals.length > 0;
    if (!hasGoals) noGoals++;
    if (hasGoals) completed++;
    if (!groups[department]) groups[department] = { department: department, employeeCount: 0, noGoalsCount: 0, completedCount: 0, managerMap: {} };
    const group = groups[department];
    group.employeeCount++;
    if (!hasGoals) group.noGoalsCount++;
    if (hasGoals) group.completedCount++;
    const managerNumber = clean_(employee['الرقم الوظيفي للمدير المباشر']);
    const manager = managerNumber ? context.byNumber[managerNumber] : null;
    if (managerNumber && !group.managerMap[managerNumber]) {
      group.managerMap[managerNumber] = { number: managerNumber, name: manager ? clean_(manager['اسم الموظف']) : 'مدير غير موجود', email: manager ? clean_(manager['البريد الإلكتروني']) : '' };
    }
  });
  const departments = Object.keys(groups).sort(function(a, b) { return a.localeCompare(b, 'ar'); }).map(function(key) {
    const group = groups[key];
    const managers = Object.keys(group.managerMap).map(function(number) { return group.managerMap[number]; });
    return { department: group.department, employeeCount: group.employeeCount, noGoalsCount: group.noGoalsCount, completedCount: group.completedCount, pendingCount: group.employeeCount - group.completedCount - group.noGoalsCount, managers: managers, managerName: managers.map(function(item) { return item.name; }).join('، ') || 'غير محدد' };
  });
  const linksState = clean_(context.settings['حالة روابط الأهداف']) || 'مفتوحة';
  return {
    study: { id: clean_(context.study['معرّف الدراسة']), name: clean_(context.study['اسم الدراسة']), cycle: clean_(context.study['اسم دورة الأداء']), startDate: clean_(context.study['بداية الدورة']), endDate: clean_(context.study['نهاية الدورة']) },
    goalLinksOpen: linksState !== 'مغلقة',
    goalLinksStatus: linksState,
    stats: { totalEmployees: trackedEmployees.length, noGoals: noGoals, completed: completed, pending: trackedEmployees.length - noGoals - completed },
    departments: departments
  };
}

// Same as getEvaluationPageData without the Google link.
function getEvaluationPageData(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  var study = findRowObject_(getSheet_(APP_CONFIG.SHEETS.STUDIES), 'معرّف الدراسة', studyId);
  if (!study) throw new Error('الدراسة غير موجودة.');
  var settingsSheet = ensureEvaluationSettingsColumns_();
  var settings = findRowObject_(settingsSheet, 'معرّف الدراسة', studyId) || {};
  var employees = readObjectsForStudy_(getSheet_(APP_CONFIG.SHEETS.EMPLOYEES), studyId).filter(function(row) {
    return row['الحالة'] !== 'متوقف';
  });
  var topManagerNumber = clean_(settings['المسؤول الإداري الأعلى']);
  var trackedEmployees = employees.filter(function(row) {
    return !topManagerNumber || clean_(row['الرقم الوظيفي']) !== topManagerNumber;
  });
  var evaluationRows = readObjectsForStudy_(getSheet_(APP_CONFIG.SHEETS.EVALUATIONS), studyId);
  var departments = buildEvaluationDepartments_(trackedEmployees, evaluationRows);
  var employeesByNumber = {};
  trackedEmployees.forEach(function(employee) { employeesByNumber[clean_(employee['الرقم الوظيفي'])] = employee; });
  var objectionCounts = {};
  readObjectsForStudy_(ensureEvaluationObjectionColumns_(), studyId).forEach(function(row) {
    if (clean_(row['حالة رد الموظف']) !== 'اعتراض' || clean_(row['حالة معالجة الاعتراض']) === 'تم الحل') return;
    var employee = employeesByNumber[clean_(row['الرقم الوظيفي للموظف'])];
    var department = clean_(row['الإدارة']) || (employee ? clean_(employee['الإدارة']) : '') || 'إدارة غير محددة';
    objectionCounts[department] = (objectionCounts[department] || 0) + 1;
  });
  departments.forEach(function(row) { row.openObjections = objectionCounts[row.department] || 0; });
  var status = clean_(settings['حالة دورة التقييم']) || 'غير مفتوحة';
  var resendEmployees = trackedEmployees.map(function(row) {
    return { number: clean_(row['الرقم الوظيفي']), name: clean_(row['اسم الموظف']), department: clean_(row['الإدارة']), jobTitle: clean_(row['المسمى الوظيفي']) };
  }).filter(function(row) { return row.number && row.name; });
  return {
    study: study,
    status: status,
    openedAt: clean_(settings['تاريخ فتح دورة التقييم']),
    closedAt: clean_(settings['تاريخ إغلاق دورة التقييم']),
    departments: departments,
    resendEmployees: resendEmployees,
    stats: {
      total: trackedEmployees.length,
      notStarted: departments.reduce(function(total, row) { return total + row.notStarted; }, 0),
      completed: departments.reduce(function(total, row) { return total + row.completed; }, 0),
      employeeReview: departments.reduce(function(total, row) { return total + row.employeeReview; }, 0)
    }
  };
}

// People a manager sees: direct reports, then reports of those who report to them.
function managerReports(context, managerNumber) {
  const number = clean_(managerNumber);
  return {
    reports: context.employees.filter(row => clean_(row['الرقم الوظيفي للمدير المباشر']) === number),
    secondReports: context.employees.filter(row => {
      const directNumber = clean_(row['الرقم الوظيفي للمدير المباشر']), directManager = context.byNumber[directNumber];
      return directManager && directNumber !== number && clean_(directManager['الرقم الوظيفي للمدير المباشر']) === number;
    })
  };
}

// The employees part of authenticateEvaluationManager: what the evaluating manager sees and fills in.
function evaluationPortalEmployees(studyId, managerNumber) {
  const context = buildGoalsContext_(studyId), settings = evaluationSettingsV2_(studyId), number = clean_(managerNumber), supervisory = {};
  context.employees.forEach(row => { const direct = clean_(row['الرقم الوظيفي للمدير المباشر']); if (direct) supervisory[direct] = true; });
  const build = relation => row => buildDetailedEvaluationEmployeeV2_(studyId, row, relation, number, settings, !!supervisory[clean_(row['الرقم الوظيفي'])]);
  const people = managerReports(context, number);
  return people.reports.map(build('مدير مباشر')).concat(people.secondReports.map(build('مدير ثانٍ')));
}

// The calculation inside sendEvaluationResultToEmployee, without the email or the sheet writes.
// Returns { pending: [names] } while a required manager has not finished, else { finalScore, sections, merged, managers }.
function finalResult(studyId, employeeNumber) {
  var context = buildGoalsContext_(studyId);
  var employee = context.employees.find(function(row) { return clean_(row['الرقم الوظيفي']) === clean_(employeeNumber); });
  if (!employee) throw new Error('الموظف غير موجود في الدراسة.');
  var settings = evaluationSettingsV2_(studyId);
  var directNumber = clean_(employee['الرقم الوظيفي للمدير المباشر']);
  var secondNumber = clean_(employee['الرقم الوظيفي للمدير الثاني']);
  var candidates = [
    { number: directNumber, role: 'مدير مباشر', weight: Number(settings['وزن المدير المباشر']) || 0 },
    { number: secondNumber, role: 'مدير ثانٍ', weight: Number(settings['وزن المدير الثاني']) || 0 }
  ].filter(function(item) { return item.number && item.weight > 0; });
  if (!candidates.length) throw new Error('لا توجد أوزان مديرين مفعلة لهذا الموظف في إعدادات الدراسة.');
  var completed = [];
  var pending = [];
  candidates.forEach(function(candidate) {
    var assignment = evaluationAssignmentV2_(studyId, employeeNumber, candidate.number);
    if (!assignment || clean_(evaluationFieldV2_(assignment, ['حالة التقييم'])) !== 'مكتمل' || clean_(evaluationFieldV2_(assignment, ['التقييم صالح'])) === 'لا') {
      var manager = context.byNumber[String(candidate.number)] || {};
      pending.push(clean_(manager['اسم الموظف']) || candidate.number);
      return;
    }
    var manager = context.byNumber[String(candidate.number)] || {};
    var isSupervisory = context.employees.some(function(row) { return clean_(row['الرقم الوظيفي للمدير المباشر']) === clean_(employeeNumber); });
    var detail = buildDetailedEvaluationEmployeeV2_(studyId, employee, candidate.role, candidate.number, settings, isSupervisory);
    var requiredItems = (detail.goals || []).concat(detail.competencies || []);
    var hasIncompleteItem = !requiredItems.length || requiredItems.some(function(item) {
      var score = evaluationNumberV2_(item.score);
      return score === null || score < 1 || score > 100;
    });
    if (hasIncompleteItem) {
      pending.push((clean_(manager['اسم الموظف']) || candidate.number) + ' (توجد عناصر تقييم غير مكتملة)');
      return;
    }
    completed.push({ number: candidate.number, role: candidate.role, name: clean_(manager['اسم الموظف']) || candidate.number, weight: candidate.weight, detail: detail, rowNumber: assignment.__rowNumber });
  });
  if (pending.length) return { pending: pending };
  var weightTotal = completed.reduce(function(sum, item) { return sum + item.weight; }, 0);
  if (!weightTotal) throw new Error('مجموع أوزان المديرين يساوي صفراً.');
  var allItems = (completed[0].detail.goals || []).concat(completed[0].detail.competencies || []);
  var merged = allItems.map(function(item) {
    var scores = completed.map(function(manager) {
      var managerItems = (manager.detail.goals || []).concat(manager.detail.competencies || []);
      var match = managerItems.find(function(candidate) { return String(candidate.id) === String(item.id); });
      return { manager: manager, score: match && evaluationNumberV2_(match.score) !== null ? Number(match.score) : null, notes: match ? clean_(match.notes) : '' };
    }).filter(function(result) { return result.score !== null; });
    var divisor = scores.reduce(function(sum, result) { return sum + result.manager.weight; }, 0);
    var finalScore = divisor ? scores.reduce(function(sum, result) { return sum + result.score * result.manager.weight; }, 0) / divisor : null;
    return { id: item.id, type: clean_(item.type), title: clean_(item.name || item.title || item.description || item.id), weight: Number(item.weight) || 0, score: finalScore, managerScores: scores };
  });
  function categoryScore(items, weighted) {
    var valid = items.filter(function(item) { return item.score !== null; });
    if (!valid.length) return null;
    var divisor = weighted ? valid.reduce(function(sum, item) { return sum + item.weight; }, 0) : valid.length;
    if (!divisor) return null;
    return valid.reduce(function(sum, item) { return sum + item.score * (weighted ? item.weight : 1); }, 0) / divisor;
  }
  var sections = [
    { key: 'goals', label: 'الأهداف والمهام طويلة الأمد', weight: Number(settings['وزن الأهداف']) || 0, score: categoryScore(merged.filter(function(item) { return item.type === 'هدف'; }), true) },
    { key: 'behavioral', label: 'الجدارات السلوكية', weight: Number(settings['وزن السلوكية']) || 0, score: categoryScore(merged.filter(function(item) { return item.type.indexOf('سلوكية') >= 0; }), false) },
    { key: 'leadership', label: 'الجدارات القيادية', weight: Number(settings['وزن القيادية']) || 0, score: categoryScore(merged.filter(function(item) { return item.type.indexOf('قيادية') >= 0; }), false) },
    { key: 'technical', label: 'الجدارات الفنية', weight: Number(settings['وزن الفنية']) || 0, score: categoryScore(merged.filter(function(item) { return item.type.indexOf('فنية') >= 0; }), false) }
  ];
  var activeSections = sections.filter(function(section) { return section.weight > 0 && section.score !== null; });
  var sectionWeightTotal = activeSections.reduce(function(sum, section) { return sum + section.weight; }, 0);
  if (!sectionWeightTotal) throw new Error('لا توجد أقسام تقييم مكتملة لاحتساب النتيجة النهائية.');
  var calculatedFinalScore = activeSections.reduce(function(sum, section) { return sum + section.score * section.weight; }, 0) / sectionWeightTotal;
  return { finalScore: Math.round(calculatedFinalScore * 100) / 100, sections: sections, merged: merged, managers: completed.map(function(item) { return { number: item.number, role: item.role, name: item.name, weight: item.weight }; }) };
}

// ===== VERBATIM =====

function clean_(value) {
  return String(value === undefined || value === null ? '' : value).trim();
}

function toNumber_(value, fallback) {
  const number = Number(value);
  return isNaN(number) ? fallback : number;
}

function toBoolean_(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'نعم', 'مفعل', 'مفعّل'].indexOf(String(value).toLowerCase()) >= 0;
}

function isValidEmployeeEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeSettingsPayload_(payload) {
  const axes = payload.axes || {};
  const weights = payload.weights || {};
  const method = payload.evaluationMethod || payload['منهجية التقييم'] || 'المدير المباشر فقط';
  return {
    evaluationMethod: method,
    topManagerNumber: clean_(payload.topManagerNumber || payload['المسؤول الإداري الأعلى']),
    axes: {
      objectives: toBoolean_(axes.objectives !== undefined ? axes.objectives : payload['الأهداف مفعلة'], true),
      behavioral: toBoolean_(axes.behavioral !== undefined ? axes.behavioral : payload['الجدارات السلوكية مفعلة'], true),
      leadership: toBoolean_(axes.leadership !== undefined ? axes.leadership : payload['الجدارات القيادية مفعلة'], true),
      technical: toBoolean_(axes.technical !== undefined ? axes.technical : payload['الجدارات الفنية مفعلة'], true)
    },
    weights: {
      objectives: toNumber_(weights.objectives !== undefined ? weights.objectives : payload['وزن الأهداف'], 30),
      behavioral: toNumber_(weights.behavioral !== undefined ? weights.behavioral : payload['وزن السلوكية'], 30),
      leadership: toNumber_(weights.leadership !== undefined ? weights.leadership : payload['وزن القيادية'], 20),
      technical: toNumber_(weights.technical !== undefined ? weights.technical : payload['وزن الفنية'], 20),
      directManager: toNumber_(weights.directManager !== undefined ? weights.directManager : payload['وزن المدير المباشر'], method === 'المدير المباشر + المدير الثاني' ? 70 : 100),
      secondManager: toNumber_(weights.secondManager !== undefined ? weights.secondManager : payload['وزن المدير الثاني'], method === 'المدير المباشر + المدير الثاني' ? 30 : 0)
    }
  };
}

function validateSettings_(settings) {
  const axes = settings.axes;
  const weights = settings.weights;
  const activeTotal = (axes.objectives ? weights.objectives : 0) +
    (axes.behavioral ? weights.behavioral : 0) +
    (axes.leadership ? weights.leadership : 0) +
    (axes.technical ? weights.technical : 0);
  if (Math.abs(activeTotal - 100) > 0.001) {
    throw new Error('يجب أن يساوي مجموع أوزان المحاور المفعّلة 100%.');
  }
  if (settings.evaluationMethod === 'المدير المباشر فقط') {
    if (weights.directManager !== 100 || weights.secondManager !== 0) {
      throw new Error('عند اختيار المدير المباشر فقط يجب أن تكون الأوزان 100% و0%.');
    }
  } else if (Math.abs(weights.directManager + weights.secondManager - 100) > 0.001) {
    throw new Error('يجب أن يساوي مجموع أوزان المقيّمين 100%.');
  }
  Object.keys(weights).forEach(function(key) {
    if (weights[key] < 0 || weights[key] > 100) throw new Error('الأوزان يجب أن تكون بين 0 و100.');
  });
}

function normalizeCompetencyList_(items) {
  return (Array.isArray(items) ? items : []).map(function(item) {
    item = item || {};
    return {
      id: clean_(item.id || item['معرّف الجدارة']),
      name: clean_(item.name || item['اسم الجدارة']),
      description: clean_(item.description || item['وصف الجدارة']),
      selected: toBoolean_(item.selected, false),
      family: clean_(item.family || item['العائلة الوظيفية'])
    };
  }).filter(function(item) { return item.name; });
}

function buildEmployeePageData_(study, rows, technicalActive, topManagerNumber) {
  const byNumber = {};
  const counts = {};
  rows.forEach(function(row) {
    const number = clean_(row['الرقم الوظيفي']);
    if (number) { byNumber[number] = row; counts[number] = (counts[number] || 0) + 1; }
  });
  const employees = rows.map(function(row) {
    const employeeNumber = clean_(row['الرقم الوظيفي']);
    const directNumber = clean_(row['الرقم الوظيفي للمدير المباشر']);
    const isTopManager = Boolean(topManagerNumber && employeeNumber === topManagerNumber);
    const direct = directNumber ? (byNumber[directNumber] || null) : null;
    const secondNumber = direct ? clean_(direct['الرقم الوظيفي للمدير المباشر']) : '';
    const second = secondNumber ? (byNumber[secondNumber] || null) : null;
    const incompleteFields = [];
    ['الرقم الوظيفي', 'اسم الموظف', 'البريد الإلكتروني', 'المسمى الوظيفي', 'الإدارة'].forEach(function(field) {
      if (!clean_(row[field])) incompleteFields.push(field);
    });
    if (technicalActive && !clean_(row['العائلة الوظيفية'])) incompleteFields.push('العائلة الوظيفية');
    if (!directNumber && !isTopManager) incompleteFields.push('الرقم الوظيفي للمدير المباشر');
    const correctionIssues = [];
    if (employeeNumber && counts[employeeNumber] > 1) correctionIssues.push('الرقم الوظيفي مكرر');
    if (directNumber && directNumber === employeeNumber) correctionIssues.push('الموظف لا يمكن أن يكون مديراً لنفسه');
    if (directNumber && !direct) correctionIssues.push('المدير المباشر غير موجود في قائمة الموظفين');
    if (clean_(row['البريد الإلكتروني']) && !isValidEmployeeEmail_(clean_(row['البريد الإلكتروني']))) correctionIssues.push('البريد الإلكتروني غير صحيح');
    return {
      employeeNumber: employeeNumber,
      name: clean_(row['اسم الموظف']),
      email: clean_(row['البريد الإلكتروني']),
      jobTitle: clean_(row['المسمى الوظيفي']),
      department: clean_(row['الإدارة']),
      family: clean_(row['العائلة الوظيفية']),
      directManagerNumber: directNumber,
      directManagerName: direct ? clean_(direct['اسم الموظف']) : (isTopManager ? 'المسؤول الإداري الأعلى' : ''),
      secondManagerNumber: secondNumber,
      secondManagerName: second ? clean_(second['اسم الموظف']) : '',
      isTopManager: isTopManager,
      needsCompletion: incompleteFields.length > 0,
      needsCorrection: correctionIssues.length > 0,
      incompleteFields: incompleteFields,
      correctionIssues: correctionIssues
    };
  });
  return {
    study: study,
    topManagerNumber: topManagerNumber,
    technicalActive: technicalActive,
    templateHeaders: buildEmployeeTemplateHeaders_(technicalActive),
    employees: employees,
    stats: {
      total: employees.length,
      correction: employees.filter(function(row) { return row.needsCorrection; }).length,
      incomplete: employees.filter(function(row) { return row.needsCompletion; }).length
    }
  };
}

function buildEmployeeTemplateHeaders_(technicalActive) {
  const headers = ['الرقم الوظيفي', 'اسم الموظف', 'البريد الإلكتروني', 'المسمى الوظيفي', 'الإدارة'];
  if (technicalActive) headers.push('العائلة الوظيفية');
  headers.push('الرقم الوظيفي للمدير المباشر');
  return headers;
}

function getCompetencyPageData(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  const study = findRowObject_(getSheet_(APP_CONFIG.SHEETS.STUDIES), 'معرّف الدراسة', studyId);
  if (!study) throw new Error('الدراسة غير موجودة.');
  const settings = findRowObject_(getSheet_(APP_CONFIG.SHEETS.SETTINGS), 'معرّف الدراسة', studyId) || {};
  const rows = readObjects_(getSheet_(APP_CONFIG.SHEETS.COMPETENCIES));
  const behavioralType = 'سلوكية';
  const leadershipType = 'قيادية';
  const technicalType = 'فنية';
  const selectedRows = rows.filter(function(row) { return String(row['معرّف الدراسة'] || '') === String(studyId); });
  const selectedIds = {};
  selectedRows.forEach(function(row) {
    if (toBoolean_(row['فعال'], true)) selectedIds[clean_(row['معرّف الجدارة'])] = true;
  });
  const proposalItems = function(type, sheetName) {
    return readObjects_(getSheet_(sheetName)).filter(function(row) { return clean_(row['اسم الجدارة']); })
      .sort(function(a, b) { return toNumber_(a['الترتيب'], 0) - toNumber_(b['الترتيب'], 0); })
      .map(function(row) {
        const id = clean_(row['معرّف الجدارة']);
        return { id: id, name: clean_(row['اسم الجدارة']), description: clean_(row['وصف الجدارة']), selected: !!selectedIds[id] };
      });
  };
  const employeeRows = readObjects_(getSheet_(APP_CONFIG.SHEETS.EMPLOYEES)).filter(function(row) {
    return String(row['معرّف الدراسة'] || '') === String(studyId);
  });
  const familyNames = [];
  employeeRows.forEach(function(row) {
    const family = clean_(row['العائلة الوظيفية']);
    if (family && familyNames.indexOf(family) < 0) familyNames.push(family);
  });
  familyNames.sort(function(a, b) { return a.localeCompare(b, 'ar'); });
  const technicalRows = selectedRows.filter(function(row) { return clean_(row['نوع الجدارة']) === technicalType && toBoolean_(row['فعال'], true); });
  const technicalFamilies = familyNames.map(function(family) {
    return {
      family: family,
      competencies: technicalRows.filter(function(row) { return clean_(row['العائلة الوظيفية']) === family; })
        .sort(function(a, b) { return toNumber_(a['الترتيب'], 0) - toNumber_(b['الترتيب'], 0); })
        .map(function(row) { return { id: clean_(row['معرّف الجدارة']), name: clean_(row['اسم الجدارة']), description: clean_(row['وصف الجدارة']) }; })
    };
  });
  return {
    study: { id: studyId, name: clean_(study['اسم الدراسة']), cycle: clean_(study['اسم دورة الأداء']) },
    active: {
      behavioral: toBoolean_(settings['الجدارات السلوكية مفعلة'], false),
      leadership: toBoolean_(settings['الجدارات القيادية مفعلة'], false),
      technical: toBoolean_(settings['الجدارات الفنية مفعلة'], false)
    },
    behavioral: proposalItems(behavioralType, APP_CONFIG.SHEETS.BEHAVIORAL_PROPOSALS),
    leadership: proposalItems(leadershipType, APP_CONFIG.SHEETS.LEADERSHIP_PROPOSALS),
    technicalFamilies: technicalFamilies,
    stats: {
      behavioral: selectedRows.filter(function(row) { return clean_(row['نوع الجدارة']) === behavioralType && toBoolean_(row['فعال'], true); }).length,
      leadership: selectedRows.filter(function(row) { return clean_(row['نوع الجدارة']) === leadershipType && toBoolean_(row['فعال'], true); }).length,
      technical: technicalRows.length
    },
    progress: { competencies: selectedRows.some(function(row) { return toBoolean_(row['فعال'], true); }) || technicalRows.length > 0 }
  };
}

function getGoalItemsForEmployee_(context, employeeNumber) {
  return (context.goalsByEmployee[employeeNumber] || []).map(function(row) {
    return {
      id: clean_(row['معرّف الهدف']),
      type: clean_(row['نوع البند']) || 'هدف',
      title: clean_(row['اسم الهدف أو المهمة']) || clean_(row['وصف الهدف']),
      description: clean_(row['وصف الهدف أو المهمة']) || clean_(row['وصف الهدف']),
      result: clean_(row['النتيجة أو المخرج المتوقع']) || clean_(row['مؤشر القياس']),
      weight: toNumber_(row['الوزن'] !== undefined ? row['الوزن'] : row['وزن الهدف'], 0),
      status: clean_(row['حالة الهدف']) || 'مسودة',
      notes: clean_(row['ملاحظات'])
    };
  });
}

function buildGoalPortalEmployee_(context, row, relation) { const number = clean_(row['الرقم الوظيفي']); const goals = getGoalItemsForEmployee_(context, number); const weightTotal = goals.reduce(function(total, item) { return total + item.weight; }, 0); return { number: number, name: clean_(row['اسم الموظف']), email: clean_(row['البريد الإلكتروني']), jobTitle: clean_(row['المسمى الوظيفي']), department: clean_(row['الإدارة']), relation: relation || 'مدير مباشر', goals: goals, goalCount: goals.length, weightTotal: weightTotal, approved: goals.length > 0 && Math.abs(weightTotal - 100) < 0.01 && goals.every(function(item) { return item.status === 'معتمد من المدير'; }) }; }

function getPendingGoalEmployees_(context) {
  const topManagerNumber = clean_(context.settings['المسؤول الإداري الأعلى']);
  return context.employees.filter(function(employee) {
    return (!topManagerNumber || clean_(employee['الرقم الوظيفي']) !== topManagerNumber) && !(context.goalsByEmployee[clean_(employee['الرقم الوظيفي'])] || []).length;
  }).map(function(employee) {
    const managerNumber = clean_(employee['الرقم الوظيفي للمدير المباشر']);
    const manager = managerNumber ? context.byNumber[managerNumber] : null;
    return {
      number: clean_(employee['الرقم الوظيفي']),
      name: clean_(employee['اسم الموظف']),
      department: clean_(employee['الإدارة']) || 'إدارة غير محددة',
      managerName: manager ? clean_(manager['اسم الموظف']) : '',
      managerNumber: managerNumber
    };
  });
}

function isGoalsComplete_(studyId) {
  try {
    const context = buildGoalsContext_(studyId);
    return context.employees.length > 0 && context.employees.every(function(employee) {
      const goals = context.goalsByEmployee[clean_(employee['الرقم الوظيفي'])] || [];
      const total = goals.reduce(function(sum, row) { return sum + toNumber_(row['الوزن'] !== undefined ? row['الوزن'] : row['وزن الهدف'], 0); }, 0);
      return goals.length > 0 && Math.abs(total - 100) < 0.01 && goals.every(function(row) { return clean_(row['حالة الهدف']) === 'معتمد من المدير'; });
    });
  } catch (error) { return false; }
}

function buildEvaluationDepartments_(employees, evaluationRows) {
  const evaluationsByEmployee = {};
  evaluationRows.forEach(function(row) {
    const number = clean_(row['الرقم الوظيفي للموظف']);
    if (!number) return;
    if (!evaluationsByEmployee[number]) evaluationsByEmployee[number] = [];
    evaluationsByEmployee[number].push(row);
  });
  const groups = {};
  employees.forEach(function(employee) {
    const department = clean_(employee['الإدارة']) || 'إدارة غير محددة';
    if (!groups[department]) groups[department] = {
      department: department,
      managerName: clean_(employee['اسم المدير المباشر']) || 'غير محدد',
      employeeCount: 0,
      notStarted: 0,
      completed: 0,
      employeeReview: 0
    };
    const group = groups[department];
    group.employeeCount++;
    const employeeEvaluations = evaluationsByEmployee[clean_(employee['الرقم الوظيفي'])] || [];
    const statuses = employeeEvaluations.map(function(row) { return clean_(row['حالة التقييم']); });
    const reviewPending = statuses.some(function(status) { return status === 'بانتظار مراجعة الموظف'; });
    const complete = statuses.some(function(status) { return ['مكتمل', 'معتمد من المدير', 'تم الإرسال'].indexOf(status) >= 0; });
    if (reviewPending) group.employeeReview++;
    else if (complete) group.completed++;
    else group.notStarted++;
  });
  return Object.keys(groups).sort().map(function(key) { return groups[key]; });
}

function evaluationFieldV2_(row, names) {
  for (var i = 0; i < names.length; i++) {
    if (Object.prototype.hasOwnProperty.call(row, names[i])) return row[names[i]];
  }
  return '';
}

function evaluationNumberV2_(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  var number = Number(value);
  return isNaN(number) ? null : number;
}

function evaluationSettingsV2_(studyId) {
  return findRowObject_(ensureEvaluationSettingsColumns_(), 'معرّف الدراسة', studyId) || {};
}

function evaluationGoalsV2_(studyId, employeeNumber) {
  var data = evaluationRowsV2_(evaluationSheetV2_(['أهداف الموظفين']));
  return data.rows.filter(function(row) {
    return String(evaluationFieldV2_(row, ['معرّف الدراسة'])) === String(studyId) && String(evaluationFieldV2_(row, ['الرقم الوظيفي للموظف'])) === String(employeeNumber);
  }).map(function(row) {
    return {
      id: clean_(evaluationFieldV2_(row, ['معرّف الهدف', 'معرّف البند'])),
      type: 'هدف',
      title: clean_(evaluationFieldV2_(row, ['اسم الهدف أو المهمة', 'اسم الهدف', 'وصف الهدف'])),
      description: clean_(evaluationFieldV2_(row, ['وصف الهدف'])),
      result: clean_(evaluationFieldV2_(row, ['مؤشر القياس', 'القيمة المستهدفة', 'طريقة قياس الإنجاز'])),
      weight: evaluationNumberV2_(evaluationFieldV2_(row, evaluationFieldV2_(row, ['وزن الهدف']) === '' ? ['الوزن'] : ['وزن الهدف'])) || 0,
      status: clean_(evaluationFieldV2_(row, ['حالة الهدف']))
    };
  }).filter(function(item) { return item.id || item.title; });
}

function evaluationCompetenciesV2_(studyId, employeeRow) {
  var data = evaluationRowsV2_(evaluationSheetV2_(['الجدارات']));
  var family = clean_(employeeRow['العائلة الوظيفية']);
  return data.rows.filter(function(row) {
    if (String(evaluationFieldV2_(row, ['معرّف الدراسة'])) !== String(studyId)) return false;
    var type = clean_(evaluationFieldV2_(row, ['نوع الجدارة', 'نوع البند']));
    if (type.indexOf('فنية') >= 0 && family) {
      var rowFamily = clean_(evaluationFieldV2_(row, ['العائلة الوظيفية', 'العائلة']));
      if (rowFamily && rowFamily !== family) return false;
    }
    return true;
  }).map(function(row) {
    return {
      id: clean_(evaluationFieldV2_(row, ['معرّف الجدارة', 'معرّف البند'])),
      type: clean_(evaluationFieldV2_(row, ['نوع الجدارة', 'نوع البند'])),
      title: clean_(evaluationFieldV2_(row, ['اسم الجدارة'])),
      description: clean_(evaluationFieldV2_(row, ['وصف الجدارة']))
    };
  }).filter(function(item) { return item.id || item.title; });
}

function evaluationScoreValueV2_(row) {
  return evaluationNumberV2_(evaluationFieldV2_(row, ['الدرجة']));
}

function evaluationScoresV2_(bundleId) {
  if (!bundleId) return {};
  var data = evaluationRowsV2_(evaluationSheetV2_(['درجات التقييم']));
  var scores = {};
  data.rows.forEach(function(row) {
    if (String(evaluationFieldV2_(row, ['معرّف حزمة التقييم'])) !== String(bundleId)) return;
    var id = clean_(evaluationFieldV2_(row, ['معرّف البند']));
    if (!id) return;
    scores[id] = {
      score: evaluationScoreValueV2_(row),
      notes: clean_(evaluationFieldV2_(row, ['ملاحظة البند', 'ملاحظات']))
    };
  });
  return scores;
}

function evaluationAssignmentV2_(studyId, employeeNumber, evaluatorNumber) {
  var data = evaluationRowsV2_(evaluationSheetV2_(['التقييمات']));
  var matches = data.rows.filter(function(row) {
    return String(evaluationFieldV2_(row, ['معرّف الدراسة'])) === String(studyId) &&
      String(evaluationFieldV2_(row, ['الرقم الوظيفي للموظف'])) === String(employeeNumber) &&
      String(evaluationFieldV2_(row, ['الرقم الوظيفي للمقيم', 'الرقم الوظيفي للمدير', 'الرقم الوظيفي للمقيّم'])) === String(evaluatorNumber);
  });
  if (!matches.length) return null;
  var scoreData = evaluationRowsV2_(evaluationSheetV2_(['درجات التقييم']));
  var scoreCounts = {};
  scoreData.rows.forEach(function(row) {
    if (String(evaluationFieldV2_(row, ['معرّف الدراسة'])) !== String(studyId)) return;
    var bundle = clean_(evaluationFieldV2_(row, ['معرّف حزمة التقييم']));
    if (!bundle || evaluationScoreValueV2_(row) === null) return;
    scoreCounts[bundle] = (scoreCounts[bundle] || 0) + 1;
  });
  matches.sort(function(a, b) {
    var aCount = scoreCounts[clean_(evaluationFieldV2_(a, ['معرّف حزمة التقييم']))] || 0;
    var bCount = scoreCounts[clean_(evaluationFieldV2_(b, ['معرّف حزمة التقييم']))] || 0;
    if (aCount !== bCount) return aCount - bCount;
    return Number(a.__rowNumber || 0) - Number(b.__rowNumber || 0);
  });
  return matches[matches.length - 1];
}

function evaluationResultV2_(studyId, employee, items) {
  var settings = evaluationSettingsV2_(studyId);
  var groups = {
    goals: (items || []).filter(function(item) { return item.type === 'هدف'; }),
    behavioral: (items || []).filter(function(item) { return item.type.indexOf('سلوكية') >= 0; }),
    leadership: (items || []).filter(function(item) { return item.type.indexOf('قيادية') >= 0; }),
    technical: (items || []).filter(function(item) { return item.type.indexOf('فنية') >= 0; })
  };
  function average(list, weighted) {
    var valid = list.filter(function(item) { return evaluationNumberV2_(item.score) !== null; });
    if (!valid.length) return null;
    var total = 0;
    var divisor = 0;
    valid.forEach(function(item) {
      var weight = weighted ? (Number(item.weight) || 0) : 1;
      total += Number(item.score) * weight;
      divisor += weight;
    });
    return divisor ? total / divisor : null;
  }
  var weights = {
    goals: Number(evaluationFieldV2_(settings, ['وزن الأهداف'])) || 0,
    behavioral: Number(evaluationFieldV2_(settings, ['وزن السلوكية'])) || 0,
    leadership: Number(evaluationFieldV2_(settings, ['وزن القيادية'])) || 0,
    technical: Number(evaluationFieldV2_(settings, ['وزن الفنية'])) || 0
  };
  var sections = {
    goals: average(groups.goals, true),
    behavioral: average(groups.behavioral, false),
    leadership: average(groups.leadership, false),
    technical: average(groups.technical, false)
  };
  var weightedTotal = 0;
  var activeWeight = 0;
  Object.keys(sections).forEach(function(key) {
    if (sections[key] !== null && weights[key] > 0) {
      weightedTotal += sections[key] * weights[key];
      activeWeight += weights[key];
    }
  });
  var finalScore = activeWeight ? weightedTotal / activeWeight : null;
  return { score: finalScore === null ? null : Math.round(finalScore * 100) / 100, sections: sections, weights: weights };
}

function buildDetailedEvaluationEmployeeV2_(studyId, employeeRow, relation, evaluatorNumber, settings, isSupervisory) {
  var assignment = evaluationAssignmentV2_(studyId, employeeRow['الرقم الوظيفي'], evaluatorNumber);
  var scores = evaluationScoresV2_(assignment ? clean_(evaluationFieldV2_(assignment, ['معرّف حزمة التقييم'])) : '');
  var goals = evaluationGoalsV2_(studyId, employeeRow['الرقم الوظيفي']).map(function(item) {
    var saved = scores[item.id] || {};
    item.score = saved.score;
    item.notes = saved.notes || '';
    return item;
  });
  var competencies = evaluationCompetenciesV2_(studyId, employeeRow).map(function(item) {
    var saved = scores[item.id] || {};
    item.score = saved.score;
    item.notes = saved.notes || '';
    return item;
  });
  if (!isSupervisory) competencies = competencies.filter(function(item) { return String(item.type || '').indexOf('قيادية') < 0; });
  return {
    number: clean_(employeeRow['الرقم الوظيفي']),
    name: clean_(employeeRow['اسم الموظف']),
    email: clean_(employeeRow['البريد الإلكتروني']),
    jobTitle: clean_(employeeRow['المسمى الوظيفي']),
    department: clean_(employeeRow['الإدارة']),
    family: clean_(employeeRow['العائلة الوظيفية']),
    relation: relation,
    isSupervisory: !!isSupervisory,
    bundleId: assignment ? clean_(evaluationFieldV2_(assignment, ['معرّف حزمة التقييم'])) : '',
    status: assignment ? clean_(evaluationFieldV2_(assignment, ['حالة التقييم'])) || 'لم يبدأ التقييم' : 'لم يبدأ التقييم',
    score: assignment ? evaluationNumberV2_(evaluationFieldV2_(assignment, ['النتيجة'])) : null,
    notes: assignment ? clean_(evaluationFieldV2_(assignment, ['ملاحظات المقيم', 'ملاحظات المقيّم'])) : '',
    goals: goals,
    competencies: competencies
  };
}

function getEvaluationFinalResults(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  return evaluationRowsV2_(ensureEvaluationFinalResultsV2_()).rows.filter(function(row) {
    return String(evaluationFieldV2_(row, ['معرّف الدراسة'])) === String(studyId);
  });
}

function getEvaluationObjectionsData(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  var study = findRowObject_(getSheet_(APP_CONFIG.SHEETS.STUDIES), 'معرّف الدراسة', studyId);
  if (!study) throw new Error('الدراسة غير موجودة.');
  var employees = readObjectsForStudy_(getSheet_(APP_CONFIG.SHEETS.EMPLOYEES), studyId);
  var employeesByNumber = {};
  employees.forEach(function(employee) { employeesByNumber[clean_(employee['الرقم الوظيفي'])] = employee; });
  var objections = readObjectsForStudy_(ensureEvaluationObjectionColumns_(), studyId).filter(function(row) {
    return clean_(row['حالة رد الموظف']) === 'اعتراض';
  }).map(function(row) {
    var employeeNumber = clean_(row['الرقم الوظيفي للموظف']);
    var employee = employeesByNumber[employeeNumber] || {};
    return {
      employeeNumber: employeeNumber,
      employeeName: clean_(row['اسم الموظف']) || clean_(employee['اسم الموظف']),
      department: clean_(row['الإدارة']) || clean_(employee['الإدارة']) || 'إدارة غير محددة',
      respondedAt: serializeValue_(row['وقت الرد']) || '',
      reason: clean_(row['سبب الاعتراض']),
      status: clean_(row['حالة معالجة الاعتراض']) || 'مفتوح',
      internalNote: clean_(row['شرح المعالجة الداخلي']),
      employeeMessage: clean_(row['الرسالة المرسلة للموظف']),
      emailStatus: clean_(row['حالة إرسال النتيجة']),
      emailSentAt: serializeValue_(row['تاريخ إرسال النتيجة']) || '',
      updatedAt: serializeValue_(row['تاريخ آخر تحديث للمعالجة']) || ''
    };
  }).sort(function(a, b) {
    return String(b.respondedAt).localeCompare(String(a.respondedAt));
  });
  var departments = Array.from(new Set(employees.map(function(row) { return clean_(row['الإدارة']); }).filter(Boolean))).sort();
  return { studyName: clean_(study['اسم الدراسة']), objections: objections, departments: departments };
}

function getEvaluationReportsData(studyId) {
  if (!studyId) throw new Error('معرّف الدراسة مطلوب.');
  var context = buildGoalsContext_(studyId);
  var settings = evaluationSettingsV2_(studyId);
  var topManager = clean_(settings['المسؤول الإداري الأعلى']);
  var employees = (context.employees || []).filter(function(employee) {
    return clean_(employee['الحالة']) !== 'متوقف' && (!topManager || clean_(employee['الرقم الوظيفي']) !== topManager);
  });
  var finalRows = getEvaluationFinalResults(studyId) || [];
  var finalByNumber = {};
  finalRows.forEach(function(row) { finalByNumber[clean_(evaluationFieldV2_(row, ['الرقم الوظيفي للموظف']))] = row; });
  var followSheet = getSheet_('متابعة التقييم');
  var followRows = followSheet ? readObjectsForStudy_(followSheet, studyId) : [];
  var followByNumber = {};
  followRows.forEach(function(row) {
    var number = clean_(evaluationFieldV2_(row, ['الرقم الوظيفي للموظف']));
    if (number) followByNumber[number] = row;
  });
  var hasSupervisors = employees.some(function(employee) {
    var number = clean_(employee['الرقم الوظيفي']);
    return employees.some(function(candidate) { return clean_(candidate['الرقم الوظيفي للمدير المباشر']) === number; });
  });
  var rows = employees.map(function(employee) {
    var number = clean_(employee['الرقم الوظيفي']);
    var saved = finalByNumber[number] || null;
    var follow = followByNumber[number] || {};
    var response = clean_(evaluationFieldV2_(follow, ['حالة رد الموظف', 'حالة الموظف']));
    var objectionStatus = response === 'اعتراض' ? (clean_(evaluationFieldV2_(follow, ['حالة معالجة الاعتراض'])) || 'مفتوح') : 'لا يوجد';
    var complete = saved && clean_(evaluationFieldV2_(saved, ['حالة اكتمال التقييم'])) === 'مكتمل';
    function savedScore(header) { return saved ? evaluationNumberV2_(evaluationFieldV2_(saved, [header])) : null; }
    var isSupervisory = employees.some(function(candidate) { return clean_(candidate['الرقم الوظيفي للمدير المباشر']) === number; });
    var finalValue = savedScore('النتيجة النهائية');
    return {
      number: number,
      name: clean_(employee['اسم الموظف']) || number,
      department: clean_(employee['الإدارة']) || 'إدارة غير محددة',
      completion: complete ? 'مكتمل' : 'غير مكتمل',
      goalsScore: savedScore('نتيجة الأهداف'),
      behavioralScore: savedScore('نتيجة السلوكية'),
      leadershipScore: isSupervisory ? savedScore('نتيجة القيادية') : null,
      technicalScore: savedScore('نتيجة الفنية'),
      finalScore: finalValue,
      response: response || 'لم يرد',
      objectionStatus: objectionStatus,
      isSupervisory: isSupervisory
    };
  });
  var completedRows = rows.filter(function(row) { return row.completion === 'مكتمل' && row.finalScore !== null; });
  var departmentMap = {};
  completedRows.forEach(function(row) {
    var item = departmentMap[row.department] || (departmentMap[row.department] = {sum:0,count:0});
    item.sum += Number(row.finalScore); item.count++;
  });
  var departmentChart = Object.keys(departmentMap).map(function(name) {
    var avg = departmentMap[name].sum / departmentMap[name].count;
    return {label:name,value:avg,display:avg.toFixed(1) + '%'};
  }).sort(function(a,b) { return b.value-a.value; });
  var scoreBands = [
    {label:'أقل من 60',min:0,max:60,value:0}, {label:'60 إلى 69',min:60,max:70,value:0},
    {label:'70 إلى 79',min:70,max:80,value:0}, {label:'80 إلى 89',min:80,max:90,value:0}, {label:'90 فأعلى',min:90,max:101,value:0}
  ];
  completedRows.forEach(function(row) {
    var score = Number(row.finalScore);
    for (var i=0;i<scoreBands.length;i++) if (score >= scoreBands[i].min && score < scoreBands[i].max) { scoreBands[i].value++; break; }
  });
  var objectionRows = rows.filter(function(row) { return row.response === 'اعتراض'; });
  var objectionChart = [
    {label:'مفتوحة',value:objectionRows.filter(function(row){return row.objectionStatus==='مفتوح';}).length},
    {label:'قيد المعالجة',value:objectionRows.filter(function(row){return row.objectionStatus==='قيد المعالجة';}).length},
    {label:'تم الحل',value:objectionRows.filter(function(row){return row.objectionStatus==='تم الحل';}).length}
  ];
  return {
    studyName: clean_(context.study && context.study['اسم الدراسة']),
    rows: rows,
    departments: Array.from(new Set(rows.map(function(row){return row.department;}).filter(Boolean))).sort(),
    hasSupervisors: hasSupervisors,
    stats: {
      total: employees.length,
      completed: rows.filter(function(row){return row.completion==='مكتمل';}).length,
      incomplete: rows.filter(function(row){return row.completion!=='مكتمل';}).length,
      openObjections: objectionRows.filter(function(row){return row.objectionStatus==='مفتوح'||row.objectionStatus==='قيد المعالجة';}).length
    },
    charts: {departments:departmentChart, scores:scoreBands.map(function(row){return {label:row.label,value:row.value,display:row.value};}), objections:objectionChart}
  };
}

function getEvaluationReportEmployeeDetails(studyId, employeeNumber) {
  if (!studyId || !employeeNumber) throw new Error('بيانات الدراسة والموظف مطلوبة.');
  var context = buildGoalsContext_(studyId);
  var employee = (context.employees || []).find(function(row){return clean_(row['الرقم الوظيفي'])===clean_(employeeNumber);});
  if (!employee) throw new Error('الموظف غير موجود في الدراسة.');
  var settings = evaluationSettingsV2_(studyId);
  var isSupervisory = (context.employees || []).some(function(row){return clean_(row['الرقم الوظيفي للمدير المباشر'])===clean_(employeeNumber);});
  var managers = [
    {number:clean_(employee['الرقم الوظيفي للمدير المباشر']),role:'المدير المباشر',weight:Number(settings['وزن المدير المباشر'])||0},
    {number:clean_(employee['الرقم الوظيفي للمدير الثاني']),role:'المدير الثاني',weight:Number(settings['وزن المدير الثاني'])||0}
  ].filter(function(item){return item.number&&item.weight>0;});
  var evaluators = [], itemMap = {};
  managers.forEach(function(manager){
    var assignment = evaluationAssignmentV2_(studyId, employeeNumber, manager.number);
    var isValid = !assignment || clean_(evaluationFieldV2_(assignment,['التقييم صالح'])) !== 'لا';
    var detail = buildDetailedEvaluationEmployeeV2_(studyId, employee, manager.role, manager.number, settings, isSupervisory);
    evaluators.push({number:manager.number,role:manager.role,weight:manager.weight});
    (detail.goals||[]).concat(detail.competencies||[]).forEach(function(item){
      var id=String(item.id||item.name||item.title||'');
      if(!id)return;
      var target=itemMap[id]||(itemMap[id]={id:id,type:clean_(item.type),title:clean_(item.name||item.title||item.description||id),scores:{},notes:[]});
      var score=evaluationNumberV2_(item.score);
      if(isValid&&score!==null)target.scores[manager.number]=score;
      if(isValid&&clean_(item.notes))target.notes.push(manager.role+': '+clean_(item.notes));
    });
  });
  return {evaluators:evaluators,items:Object.keys(itemMap).map(function(id){return itemMap[id];})};
}

// ===== END =====

return { buildGoalsContext_, managerReports, getEmployeePageData, getGoalsPageData, getEvaluationPageData, evaluationPortalEmployees, finalResult,
  isValidEmployeeEmail_, normalizeSettingsPayload_, validateSettings_, normalizeCompetencyList_, getCompetencyPageData, getGoalItemsForEmployee_, buildGoalPortalEmployee_, getPendingGoalEmployees_, isGoalsComplete_, buildEvaluationDepartments_, evaluationSettingsV2_, evaluationGoalsV2_, evaluationCompetenciesV2_, evaluationScoresV2_, evaluationAssignmentV2_, evaluationResultV2_, buildDetailedEvaluationEmployeeV2_, getEvaluationFinalResults, getEvaluationObjectionsData, getEvaluationReportsData, getEvaluationReportEmployeeDetails };
};
});
