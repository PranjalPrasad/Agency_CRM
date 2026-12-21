/* Read-only. GET /api/portal/payments (paged) -> invoices and payments for this client, each in its own currency */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const esc = KUI.esc, d = (x) => (x ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(x)) : '-'), SC = { SENT: ['Due', 'warn'], PAID: ['Paid', 'ok'], OVERDUE: ['Overdue', 'err'], PARTIAL: ['Part paid', 'info'] };
  KTable.create({ el: '#list', searchPlaceholder: 'Search invoices...', defaultSort: 'issueDate,desc', emptyState: { title: 'No invoices yet', message: 'Your invoices and payments will be listed here.' }, fetch: (p, s) => KunashApi.getPage('/api/portal/payments', p, s),
    filters: { title: 'Filter invoices', icon: 'filter', fields: [{ name: 'status', label: 'Status', type: 'select', options: Object.keys(SC) }] },
    columns: [{ key: 'number', label: 'Invoice', sortable: true, render: (r) => `<b>${esc(r.number)}</b>` }, { key: 'issueDate', label: 'Issued', sortable: true, render: (r) => esc(d(r.issueDate)) }, { key: 'dueDate', label: 'Due', render: (r) => esc(d(r.dueDate)) }, { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => KUI.money(r.amount, r.currency) },
      { key: 'paid', label: 'Paid', align: 'right', render: (r) => KUI.money(r.paidAmount || 0, r.currency) }, { key: 'status', label: 'Status', render: (r) => KUI.chip(SC[r.status]?.[0] || r.status, SC[r.status]?.[1] || 'draft') }],
    rowActions: [{ label: 'Download PDF', icon: 'download', onClick: async (r) => { try { await KunashApi.download(`/api/portal/payments/${r.id}/pdf`, {}, `${r.number}.pdf`); } catch (e) { KunashApi.showError(e); } } }] });
})();
