// The spreadsheet file of the report. MATExport.save(rows, fileName), rows = MATCore.calc.exportRows(...).
window.MATExport = (function () {
  let library = null;
  const load = () => library = library || new Promise((done, failed) => document.head.append(PSH.el('script', { src: 'vendor/xlsx.mini.min.js', onload: done, onerror: () => { library = null; failed(new Error('تعذر تحميل أداة التصدير. تحقق من الإنترنت وحاول مرة أخرى.')); } })));

  // The free edition of the library writes no styles and no fixed rows, so they are added to the finished file:
  // style 1 (bold white on navy) for row 1 of every sheet, and row 1 stays in view while scrolling.
  function dressHeader(bytes) {
    const { CFB } = XLSX, zip = CFB.read(bytes, { type: 'buffer' }), decode = new TextDecoder(), encode = new TextEncoder();
    const edit = (path, change) => { const file = CFB.find(zip, path); file.content = encode.encode(change(decode.decode(new Uint8Array(file.content)))); file.size = file.content.length; };
    edit('/xl/styles.xml', x => x
      .replace(/<fonts count="1">(.*?)<\/fonts>/, '<fonts count="2">$1<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts>')
      .replace(/<fills count="2">(.*?)<\/fills>/, '<fills count="3">$1<fill><patternFill patternType="solid"><fgColor rgb="FF123552"/><bgColor indexed="64"/></patternFill></fill></fills>')
      .replace(/<cellXfs count="1">(.*?)<\/cellXfs>/, '<cellXfs count="2">$1<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>'));
    zip.FullPaths.filter(p => /worksheets\/sheet\d+\.xml$/.test(p)).forEach(p => edit(p.replace(/^Root Entry/, ''), x => x
      .replace(/<sheetView ([^>]*)\/>/, '<sheetView $1><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>')
      .replace(/<row r="1".*?<\/row>/, row => row.replace(/<c r=/g, '<c s="1" r='))));
    return new Uint8Array(CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }));
  }

  async function save(rows, name) {
    await load(); const book = XLSX.utils.book_new();
    const add = (title, data, widths) => { const s = XLSX.utils.aoa_to_sheet(data); s['!cols'] = widths.map(wch => ({ wch })); s['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length - 1, c: widths.length - 1 } }) }; XLSX.utils.book_append_sheet(book, s, title); };
    add('المبادرات', rows.initiatives, [16, 20, 45, 16, 18]); add('التوصيات', rows.recommendations, [28, 16, 45, 20, 18, 30, 12, 90]);
    book.Workbook = { Views: [{ RTL: true }] };
    const url = URL.createObjectURL(new Blob([dressHeader(new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' })))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = PSH.el('a', { href: url, download: name.replace(/[\\/:*?"<>|]/g, ' ') });
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return { save };
})();
