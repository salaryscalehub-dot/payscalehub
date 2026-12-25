// Positioning, market averages, and employee save preparation.
// Moved unchanged from tools/salary-scale (الرمز.js). Behaviours M1-M10 in docs/supabase-plan.md section 7 are kept on purpose.
// Functions marked VERBATIM must stay identical to the original: platform/tests/salary-scale/core.test.cjs compares their source.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SSCore = root.SSCore || {}).server = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// Column order of the "Database" sheet; rows read from Supabase are turned into the same 2D array.
const HEADERS = ['Employee ID', 'Employee Name', 'Job Title', 'Job Family', 'Nationality', 'Grade', 'Current Salary',
  'P10', 'P25', 'P50', 'P75', 'P90', 'Current Positioning'];

// ===== ADAPTED: the sheet read is replaced by the "values" argument (row 0 = headers) =====

function getBenchmarkData(values) {
  const headers = values[0];

  const data = [];

  for (let i = 1; i < values.length; i++) {

    const row = values[i];
    const obj = {};

    for (let j = 0; j < headers.length; j++) {

  obj[String(headers[j]).trim()] = row[j];

}

obj['Current Positioning'] = calculateCurrentPositioning(obj);

data.push(obj);
  }

  return {
    data: data
  };
}

function getSalaryScaleData(benchmarkResult) {

  let data = [];

  if (Array.isArray(benchmarkResult)) {
    data = benchmarkResult;
  } else if (benchmarkResult && Array.isArray(benchmarkResult.data)) {
    data = benchmarkResult.data;
  } else if (benchmarkResult && Array.isArray(benchmarkResult.rows)) {
    data = benchmarkResult.rows;
  } else if (benchmarkResult && Array.isArray(benchmarkResult.employees)) {
    data = benchmarkResult.employees;
  } else if (benchmarkResult && typeof benchmarkResult === 'object') {
    data = Object.values(benchmarkResult).filter(function(item) {
      return item && typeof item === 'object' && item['Grade'];
    });
  }

  const groups = {};

  data.forEach(function(row) {

    const nationality = cleanText(row['Nationality']);
    const family = cleanText(row['Job Family']);
    const gradeNumber = cleanGrade(row['Grade']);

    if (!nationality || !family || !gradeNumber) return;

    const key = nationality + '||' + family + '||' + gradeNumber;

    if (!groups[key]) {
      groups[key] = {
        nationality: nationality,
        family: family,
        grade: 'G' + gradeNumber,
        gradeNumber: gradeNumber,
        count: 0,
        totals: {
          P10: 0,
          P25: 0,
          P50: 0,
          P75: 0,
          P90: 0
        }
      };
    }

    groups[key].count++;

    ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(function(p) {
      groups[key].totals[p] += cleanNumber(row[p]);
    });

  });

  const result = {
    Saudi: [],
    Arab: [],
    Eastern: [],
    Western: []
  };

  Object.keys(groups).forEach(function(key) {

    const item = groups[key];

    if (!result[item.nationality]) return;

    result[item.nationality].push({
      grade: item.grade,
      gradeNumber: item.gradeNumber,
      family: item.family,
      market: {
        P10: item.totals.P10 / item.count,
        P25: item.totals.P25 / item.count,
        P50: item.totals.P50 / item.count,
        P75: item.totals.P75 / item.count,
        P90: item.totals.P90 / item.count
      }
    });

  });

  Object.keys(result).forEach(function(nationality) {
    result[nationality].sort(function(a, b) {
      return b.gradeNumber - a.gradeNumber;
    });
  });

  return result;
}

