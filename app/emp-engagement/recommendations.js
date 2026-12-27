// Questions whose rejection reached 25%, each with its recommendation (Recommendations.html in the Google tool).
EngPage.start(async ({ sb, org, view, say, study, canEdit, go }) => {
  const { el, busy, message } = PSH, { icon, tile, pageHead, cardHead } = EngIcons, P = EngParts; let a = await EngData.analysis(sb, study);
  const head = (...x) => pageHead('bulb', 'الفجوات والتوصيات', 'تحويل نتائج الدراسة إلى فجوات واضحة وتوصيات قابلة للتنفيذ.', ...x);
  if (!a.ready) return view.replaceChildren(head(), P.notReady(a));
  const g = a.gaps, summary = el('div'), body = el('div'), found = el('p', { class: 'hint', role: 'status' }), custom = el('section', { class: 'card blue-card', hidden: !g.customQuestions.length });
  const axis = el('select', { 'aria-label': 'تصفية حسب المحور', onchange: draw }, el('option', { value: '' }, 'جميع المحاور'), g.axes.map(x => el('option', { value: x.axisId }, x.axisName)));
  const size = el('select', { 'aria-label': 'تصفية حسب حجم الفجوة', onchange: draw }, [['', 'جميع مستويات الفجوة'], ['limited', 'محدودة: من 25% إلى أقل من 30%'], ['medium', 'متوسطة: من 30% إلى أقل من 40%'], ['high', 'مرتفعة: من 40% إلى أقل من 50%'], ['critical', 'حرجة: 50% فأكثر']].map(([v, t]) => el('option', { value: v }, t)));
  const search = el('input', { type: 'search', placeholder: 'البحث في الفجوات أو التوصيات', 'aria-label': 'البحث في الفجوات أو التوصيات', oninput: draw }), all = open => body.querySelectorAll('details').forEach(d => { d.open = open; });
  const statement = x => `${P.pct(x.gapPercent)} ${x.gapStatement}`;

  const customOf = (from, x) => from.gaps.customQuestions.filter(q => q.axisId === x.axisId);
  function figures() { summary.replaceChildren(P.facts([['عدد الفجوات المكتشفة', a.gaps.summary.gapCount, 'أسئلة بلغت فيها نسبة عدم الموافقة 25% أو أكثر', 'alert', 'red'], ['محاور تحتوي على فجوات', a.gaps.summary.axesWithGaps, 'من أصل ' + a.axes.length, 'target', 'amber'], ['عدد التوصيات الناتجة', a.gaps.summary.recommendationCount, 'توصيات مرتبطة بالفجوات المكتشفة', 'clipboard', 'green']], 'big')); }
  function draw() {
    const word = search.value.trim().toLowerCase(), filtered = axis.value || size.value || word; let n = 0;
    const fits = (x, q) => (!size.value || EngCore.severity(q.gapPercent).key === size.value) && (!word || [x.axisName, q.questionText, q.gapStatement, q.recommendation].join(' ').toLowerCase().includes(word));
    const list = a.gaps.axes.filter(x => !axis.value || x.axisId === axis.value).map(x => ({ ...x, gaps: x.gaps.filter(q => fits(x, q)), custom: customOf(a, x).filter(q => fits(x, q)) })).filter(x => x.gaps.length || x.custom.length || !filtered);
    body.replaceChildren(...list.map(x => { const count = x.gaps.length + x.custom.length, average = Math.round([...x.gaps, ...x.custom].reduce((t, q) => t + q.gapPercent, 0) / count * 10) / 10; n += count; return el('details', { open: true }, el('summary', {}, tile('layers'), el('strong', {}, x.axisName), count ? [el('span', { class: 'tag flat' }, 'عدد الفجوات: ' + count), el('span', { class: 'tag critical flat' }, 'متوسط الفجوة: ' + P.pct(average))] : el('span', { class: 'tag paid' }, 'لا توجد فجوات')),
      x.gaps.length ? [el('div', { class: 'columns', 'aria-hidden': 'true' }, el('span', {}, 'الفجوة'), el('span', {}, 'التوصية')), el('ol', { class: 'gaps' }, x.gaps.map((q, i) => el('li', {}, el('div', {}, el('b', { class: 'num' }, String(i + 1)), el('strong', {}, statement(q)), el('p', { class: 'hint' }, 'السؤال: ' + q.questionText), P.size(q.gapPercent)), el('div', {}, q.recommendation ? P.bullets(q.recommendation) : el('p', { class: 'hint' }, 'لم تتم إضافة توصية معتمدة لهذا السؤال بعد.')))))] : el('p', { class: 'hint' }, count ? '' : 'لم تظهر فجوات تستدعي المعالجة ضمن هذا المحور.'),
      x.custom.length > 0 && el('p', { class: 'hint' }, `منها في الأسئلة المخصصة: ${x.custom.length}. تفاصيلها في قسم فجوات الأسئلة المخصصة أدناه.`)); }));
    if (!list.length) body.replaceChildren(el('p', { class: 'empty' }, 'لا توجد نتائج مطابقة. غيّر المحور أو المستوى أو عبارة البحث.'));
    found.textContent = 'عدد الفجوات الظاهرة: ' + n; filterCustom(list);
  }
  // hidden, not drawn again, so a recommendation being written is not lost
  function filterCustom(list) {
    const shown = new Set(list.flatMap(x => x.custom)), items = custom.querySelectorAll('.alone');
    a.gaps.customQuestions.forEach((q, i) => { if (items[i]) items[i].hidden = !shown.has(q); }); custom.hidden = !shown.size;
  }
  function drawCustom() {
    custom.replaceChildren(cardHead('question', 'فجوات الأسئلة المخصصة', 'هذه الأسئلة أضافتها الشركة، فتوصياتها يكتبها مسؤول الدراسة.'), ...a.gaps.customQuestions.map((q, i) => {
      const id = 'c' + i, text = el('textarea', { id, rows: 3, maxlength: 3000, disabled: !canEdit, placeholder: 'اكتب التوصية هنا' }), msg = el('div', { role: 'status' }); text.value = q.recommendation;
      const save = async () => {
        if (!text.value.trim()) { msg.replaceChildren(el('p', { class: 'msg err' }, 'اكتب التوصية قبل الحفظ.')); return text.focus(); }
        try {
          await busy('جارٍ حفظ التوصية', () => EngData.saveRecommendation(study.id, q.questionId, text.value.trim()));
          if (!q.recommendation) a.gaps.summary.recommendationCount++; q.recommendation = text.value.trim(); figures(); msg.replaceChildren(el('p', { class: 'msg ok' }, 'حُفظت التوصية.'));
        } catch (e) { msg.replaceChildren(el('p', { class: 'msg err' }, message(e))); }
      };
      return el('div', { class: 'alone' }, el('div', { class: 'axis-head' }, el('label', { for: id }, q.questionText), P.size(q.gapPercent)), text, el('p', { class: 'print-only' }, q.recommendation), msg, canEdit && el('button', { type: 'button', class: 'alt', onclick: save }, 'حفظ التوصية'));
    }));
  }
  async function excel() {
    const level = p => EngCore.severity(p).label;
    try {
      a = await busy('جارٍ تجهيز ملف إكسل', async () => {
        const f = await EngData.analysis(sb, study);
        await EngExcel.save('الفجوات والتوصيات - ' + study.name, [
          ['ملخص الدراسة', [['تقرير الفجوات والتوصيات'], [], ['اسم الدراسة', study.name], ['اسم العميل', org.name], ['فترة الدراسة', EngCore.periodLabel(study.period)], ['المشاركات المكتملة', f.completed], ['عدد الفجوات', f.gaps.summary.gapCount], ['المحاور ذات الفجوات', f.gaps.summary.axesWithGaps], ['عدد التوصيات', f.gaps.summary.recommendationCount], ['نسبة المشاركة', f.rate], ['تاريخ التصدير', P.today()], [],
            ['المحور', 'عدد الفجوات', 'متوسط الفجوة %', 'عدد التوصيات'], ...f.gaps.axes.map(x => [x.axisName, x.gaps.length + customOf(f, x).length, x.avgGap, [...x.gaps, ...customOf(f, x)].filter(q => q.recommendation).length])], [32, 40, 18, 16]],
          ['الفجوات والتوصيات', [['المحور', 'السؤال المرجعي', 'صياغة الفجوة', 'حجم الفجوة %', 'مستوى الفجوة', 'التوصية', 'حالة التوصية'], ...f.gaps.axes.flatMap(x => x.gaps.map(q => [x.axisName, q.questionText, statement(q), q.gapPercent, level(q.gapPercent), q.recommendation ? EngExcel.lines(q.recommendation) : 'لم تتم إضافة توصية معتمدة.', q.recommendation ? 'متوفرة' : 'غير متوفرة']))], [26, 45, 55, 14, 14, 80, 14]],
          ...(f.gaps.customQuestions.length ? [['التوصيات المخصصة', [['المحور', 'السؤال المخصص', 'حجم الفجوة %', 'مستوى الفجوة', 'التوصية المخصصة', 'حالة التوصية'], ...f.gaps.customQuestions.map(q => [q.axisName, q.questionText, q.gapPercent, level(q.gapPercent), q.recommendation || 'لم تتم إضافة توصية مخصصة.', q.recommendation ? 'محفوظة' : 'غير محفوظة'])], [26, 45, 14, 14, 70, 14]]] : [])]);
        return f;
      }); figures(); draw();
    } catch (e) { say(message(e)); scrollTo(0, 0); }
  }
  view.replaceChildren(head(el('button', { class: 'alt excel', id: 'excel', onclick: excel }, icon('download'), 'تصدير إكسل'), el('button', { id: 'print', onclick: () => { drawCustom(); draw(); all(true); print(); } }, icon('download'), 'طباعة التقرير أو حفظه')), P.studyFacts(org, study, a), summary,
    el('section', { class: 'card' }, cardHead('target', 'الفجوات والتوصيات حسب المحاور', 'الفجوة = غير موافق + غير موافق بشدة. تظهر من 25% فأكثر، ولا تدخل فيها الإجابات المحايدة.'),
      el('div', { class: 'filters no-print' }, axis, size, search, el('button', { type: 'button', class: 'alt', onclick: () => all(true) }, 'توسيع الكل'), el('button', { type: 'button', class: 'alt', onclick: () => all(false) }, 'طي الكل')), found, body), custom,
    el('div', { class: 'next' }, el('a', { class: 'btn', href: go('initiatives') }, 'الانتقال إلى المبادرات')));
  figures(); drawCustom(); draw();
});
