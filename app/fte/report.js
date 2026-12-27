// Final report: need, gaps and top workload sources; Excel, printing and approval (Report.html in the Google tool).
(function () {
  const { el, busy, message } = PSH, view = FTEPage.view, feedback = el('div', { role: 'alert' }), content = el('div', {}, el('div', { class: 'skeleton' }));
  const n = (v, d = 0) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), signed = v => (v > 0 ? '+' : '') + n(v, 2), NOUN = { few: 'موظفين', many: 'موظفاً' }, plural = new Intl.PluralRules('ar');
  const people = v => { const c = FTECore.roundedEmployees(v), t = c === 1 ? 'موظف واحد' : c === 2 ? 'موظفان' : `${n(c)} ${NOUN[plural.select(c)] || 'موظف'}`; return v < 0 && c ? `(انخفاض: ${t})` : `(${t})`; };   // the sign was missing in the original (ف5)
  const gap = v => v > 0 ? ['paid', 'فائض'] : v < 0 ? ['expired', 'عجز'] : ['', 'متوازن'];
  const status = el('span', { class: 'tag' }), say = (t, kind) => { feedback.replaceChildren(el('p', { class: 'msg ' + kind }, t)); feedback.scrollIntoView({ block: 'nearest' }); };
  let ctx, report;
  view.append(el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'التقرير النهائي'), el('p', { class: 'lead' }, 'نتائج تحليل عبء العمل والاحتياج الوظيفي بناءً على بيانات الوحدات التنظيمية المستلمة ضمن الدراسة الحالية.')), status), feedback, content);

  const table = (heads, rows, empty, cls = '') => el('div', { class: 'frame' }, el('table', { class: 'stack lines dark ' + cls }, el('thead', {}, el('tr', {}, heads.map(t => el('th', { scope: 'col' }, t)))),
    el('tbody', {}, rows.length ? rows.map((r, i) => el('tr', {}, [String(i + 1), ...r].map((x, j) => el('td', { 'data-label': heads[j] }, x)))) : el('tr', {}, el('td', { colspan: heads.length, class: 'empty' }, empty)))));
  const part = (title, note, count, body) => el('section', { class: 'card part flush' }, el('div', { class: 'part-head' }, el('div', {}, el('h2', {}, title), el('p', { class: 'lead' }, note)), el('span', { class: 'pill' }, 'العدد: ' + count)), body);
  const ltr = t => el('bdi', { dir: 'ltr' }, t), gapTag = v => el('span', { class: 'tag ' + gap(v)[0] }, gap(v)[1], ' ', ltr(signed(v)));
  const kpi = (tone, label, value, rounded, unit, tag) => el('div', { class: 'card kpi bar ' + tone }, el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, ltr(value), rounded && el('small', {}, ' ', rounded)), tag || el('div', { class: 'hint' }, unit));

  function draw() {
    const { study: s, summary: k } = report, done = ctx.study.status === 'مكتملة'; status.textContent = ctx.study.status; status.className = 'tag ' + (FTEPage.TAG[ctx.study.status] || '');
    const fact = (label, v) => el('div', {}, el('span', {}, label), el('strong', {}, v)), locked = ctx.org.role === 'viewer';
    const whole = gap(FTECore.roundedEmployees(Math.abs(k.currentGap)) ? k.currentGap : 0);   // a gap that rounds to no employees is called balanced (owner's decision)
    content.replaceChildren(
      el('div', { class: 'card factors strip six' }, fact('اسم الجهة', ctx.org.name), fact('فترة الدراسة', ctx.study.period_label), fact('الدراسة', ctx.study.name), fact('عدد الوحدات التنظيمية', n(s.totalUnits)), fact('عدد الوحدات المستجيبة', n(s.respondedUnits)), fact('نسبة الاستجابة', n(s.responseRate) + '%')),
      s.respondedUnits < s.totalUnits ? el('p', { class: 'msg warn' }, 'لم تكتمل ردود جميع الوحدات التنظيمية. التقرير الحالي مبني على البيانات المستلمة حتى الآن.') : '',
      el('div', { class: 'kpis five' }, kpi('navy', 'إجمالي عدد الموظفين الحاليين', n(k.totalHeadcount), '', 'موظف'), kpi('green', 'إجمالي الاحتياج الحالي', n(k.currentFte, 2), people(k.currentFte), 'بدوام كامل'),
        kpi({ paid: 'green', expired: 'red' }[whole[0]] || '', 'الفجوة الحالية', signed(k.currentGap), people(Math.abs(k.currentGap)), '', el('span', { class: 'tag ' + whole[0] }, whole[1])), kpi('amber', 'الاحتياج المستقبلي الإضافي', n(k.futureAdditionalFte, 2), people(k.futureAdditionalFte), 'بدوام كامل'),
        kpi('blue', 'العدد الوظيفي المقترح', n(k.recommendedHeadcount), '', el('span', {}, 'من احتياج كلي ', ltr(n(k.futureTotalFte, 2))))),
      part('نتائج الوحدات التنظيمية', 'الاحتياج والفجوات الحالية والمستقبلية لكل وحدة تنظيمية مستجيبة.', report.units.length, table(['#', 'الوحدة التنظيمية', 'الموظفون الحاليون', 'الاحتياج الحالي', 'الفجوة الحالية', 'الاحتياج المستقبلي الإضافي', 'الفجوة المستقبلية'],
        report.units.map(u => [el('strong', {}, u.unitName), n(u.currentHeadcount), n(u.currentFte, 2), gapTag(u.currentGap), ltr(signed(u.futureAdditionalFte)), gapTag(u.futureGap)]), 'لا توجد وحدات مستجيبة لعرض نتائجها.', 'results')),
      el('div', { class: 'lower' }, part('أعلى مصادر عبء العمل', 'أعلى الأعمال استهلاكًا للوقت على مستوى الدراسة.', report.topTasks.length, table(['#', 'الوحدة التنظيمية', 'اسم الإجراء / المهمة', 'الساعات السنوية', 'نسبتها من عبء الوحدة'], report.topTasks.map(t => [t.unitName, t.taskName, n(t.annualHours, 2), n(t.unitContributionPercent, 1) + '%']), 'لا توجد بيانات أعمال حالية كافية.')),
        part('الوحدات غير المكتملة', 'الوحدات التي لم ترد بعد، أو أُرسلت للتدقيق أو التعديل ولم تنتهِ. التدقيق اختياري.', report.incompleteUnits.length, table(['#', 'الوحدة التنظيمية', 'الحالة'], report.incompleteUnits.map(u => [u.unitName, u.reason]), 'جميع الوحدات مكتملة.'))),
      el('div', { class: 'card part band' }, el('h2', {}, 'طريقة تقريب الاحتياج إلى عدد الموظفين'), el('p', { class: 'lead' }, 'تبقى القيمة العشرية لأغراض التحليل، وتُقرّب إلى عدد موظفين لاتخاذ القرار الوظيفي. إذا كان الجزء العشري 0.30 أو أكبر يكون التقريب إلى الأعلى، وإذا كان أقل فإلى الأدنى.')),
      el('div', { class: 'card part no-print' }, el('h2', {}, 'اعتماد التقرير النهائي'), el('p', { class: 'lead' }, 'عند الاعتماد تتحول حالة الدراسة إلى "مكتملة"، ويبقى التقرير متاحًا للعرض والتصدير، وتبقى أجزاء الدراسة متاحة للتحديث عند الحاجة.'),
        el('div', { class: 'actions' }, el('button', { disabled: done || locked, title: locked ? 'صلاحيتك مشاهدة فقط' : null, onclick: ask }, done ? 'تم اعتماد التقرير' : 'اعتماد التقرير النهائي'), el('button', { class: 'alt green', onclick: excel }, 'تصدير إكسل'), el('button', { class: 'alt red', onclick: () => print() }, 'طباعة التقرير'), el('a', { class: 'btn alt', href: FTEPage.link(ctx.org.id, 'followup.html', ctx.study.id) }, 'العودة إلى متابعة الردود'))));
  }
  async function excel() { feedback.replaceChildren(); try { await FTEExcel.save(FTEExport.final({ org: ctx.org.name, code: ctx.study.code, period_label: ctx.study.period_label }, report)); say('تم إنشاء ملف الإكسل.', 'ok'); } catch (e) { say(message(e), 'err'); } }
  function ask() {
    const missing = report.study.totalUnits - report.study.respondedUnits;
    const box = el('dialog', { 'aria-labelledby': 'okTitle' }, el('h2', { id: 'okTitle' }, 'اعتماد التقرير النهائي'), el('p', {}, 'هل أنت متأكد من اعتماد التقرير النهائي؟ ستتحول حالة الدراسة إلى "مكتملة"، ويبقى التقرير وجميع أجزاء الدراسة متاحة لاحقًا.'), missing > 0 && el('p', { class: 'msg warn' }, 'وحدات لم يصل ردها بعد: ' + missing + ' من ' + report.study.totalUnits + '.'), el('div', { class: 'row' }, el('button', { onclick: approve }, 'نعم، اعتماد التقرير'), el('button', { class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    async function approve() { box.close(); try { await busy('جارٍ اعتماد التقرير النهائي', () => FTEData.approveReport(ctx.study)); report.study.status = ctx.study.status = 'مكتملة'; FTEPage.drawCard(ctx.study); draw(); say('تم اعتماد التقرير النهائي وتحويل حالة الدراسة إلى مكتملة.', 'ok'); } catch (e) { say(message(e), 'err'); } scrollTo(0, 0); }
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  FTEPage.start(async c => {
    ctx = c; document.title = 'التقرير النهائي - ' + c.org.name + ' - ' + c.study.code;   // the name a browser gives to a saved PDF
    status.textContent = c.study.status;
    if (!(Number(c.study.available_annual_hours) > 0)) { content.replaceChildren(el('div', { class: 'card' }, el('p', {}, 'لا يمكن احتساب التقرير النهائي قبل اعتماد منهجية الدراسة واحتساب الطاقة السنوية المتاحة للموظف.'), el('a', { class: 'btn', href: FTEPage.link(c.org.id, 'methodology.html', c.study.id) }, 'فتح المنهجية'))); return; }
    report = FTECore.finalReport(c.study, (await FTEData.detailedUnits(c.sb, c.study)).detailed); draw();
  });
})();
