/* Read-only. GET /api/portal/campaigns (paged) -> no agency margins, only what the client paid / got */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const esc = KUI.esc, f = (n) => new Intl.NumberFormat().format(n ?? 0), d = (x) => (x ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(x)) : '-'), SC = { ACTIVE: ['Active', 'ok'], PAUSED: ['Paused', 'warn'], COMPLETED: ['Completed', 'info'], DRAFT: ['Draft', 'draft'] };
  KTable.create({ el: '#list', searchPlaceholder: 'Search campaigns...', defaultSort: 'startDate,desc', emptyState: { title: 'No campaigns yet', message: 'Your campaign results will show up here.' }, fetch: (p, s) => KunashApi.getPage('/api/portal/campaigns', p, s),
    columns: [{ key: 'name', label: 'Campaign', sortable: true, render: (r) => `<b>${esc(r.name)}</b><br>${KUI.chip(String(r.objective || '').replace(/_/g, ' ').toLowerCase(), 'brand')}` }, { key: 'status', label: 'Status', render: (r) => KUI.chip(SC[r.status]?.[0] || r.status, SC[r.status]?.[1] || 'draft') },
      { key: 'spend', label: 'Spend', align: 'right', sortable: true, render: (r) => KUI.money(r.spend || 0, r.currency) }, { key: 'clicks', label: 'Clicks', align: 'right', render: (r) => f(r.clicks) }, { key: 'results', label: 'Results', align: 'right', render: (r) => `${f(r.results)}<br><small class="caption">${esc(r.resultLabel || 'leads')}</small>` },
      { key: 'cpc', label: 'CPC', align: 'right', render: (r) => (r.clicks ? KUI.money(r.spend / r.clicks, r.currency) : '-') }, { key: 'dates', label: 'Dates', render: (r) => `${esc(d(r.startDate))}<br><small class="caption">to ${esc(r.endDate ? d(r.endDate) : 'ongoing')}</small>` }] });
})();
