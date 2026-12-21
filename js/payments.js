/* GET /api/payments (paged) | POST /api/payments | GET/POST/DELETE /api/payments/razorpay */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, clients = await KLookup.clients(), isAdmin = KunashApi.can('AGENCY_ADMIN'); let t;
  const d = (x) => (x ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(x)) : '-');
  async function razor() { if (!isAdmin) return; const c = $('rz'); c.classList.remove('hidden'); c.innerHTML = '<div class="skel" style="height:56px"></div>';
    try { const r = await KunashApi.get('/api/payments/razorpay');
      c.innerHTML = `<div class="row between wrap" style="gap:12px"><div class="row" style="gap:14px"><span class="k-tile">${KIcon('card', 22)}</span><div><h2 class="card-title">Razorpay (optional)</h2><p class="muted">${r.connected ? `Connected with key ${esc(r.keyId || '')}. Clients can pay invoices online.` : 'Let clients pay invoices online by card or UPI.'}</p></div></div>${r.connected ? KUI.chip('Connected', 'ok') + '<button class="btn" id="rd">Disconnect</button>' : '<button class="btn primary" id="rc">Connect Razorpay</button>'}</div>`;
      const cn = $('rc'); if (cn) cn.onclick = () => KModal.form({ title: 'Connect Razorpay', subtitle: 'Keys are stored securely and never shown again', icon: 'card', submitLabel: 'Connect', successMessage: 'Razorpay connected', fields: [{ name: 'keyId', label: 'Key ID', required: true, full: true }, { name: 'keySecret', label: 'Key secret', type: 'password', required: true, full: true }, { name: 'webhookSecret', label: 'Webhook secret', type: 'password', full: true }], onSubmit: async (v) => { await KunashApi.post('/api/payments/razorpay', v); razor(); } });
      const dc = $('rd'); if (dc) dc.onclick = async () => { if (!(await KModal.confirm({ title: 'Disconnect Razorpay?', message: 'Clients will no longer see an online payment option.', tone: 'danger', confirmLabel: 'Disconnect' }))) return; try { await KunashApi.del('/api/payments/razorpay'); razor(); } catch (e) { KunashApi.showError(e); } }; }
    catch (e) { c.classList.add('hidden'); } }
  razor();
  const rec = () => KPaymentForm.open({ onDone: () => t.reload() });
  t = KTable.create({ el: '#list', searchPlaceholder: 'Search payments...', addLabel: 'Record payment', defaultSort: 'date,desc', onAdd: rec, emptyState: { title: 'No payments yet', message: 'Record a payment when a client pays an invoice.', actionLabel: 'Record payment', onAction: rec },
    fetch: (p, s) => KunashApi.getPage('/api/payments', p, s), filters: { title: 'Filter payments', icon: 'filter', fields: [{ name: 'clientId', label: 'Client', type: 'select', options: clients }, { name: 'method', label: 'Method', type: 'text' }, { name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }] },
    columns: [{ key: 'date', label: 'Date', sortable: true, render: (r) => esc(d(r.date)) }, { key: 'clientName', label: 'Client' }, { key: 'invoiceNumber', label: 'Invoice' }, { key: 'method', label: 'Method', render: (r) => KUI.chip(String(r.method || '').replace('_', ' ').toLowerCase(), 'brand') },
      { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => KUI.money(r.amount, r.currency) }, { key: 'currency', label: 'Currency' }, { key: 'exchangeRate', label: 'Exchange rate', align: 'right', render: (r) => (r.exchangeRate ? esc(r.exchangeRate) : '-') }, { key: 'reference', label: 'Reference', render: (r) => esc(r.reference || '-') }] });
})();
