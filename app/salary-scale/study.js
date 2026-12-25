// Step 1: study information. Same content as StudyInfo.html in the Google tool.
(function () {
  const { el } = PSH;
  // [Arabic term, symbol used in the tables, definition]
  const TERMS = [
    ['الدرجة الوظيفية', 'Grade', 'الدرجة الوظيفية التي تعكس حجم ومستوى الوظيفة داخل الهيكل التنظيمي.'],
    ['العائلة الوظيفية', 'Job Family', 'مجموعة وظائف متشابهة في طبيعة العمل مثل الموارد البشرية أو المالية أو تقنية المعلومات.'],
    ['المئين العاشر', 'P10', 'راتب أعلى من 10٪ من السوق وأقل من 90٪ من السوق.'],
    ['المئين الخامس والعشرون', 'P25', 'راتب أعلى من 25٪ من السوق وأقل من 75٪ من السوق.'],
    ['وسيط السوق', 'P50 / Median', 'وسيط السوق المرجعي للوظيفة.'],
    ['المئين الخامس والسبعون', 'P75', 'راتب أعلى من 75٪ من السوق.'],
    ['المئين التسعون', 'P90', 'راتب أعلى من 90٪ من السوق.'],
    ['التموضع الحالي', 'Current Positioning', 'الموقع الحالي لراتب الموظف مقارنة بالسوق المرجعي.'],
    ['التموضع السوقي', 'Market Positioning', 'التموضع السوقي المستهدف للشركة مقارنة بالسوق المرجعي.'],
    ['سلم الرواتب', 'Salary Scale', 'هيكل الرواتب المقترح لكل درجة وظيفية.'],
    ['الحد الأدنى', 'Min', 'الحد الأدنى المقترح للدرجة الوظيفية.'],
    ['نقطة المنتصف', 'Med', 'نقطة المنتصف المستهدفة للدرجة الوظيفية.'],
    ['الحد الأعلى', 'Max', 'الحد الأعلى المقترح للدرجة الوظيفية.'],
    ['الأثر المالي', 'Financial Impact', 'التكلفة المالية المتوقعة لتطبيق التعديلات المقترحة على الرواتب.'],
    ['الموظفون المتأثرون', 'Affected Employees', 'عدد الموظفين الذين ستتأثر رواتبهم خلال التعديل المقترح.']
  ];
  const wait = () => el('div', { class: 'skeleton' });
  const fact = label => { const dd = el('dd', {}, wait()); return { node: el('div', { class: 'card' }, el('dt', {}, label), dd), set: v => dd.replaceChildren(v || '-') }; };
  const company = fact('اسم الشركة'), field = fact('القطاع'), count = fact('عدد القطاعات المرجعية'), year = fact('تاريخ الدراسة');
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), list = el('ul', { class: 'list' }, el('li', {}, wait()), el('li', {}, wait()));

  // The page is readable before the data arrives.
  SSPage.view.append(
    el('div', { class: 'page-head' }, el('div', {}, el('div', { class: 'head' }, el('h1', {}, 'معلومات الدراسة'), badge), el('p', { class: 'lead' }, 'معلومات الشركة الأساسية والقطاعات المرجعية المستخدمة في مقارنة الرواتب بالسوق.'))),
    el('dl', { class: 'facts' }, [company, field, count, year].map(f => f.node)),
    el('div', { class: 'card block' }, el('h2', {}, 'القطاعات المختارة للمقارنة'), el('p', { class: 'lead' }, 'القطاعات المرجعية التي اختيرت لمقارنة الرواتب بها.'), list),
    el('div', { class: 'card block' }, el('h2', {}, 'دليل المصطلحات'), el('p', { class: 'lead' }, 'أهم المصطلحات المستخدمة في صفحات الدراسة، والرمز المقابل لها في الجداول.'),
      el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['المصطلح', 'الرمز', 'التعريف'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, TERMS.map(([ar, code, text]) => el('tr', {}, el('td', { class: 'term' }, ar), el('td', {}, el('bdi', {}, code)), el('td', {}, text))))))));

  SSPage.start(async ({ sb, org, say }) => {
    const study = await SSData.readStudy(sb, org.id), info = SSData.studyInfo(study), chosen = info['Selected Companies List'] || [];
    if (!study) say('لا توجد دراسة لهذه الشركة بعد.', 'info');
    badge.hidden = !(study && study.is_demo);
    company.set(info['Company Name']); field.set(info['Company Field']); count.set(chosen.length ? String(chosen.length) : '-');
    year.set(study && new Date(study.created_at).toLocaleDateString('en-US', { year: 'numeric', timeZone: 'Asia/Riyadh' }));
    list.replaceChildren(...(chosen.length ? chosen.map(c => el('li', {}, c)) : [el('li', {}, 'لا توجد قطاعات مختارة')]));
  });
})();
