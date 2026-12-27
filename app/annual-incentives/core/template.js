// The Excel template of the employees' file: lists of the study's own codes, and wrong cells turn red while typing.
// Written part by part, because the xlsx library of the report cannot write lists or conditional colours. No screen code here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./checks.js'), require('./people.js'));
  else root.INCCore.template = factory(root.INCCore.checks, root.INCCore.people);
})(typeof self !== 'undefined' ? self : this, function (checks, people) {
'use strict';
const LAST = 10001;   // the header and the 10,000 employees an upload accepts
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006/';
const esc = v => String(v == null ? '' : v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');
const letter = i => 'ABCDEFGHIJ'[i], STYLE = { header: 1, text: 2, salary: 3, date: 4, bold: 5, wrap: 6 };
// rows: arrays of undefined or [text, style]
const sheetData = rows => '<sheetData>' + rows.map((r, y) => `<row r="${y + 1}"${y ? '' : ' ht="28" customHeight="1"'}>` + r.map((c, x) => c ? `<c r="${letter(x)}${y + 1}" s="${c[1]}" t="inlineStr"><is><t xml:space="preserve">${esc(c[0])}</t></is></c>` : '').join('') + '</row>').join('') + '</sheetData>';
const sheet = (cols, rows, rest, selected) => `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView rightToLeft="1"${selected ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>${cols.map(([w, s], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${s ? ` style="${s}"` : ''}/>`).join('')}</cols>${sheetData(rows)}${rest || ''}</worksheet>`;

const STYLES = `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>
<fonts count="3"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FF123552"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF123552"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>${[[49, 0], [4, 0], [164, 0], [49, 2]].map(([n, f]) => `<xf numFmtId="${n}" fontId="${f}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"${f ? ' applyFont="1"' : ''} applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`).join('')}<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><font><color rgb="FF9C0006"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFC7CE"/><bgColor rgb="FFFFC7CE"/></patternFill></fill></dxf></dxfs></styleSheet>`;

const HELP = 'تعليمات', INPUT = 'الموظفون';
// What makes a cell red, once anything is written in its row. The upload checks the same things again.
const RED = {
  A: `OR(TRIM($A2)="",COUNTIF($A$2:$A$${LAST},$A2)>1)`,
  B: 'TRIM($B2)=""',
  C: 'SUMPRODUCT(--(GroupCodes=TRIM($C2)))=0',
  D: 'IFERROR(OR(NOT(ISNUMBER($D2)),$D2<=0),TRUE)',
  E: 'NOT(IF(ISNUMBER($E2),$E2>=367,IFERROR(AND(LEN($E2)=10,MID($E2,5,1)="-",MID($E2,8,1)="-",ISNUMBER(DATEVALUE($E2))),FALSE)))',
  F: 'SUMPRODUCT(--(LevelCodes=TRIM($F2)))=0'
};

function sheets(study) {
  const isBonus = study.studyType === 'Bonus', ref = checks.reference(study), titles = Object.values(people.FIELDS).map(f => f[0]);
  const groups = ref.groups.map(g => [g.code, g.label]), levels = ref.levels.map(p => isBonus ? [p.code, p.label] : [p.label, '']);
  const range = (col, list) => `'${HELP}'!$${col}$2:$${col}$${list.length + 1}`, T = STYLE.text, W = STYLE.wrap;
  const about = [[titles[0], 'لازم، ولا يتكرر.'], [titles[1], 'لازم.'], [titles[2], 'لازم: اختر الكود من القائمة داخل الخانة.'], [titles[3], 'لازم: الراتب الشهري بالريال، رقم أكبر من صفر.'], [titles[4], 'لازم: سنة ثم شهر ثم يوم بالميلادي، مثل \u200e2020-03-25.'], [titles[5], `لازم: اختر ${isBonus ? 'الرمز' : 'المستوى'} من القائمة داخل الخانة.`],
    ['اللون الأحمر', 'خانة ناقصة أو قيمتها خاطئة. يزول اللون عند تصحيحها.'], ['القوائم', 'مأخوذة من إعدادات هذه الدراسة وقت تحميل النموذج. إذا تغيرت الإعدادات فحمّل النموذج من جديد.'], ['أسماء الأعمدة', 'لا تغيّرها.']];
  const help = [[['العمود', 1], ['المطلوب', 1], , ['أكواد الدرجات أو الفئات', 1], ['الوصف', 1], , [isBonus ? 'رموز مستويات الأداء' : 'مستويات الأداء', 1], isBonus ? ['الوصف', 1] : undefined]];
  for (let i = 0; i < Math.max(about.length, groups.length, levels.length); i++) { const a = about[i], g = groups[i], l = levels[i]; help.push([a && [a[0], STYLE.bold], a && [a[1], W], undefined, g && [g[0], T], g && [g[1], T], undefined, l && [l[0], T], l && l[1] ? [l[1], T] : undefined]); }

  // Excel shows at most 255 characters beside the cell
  const beside = (lead, list) => { const s = lead + '\n' + list.map(x => x[1] ? x[0] + ': ' + x[1] : x[0]).join('\n'); return s.length <= 250 ? s : lead + '\nمعنى كل كود في ورقة «' + HELP + '».'; };
  const at = c => `sqref="${c}2:${c}${LAST}"`, tip = (title, text) => `showInputMessage="1" promptTitle="${esc(title)}" prompt="${esc(text)}"`;
  const pick = (c, title, lead, list, from) => `<dataValidation type="list" errorStyle="stop" allowBlank="1" ${tip(title, beside(lead, list))} showErrorMessage="1" errorTitle="قيمة غير معتمدة" error="اختر من القائمة فقط. القيم المتاحة هي المعتمدة في إعدادات هذه الدراسة." ${at(c)}><formula1>${esc(range(from, list))}</formula1></dataValidation>`;
  const rules = Object.entries(RED).map(([c, f], i) => `<conditionalFormatting ${at(c)}><cfRule type="expression" dxfId="0" priority="${i + 1}"><formula>${esc(`AND(COUNTA($A2:$F2)>0,${f})`)}</formula></cfRule></conditionalFormatting>`).join('');
  const checksOf = `<dataValidations count="4">${pick('C', titles[2], 'اختر من القائمة:', groups, 'D')}<dataValidation type="decimal" operator="greaterThan" allowBlank="1" ${tip(titles[3], 'الراتب الشهري بالريال، رقم أكبر من صفر.')} ${at('D')}><formula1>0</formula1></dataValidation><dataValidation type="date" operator="greaterThanOrEqual" allowBlank="1" ${tip(titles[4], 'سنة ثم شهر ثم يوم بالميلادي، مثل \u200e2020-03-25')} ${at('E')}><formula1>367</formula1></dataValidation>${pick('F', titles[5], 'اختر من القائمة:', levels, 'G')}</dataValidations>`;
  const S = STYLE, columns = [[18, S.text], [32, S.text], [20, S.text], [20, S.salary], [20, S.date], [22, S.text]];
  return { input: sheet(columns, [titles.map(t => [t, S.header])], rules + checksOf + `<ignoredErrors><ignoredError sqref="A2:F${LAST}" numberStoredAsText="1"/></ignoredErrors>`, true),
    help: sheet([[20], [58], [4], [26], [34], [4], [24], [26]], help), names: { GroupCodes: range('D', groups), LevelCodes: range('G', levels) } };
}

function parts(study) {
  const s = sheets(study), type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', link = (id, t, to) => `<Relationship Id="rId${id}" Type="${REL}/${t}" Target="${to}"/>`;
  return {
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACK}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/></Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="${PACK}relationships">${link(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="${INPUT}" sheetId="1" r:id="rId1"/><sheet name="${HELP}" sheetId="2" r:id="rId2"/></sheets><definedNames>${Object.entries(s.names).map(([n, r]) => `<definedName name="${n}">${esc(r)}</definedName>`).join('')}</definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="${PACK}relationships">${link(1, 'worksheet', 'worksheets/sheet1.xml')}${link(2, 'worksheet', 'worksheets/sheet2.xml')}${link(3, 'styles', 'styles.xml')}</Relationships>`,
    'xl/styles.xml': STYLES, 'xl/worksheets/sheet1.xml': s.input, 'xl/worksheets/sheet2.xml': s.help
  };
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// An xlsx file is a zip. These parts are a few kilobytes, so they are stored without compression.
function zip(files) {
  const enc = new TextEncoder(), out = [], index = []; let at = 0;
  const bytes = fields => { const b = new Uint8Array(fields.reduce((n, f) => n + f[1], 0)), v = new DataView(b.buffer); let i = 0; for (const [x, n] of fields) { n === 4 ? v.setUint32(i, x, true) : v.setUint16(i, x, true); i += n; } return b; };
  const put = (list, ...b) => list.push(...b), size = l => l.reduce((n, b) => n + b.length, 0);
  for (const [name, content] of Object.entries(files)) {
    const n = enc.encode(name), d = enc.encode(content), common = [[20, 2], [0, 2], [0, 2], [0, 2], [0x21, 2], [crc32(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    put(index, bytes([[0x02014B50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n);
    const h = bytes([[0x04034B50, 4], ...common]); put(out, h, n, d); at += h.length + n.length + d.length;
  }
  const count = Object.keys(files).length; put(out, ...index, bytes([[0x06054B50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size(index), 4], [at, 4], [0, 2]]));
  const all = new Uint8Array(size(out)); let i = 0; for (const b of out) { all.set(b, i); i += b.length; } return all;
}

return { build: study => zip(parts(study)), parts, LAST };
});
