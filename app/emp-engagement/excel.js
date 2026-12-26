// Writes an Excel file. The library is loaded on the first export only.
window.EngExcel = (function () {
  let library;
  const load = () => library = library || new Promise((done, failed) => document.head.append(PSH.el('script', { src: 'vendor/xlsx.mini.min.js', onload: done, onerror: () => { library = null; failed(new Error('تعذر تجهيز ملف التصدير. حاول مرة أخرى.')); } })));
  const lines = text => { const list = String(text).split(/(?:\r?\n)+|•/).map(x => x.trim()).filter(Boolean); return list.map(x => '• ' + x).join('\n'); };
  // sheets: [[name, rows, column widths, { merges, filter } if any]]. Cells are written as values, never as formulas.
  async function save(file, sheets) {
    await load(); const book = XLSX.utils.book_new(); book.Workbook = { Views: [{ RTL: true }] };
    for (const [name, rows, widths, more] of sheets) { const s = XLSX.utils.aoa_to_sheet(rows); s['!cols'] = widths.map(wch => ({ wch })); if (more) { s['!merges'] = more.merges; s['!autofilter'] = { ref: more.filter(XLSX.utils.encode_cell) }; } XLSX.utils.book_append_sheet(book, s, name); }
    XLSX.writeFile(book, file.replace(/[\\/:*?"<>|]/g, '-') + '.xlsx');
  }
  return { save, lines };
})();
