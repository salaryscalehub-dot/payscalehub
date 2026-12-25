// How the assessment works. Text from the Google tool; the score table states the limits the calculation really uses.
MATPage.startStudy(async ({ view, study, to }) => {
  const { el } = PSH, { AXES } = MATCore.content;
  const LEVELS = [['أقل من 1.5', 'مبتدئ'], ['من 1.5 إلى 2.8', 'ناشئ'], ['أعلى من 2.8 إلى 3.8', 'متقدم'], ['أعلى من 3.8 إلى 4.5', 'متطور'], ['أعلى من 4.5', 'مميز']];
  view.append(
    MATPage.head('شرح المنهجية', 'كيف يُقاس النضج، وكيف تُحسب النتيجة.', study),
    el('div', { class: 'card' }, el('p', { class: 'mat-plain' }, 'تم استخدام نموذج قياس النضج التشغيلي لتحليل الوضع الراهن بالاعتماد على منهجية (المركز الأمريكي للإنتاجية والجودة)، والتعديل عليها بما يتوافق مع السياق المحلي واحتياجات المنظمات، وتحتوي المنهجية على أربعة محاور رئيسية كما يلي.')),
    el('section', { class: 'mat-two' }, AXES.map(a => el('div', { class: 'card' }, el('h2', {}, a.name), el('p', { class: 'mat-plain' }, a.description), el('ul', { class: 'mat-chips' }, a.criteria.map(c => el('li', {}, c.name)))))),
    el('section', { class: 'mat-two' },
      el('div', { class: 'card' }, el('h2', {}, 'درجات التقييم'), el('p', { class: 'mat-plain' }, 'يحتوي كل محور على عدد من المعايير التي تقيس مستويات النضج، ويتم احتساب مستوى نضج كل محور بناءً على متوسط نتائج معاييره، كما يتم حساب مستوى النضج العام بناءً على متوسط نتائج المحاور الرئيسية.')),
      el('div', { class: 'card scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'النتيجة من 5'), el('th', { scope: 'col' }, 'مستوى النضج'))), el('tbody', {}, LEVELS.map(r => el('tr', {}, r.map(t => el('td', {}, t)))))))),
    MATPage.pager(el('a', { class: 'btn alt', href: to('setup') }, 'العودة إلى الإعدادات'), el('a', { class: 'btn', href: to('assessment') }, 'بدء التقييم')));
});