function getEmployeeEditorData(values) {
  if (!values.length) {
    return {
      rows: [],
      jobFamilies: [],
      grades: []
    };
  }

  const headers = values[0];
  const dataRows = values.slice(1);

  const indexes = getDatabaseColumnIndexes_(headers);

  const rows = dataRows
    .filter(function(row) {
      return String(row[indexes.employeeId] || '').trim() !== '';
    })
    .map(function(row) {
      return {
        _clientKey: String(row[indexes.employeeId] || '').trim(),
        employeeId: String(row[indexes.employeeId] || '').trim(),
        employeeName: String(row[indexes.employeeName] || '').trim(),
        jobTitle: String(row[indexes.jobTitle] || '').trim(),
        jobFamily: String(row[indexes.jobFamily] || '').trim(),
        nationality: String(row[indexes.nationality] || '').trim(),
        grade: normalizeGradeEditor_(row[indexes.grade]),
        currentSalary: normalizeNumberEditor_(row[indexes.currentSalary])
      };
    });

  const jobFamilies = Array.from(new Set(
    rows
      .map(function(r) { return String(r.jobFamily || '').trim(); })
      .filter(Boolean)
  )).sort();

  const grades = Array.from(new Set(
    rows
      .map(function(r) { return normalizeGradeEditor_(r.grade); })
      .filter(Boolean)
  )).sort(function(a, b) {
    return extractGradeNumber_(a) - extractGradeNumber_(b);
  });

  return {
    rows: rows,
    jobFamilies: jobFamilies,
    grades: grades
  };
}

