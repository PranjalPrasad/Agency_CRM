/* GET /api/invoices (paged) | GET /api/invoices/summary | POST/PUT /api/invoices | GET /api/invoices/{id} | POST /{id}/convert-proforma | /send | GET /{id}/pdf | POST /api/payments */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, clients = await KLookup.clients(), d = (x) => (x ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(x)) : '-'); let t;
  const SC = { DRAFT: 'draft', SENT: 'info', PAID: 'ok', OVERDUE: 'err', PARTIAL: 'warn' };
  async function summary() { const s = $('sum'); s.innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:56px"></div></div>').join('');
    try { const r = await KunashApi.get('/api/invoices/summary'), card = (l, list, i, tone) => `<div class="card kcard"><span class="k-tile" style="${tone || ''}">${KIcon(i, 20)}</span><div><small>${l}</small>${(list || []).length ? list.map((x) => `<b style="font-size:18px">${KUI.money(x.amount, x.currency)}</b>`).join('') : '<b style="font-size:18px">0</b>'}</div></div>`;
      s.innerHTML = card('Outstanding', r.outstanding, 'wallet') + card('Paid this month', r.paidThisMonth, 'approve') + card('Overdue', r.overdue, 'alert', 'background:var(--fail-bg);color:var(--fail-fg)'); }
    catch (e) { s.innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rs">Retry</button></div>`; $('rs').onclick = summary; } }
  const full = async (r) => KunashApi.get('/api/invoices/' + r.id);
  const refresh = () => { t.reload(); summary(); };
  summary();
  t = KTable.create({ el: '#list', searchPlaceholder: 'Search invoices...', addLabel: 'Create invoice', defaultSort: 'issueDate,desc', onAdd: () => KInvoiceForm.open(null, refresh), emptyState: { title: 'No invoices yet', message: 'Create your first invoice for a client.', actionLabel: 'Create invoice', onAction: () => KInvoiceForm.open(null, refresh) },
    fetch: (p, s) => KunashApi.getPage('/api/invoices', p, s), onRowClick: async (r) => { try { KInvoiceForm.preview(await full(r)); } catch (e) { KunashApi.showError(e); } },
    filters: { title: 'Filter invoices', icon: 'filter', fields: [{ name: 'clientId', label: 'Client', type: 'select', options: clients }, { name: 'status', label: 'Status', type: 'select', options: Object.keys(SC) }, { name: 'from', label: 'Issued from', type: 'date' }, { name: 'to', label: 'Issued to', type: 'date' }] },
    columns: [{ key: 'number', label: 'Invoice', sortable: true, render: (r) => `<b>${esc(r.number || 'Draft')}</b>${r.type === 'PROFORMA' ? ' ' + KUI.chip('Proforma', 'brand') : ''}` }, { key: 'clientName', label: 'Client' }, { key: 'dates', label: 'Issued / due', render: (r) => `${esc(d(r.issueDate))}<br><small class="caption">due ${esc(d(r.dueDate))}</small>` },
      { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => KUI.money(r.amount, r.currency) }, { key: 'tax', label: 'Tax', align: 'right', render: (r) => KUI.money(r.tax || 0, r.currency) }, { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), SC[r.status] || 'draft') }],
    rowActions: [{ label: 'Preview', icon: 'eye', onClick: async (r) => { try { KInvoiceForm.preview(await full(r)); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Edit', icon: 'edit', show: (r) => r.status === 'DRAFT', onClick: async (r) => { try { KInvoiceForm.open(await full(r), refresh); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Download PDF', icon: 'download', onClick: async (r) => { try { await KunashApi.download(`/api/invoices/${r.id}/pdf`, {}, `${r.number || 'invoice'}.pdf`); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Send email', icon: 'mail', show: (r) => r.status !== 'PAID', onClick: async (r) => { try { await KunashApi.post(`/api/invoices/${r.id}/send`); KModal.toast({ type: 'success', message: 'Invoice emailed' }); refresh(); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Record payment', icon: 'wallet', show: (r) => r.status !== 'PAID' && r.status !== 'DRAFT', onClick: (r) => KPaymentForm.open({ invoice: r, onDone: refresh }) },
      { label: 'Convert proforma to invoice', icon: 'receipt', show: (r) => r.type === 'PROFORMA', onClick: async (r) => { if (!(await KModal.confirm({ title: 'Convert to a tax invoice?', message: 'This creates the final invoice with a new number.', confirmLabel: 'Convert' }))) return; try { await KunashApi.post(`/api/invoices/${r.id}/convert-proforma`); KModal.toast({ type: 'success', message: 'Converted to invoice' }); refresh(); } catch (e) { KunashApi.showError(e); } } }] });
})();
