(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const STATUS = { PAID: 'ok', UNPAID: 'warn', OVERDUE: 'err', VOID: 'draft' };
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const pay = async (r) => { try { const x = await KunashApi.post(`/api/agency/platform-invoices/${r.id}/pay`); if (x && x.paymentUrl) location.href = x.paymentUrl; else KModal.toast({ type: 'info', message: 'Payment started.' }); } catch (e) { KunashApi.showError(e); } };
  const pdf = async (r) => { try { await KunashApi.download(`/api/agency/platform-invoices/${r.id}/pdf`, {}, `${r.number}.pdf`); } catch (e) { KunashApi.showError(e); } };
  KTable.create({
    el: '#list', searchPlaceholder: 'Search invoice number...', defaultSort: 'issuedAt,desc',
    emptyState: { title: 'No invoices yet', message: 'Your platform invoices will show up here after your first billing date.' },
    fetch: (p, signal) => KunashApi.getPage('/api/agency/platform-invoices', p, signal),
    filters: { title: 'Filter invoices', icon: 'receipt', fields: [{ name: 'status', label: 'Status', type: 'select', options: Object.keys(STATUS) }] },
    columns: [
      { key: 'number', label: 'Invoice', sortable: true, render: (r) => `<b>${KUI.esc(r.number)}</b>` },
      { key: 'period', label: 'Period', render: (r) => KUI.esc(`${day(r.periodStart)} to ${day(r.periodEnd)}`) },
      { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => KUI.money(r.amount, r.currency) },
      { key: 'tax', label: 'Tax', align: 'right', render: (r) => KUI.money(r.tax || 0, r.currency) },
      { key: 'status', label: 'Status', render: (r) => KUI.chip(r.status.toLowerCase(), STATUS[r.status] || 'draft') },
      { key: 'dueAt', label: 'Due date', sortable: true, render: (r) => day(r.dueAt) }],
    rowActions: [{ label: 'Download PDF', icon: 'download', onClick: pdf }, { label: 'Pay now', icon: 'card', show: (r) => r.status === 'UNPAID' || r.status === 'OVERDUE', onClick: pay }]
  });
})();
