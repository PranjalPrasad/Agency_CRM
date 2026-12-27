/* Direct A4 PDF download (jsPDF + autoTable). KInvoiceDoc.download(inv, agency, branding, logoUrl) */
(function () {
  let ORANGE = [232, 99, 10]; const INK = [31, 36, 48], GREY = [107, 114, 128], TINT = [255, 241, 230];

  const logoPng = (url) => new Promise((res) => { if (!url) return res(null); const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => { try { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); res({ data: c.toDataURL('image/png'), ratio: c.width / c.height }); } catch (e) { res(null); } };
    i.onerror = () => res(null); i.src = url; });

  async function download(inv, ag, b = {}, logoUrl) {
    if (!window.jspdf) throw new Error('PDF library load nahi hui. Internet check karke page reload karein.');
    const hex = (b.primary || getComputedStyle(document.documentElement).getPropertyValue('--brand-500')).trim();
    if (/^#[0-9a-f]{6}$/i.test(hex)) ORANGE = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const x = KInvoiceDoc.data(inv, ag), { s, india, inter, items, sub, rate, tax, total, tds, paid } = x;
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), L = 14, R = 196;
    /* jsPDF ke default font mein ₹ nahi hota, isliye "Rs." */
    const M = (v) => (inv.currency === 'INR' ? 'Rs. ' : inv.currency + ' ') + Number(v).toLocaleString(inv.currency === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const text = (t, px, py, { size = 9, bold, color = INK, align } = {}) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); doc.text(t, px, py, { align }); };
    const wrap = (t, w) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); return doc.splitTextToSize(String(t || ''), w); };
    let y = 18;
    doc.setFillColor(...ORANGE); doc.rect(0, 0, 210, 5, 'F');
    const room = (h) => { if (y + h > 278) { doc.addPage(); y = 18; } };

    const logo = await logoPng(logoUrl);
    if (logo) { const h = 12, w = Math.min(h * logo.ratio, 50); doc.addImage(logo.data, 'PNG', L, y - 5, w, w / logo.ratio); y += 13; }
    const top = y;
    text(wrap(s.name, 100), L, y, { size: 15, bold: true }); y += 6;
    const from = [...wrap(s.address || b.invoiceHeader, 100), [s.email, s.phone].filter(Boolean).join(', '), india && s.gstin ? 'GSTIN: ' + s.gstin : ''].filter(Boolean);
    from.forEach((t) => { text(t, L, y, { color: GREY }); y += 4.5; });

    text(inv.type === 'PROFORMA' ? 'PROFORMA INVOICE' : india ? 'TAX INVOICE' : 'INVOICE', R, 18, { size: 18, bold: true, color: ORANGE, align: 'right' });
    let ry = 26;
    [['Invoice no.', inv.number || 'Draft'], ['Invoice date', x.d(inv.issueDate)], ['Due date', x.d(inv.dueDate)]].forEach(([k, v]) => { text(k, 150, ry, { color: GREY }); text(String(v), R, ry, { bold: true, align: 'right' }); ry += 5; });
    y = Math.max(y, ry, top + 12) + 1;
    doc.setDrawColor(...ORANGE); doc.setLineWidth(0.8); doc.line(L, y, R, y); y += 8;

    text('Bill to', L, y, { color: GREY }); if (india) text('Supply type', R, y, { color: GREY, align: 'right' }); y += 5;
    if (india) text(inter ? 'Inter-state' : 'Intra-state', R, y, { align: 'right' });
    wrap(inv.clientName, 110).forEach((t) => { text(t, L, y, { size: 11, bold: true }); y += 5; });
    if (india && inv.clientGstin) { text('GSTIN: ' + inv.clientGstin, L, y); y += 5; }
    y += 3;

    const num = india ? 3 : 2;
    doc.autoTable({
      startY: y, margin: { left: L, right: L, top: 18, bottom: 20 }, theme: 'grid', rowPageBreak: 'avoid',
      head: [['#', 'Description', ...(india ? ['SAC'] : []), 'Qty', 'Rate', 'Amount']],
      body: items.map((i, n) => [n + 1, i.description, ...(india ? [x.sac] : []), i.qty, M(i.price), M(i.qty * i.price)]),
      styles: { fontSize: 9, cellPadding: 2.8, textColor: INK, lineColor: [229, 231, 235], lineWidth: 0.2, overflow: 'linebreak' },
      headStyles: { fillColor: ORANGE, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 10 }, ...(india ? { 2: { cellWidth: 18 } } : {}), [num]: { cellWidth: 14, halign: 'right' }, [num + 1]: { cellWidth: 32, halign: 'right' }, [num + 2]: { cellWidth: 34, halign: 'right' } },
      didParseCell: (c) => { if (c.section === 'head' && c.column.index >= num) c.cell.styles.halign = 'right'; }
    });
    y = doc.lastAutoTable.finalY + 6;

    const lines = [['Subtotal', M(sub)], ...(!rate ? [] : !india ? [[`Tax (${rate}%)`, M(tax)]] : inter ? [[`IGST (${rate}%)`, M(tax)]] : [[`CGST (${rate / 2}%)`, M(tax / 2)], [`SGST (${rate / 2}%)`, M(tax / 2)]]),
      ['Total', M(total), true], ...(tds ? [['TDS deducted by client', '- ' + M(tds)], ['Net receivable', M(total - tds)]] : []), ...(paid ? [['Amount paid', '- ' + M(paid)], ['Balance due', M(Math.max(total - tds - paid, 0)), true]] : [])];
    room(lines.length * 7);
    lines.forEach(([k, v, strong]) => { if (strong) { doc.setFillColor(...TINT); doc.rect(112, y - 4.8, 84, 7, 'F'); } text(k, 115, y, { bold: strong, size: strong ? 11 : 9 }); text(v, R - 2, y, { bold: strong, size: strong ? 11 : 9, align: 'right' }); y += 7; });

    room(18); doc.setFillColor(...ORANGE); doc.roundedRect(112, y, 84, 13, 2, 2, 'F'); text('Amount due', 116, y + 8, { size: 11, color: [255, 255, 255] }); text(M(Math.max(0, total - tds - paid)), R - 4, y + 8.5, { size: 14, bold: true, color: [255, 255, 255], align: 'right' }); y += 19;
    if (inv.currency === 'INR') { const w = wrap('Total in words: ' + x.words(total), 176); room(w.length * 4.5 + 8); y += 2; text(w, L, y); y += w.length * 4.5 + 6; }
    const bank = s.bank ? s.bank.flatMap((t) => wrap(t, 85)) : [], notes = inv.notes ? wrap(inv.notes, 80) : [];
    if (bank.length || notes.length) {
      const h = Math.max(bank.length, notes.length) * 4.5 + 8; room(h + 26); /* bank aur signature saath rahein */
      if (bank.length) { text('Bank details', L, y, { bold: true }); bank.forEach((t, i) => text(t, L, y + 5 + i * 4.5)); }
      if (notes.length) { text('Notes', 112, y, { bold: true }); notes.forEach((t, i) => text(t, 112, y + 5 + i * 4.5)); }
      y += h;
    }
    room(22); y += 2;
    text('For ' + s.name, R, y, { bold: true, align: 'right' }); text('Authorised signatory', R, y + 16, { color: GREY, align: 'right' });

    const pages = doc.getNumberOfPages(), foot = wrap(b.invoiceFooter || 'This is a computer generated invoice.', 150)[0];
    for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setDrawColor(229, 231, 235); doc.setLineWidth(0.2); doc.line(L, 284, R, 284); text(foot, L, 289, { size: 8, color: GREY }); text(`Page ${p} of ${pages}`, R, 289, { size: 8, color: GREY, align: 'right' }); }
    doc.save(`${String(inv.number || 'Draft-invoice').replace(/[^\w-]+/g, '-')}.pdf`);
  }
  KInvoiceDoc.download = download;
})();