// Everything saveEmployeeEditorChanges did before writing: validation, market reference (M1, M4), positioning (M8), change log.
function prepareEmployeeSave(values, payload) {

  if (!payload || !Array.isArray(payload.rows)) {
    throw new Error('بيانات الحفظ غير صحيحة.');
  }

  if (!values.length) {
    throw new Error('شيت Database فارغ.');
  }

  const headers = values[0];
  const dataRows = values.slice(1);
  const indexes = getDatabaseColumnIndexes_(headers);

  const originalObjects = dataRows
    .filter(function(row) {
      return String(row[indexes.employeeId] || '').trim() !== '';
    })
    .map(function(row) {
      return rowArrayToObject_(headers, row);
    });

  const originalMap = {};
  originalObjects.forEach(function(obj) {
    const id = String(obj[headers[indexes.employeeId]] || '').trim();
    if (id) {
      originalMap[id] = obj;
    }
  });

  const referenceRows = originalObjects.map(function(obj) {
    return {
      employeeId: String(obj[headers[indexes.employeeId]] || '').trim(),
      nationality: String(obj[headers[indexes.nationality]] || '').trim(),
      grade: normalizeGradeEditor_(obj[headers[indexes.grade]]),
      p10: normalizeNumberEditor_(obj[headers[indexes.p10]]),
      p25: normalizeNumberEditor_(obj[headers[indexes.p25]]),
      p50: normalizeNumberEditor_(obj[headers[indexes.p50]]),
      p75: normalizeNumberEditor_(obj[headers[indexes.p75]]),
      p90: normalizeNumberEditor_(obj[headers[indexes.p90]])
    };
  });

  const finalMap = {};
  const changeLogEntries = [];
  const seenIds = {};
  const rowsToSave = [];

  payload.rows.forEach(function(row) {

    const isDeleted = !!row._markedForDelete;
    const employeeId = String(row.employeeId || '').trim();

    if (!employeeId) {
      throw new Error('يوجد سجل بدون كود موظف.');
    }

    if (!isDeleted) {
      if (seenIds[employeeId]) {
        throw new Error('يوجد تكرار في كود الموظف: ' + employeeId);
      }
      seenIds[employeeId] = true;
    }

    if (isDeleted) {
      return;
    }

    const employeeName = String(row.employeeName || '').trim();
    const jobTitle = String(row.jobTitle || '').trim();
    const jobFamily = String(row.jobFamily || '').trim();
    const nationality = String(row.nationality || '').trim();
    const grade = normalizeGradeEditor_(row.grade);
    const currentSalary = normalizeNumberEditor_(row.currentSalary);

    if (!employeeName) throw new Error('يرجى إدخال اسم الموظف للسجل: ' + employeeId);
    if (!jobTitle) throw new Error('يرجى إدخال المسمى الوظيفي للسجل: ' + employeeId);
    if (!jobFamily) throw new Error('يرجى إدخال العائلة الوظيفية للسجل: ' + employeeId);
    if (!nationality) throw new Error('يرجى إدخال الجنسية للسجل: ' + employeeId);
    if (!grade) throw new Error('يرجى إدخال الدرجة الوظيفية للسجل: ' + employeeId);
    if (currentSalary === '') throw new Error('يرجى إدخال الراتب الحالي للسجل: ' + employeeId);

    const baseObject = originalMap[employeeId]
      ? JSON.parse(JSON.stringify(originalMap[employeeId]))
      : createBlankRowObject_(headers);

    baseObject[headers[indexes.employeeId]] = employeeId;
    baseObject[headers[indexes.employeeName]] = employeeName;
    baseObject[headers[indexes.jobTitle]] = jobTitle;
    baseObject[headers[indexes.jobFamily]] = jobFamily;
    baseObject[headers[indexes.nationality]] = nationality;
    baseObject[headers[indexes.grade]] = grade;
    baseObject[headers[indexes.currentSalary]] = currentSalary;

    const marketReference = findMarketReferenceByGradeNationality_(
  referenceRows,
  grade,
  nationality,
  employeeId
);

if (marketReference) {

  baseObject[headers[indexes.p10]] = marketReference.p10;
  baseObject[headers[indexes.p25]] = marketReference.p25;
  baseObject[headers[indexes.p50]] = marketReference.p50;
  baseObject[headers[indexes.p75]] = marketReference.p75;
  baseObject[headers[indexes.p90]] = marketReference.p90;

  if (
    typeof indexes.currentPositioning === 'number' &&
    indexes.currentPositioning > -1
  ) {

    baseObject[headers[indexes.currentPositioning]] =
      deriveCurrentPositioning_(
        currentSalary,
        marketReference
      );

  }

} else {

  baseObject[headers[indexes.p10]] = '';
  baseObject[headers[indexes.p25]] = '';
  baseObject[headers[indexes.p50]] = '';
  baseObject[headers[indexes.p75]] = '';
  baseObject[headers[indexes.p90]] = '';

  if (
    typeof indexes.currentPositioning === 'number' &&
    indexes.currentPositioning > -1
  ) {

    baseObject[headers[indexes.currentPositioning]] = '';

  }

}

    finalMap[employeeId] = baseObject;
    rowsToSave.push(baseObject);
  });

  Object.keys(originalMap).forEach(function(employeeId) {
    if (!finalMap[employeeId]) {
      pushDeleteChangeLogEntries_(
        changeLogEntries,
        originalMap[employeeId],
        headers,
        indexes
      );
    }
  });

  rowsToSave.forEach(function(newObj) {
    const employeeId = String(newObj[headers[indexes.employeeId]] || '').trim();
    const oldObj = originalMap[employeeId];

    if (!oldObj) {
      pushAddChangeLogEntries_(
        changeLogEntries,
        newObj,
        headers,
        indexes
      );
    } else {
      pushEditChangeLogEntries_(
        changeLogEntries,
        oldObj,
        newObj,
        headers,
        indexes
      );
    }
  });

  const finalRowsArray = rowsToSave.map(function(obj) {
    return headers.map(function(header) {
      return obj[header] !== undefined ? obj[header] : '';
    });
  });

  // The database function ss_save_employees writes the rows and derives the same change log itself.
  return { values: [headers].concat(finalRowsArray), changeLog: changeLogEntries };
}

// ===== VERBATIM =====

function calculateCurrentPositioning(row) {

  const current = cleanNumber(row['Current Salary']);

  const p10 = cleanNumber(row['P10']);
  const p25 = cleanNumber(row['P25']);
  const p50 = cleanNumber(row['P50']);
  const p75 = cleanNumber(row['P75']);
  const p90 = cleanNumber(row['P90']);

  if (!current || !p10 || !p25 || !p50 || !p75 || !p90) {
    return '';
  }

  const points = [
    { label: 'P10', value: p10 },
    { label: 'P25', value: p25 },
    { label: 'P50', value: p50 },
    { label: 'P75', value: p75 },
    { label: 'P90', value: p90 }
  ];

  let closest = points[0];
  let smallestDiff = Math.abs(current - points[0].value);

  points.forEach(function(point) {

    const diff = Math.abs(current - point.value);

    if (diff < smallestDiff) {
      smallestDiff = diff;
      closest = point;
    }

  });

  return closest.label;

}

