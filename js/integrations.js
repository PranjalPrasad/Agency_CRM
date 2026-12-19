(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, PL = { FACEBOOK: ['FB', ''], INSTAGRAM: ['IG', 'ig'], LINKEDIN: ['in', 'li'] };
  const HEALTH = { HEALTHY: ['Healthy', 'ok'], EXPIRING: ['Expiring soon', 'warn'], EXPIRED: ['Expired', 'err'], NEEDS_RECONNECT: ['Needs reconnect', 'err'] };
  const key = (p) => (p === 'LINKEDIN' ? 'linkedin' : 'meta'); let t;
  KunashApi.getPage('/api/social-accounts', { status: 'EXPIRING', size: 1 }).then((r) => { if (r.totalElements) $('warn').innerHTML = `<div class="k-banner warn" style="margin:0;border-radius:16px">${KIcon('alert')}<span><b>${r.totalElements}</b> connection(s) will expire soon. Reconnect them to keep posts publishing.</span></div>`; }).catch(() => {});
  function fillQuota(rows, tbl) { // live publishing quota, fetched per visible Instagram row
    rows.forEach((r) => { const cell = tbl.querySelector(`[data-q="${CSS.escape(String(r.id))}"]`); if (!cell) return;
      if (r.platform !== 'INSTAGRAM') { cell.innerHTML = '<span class="caption">Not limited</span>'; return; }
      KunashApi.get(`/api/social-accounts/${r.id}/quota`).then((q) => { const p = q.limit ? (q.used / q.limit) * 100 : 0; cell.innerHTML = `${KChart.meter(q.used, q.limit)}<small class="caption">${q.used} of ${q.limit ?? '∞'} posts today</small>`; }).catch(() => { cell.innerHTML = '<span class="caption">Unavailable</span>'; }); }); }
  t = KTable.create({ el: '#list', searchPlaceholder: 'Search connections...', defaultSort: 'expiresAt,asc', onLoad: fillQuota, emptyState: { title: 'No connections yet', message: 'Connect accounts from the Social Accounts page.', actionLabel: 'Connect an account', onAction: () => { location.href = 'social-accounts.html'; } },
    fetch: (p, s) => KunashApi.getPage('/api/social-accounts', p, s),
    filters: { title: 'Filter connections', icon: 'filter', fields: [{ name: 'platform', label: 'Platform', type: 'select', options: Object.keys(PL) }, { name: 'status', label: 'Status', type: 'select', options: ['CONNECTED', 'EXPIRING', 'NEEDS_RECONNECT'] }] },
    columns: [{ key: 'name', label: 'Account', sortable: true, render: (r) => `<div class="cell2"><span class="plat ${PL[r.platform]?.[1] || ''}">${PL[r.platform]?.[0] || '?'}</span><div><b>${esc(r.name)}</b><small>${esc(r.clientName || '')}</small></div></div>` },
      { key: 'tokenHealth', label: 'Token health', render: (r) => { const [l, k] = HEALTH[r.tokenHealth] || HEALTH.HEALTHY; return KUI.chip(l, k); } },
      { key: 'expiresAt', label: 'Expires', sortable: true, render: (r) => (r.expiresAt ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(r.expiresAt)) : 'No expiry') },
      { key: 'quota', label: 'Publishing quota', width: '200px', render: (r) => `<div data-q="${esc(r.id)}"><div class="skel" style="height:8px"></div></div>` }],
    rowActions: [{ label: 'Reconnect', icon: 'plug', onClick: async (r) => { try { const x = await KunashApi.post(`/api/social-accounts/connect/${key(r.platform)}`, { clientId: r.clientId, accountId: r.id }); if (x && x.authUrl) location.href = x.authUrl; } catch (e) { KunashApi.showError(e); } } },
      { label: 'Disconnect', icon: 'trash', danger: true, onClick: async (r) => { if (!(await KModal.confirm({ title: `Disconnect ${r.name}?`, message: 'Scheduled posts for this account will stop publishing.', tone: 'danger', confirmLabel: 'Disconnect' }))) return; try { await KunashApi.del('/api/social-accounts/' + r.id); KModal.toast({ type: 'success', message: 'Disconnected' }); t.reload(); } catch (e) { KunashApi.showError(e); } } }] });
})();
