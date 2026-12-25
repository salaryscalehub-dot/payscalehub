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
  const fact = (label, note, pic) => { const box = el('div', { class: 'kpi-value' }, wait()); return { node: el('div', { class: 'kpi' }, el('div', {}, el('div', { class: 'kpi-label' }, label), box, el('div', { class: 'kpi-sub' }, note)), el('div', { class: 'kpi-icon', 'aria-hidden': 'true' }, pic)), set: v => box.replaceChildren(v || '-') }; };
  const company = fact('اسم الشركة', 'الشركة صاحبة الدراسة', '🏢'), field = fact('القطاع', 'مجال عمل الشركة', '💼'), count = fact('عدد القطاعات المرجعية', 'القطاعات المستخدمة في المقارنة', '📊'), year = fact('تاريخ الدراسة', 'سنة إعداد الدراسة', '🗓️');
  const badge = el('span', { class: 'tag info', hidden: true }, 'بيانات تجريبية'), list = el('ul', { class: 'sector-list' }, el('li', {}, wait()), el('li', {}, wait()));

  const upload = el('a', { class: 'btn', href: 'import.html' }, 'ارفع ملف موظفيك');
  const invite = el('div', { class: 'panel invite', hidden: true }, el('div', {}, el('h2', {}, 'ابدأ ببيانات شركتك'), el('p', { class: 'subtitle' }, 'ما تراه الآن بيانات تجريبية. ارفع ملف موظفيك لتظهر نتائج شركتك مكانها.')), upload);

  // The page is readable before the data arrives.
  SSPage.view.append(
    el('div', { class: 'panel' }, el('div', { class: 'title-row' }, el('h1', {}, 'معلومات الدراسة والقطاعات المختارة'), badge), el('p', { class: 'subtitle' }, 'عرض معلومات الشركة الأساسية والقطاعات المرجعية المستخدمة في الدراسة المعيارية للرواتب.')),
    invite,
    el('div', { class: 'panel study-facts' }, el('div', { class: 'kpis' }, [company, field, count, year].map(f => f.node))),
    el('div', { class: 'panel' }, el('h2', {}, 'القطاعات المختارة للمقارنة'), el('p', { class: 'section-sub' }, 'قائمة القطاعات المرجعية التي تم اختيارها لاستخدامها في المقارنة المعيارية للرواتب.'), list),
    el('div', { class: 'panel' }, el('h2', {}, 'دليل المصطلحات المستخدمة في الدراسة'), el('p', { class: 'section-sub' }, 'توضيح لأهم المصطلحات المستخدمة في صفحات الدراسة.'),
      el('div', { class: 'terms-wrap' }, el('table', { class: 'terms' }, el('thead', {}, el('tr', {}, ['المصطلح', 'الرمز', 'التعريف'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, TERMS.map(([ar, code, text]) => el('tr', {}, el('td', {}, ar), el('td', {}, el('bdi', {}, code)), el('td', {}, text))))))));

  SSPage.start(async ({ sb, org, say }) => {
    const [study, about] = await Promise.all([SSData.readStudy(sb, org.id), SSData.readCompany(sb, org.id)]), info = SSData.studyInfo(study), chosen = info['Selected Companies List'] || [];
    if (!study) say('لا توجد دراسة لهذه الشركة بعد.', 'info');
    badge.hidden = !(study && study.is_demo);
    upload.href = 'import.html?org=' + encodeURIComponent(org.id); invite.hidden = !(study && study.is_demo && (org.role === 'owner' || org.role === 'editor'));
    company.set(about.name); field.set(about.sector); count.set(chosen.length ? String(chosen.length) : '-');
    year.set(study && new Date(study.created_at).toLocaleDateString('en-US', { year: 'numeric', timeZone: 'Asia/Riyadh' }));
    list.replaceChildren(...(chosen.length ? chosen.map(c => el('li', {}, c)) : [el('li', {}, 'لا توجد قطاعات مختارة')]));
  });
})();