function cleanText(value) {
  return String(value || '').trim();
}

function cleanNumber(value) {
  return Number(
    String(value || '')
      .replace(/,/g, '')
      .replace(/[^\d.-]/g, '')
  ) || 0;
}

function cleanGrade(value) {

  const raw =
    String(value || '')
      .trim()
      .toUpperCase()
      .replace('GRADE', '')
      .replace('G', '')
      .replace(/[^0-9]/g, '');

  return Number(raw) || null;

}

function getDatabaseColumnIndexes_(headers) {

  return {
    employeeId: findHeaderIndex_(headers, [
      'Employee ID',
      'EmployeeId',
      'Employee Code',
      'Emp ID',
      'Code',
      'كود الموظف',
      'رقم الموظف'
    ]),
    employeeName: findHeaderIndex_(headers, [
      'Employee Name',
      'Name',
      'Employee',
      'اسم الموظف',
      'الموظف'
    ]),
    jobTitle: findHeaderIndex_(headers, [
      'Job Title',
      'Title',
      'Position Title',
      'المسمى الوظيفي'
    ]),
    jobFamily: findHeaderIndex_(headers, [
      'Job Family',
      'Family',
      'العائلة الوظيفية'
    ]),
    nationality: findHeaderIndex_(headers, [
      'Nationality',
      'الجنسية'
    ]),
    grade: findHeaderIndex_(headers, [
      'Grade',
      'الدرجة الوظيفية'
    ]),
    currentSalary: findHeaderIndex_(headers, [
      'Current Salary',
      'Salary',
      'CurrentSalary',
      'الراتب الحالي'
    ]),
    p10: findHeaderIndex_(headers, ['P10']),
    p25: findHeaderIndex_(headers, ['P25']),
    p50: findHeaderIndex_(headers, ['P50']),
    p75: findHeaderIndex_(headers, ['P75']),
    p90: findHeaderIndex_(headers, ['P90']),
    currentPositioning: findHeaderIndexOptional_(headers, [
      'Current Positioning',
      'CurrentPositioning',
      'Positioning',
      'التموضع الحالي'
    ])
  };

}

function findHeaderIndex_(headers, candidates) {
  const idx = findHeaderIndexOptional_(headers, candidates);
  if (idx === -1) {
    throw new Error('تعذر العثور على أحد الأعمدة المطلوبة: ' + candidates.join(' / '));
  }
  return idx;
}

function findHeaderIndexOptional_(headers, candidates) {
  const normalizedHeaders = headers.map(function(h) {
    return normalizeHeaderEditor_(h);
  });

  for (let i = 0; i < candidates.length; i++) {
    const target = normalizeHeaderEditor_(candidates[i]);
    const idx = normalizedHeaders.indexOf(target);
    if (idx > -1) return idx;
  }

  return -1;
}

function normalizeHeaderEditor_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function rowArrayToObject_(headers, row) {
  const obj = {};
  headers.forEach(function(header, index) {
    obj[header] = row[index];
  });
  return obj;
}

function createBlankRowObject_(headers) {
  const obj = {};
  headers.forEach(function(header) {
    obj[header] = '';
  });
  return obj;
}

function normalizeGradeEditor_(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (/^g/i.test(text)) return text.toUpperCase();
  if (/^\d+$/.test(text)) return 'G' + text;
  return text.toUpperCase();
}

function extractGradeNumber_(grade) {
  const match = String(grade || '').match(/\d+/);
  return match ? Number(match[0]) : 999999;
}

function normalizeNumberEditor_(value) {
  if (value === null || value === undefined || value === '') return '';
  const number = Number(String(value).replace(/,/g, '').trim());
  return isNaN(number) ? '' : number;
}

