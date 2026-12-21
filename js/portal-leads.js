/* Read-only. GET /api/portal/leads (paged) : no owner, no internal notes */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const esc = KUI.esc, S = { NEW: 'draft', CONTACTED: 'scheduled', QUALIFIED: 'in_approval', PROPOSAL: 'published', WON: 'approved', LOST: 'failed' };
  KTable.create({ el: '#list', searchPlaceholder: 'Search leads...', defaultSort: 'receivedAt,desc', emptyState: { title: 'No leads yet', message: 'Enquiries from your campaigns will appear here.' }, fetch: (p, s) => KunashApi.getPage('/api/portal/leads', p, s),
    filters: { title: 'Filter leads', icon: 'filter', fields: [{ name: 'stage', label: 'Stage', type: 'select', options: Object.keys(S) }, { name: 'from', label: 'Received from', type: 'date' }, { name: 'to', label: 'Received to', type: 'date' }] },
    columns: [{ key: 'name', label: 'Name', sortable: true, render: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.company || '')}</small></div></div>` }, { key: 'phone', label: 'Phone', render: (r) => esc(r.phone || '-') }, { key: 'email', label: 'Email', render: (r) => esc(r.email || '-') }, { key: 'source', label: 'Source', render: (r) => esc(String(r.source || '').replace(/_/g, ' ').toLowerCase()) },
      { key: 'stage', label: 'Stage', render: (r) => `<span class="chip chip-${S[r.stage] || 'draft'}" ${r.stage === 'WON' ? 'title="Your own sales outcome"' : ''}>${esc(String(r.stage || '').toLowerCase())}</span>` }, { key: 'receivedAt', label: 'Received', sortable: true, render: (r) => esc(new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(r.receivedAt))) }] });
})();
