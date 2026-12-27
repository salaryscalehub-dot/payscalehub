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
  // Drawings of 24 × 24 in the colour of the text beside them. A kind (blue, green, purple, amber, red) is a colour set of tool.css.
  const ICONS = {
    doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 2.7-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.2M18 15c2.2.7 3.5 2.3 3.5 5',
    badge: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13.5 7.5 21l4.5-2.5 4.5 2.5-1.5-7.5', percent: 'M19 5 5 19M7.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM16.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', chart: 'M4 20h16M7 16v-5M12 16V5M17 16V9', building: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01', trend: 'M4 17 10 11l4 4 6-8M15 7h5v5', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2', limits: 'M8 20V5M4.5 8.5 8 5l3.5 3.5M16 4v15M12.5 15.5 16 19l3.5-3.5', up: 'M12 20V5M6 11l6-6 6 6', down: 'M12 4v15M6 13l6 6 6-6',
    wallet: 'M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13.5h.01', scale: 'M12 4v16M7 20h10M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z', money: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 12h.01M17.5 12h.01', upload: 'M12 15V4M8 8l4-4 4 4M4 15v5h16v-5', download: 'M12 4v11M8 11l4 4 4-4M4 15v5h16v-5',
    print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', check: 'M5 12.5 10 17.5 19 7', alert: 'M12 7v6M12 17h.01', info: 'M12 11v6M12 7h.01', question: 'M9 9.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18h.01', table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14', review: 'M5 4h14v16H5zM8 9l1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H16M14.5 15.5H16'
  };
  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v);
    path.setAttribute('d', ICONS[name]); svg.append(path); return svg;
  }
  const tile = name => el('span', { class: 'tile' }, icon(name));
  const metric = (label, value, note, kind, name) => el('div', { class: 'card metric k-' + (kind || 'plain') }, name && tile(name), el('div', {}, el('span', {}, label), el('strong', {}, value), note && el('small', {}, note)));
  // A card with a coloured icon beside its title. band: the title sits on a coloured strip. side: buttons at the end of the title.
  const panel = ({ kind, icon: name, title, hint, band, tint, side, cls }, ...body) => el('section', { class: `card panel k-${kind}${band ? ' band' : ''}${tint ? ' tint' : ''} ${cls || ''}` },
    el('div', { class: 'panel-head' }, tile(name), el('div', {}, el('h2', {}, title), hint && el('p', { class: 'hint' }, hint)), side && el('div', { class: 'side-end' }, side)), band ? el('div', { class: 'panel-body' }, body) : body);
  const texts = list => list.map(t => typeof t === 'string' ? el('p', {}, t) : t);
  // An explanation: open on a wide screen, folded on a phone
  const explain = (kind, name, title, ...text) => el('details', { class: 'explain k-' + kind, open: !matchMedia('(max-width:820px)').matches }, el('summary', {}, tile(name), title), el('div', {}, texts(text)));
  const trio = (...items) => el('div', { class: 'trio' }, items);
  const note = (kind, name, title, ...text) => el('div', { class: 'note k-' + kind }, tile(name), el('div', {}, title && el('strong', {}, title), texts(text)));
  // parts: strings of one or two characters are signs, the others { t: title, s: second line, k: kind, i: icon, result }
  const equation = (...parts) => el('div', { class: 'equation' }, parts.map(p => typeof p === 'string' ? el('span', { class: p === '←' ? 'op arrow' : 'op' }, p) : el('span', { class: `part k-${p.k}${p.result ? ' result' : ''}` }, p.i && icon(p.i), el('strong', {}, p.t), p.s && el('small', {}, p.s))));
  const toggle = (input, text) => { input.classList.add('switch'); return el('label', { class: 'check toggle' }, el('span', {}, text), el('span', { class: 'state', 'aria-hidden': true }), input); };
  const list = items => el('ul', {}, items.map(t => el('li', {}, t)));
  const choice = (name, value, label, checked, hint, sign, more) => el('label', {}, sign && tile(sign), el('input', { type: 'radio', name, value, checked }), el('span', {}, label, hint && el('small', {}, hint), more));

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

  // options: [[value, label]], the first one highlighted. Resolves to the chosen value, or '' when the box is closed.
  const choose = (title, body, options) => new Promise(done => {
    let answer = ''; const box = el('dialog', { 'aria-labelledby': 'choose_title', onclose: () => { box.remove(); done(answer); } }, el('h2', { id: 'choose_title' }, title), body.map(t => el('p', {}, t)),
      el('div', { class: 'stack' }, options.map(([value, text], i) => el('button', { type: 'button', class: i ? 'alt' : null, onclick: () => { answer = value; box.close(); } }, text))));
    document.body.append(box); box.showModal();
  });

  // Libraries are loaded only when a file is read or written
  const scripts = {};
  const script = (src, name) => scripts[src] = scripts[src] || new Promise((done, failed) => document.head.append(el('script', { src: 'vendor/' + src, onload: () => done(window[name]), onerror: () => { delete scripts[src]; failed(new Error('تعذر تجهيز مكتبة ملفات إكسل. حاول مرة أخرى.')); } })));

  return { script, TYPES, period, num, percent, people, digits, tag, table, icon, tile, metric, panel, explain, trio, note, equation, toggle, list, choice, paged, ask, choose };
})();
window.INCPages = {};