function findMarketReferenceByGradeNationality_(referenceRows, grade, nationality, employeeId) {

  const targetGrade = normalizeGradeEditor_(grade);
  const targetNationality = String(nationality || '').trim().toLowerCase();

  for (let i = 0; i < referenceRows.length; i++) {
    const row = referenceRows[i];
    if (
      normalizeGradeEditor_(row.grade) === targetGrade &&
      String(row.nationality || '').trim().toLowerCase() === targetNationality &&
      (
        row.p10 !== '' ||
        row.p25 !== '' ||
        row.p50 !== '' ||
        row.p75 !== '' ||
        row.p90 !== ''
      )
    ) {
      return {
        p10: row.p10,
        p25: row.p25,
        p50: row.p50,
        p75: row.p75,
        p90: row.p90
      };
    }
  }

  return null;
}

function deriveCurrentPositioning_(salary, market) {

  const salaryNum = normalizeNumberEditor_(salary);
  if (salaryNum === '') return '';

  const points = [
    { label: 'P10', value: normalizeNumberEditor_(market.p10) },
    { label: 'P25', value: normalizeNumberEditor_(market.p25) },
    { label: 'P50', value: normalizeNumberEditor_(market.p50) },
    { label: 'P75', value: normalizeNumberEditor_(market.p75) },
    { label: 'P90', value: normalizeNumberEditor_(market.p90) }
  ].filter(function(item) {
    return item.value !== '';
  });

  if (!points.length) return '';

  let nearest = points[0];
  let nearestDiff = Math.abs(salaryNum - points[0].value);

  for (let i = 1; i < points.length; i++) {
    const diff = Math.abs(salaryNum - points[i].value);
    if (diff < nearestDiff) {
      nearest = points[i];
      nearestDiff = diff;
    }
  }

  return nearest.label;
}

function pushDeleteChangeLogEntries_(logEntries, oldObj, headers, indexes) {

  const employeeId = String(oldObj[headers[indexes.employeeId]] || '').trim();
  const employeeName = String(oldObj[headers[indexes.employeeName]] || '').trim();

  [
    { label: 'Employee Name', oldValue: oldObj[headers[indexes.employeeName]], newValue: '' },
    { label: 'Job Title', oldValue: oldObj[headers[indexes.jobTitle]], newValue: '' },
    { label: 'Job Family', oldValue: oldObj[headers[indexes.jobFamily]], newValue: '' },
    { label: 'Nationality', oldValue: oldObj[headers[indexes.nationality]], newValue: '' },
    { label: 'Grade', oldValue: oldObj[headers[indexes.grade]], newValue: '' },
    { label: 'Current Salary', oldValue: oldObj[headers[indexes.currentSalary]], newValue: '' }
  ].forEach(function(item) {
    logEntries.push({
      timestamp: new Date(),
      employeeId: employeeId,
      employeeName: employeeName,
      action: 'Delete',
      field: item.label,
      oldValue: item.oldValue,
      newValue: item.newValue
    });
  });

}

function pushAddChangeLogEntries_(logEntries, newObj, headers, indexes) {

  const employeeId = String(newObj[headers[indexes.employeeId]] || '').trim();
  const employeeName = String(newObj[headers[indexes.employeeName]] || '').trim();

  [
    { label: 'Employee Name', oldValue: '', newValue: newObj[headers[indexes.employeeName]] },
    { label: 'Job Title', oldValue: '', newValue: newObj[headers[indexes.jobTitle]] },
    { label: 'Job Family', oldValue: '', newValue: newObj[headers[indexes.jobFamily]] },
    { label: 'Nationality', oldValue: '', newValue: newObj[headers[indexes.nationality]] },
    { label: 'Grade', oldValue: '', newValue: newObj[headers[indexes.grade]] },
    { label: 'Current Salary', oldValue: '', newValue: newObj[headers[indexes.currentSalary]] },
    { label: 'P10', oldValue: '', newValue: newObj[headers[indexes.p10]] },
    { label: 'P25', oldValue: '', newValue: newObj[headers[indexes.p25]] },
    { label: 'P50', oldValue: '', newValue: newObj[headers[indexes.p50]] },
    { label: 'P75', oldValue: '', newValue: newObj[headers[indexes.p75]] },
    { label: 'P90', oldValue: '', newValue: newObj[headers[indexes.p90]] }
  ].forEach(function(item) {
    logEntries.push({
      timestamp: new Date(),
      employeeId: employeeId,
      employeeName: employeeName,
      action: 'Add',
      field: item.label,
      oldValue: item.oldValue,
      newValue: item.newValue
    });
  });

  if (typeof indexes.currentPositioning === 'number' && indexes.currentPositioning > -1) {
    logEntries.push({
      timestamp: new Date(),
      employeeId: employeeId,
      employeeName: employeeName,
      action: 'Add',
      field: 'Current Positioning',
      oldValue: '',
      newValue: newObj[headers[indexes.currentPositioning]]
    });
  }

}

