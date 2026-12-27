// How the assessment works. Text from the Google tool; the score table states the limits the calculation really uses.
MATPage.startStudy(async ({ view, study, to }) => {
  const { el } = PSH, { AXES } = MATCore.content;
  const LEVELS = [['أقل من 1.5', 'مبتدئ'], ['من 1.5 إلى 2.8', 'ناشئ'], ['أعلى من 2.8 إلى 3.8', 'متقدم'], ['أعلى من 3.8 إلى 4.5', 'متطور'], ['أعلى من 4.5', 'مميز']];
  // Laid out like the Google tool's page (owner's request, 2026-12-27): one panel, the four axes side by side, then the scores beside their table.
  view.append(
    MATPage.head('شرح المنهجية', 'كيف يُقاس النضج، وكيف تُحسب النتيجة.', study),
    el('div', { class: 'mat-panel mat-method' },
      el('p', { class: 'mat-step-tag' }, 'الخطوة الثانية'),
      el('div', { class: 'mat-method-note' }, el('strong', { lang: 'en' }, 'APQC'), el('p', {}, 'تم استخدام نموذج قياس النضج التشغيلي لتحليل الوضع الراهن بالاعتماد على منهجية (المركز الأمريكي للإنتاجية والجودة)، والتعديل عليها بما يتوافق مع السياق المحلي واحتياجات المنظمات، وتحتوي المنهجية على أربعة محاور رئيسية كما يلي.')),
      el('div', { class: 'mat-method-axes' }, AXES.map(a => el('section', {}, el('h2', {}, a.name), el('p', {}, a.description), el('ul', {}, a.criteria.map(c => el('li', {}, c.name)))))),
      el('div', { class: 'mat-method-scores' },
        el('section', {}, el('h2', {}, 'درجات التقييم'), el('p', {}, 'يحتوي كل محور على عدد من المعايير التي تقيس مستويات النضج، ويتم احتساب مستوى نضج كل محور بناءً على متوسط نتائج معاييره، كما يتم حساب مستوى النضج العام بناءً على متوسط نتائج المحاور الرئيسية.')),
        el('div', {}, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'النتيجة من 5'), el('th', { scope: 'col' }, 'مستوى النضج'))), el('tbody', {}, LEVELS.map(r => el('tr', {}, r.map(t => el('td', {}, t))))))))),
    MATPage.pager(el('a', { class: 'btn alt', href: to('setup') }, 'العودة إلى الإعدادات'), el('a', { class: 'btn', href: to('assessment') }, 'بدء التقييم')));
});
