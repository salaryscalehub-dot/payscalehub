// Texts sent to unit managers and reviewers, moved from tools/fte (OrgUnits.html, Code.js) without changing a word (one space before a comma removed).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FTEMessages = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const ORG = '[اسم الجهة]', MANAGER = '[اسم المسؤول]', UNIT = '[اسم الوحدة]', LINK = '[رابط الاستبانة]';
const SUBJECT = 'استبانة تحليل عبء العمل – [اسم الوحدة] – [اسم الجهة]', SUBJECT_TOKENS = [UNIT, ORG], BODY_TOKENS = [MANAGER, ORG, UNIT, LINK];
const BODY = `السلام عليكم ورحمة الله وبركاته،

الزميل/الزميلة [اسم المسؤول]،

ضمن أعمال دراسة تحليل عبء العمل وتحديد الاحتياج من القوى العاملة في [اسم الجهة]، نأمل التكرم بتعبئة استبانة عبء العمل الخاصة بـ [اسم الوحدة].

تهدف الاستبانة إلى حصر الأعمال والإجراءات والمهام التي تقوم بها الوحدة التنظيمية، وقياس حجم الجهد المطلوب لتنفيذها.

لذا نأمل عند تعبئة الاستبانة إدخال البيانات التالية:
• جميع الإجراءات والأعمال والمهام الفعلية التي تقوم بها الوحدة التنظيمية.
• عدد مرات تنفيذ كل إجراء أو مهمة، مع تحديد دورية التكرار: يومي، شهري، ربع سنوي، أو سنوي.
• متوسط الوقت الفعلي اللازم لتنفيذ المعاملة أو المهمة الواحدة، بالدقائق أو الساعات.
• المبادرات أو الأعمال المستقبلية المتوقعة، إن وجدت، سواء كانت أعمالًا جديدة أو أعمالًا حالية سيزداد عدد مرات تنفيذها أو الوقت اللازم لتنفيذها مستقبلًا.

يرجى تعبئة البيانات على مستوى أعمال الوحدة التنظيمية، وليس على مستوى كل موظف بشكل منفصل، مع الحرص على أن تعكس أرقام التكرار والوقت حجم العمل الفعلي في ظروف العمل الاعتيادية.

ستظهر في بداية الاستبانة مجموعة من المحددات والإرشادات المهمة المتعلقة باحتساب الوقت والتكرار، ونأمل قراءتها بعناية قبل البدء بالتعبئة.

رابط الاستبانة:
[رابط الاستبانة]

شاكرين لكم حسن تعاونكم ومساهمتكم في دقة نتائج الدراسة.

مع خالص التحية.`;

// Every protected field must appear exactly once.
const keeps = (text, tokens) => tokens.every(t => text.split(t).length === 2);
// v: { org, manager, unit, link }. One pass, so a name that looks like a field is not replaced again.
const fill = (text, v) => String(text).replace(/\[(?:اسم الجهة|اسم المسؤول|اسم الوحدة|رابط الاستبانة)\]/g, t => ({ [ORG]: v.org, [MANAGER]: v.manager, [UNIT]: v.unit, [LINK]: v.link })[t]);
const survey = (study, v) => ({ subject: fill(study.email_subject || SUBJECT, v), body: fill(study.email_body || BODY, v) });
const review = v => ({ subject: `تدقيق استبانة عبء العمل – ${v.unit} – ${v.org}`,
  body: `السلام عليكم ورحمة الله وبركاته،\n\nنأمل التكرم بمراجعة وتدقيق استبانة عبء العمل الخاصة بوحدة ${v.unit}.\n\nيمكنكم الاطلاع على جميع الأعمال وإضافة ملاحظة على أي صف يحتاج إلى تعديل، ثم اعتماد التقرير أو إعادته بملاحظات.\n\nرابط التدقيق:\n${v.link}\n\nمع خالص التحية.` });
const edit = v => ({ subject: `ملاحظات على استبانة عبء العمل – ${v.unit}`,
  body: `السلام عليكم ورحمة الله وبركاته،\n\nتمت مراجعة استبانة عبء العمل الخاصة بوحدة ${v.unit}، ويوجد عدد من الملاحظات التي تحتاج إلى مراجعة وتعديل.\n\nعند فتح الرابط ستظهر البيانات التي تم إرسالها سابقًا، وستظهر الملاحظة بجانب كل عمل يحتاج إلى تعديل.\n\nرابط التعديل:\n${v.link}\n\nشاكرين لكم تعاونكم.` });
return { SUBJECT, BODY, SUBJECT_TOKENS, BODY_TOKENS, keeps, fill, survey, review, edit };
});
