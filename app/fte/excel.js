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
  // The library writes no colours, borders or frozen rows, so they are added to the finished file. Colours are those of the original files.
  const decode = x => new TextDecoder().decode(new Uint8Array(x)), side = s => `<${s} style="thin"><color rgb="FF000000"/></${s}>`;
  function dress(bytes, sheets) {
    const zip = XLSX.CFB.read(new Uint8Array(bytes), { type: 'array' }), change = (path, f) => { const x = XLSX.CFB.find(zip, path); x.content = new TextEncoder().encode(f(decode(x.content))); x.size = x.content.length; };
    let n; const add = (xml, tag, more) => xml.replace(new RegExp(`<${tag} count="(\\d+)">([\\s\\S]*?)</${tag}>`), (_, c, old) => `<${tag} count="${Number(c) + more.length}">${old}${more.join('')}</${tag}>`);
    change('/xl/styles.xml', xml => {
      const formats = xml.match(/<cellXfs[\s\S]*?<\/cellXfs>/)[0].match(/numFmtId="\d+"/g); n = formats.length; const font = xml.match(/<fonts count="(\d+)"/)[1], fill = Number(xml.match(/<fills count="(\d+)"/)[1]), line = xml.match(/<borders count="(\d+)"/)[1];
      const text = (size, color) => `<font><b/><sz val="${size}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`, paint = color => `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`;
      const xf = (format, f, p, b, align) => `<xf ${format} fontId="${f}" fillId="${p}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}vertical="center" wrapText="1"/></xf>`;
      xml = add(xml, 'fonts', [text(12, 'FFFFFF'), text(14, '1E3A8A')]); xml = add(xml, 'fills', [paint('1E3A8A'), paint('EFF6FF')]); xml = add(xml, 'borders', [`<border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border>`]);
      return add(xml, 'cellXfs', [...formats.map(f => xf(f, 0, 0, line, '')), xf('numFmtId="0"', font, fill, line, 'horizontal="center" '), xf('numFmtId="0"', Number(font) + 1, fill + 1, 0, 'horizontal="right" ')]);
    });
    sheets.forEach(({ head, title }, i) => change(`/xl/worksheets/sheet${i + 1}.xml`, xml => xml.replace(/(<sheetView [^>]*)\/>/, `$1><pane ySplit="${head + 1}" topLeftCell="A${head + 2}" activePane="bottomLeft" state="frozen"/></sheetView>`)
      .replace(/<c r="([A-Z]+)(\d+)"( s="(\d+)")?/g, (_, c, r, __, s) => { const row = r - 1, style = row === head ? 2 * n : row > head ? n + Number(s || 0) : title && !row ? 2 * n + 1 : Number(s || 0); return `<c r="${c}${r}" s="${style}"`; })));
    return XLSX.CFB.write(zip, { fileType: 'zip', type: 'array', compression: true });
  }
  function download(bytes, name) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), a = PSH.el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const save = file => PSH.busy('جارٍ تجهيز ملف الإكسل', async () => {
    await load(); const book = XLSX.utils.book_new(); book.Workbook = { Views: [{ RTL: true }] };
    file.sheets.forEach(x => XLSX.utils.book_append_sheet(book, sheet(x), x.name)); download(dress(XLSX.write(book, { type: 'array', bookType: 'xlsx' }), file.sheets), file.fileName);
  });
  return { save };
})();
