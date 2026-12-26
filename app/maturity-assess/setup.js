// Study settings: a new study, or an existing one when the address has ?study=.
(function () {
  const { el, busy, message } = PSH;
  const TYPES = ['حكومي', 'شبه حكومي', 'خاص', 'غير ربحي'], TARGETS = ['المنظمة ككل', 'إدارة محددة'];
  const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const NEW = { study_name: '', organization_type: '', assessment_target: TARGETS[0], department_name: '', assessor_name: '', assessor_title: '', assessment_date: today() };

  function draw({ sb, org, canEdit, view, study, lockBar }) {
    const start = study || NEW, readOnly = !canEdit;
    const text = (name, title, hint, more) => el('div', { class: 'mat-field' }, el('label', { for: name }, title), el('input', { id: name, name, maxlength: 200, value: start[name], placeholder: hint, disabled: readOnly, ...more }));
    const choice = (name, title, values) => el('fieldset', { class: 'mat-field mat-choice', disabled: readOnly }, el('legend', {}, title),
      el('div', {}, values.map((v, i) => el('label', {}, el('input', { type: 'radio', name, value: v, checked: start[name] === v, id: name + i }), el('span', {}, v)))));
    const department = text('department_name', 'اسم الإدارة', 'اكتب اسم الإدارة'), note = el('div', { role: 'alert' });
    const save = el('button', { type: 'submit' }, 'حفظ ومتابعة');
    const form = el('form', { class: 'card mat-form', novalidate: true },
      text('study_name', 'اسم الدراسة', 'مثال: تقييم النضج التشغيلي 2026'),
      el('div', { class: 'mat-field' }, el('span', { class: 'mat-label' }, 'اسم المنظمة'), el('p', { class: 'mat-fixed' }, org.name, el('span', {}, 'من معلومات الشركة'))),
      choice('organization_type', 'نوع المنظمة', TYPES), choice('assessment_target', 'نطاق التقييم', TARGETS), department,
      el('div', { class: 'mat-three' }, text('assessor_name', 'اسم المقيّم', 'اسم المقيّم'), text('assessor_title', 'المسمى الوظيفي', 'المسمى الوظيفي'),
        text('assessment_date', 'تاريخ التقييم', '', { type: 'date', min: '2000-01-01', max: '2100-12-31' })),
      note, MATPage.pager(el('a', { class: 'btn alt', href: MATPage.url('studies', org.id) }, 'العودة إلى لوحة الدراسات'),
        canEdit ? save : study && el('a', { class: 'btn', href: MATPage.url('methodology', org.id, study.id) }, 'شرح المنهجية')));
    const values = () => { const f = new FormData(form); return Object.fromEntries(Object.keys(NEW).map(k => [k, String(f.get(k) || '').trim()])); };
    const showDepartment = () => { department.hidden = values().assessment_target !== TARGETS[1]; };
    form.addEventListener('change', showDepartment); showDepartment();
    form.addEventListener('input', ev => { const f = ev.target.closest('.is-missing'); if (!f) return; f.classList.remove('is-missing'); if (!form.querySelector('.is-missing')) note.replaceChildren(); });
    let kept = JSON.stringify(values()), id = study && study.id;
    const dirty = () => canEdit && JSON.stringify(values()) !== kept;

    // Returns the study id, or null after showing what is missing.
    async function store() {
      const v = values(); note.replaceChildren(); form.querySelectorAll('.is-missing').forEach(x => x.classList.remove('is-missing'));
      if (v.assessment_target !== TARGETS[1]) v.department_name = '';
      const missing = Object.keys(NEW).filter(k => !v[k] && (k !== 'department_name' || v.assessment_target === TARGETS[1]));
      if (missing.length) {
        missing.forEach(k => form.elements[k][0] ? form.elements[k][0].closest('.mat-field').classList.add('is-missing') : form.elements[k].closest('.mat-field').classList.add('is-missing'));
        note.replaceChildren(el('p', { class: 'msg err' }, 'يرجى تعبئة الحقول المحددة بالأحمر.')); (form.elements[missing[0]][0] || form.elements[missing[0]]).focus(); return null;
      }
      if (!form.elements.assessment_date.validity.valid) {
        form.elements.assessment_date.closest('.mat-field').classList.add('is-missing'); note.replaceChildren(el('p', { class: 'msg err' }, 'تاريخ التقييم غير صحيح. اختر تاريخاً بين سنتي 2000 و2100.')); form.elements.assessment_date.focus(); return null;
      }
      try { id = await busy('جارٍ حفظ إعدادات الدراسة', () => MATData.saveStudy(sb, org.id, id, v)); kept = JSON.stringify(values()); return id; }
      catch (e) { note.replaceChildren(el('p', { class: 'msg err' }, message(e).includes('العثور') ? 'لم تُحفظ الدراسة، لأنها حُذفت من نافذة أخرى. ارجع إلى لوحة الدراسات.' : 'تعذر حفظ الدراسة. ' + message(e))); return null; }
    }
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); if (save.disabled) return; save.disabled = true;
      const saved = await store(); save.disabled = false;
      if (saved) location.href = MATPage.url('methodology', org.id, saved);
    });

    addEventListener('beforeunload', ev => { if (dirty()) ev.preventDefault(); });
    MATPage.beforeLeave = async () => {
      if (!dirty()) return true;
      const answer = await MATPage.ask('تعديلات غير محفوظة', 'لديك تعديلات غير محفوظة في إعدادات الدراسة.', [['save', 'حفظ التغييرات والمتابعة'], ['leave', 'المتابعة بدون حفظ'], ['', 'البقاء في الصفحة']]);
      if (answer === 'save') return !!await store();
      if (answer === 'leave') kept = JSON.stringify(values());
      return !!answer;
    };

    view.replaceChildren(
      study ? MATPage.head('إعدادات التقييم', 'البيانات الأساسية للدراسة.', study)
        : el('div', { class: 'mat-head' }, el('div', {}, el('h1', {}, 'إنشاء دراسة جديدة'), el('p', { class: 'lead' }, 'أدخل البيانات الأساسية قبل الانتقال إلى شرح المنهجية وبدء التقييم.'))),
      lockBar || '', el('div', { class: 'mat-setup' }, form, el('aside', { class: 'card mat-about' }, el('h2', {}, 'تقييم مبني على منهجية تشغيلية واضحة'),
        el('p', {}, 'يعتمد التقييم على أربعة محاور رئيسية وتسعة عشر معياراً فرعياً، بهدف قياس مستوى النضج الحالي وتحديد الفجوات القابلة للتحسين.'),
        el('dl', {}, [['4', 'محاور'], ['19', 'معياراً'], ['5', 'مستويات نضج']].map(([n, t]) => el('div', {}, el('dt', {}, n), el('dd', {}, t)))))));
  }
  if (MATPage.studyId) MATPage.startStudy(draw);
  else MATPage.start(async ctx => ctx.canEdit ? draw(ctx) : ctx.view.replaceChildren(el('div', { class: 'card' }, el('h1', {}, 'إنشاء الدراسات غير متاح لك'), el('p', {}, 'صلاحيتك في هذه الشركة هي العرض فقط.'))));
})();
