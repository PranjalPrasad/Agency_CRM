(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const esc = KUI.esc;
  const detail = (r) => { const b = document.createElement('div');
    b.innerHTML = `<div class="kv" style="grid-template-columns:1fr"><div><span>When</span><b>${esc(KUI.dateTime(r.createdAt))}</b></div><div><span>Agency</span><b>${esc(r.agency || '-')}</b></div><div><span>User</span><b>${esc(r.user || '-')}</b></div><div><span>Action</span><b>${esc(r.action)}</b></div><div><span>IP address</span><b>${esc(r.ip || '-')}</b></div></div>
      <h3 style="margin:18px 0 8px;font-size:13px">Details</h3><pre class="json">${esc(JSON.stringify(r.details ?? r.summary ?? {}, null, 2))}</pre>`;
    KModal.open({ variant: 'drawer', title: 'Audit entry', subtitle: r.action, icon: 'clipboard', body: b }); };
  KTable.create({ el: '#list', searchPlaceholder: 'Search audit log...', defaultSort: 'createdAt,desc', onRowClick: detail, emptyState: { title: 'No audit entries', message: 'Actions across agencies will be recorded here.' },
    fetch: (p, s) => KunashApi.getPage('/api/admin/audit', p, s),
    onExport: async (st) => { try { await KunashApi.download('/api/admin/audit/export', { q: st.q, ...st.filters }, 'audit-log.csv'); } catch (e) { KunashApi.showError(e); } },
    filters: { title: 'Filter audit log', icon: 'filter', fields: [{ name: 'agency', label: 'Agency', type: 'text' }, { name: 'user', label: 'User', type: 'text' }, { name: 'action', label: 'Action', type: 'text' }, { name: 'from', label: 'From date', type: 'date' }, { name: 'to', label: 'To date', type: 'date' }] },
    columns: [{ key: 'createdAt', label: 'When', sortable: true, render: (r) => KUI.dateTime(r.createdAt) }, { key: 'agency', label: 'Agency' }, { key: 'user', label: 'User', render: (r) => `<div class="cell2">${KUI.avatar(r.user)}<span>${esc(r.user || '-')}</span></div>` },
      { key: 'action', label: 'Action', render: (r) => KUI.chip(r.action, 'info') }, { key: 'summary', label: 'Summary' }] });
})();
