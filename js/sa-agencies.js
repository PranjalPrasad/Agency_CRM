(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const kp = document.getElementById('kpis'); kp.innerHTML = SA.kpiSkeleton(4);
  const loadKpis = async () => {
    try { const s = await KunashApi.get('/api/admin/agencies/summary');
      kp.innerHTML = SA.kpi('Total agencies', s.total, 'building') + SA.kpi('Active', s.active, 'approve') + SA.kpi('Trial', s.trial, 'rocket') + SA.kpi('Past due', s.pastDue, 'alert') + SA.kpi('MRR', KUI.money(s.mrr, s.currency || 'USD'), 'trend'); kp.style.gridTemplateColumns = 'repeat(auto-fit,minmax(200px,1fr))'; }
    catch (e) { SA.errorState(kp, e, loadKpis); }
  };
  loadKpis();
  const t = KTable.create({
    el: '#list', searchPlaceholder: 'Search agencies...', addLabel: 'Create agency', defaultSort: 'createdAt,desc', onAdd: () => SA.createAgency(() => { t.reload(); loadKpis(); }),
    emptyState: { title: 'No agencies yet', message: 'Create the first agency workspace.', actionLabel: 'Create agency', onAction: () => SA.createAgency(() => t.reload()) },
    fetch: (p, signal) => KunashApi.getPage('/api/admin/agencies', p, signal), onRowClick: (r) => { location.href = 'sa-agency-detail.html?id=' + encodeURIComponent(r.id); },
    filters: { title: 'Filter agencies', icon: 'filter', fields: [{ name: 'plan', label: 'Plan', type: 'text' }, { name: 'status', label: 'Status', type: 'select', options: Object.keys(SA.STATUS) }, { name: 'country', label: 'Country', type: 'text' }] },
    columns: [
      { key: 'name', label: 'Agency', sortable: true, render: SA.agencyCell },
      { key: 'plan', label: 'Plan', render: (r) => KUI.chip(r.plan || '-', 'brand') },
      { key: 'status', label: 'Status', render: (r) => SA.chip(r.status) },
      { key: 'mrr', label: 'MRR', align: 'right', sortable: true, render: (r) => KUI.money(r.mrr || 0, r.currency || 'USD') },
      { key: 'usage', label: 'Usage vs limits', render: (r) => SA.usageBars(r.usage) },
      { key: 'overdue', label: 'Overdue', align: 'right', render: (r) => (r.overdueAmount ? `<b style="color:var(--fail-fg)">${KUI.money(r.overdueAmount, r.currency || 'USD')}</b>` : '-') },
      { key: 'createdAt', label: 'Created', sortable: true, render: (r) => SA.day(r.createdAt) }]
  });
})();
