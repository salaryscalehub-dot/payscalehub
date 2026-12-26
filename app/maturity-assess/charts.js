// Small drawings shared by the result pages. No library: shapes are SVG, widths are set from script (the page allows no inline styles).
window.MATCharts = (function () {
  const { el } = PSH, { calc } = MATCore, NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v)); n.append(...kids.flat()); return n; };
  const level = score => el('span', { class: 'mat-level ' + calc.getMaturityColorClass(score) }, calc.getMaturityLevel(score));
  function bar(score, percent) {
    const fill = el('i'); fill.style.width = (percent == null ? score / 5 * 100 : percent) + '%';
    return el('div', { class: 'mat-bar ' + calc.getMaturityColorClass(score), 'aria-hidden': 'true' }, fill);
  }
  const PRIORITY = { 'عالية': 'expired', 'متوسطة': 'trial', 'منخفضة': 'info' };
  const priority = p => el('span', { class: 'tag ' + PRIORITY[p.text] }, 'الأولوية: ' + p.text);

  // items: [{ name, score }], drawn clockwise from the top.
  function radar(items) {
    const C = [170, 125], R = 84, at = (i, v) => { const a = Math.PI * 2 * i / items.length - Math.PI / 2; return [C[0] + Math.cos(a) * R * v / 5, C[1] + Math.sin(a) * R * v / 5]; };
    const ring = f => items.map((x, i) => at(i, f(x)).map(n => n.toFixed(1)).join()).join(' ');
    return svg('svg', { viewBox: '0 0 340 250', class: 'mat-radar', role: 'img', 'aria-label': items.map(x => `${x.name} ${x.score.toFixed(2)} من 5`).join('، ') },
      [1, 2, 3, 4, 5].map(v => svg('polygon', { points: ring(() => v), class: 'grid' })),
      items.map((x, i) => { const [a, b] = at(i, 5); return svg('line', { x1: C[0], y1: C[1], x2: a, y2: b, class: 'grid' }); }),
      svg('polygon', { points: ring(x => x.score), class: 'area' }),
      items.map((x, i) => { const [a, b] = at(i, x.score); return svg('circle', { cx: a, cy: b, r: 4, class: 'dot' }); }),
      items.map((x, i) => { const [a, b] = at(i, 5), side = Math.abs(a - C[0]) > 10; const t = svg('text', { x: side ? a + Math.sign(a - C[0]) * 42 : a, y: side ? b + 4 : b + (b < C[1] ? -12 : 22), 'text-anchor': 'middle' }); t.textContent = x.name; return t; }));
  }
  // Fills from the right, like the bars.
  function gauge(percent) {
    const d = 'M195 105 A85 85 0 0 0 25 105';
    return svg('svg', { viewBox: '0 0 220 115', class: 'mat-gauge', 'aria-hidden': 'true' }, svg('path', { d, class: 'back' }), svg('path', { d, class: 'value', pathLength: 100, 'stroke-dasharray': `${percent} 200` }));
  }
  return { level, bar, priority, radar, gauge };
})();