function pushEditChangeLogEntries_(logEntries, oldObj, newObj, headers, indexes) {

  const employeeId = String(newObj[headers[indexes.employeeId]] || '').trim();
  const employeeName = String(newObj[headers[indexes.employeeName]] || '').trim();

  const trackedFields = [
    { label: 'Job Title', header: headers[indexes.jobTitle] },
    { label: 'Job Family', header: headers[indexes.jobFamily] },
    { label: 'Nationality', header: headers[indexes.nationality] },
    { label: 'Grade', header: headers[indexes.grade] },
    { label: 'Current Salary', header: headers[indexes.currentSalary] },
    { label: 'P10', header: headers[indexes.p10] },
    { label: 'P25', header: headers[indexes.p25] },
    { label: 'P50', header: headers[indexes.p50] },
    { label: 'P75', header: headers[indexes.p75] },
    { label: 'P90', header: headers[indexes.p90] }
  ];

  if (typeof indexes.currentPositioning === 'number' && indexes.currentPositioning > -1) {
    trackedFields.push({
      label: 'Current Positioning',
      header: headers[indexes.currentPositioning]
    });
  }

  trackedFields.forEach(function(field) {
    const oldValue = oldObj[field.header];
    const newValue = newObj[field.header];

    if (String(oldValue) !== String(newValue)) {
      logEntries.push({
        timestamp: new Date(),
        employeeId: employeeId,
        employeeName: employeeName,
        action: 'Edit',
        field: field.label,
        oldValue: oldValue,
        newValue: newValue
      });
    }
  });

}

// ===== NEW (SAL-021): grades are optional =====
// prepareEmployeeSave refuses an employee without a grade. Such a row goes through it with a grade no file can contain,
// then gets its empty grade back and keeps its own market values, if it has any.
function prepareSave(values, payload) {
  const NONE = 'G0', H = Object.fromEntries(HEADERS.map((h, i) => [h, i])), bare = new Set(payload.rows.filter(r => !r._markedForDelete && !String(r.grade || '').trim()).map(r => String(r.employeeId).trim()));
  if (!bare.size) return prepareEmployeeSave(values, payload);
  const saved = prepareEmployeeSave(values, Object.assign({}, payload, { rows: payload.rows.map(r => bare.has(String(r.employeeId).trim()) && !r._markedForDelete ? Object.assign({}, r, { grade: NONE }) : r) }));
  const before = new Map(values.slice(1).map(r => [String(r[H['Employee ID']]).trim(), r]));
  saved.values.slice(1).forEach(r => {
    const id = String(r[H['Employee ID']]).trim(), old = before.get(id); if (!bare.has(id)) return;
    r[H.Grade] = ''; if (old) ['P10', 'P25', 'P50', 'P75', 'P90'].forEach(p => { r[H[p]] = old[H[p]]; });
    r[H['Current Positioning']] = calculateCurrentPositioning(Object.fromEntries(HEADERS.map((h, i) => [h, r[i]])));
  });
  return saved;
}

return { HEADERS, prepareSave, getBenchmarkData, getSalaryScaleData, getEmployeeEditorData, prepareEmployeeSave, calculateCurrentPositioning, cleanNumber, normalizeGradeEditor_, normalizeNumberEditor_ };
});
