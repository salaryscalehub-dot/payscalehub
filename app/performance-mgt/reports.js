// Page 8: results of every employee, with print and Excel. Figures come from getEvaluationReportsData and getEvaluationReportEmployeeDetails (core).
PERPage.start(async ({ sb, study, say }) => {
  const { el, busy, message } = PSH, db = PERData.active(study, await PERData.load(sb, study, ['employees', 'competencies', 'goals', 'evaluations', 'scores', 'results', 'responses'])), core = PERCore.server(db), data = core.getEvaluationReportsData(study.id), s = data.stats;
  const score = v => v === null || v === undefined || v === '' ? '—' : Number(v).toFixed(2), rounded = v => v === null || v === undefined || v === '' ? '' : Math.round(v * 100) / 100;
  const bars = (title, rows, tone) => { const max = Math.max(1, ...rows.map(r => r.value)); return el('div', { class: 'card' }, el('h3', {}, title), rows.length ? el('ul', { class: 'bars ' + tone }, rows.map(r => { const fill = el('i'); fill.style.width = r.value / (title.includes('متوسط') ? 100 : max) * 100 + '%'; const shown = String(r.display === undefined ? r.value : r.display); return el('li', { title: r.label + ': ' + shown }, el('span', {}, r.label), el('div', { class: 'track', 'aria-hidden': 'true' }, fill), el('b', {}, shown)); })) : el('p', { class: 'hint' }, 'لا توجد نتائج مكتملة حتى الآن.')); };
  const TAG = { 'مكتمل': 'paid', 'غير مكتمل': 'expired', 'تم الاطلاع': 'paid', 'اعتراض': 'expired', 'مفتوح': 'expired', 'قيد المعالجة': 'trial', 'تم الحل': 'paid' }, tag = t => el('span', { class: 'tag ' + (TAG[t] || '') }, t);
  const FILTERS = [['department', 'الإدارة', data.departments], ['completion', 'اكتمال التقييم', ['مكتمل', 'غير مكتمل']], ['response', 'رد الموظف', ['تم الاطلاع', 'اعتراض', 'لم يرد']], ['objectionStatus', 'حالة الاعتراض', ['مفتوح', 'قيد المعالجة', 'تم الحل', ['لا يوجد', 'لا يوجد اعتراض']]]].map(([key, label, list]) => ({ key, label, node: el('select', { id: key, onchange: () => draw() }, PERPage.options('الكل', list)) }));
  const search = el('input', { type: 'search', id: 'search', placeholder: 'الاسم أو الرقم الوظيفي', oninput: () => draw() }), shownCount = el('span', { class: 'hint' });
  const rows = () => { const q = search.value.trim().toLowerCase(); return data.rows.filter(r => FILTERS.every(f => !f.node.value || r[f.key] === f.node.value) && (!q || (r.name + ' ' + r.number).toLowerCase().includes(q))); };
  const lead = data.hasSupervisors, list = PERPage.table(['الموظف', 'الإدارة', 'الاكتمال', 'الأهداف', 'السلوكية', 'الفنية', lead && 'القيادية', 'النتيجة النهائية', 'رد الموظف', 'الاعتراض', 'الإجراءات'].filter(Boolean), r => [[el('strong', {}, r.name), ' ', el('small', {}, el('bdi', {}, r.number))], r.department, tag(r.completion), score(r.goalsScore), score(r.behavioralScore), score(r.technicalScore), lead && score(r.leadershipScore), el('strong', { class: 'final' }, score(r.finalScore)), tag(r.response), r.objectionStatus === 'لا يوجد' ? '—' : tag(r.objectionStatus), el('div', { class: 'foot' }, el('button', { class: 'alt blue', type: 'button', onclick: () => details(r) }, 'تفاصيل'), ready(r) && el('button', { class: 'alt green', type: 'button', onclick: () => links.send([r.number], 'إرسال النتيجة بالبريد') }, 'إرسال النتيجة'))].filter(x => x !== false), 'لا توجد نتائج مطابقة.');
  // The study manager decides when an employee is told: nothing is sent when a result is issued. The saved time is Riyadh time (data.js).
  const issued = new Map(db['النتائج النهائية'].map(r => [r['الرقم الوظيفي للموظف'], r['وقت إصدار التقرير'].replace(' ', 'T') + '+03:00'])), ready = r => r.completion === 'مكتمل' && links.send && links.has(r.number);
  const sendAll = () => { say(''); const to = rows().filter(r => ready(r) && !links.mailed(r.number, issued.get(r.number))).map(r => r.number); if (to.length) links.send(to, 'إرسال النتائج بالبريد'); else say('لا توجد نتائج صادرة لم تُرسل بين الموظفين المعروضين.', 'info'); };
  const draw = () => { const r = rows(); shownCount.textContent = 'عدد النتائج المعروضة: ' + r.length; list.draw(r); };
  function details(r) {
    const d = core.getEvaluationReportEmployeeDetails(study.id, r.number), t = PERPage.table(['نوع البند', 'البند', ...d.evaluators.map(e => e.role + (d.evaluators.length > 1 ? ' (' + e.weight + '%)' : '')), 'الملاحظات'], i => [PERPage.type(i.type), i.title, ...d.evaluators.map(e => score(i.scores[e.number])), el('div', { class: 'long' }, i.notes.join(' | ') || '—')], 'لا توجد تفاصيل محفوظة لهذا الموظف.');
    const box = el('dialog', { class: 'wide', 'aria-label': 'تفاصيل التقييم' }, el('div', { class: 'head' }, el('div', {}, el('h2', {}, r.name), el('p', { class: 'lead' }, r.department + '، النتيجة النهائية: ' + score(r.finalScore))), el('button', { class: 'alt', type: 'button', onclick: () => box.close() }, 'إغلاق')), t.node);
    t.draw(d.items); box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal();
  }
  const run = work => async () => { say(''); if (!rows().length) return say('لا توجد نتائج مطابقة للتصدير.'); try { await busy('جارٍ تجهيز الملف', work); } catch (e) { say(message(e)); } };
  const summary = run(() => PERPage.excel('نتائج ' + study.study_name, 'النتائج', { rows: [['الموظف', 'الرقم الوظيفي', 'الإدارة', 'حالة اكتمال التقييم', 'نتيجة الأهداف', 'الجدارات السلوكية', 'الجدارات الفنية', ...(lead ? ['الجدارات القيادية'] : []), 'النتيجة النهائية', 'حالة رد الموظف', 'حالة الاعتراض'],
    ...rows().map(r => [r.name, r.number, r.department, r.completion, rounded(r.goalsScore), rounded(r.behavioralScore), rounded(r.technicalScore), ...(lead ? [rounded(r.leadershipScore)] : []), rounded(r.finalScore), r.response, r.objectionStatus])] }));
  // One pair of columns per item (type and title), one row per employee, as in the original.
  const detailed = run(async () => {
    const shown = rows(), groups = new Map(), found = [];
    for (const [i, r] of shown.entries()) {
      if (i % 25 === 0) await new Promise(done => setTimeout(done));          // let the waiting message draw
      const d = core.getEvaluationReportEmployeeDetails(study.id, r.number); found.push(d);
      d.items.forEach(item => { const key = item.type + '\u0000' + item.title; if (!groups.has(key)) groups.set(key, { title: item.type + ': ' + item.title, items: {} }); groups.get(key).items[i] = item; });
    }
    const fixed = ['اسم الموظف', 'الرقم الوظيفي', 'الإدارة', 'حالة التقييم', 'النتيجة النهائية'], all = [...groups.values()];
    await PERPage.excel('تفاصيل ' + study.study_name, 'التفاصيل', {
      rows: [[...fixed, ...all.flatMap(g => [g.title, ''])], [...fixed.map(() => ''), ...all.flatMap(() => ['المدير المباشر', 'المدير الثاني'])],
        ...shown.map((r, i) => [r.name, r.number, r.department, r.completion, rounded(r.finalScore), ...all.flatMap(g => ['المدير المباشر', 'المدير الثاني'].map(role => { const e = found[i].evaluators.find(x => x.role === role); return rounded(g.items[i] && e && g.items[i].scores[e.number]); }))])],
      merges: [...fixed.map((_, c) => ({ s: { r: 0, c }, e: { r: 1, c } })), ...all.map((_, g) => ({ s: { r: 0, c: 5 + g * 2 }, e: { r: 0, c: 6 + g * 2 } }))]
    });
  });
  // Printing shows every matching employee, not only the 50 on screen, with the columns of the original.
  const paper = el('div', { class: 'paper' });
  addEventListener('beforeprint', () => paper.replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, ['الموظف', 'الرقم الوظيفي', 'الإدارة', 'الاكتمال', 'الأهداف', 'السلوكية', 'الفنية', ...(lead ? ['القيادية'] : []), 'النتيجة النهائية', 'رد الموظف', 'الاعتراض'].map(t => el('th', {}, t)))), el('tbody', {}, rows().map(r => el('tr', {}, [r.name, r.number, r.department, r.completion, score(r.goalsScore), score(r.behavioralScore), score(r.technicalScore), ...(lead ? [score(r.leadershipScore)] : []), score(r.finalScore), r.response, r.objectionStatus === 'لا يوجد' ? '—' : r.objectionStatus].map(c => el('td', {}, c))))))));
  addEventListener('afterprint', () => paper.replaceChildren());
  const links = await PERLinks({ sb, study, say, purpose: 'employee', people: PERLinks.people('employee', db['الموظفون'], study) });
  PERPage.show(PERPage.heading('النتائج والتقارير', 'النتائج النهائية المحفوظة لهذه الدراسة.'),
    el('div', { class: 'kpis' }, PERPage.kpi('الموظفون المشمولون', s.total, null, 'users', 'blue', true), PERPage.kpi('التقييمات المكتملة', s.completed, null, 'check', 'green', true), PERPage.kpi('التقييمات غير المكتملة', s.incomplete, null, 'clock', 'red', true), PERPage.kpi('الاعتراضات المفتوحة', s.openObjections, null, 'alert', 'amber', true)),
    el('div', { class: 'charts three' }, bars('متوسط النتيجة حسب الإدارة', data.charts.departments, 'green'), bars('عدد الموظفين حسب النتيجة', data.charts.scores, 'blue'), bars('حالة الاعتراضات', data.charts.objections, 'amber')),
    el('section', {}, el('div', { class: 'head noprint' }, el('div', {}, el('h2', {}, 'نتائج الموظفين'), shownCount), el('div', { class: 'foot' }, links.send && el('button', { type: 'button', onclick: sendAll }, 'إرسال النتائج بالبريد'), el('button', { class: 'alt', type: 'button', onclick: () => print() }, 'طباعة'), el('button', { class: 'alt green', type: 'button', onclick: summary }, 'تصدير إلى إكسل'), el('button', { class: 'alt green', type: 'button', onclick: detailed }, 'تصدير تفصيلي'))),
      el('div', { class: 'filters' }, FILTERS.map(f => el('div', {}, el('label', { for: f.key }, f.label), f.node)), el('div', {}, el('label', { for: 'search' }, 'بحث'), search)), list.node, paper), links);
  draw();
}, { study: true, editors: true });
