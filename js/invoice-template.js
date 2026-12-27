/* Standard invoice format. KInvoiceDoc.html(inv, agency, branding) | KInvoiceDoc.data(inv, agency) */
(function () {
  const esc = (v) => KUI.esc(String(v ?? ''));
  const SAC = '998361'; /* advertising services: apne CA se confirm karein */
  const d = (x) => (x ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(x)) : '-');

  function words(n) {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (x) => (x < 20 ? a[x] : `${t[Math.floor(x / 10)]} ${a[x % 10]}`.trim());
    const go = (x) => [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']].reduce((s, [v, l]) => { if (x >= v) { s += `${go(Math.floor(x / v))} ${l} `; x %= v; } return s; }, '') + two(x);
    const paise = Math.round(n * 100), r = Math.floor(paise / 100), p = paise % 100;
    return `Rupees ${go(r).trim() || 'Zero'}${p ? ' and ' + two(p) + ' Paise' : ''} Only`;
  }

  const CSS = `.doc{background:#fff;color:#1f2430;font:12px/1.5 Inter,Arial,sans-serif;padding:28px;border:1px solid #e5e7eb;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.doc *{box-sizing:border-box;margin:0;padding:0}.doc .top,.doc .two{display:flex;justify-content:space-between;gap:24px}.doc .top{border-bottom:3px solid var(--brand-500,#E8630A);padding-bottom:14px}
.doc h1{font-size:22px;color:var(--brand-500,#E8630A)}.doc h2{font-size:16px}.doc h3{font-size:12px;color:#6b7280;margin-bottom:3px}.doc .r{text-align:right}.doc .two{padding:14px 0}.doc img{max-height:44px}
.doc table{width:100%;border-collapse:collapse}.doc th{background:var(--brand-50,#fff1e6);text-align:left;font-size:11px}.doc th,.doc td{border:1px solid #e5e7eb;padding:7px 8px}.doc .n{text-align:right;white-space:nowrap}
.doc .sum{width:280px;margin:12px 0 0 auto}.doc .sum div{display:flex;justify-content:space-between;padding:4px 8px}.doc .sum .g{background:var(--brand-50,#fff1e6);font-size:14px;font-weight:700}
.doc .w{margin:12px 0;padding:8px;border:1px dashed #d1d5db}.doc th{background:var(--brand-500,#E8630A);color:#fff;padding:10px 8px}.doc{border-top:8px solid var(--brand-500,#E8630A);border-radius:8px}.doc .due{display:flex;justify-content:space-between;width:280px;margin:8px 0 0 auto;padding:12px;background:var(--brand-500,#E8630A);color:#fff;font-size:16px;font-weight:700;border-radius:8px}.doc .sign{margin-top:36px;text-align:right}.doc .foot{margin-top:14px;border-top:1px solid #e5e7eb;padding-top:8px;color:#6b7280;text-align:center}`;

  function data(inv, ag) {
    const s = { ...ag, ...(window.KInvoiceSeller || {}) }, india = KUI.isIndia(ag.country) && KUI.isIndia(inv.clientCountry);
    const items = inv.items || [], sub = items.reduce((t, i) => t + i.qty * i.price, 0), rate = Number(india ? inv.gstRate : inv.taxRate) || 0;
    const tax = Math.round(sub * rate) / 100, total = Math.round((sub + tax) * 100) / 100, tds = india ? sub * (Number(inv.tdsRate) || 0) / 100 : 0, paid = Number(inv.paid) || 0;
    /* GSTIN ke pehle 2 digit = state code. Client GSTIN na ho to same state maana jata hai. */
    const inter = Boolean(india && s.gstin && inv.clientGstin && s.gstin.slice(0, 2) !== inv.clientGstin.slice(0, 2));
    return { s, india, inter, items, sub, rate, tax, total, tds, paid, d, words, sac: SAC };
  }

  function html(inv, ag, b = {}) {
    const { s, india, inter, items, sub, rate, tax, total, tds, paid } = data(inv, ag), M = (v) => KUI.money(v, inv.currency);
    const line = (l, v, c = '') => `<div class="${c}"><span>${l}</span><span>${v}</span></div>`;
    const taxLines = !rate ? '' : !india ? line(`Tax (${rate}%)`, M(tax)) : inter ? line(`IGST (${rate}%)`, M(tax)) : line(`CGST (${rate / 2}%)`, M(tax / 2)) + line(`SGST (${rate / 2}%)`, M(tax / 2));
    return `<style>${CSS}</style><div class="doc">
<div class="top"><div><span id="il"></span><h2>${esc(s.name)}</h2><div>${esc(s.address || b.invoiceHeader)}</div><div>${[s.email, s.phone].filter(Boolean).map(esc).join(', ')}</div>${india && s.gstin ? `<div><b>GSTIN:</b> ${esc(s.gstin)}</div>` : ''}</div>
<div class="r"><h1>${inv.type === 'PROFORMA' ? 'Proforma invoice' : india ? 'Tax invoice' : 'Invoice'}</h1><div><b>No:</b> ${esc(inv.number || 'Draft')}</div><div><b>Date:</b> ${d(inv.issueDate)}</div><div><b>Due date:</b> ${d(inv.dueDate)}</div></div></div>
<div class="two"><div><h3>Bill to</h3><b>${esc(inv.clientName)}</b>${inv.clientGstin && india ? `<div>GSTIN: ${esc(inv.clientGstin)}</div>` : ''}</div>${india ? `<div class="r"><h3>Supply type</h3>${inter ? 'Inter-state' : 'Intra-state'}</div>` : ''}</div>
<table><thead><tr><th>#</th><th>Description</th>${india ? '<th>SAC</th>' : ''}<th class="n">Qty</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead><tbody>${items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.description)}</td>${india ? `<td>${SAC}</td>` : ''}<td class="n">${esc(i.qty)}</td><td class="n">${M(i.price)}</td><td class="n">${M(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
<div class="sum">${line('Subtotal', M(sub))}${taxLines}${line('Total', M(total), 'g')}${tds ? line('TDS deducted by client', '- ' + M(tds)) + line('Net receivable', M(total - tds)) : ''}${paid ? line('Amount paid', '- ' + M(paid)) + line('Balance due', M(Math.max(total - tds - paid, 0)), 'g') : ''}</div>
<div class="due"><span>Amount due</span><span>${M(Math.max(0, total - tds - paid))}</span></div>
${inv.currency === 'INR' ? `<div class="w"><b>Total in words:</b> ${words(total)}</div>` : ''}
<div class="two"><div>${s.bank ? `<h3>Bank details</h3>${s.bank.map(esc).join('<br>')}` : ''}</div><div>${inv.notes ? `<h3>Notes</h3>${esc(inv.notes)}` : ''}</div></div>
<div class="sign">For <b>${esc(s.name)}</b><br><br><br>Authorised signatory</div>
<div class="foot">${esc(b.invoiceFooter || 'This is a computer generated invoice.')}</div></div>`;
  }

  window.KInvoiceDoc = { html, data };
})();