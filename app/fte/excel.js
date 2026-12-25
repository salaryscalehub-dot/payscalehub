// Turns the sheets of core/export.js into an Excel file and downloads it. The library is loaded on first use only.
window.FTEExcel = (function () {
  let library;
  const load = () => library = library || new Promise((done, failed) => document.head.append(PSH.el('script', { src: '../salary-scale/vendor/xlsx.mini.min.js', onload: done, onerror: () => { library = null; failed(new Error('تعذر تجهيز ملف الإكسل. حاول مرة أخرى.')); } })));
  function sheet({ rows, head, formats }) {
    const s = XLSX.utils.aoa_to_sheet(rows), last = rows[head].length - 1;
    for (const c in formats) for (let r = head + 1; r < rows.length; r++) { const x = s[XLSX.utils.encode_cell({ r, c: Number(c) })]; if (x && x.t === 'n') x.z = formats[c]; }
    s['!cols'] = rows[head].map((_, c) => ({ wch: Math.min(Math.max(12, ...rows.slice(head).map(r => String(r[c] ?? '').length + 2)), 38) }));
    if (head) s['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: last } }];
    return s;
  }
  const save = file => PSH.busy('جارٍ تجهيز ملف الإكسل', async () => {
    await load(); const book = XLSX.utils.book_new(); book.Workbook = { Views: [{ RTL: true }] };
    file.sheets.forEach(x => XLSX.utils.book_append_sheet(book, sheet(x), x.name)); XLSX.writeFile(book, file.fileName);
  });
  return { save };
})();
