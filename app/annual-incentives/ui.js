// Small parts shared by the pages of the annual incentives tool.
window.INCUI = (function () {
  const { el, date } = PSH;
  const TYPES = { Bonus: 'بونص سنوي', Increment: 'زيادة سنوية' };
  const period = (mode, start, end) => mode === 'year' ? 'سنة ' + start.slice(0, 4) : `من ${date(start)} إلى ${date(end)}`;
  const num = (v, digits = 2) => v == null || v === '' || !Number.isFinite(Number(v)) ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: digits });
  // Isolated, because after Arabic words the browser would put the sign on the other side of the number
  const percent = (v, digits) => num(v) === '—' ? '—' : `\u2066${num(v, digits)}%\u2069`;
  // The counted noun: موظف واحد، موظفان، 3 موظفين، 11 موظفاً، 100 موظف. object: after a verb or a noun that governs it.
  const people = (n, object) => { const r = n % 100; return n === 1 ? 'موظف واحد' : n === 2 ? (object ? 'موظفَين' : 'موظفان') : `${num(n)} ${r >= 3 && r <= 10 ? 'موظفين' : r >= 11 ? 'موظفاً' : 'موظف'}`; };
  // Arabic digits typed by the user become ordinary ones
  const digits = v => String(v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/٫/g, '.').replace(/٬/g, '');
  const tag = (text, kind) => el('span', { class: 'tag ' + (kind || '') }, text);
  const table = (head, rows) => el('table', {}, el('thead', {}, el('tr', {}, head.map(h => el('th', { scope: 'col' }, h)))), rows);
  const metric = (label, value, note) => el('div', { class: 'card metric' }, el('span', {}, label), el('strong', {}, value), note && el('small', {}, note));
  const help = (title, ...text) => el('details', { class: 'help' }, el('summary', {}, title), text.map(t => typeof t === 'string' ? el('p', {}, t) : t));
  const list = items => el('ul', {}, items.map(t => el('li', {}, t)));
  const choice = (name, value, label, checked, hint) => el('label', {}, el('input', { type: 'radio', name, value, checked }), el('span', {}, label, hint && el('small', {}, hint)));

  // Rows shown page by page. row(item) returns one <tr>.
  function paged(head, row, empty, size = 25) {
    const body = el('tbody'), info = el('span', { role: 'status' }), prev = el('button', { type: 'button', class: 'alt', onclick: () => show(page - 1) }, 'الصفحة السابقة'), next = el('button', { type: 'button', class: 'alt', onclick: () => show(page + 1) }, 'الصفحة التالية');
    const bar = el('div', { class: 'pager no-print' }, info, prev, next); let items = [], page = 0;
    function show(n) {
      const pages = Math.max(1, Math.ceil(items.length / size)); page = Math.min(Math.max(0, n), pages - 1);
      const part = items.slice(page * size, page * size + size);
      body.replaceChildren(...(part.length ? part.map(row) : [el('tr', {}, el('td', { colspan: head.length, class: 'none' }, typeof empty === 'function' ? empty() : empty))]));
      info.textContent = `${people(items.length)}، صفحة ${page + 1} من ${pages}`; prev.disabled = page === 0; next.disabled = page === pages - 1;
    }
    return { node: [el('div', { class: 'scroll' }, table(head, body)), bar], set(list, keep) { items = list; show(keep ? page : 0); }, everything() { body.replaceChildren(...items.map(row)); }, back: () => show(page) };
  }

  // Resolves to true when the user confirms. With stay, the safe answer is the highlighted one.
  const ask = (title, text, yes, stay) => new Promise(done => {
    let answer = false; const box = el('dialog', { 'aria-labelledby': 'ask_title', onclose: () => { box.remove(); done(answer); } }, el('h2', { id: 'ask_title' }, title), el('p', {}, text),
      el('div', { class: 'row' }, stay && el('button', { type: 'button', onclick: () => box.close() }, stay), el('button', { type: 'button', class: stay && 'alt', onclick: () => { answer = true; box.close(); } }, yes), !stay && el('button', { type: 'button', class: 'alt', onclick: () => box.close() }, 'إلغاء')));
    document.body.append(box); box.showModal();
  });

  // Libraries are loaded only when a file is read or written
  const scripts = {};
  const script = (src, name) => scripts[src] = scripts[src] || new Promise((done, failed) => document.head.append(el('script', { src: 'vendor/' + src, onload: () => done(window[name]), onerror: () => { delete scripts[src]; failed(new Error('تعذر تجهيز مكتبة ملفات إكسل. حاول مرة أخرى.')); } })));

  return { script, TYPES, period, num, percent, people, digits, tag, table, metric, help, list, choice, paged, ask };
})();
window.INCPages = {};
