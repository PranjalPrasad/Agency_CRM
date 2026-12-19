(async function () {
  if (!KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return KunashApi.guard('AGENCY_ADMIN');
  const esc = KUI.esc, $ = (id) => document.getElementById(id), canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const SC = { ACTIVE: 'ok', PAUSED: 'warn', COMPLETED: 'info', ARCHIVED: 'draft' };
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const kp = $('kpis'); const kpi = (l, v, i) => `<div class="card kpi" style="display:flex;gap:14px;align-items:center;padding:18px"><span class="k-tile" style="width:44px;height:44px;background:var(--brand-100);box-shadow:none">${KIcon(i, 20)}</span><div><small class="muted" style="display:block">${l}</small><b style="font-size:22px">${v}</b></div></div>`;
  async function loadKpis() { kp.innerHTML = [1, 2, 3, 4].map(() => '<div class="card"><div class="skel" style="height:44px"></div></div>').join('');
    try { const s = await KunashApi.get('/api/clients/summary'); kp.innerHTML = kpi('Total', s.total, 'users') + kpi('Active', s.active, 'approve') + kpi('Paused', s.paused, 'clipboard') + kpi('Delayed projects', s.delayed, 'alert'); }
    catch (e) { kp.innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rk">Retry</button></div>`; $('rk').onclick = loadKpis; } }
  loadKpis();
  const managers = await KLookup.users();
  const t = KTable.create({
    el: '#list', searchPlaceholder: 'Search clients...', addLabel: 'Add client', defaultSort: 'createdAt,desc', onAdd: canEdit ? () => KClientForm.open(null, () => { t.reload(); loadKpis(); }) : null,
    emptyState: { title: 'No clients yet', message: 'Add your first client to start planning content.', actionLabel: canEdit ? 'Add client' : '', onAction: () => KClientForm.open(null, () => { t.reload(); loadKpis(); }) },
    fetch: (p, s) => KunashApi.getPage('/api/clients', p, s), onRowClick: (r) => { location.href = 'client-detail.html?id=' + encodeURIComponent(r.id); },
    filters: { title: 'Filter clients', icon: 'filter', fields: [{ name: 'status', label: 'Status', type: 'select', options: [...KClientForm.STATUS, 'ARCHIVED'] }, { name: 'managerId', label: 'Manager', type: 'select', options: managers }, { name: 'country', label: 'Country', type: 'select', options: KUI.COUNTRIES.map((c) => ({ value: c[0], label: c[1] })) },
      { name: 'businessType', label: 'Business type', type: 'select', options: ['B2B', 'B2C', 'D2C', 'Local business', 'Non-profit', 'Other'] }, { name: 'delayed', label: 'Delayed projects only', type: 'toggle' }] },
    columns: [
      { key: 'name', label: 'Client', sortable: true, render: (r) => { const w = KUI.el('<div class="cell2"><div><b></b><small></small></div></div>'); w.prepend(KClientForm.logo(r)); w.querySelector('b').textContent = r.name; w.querySelector('small').textContent = r.industry || ''; return w; } },
      { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), SC[r.status] || 'draft') },
      { key: 'manager', label: 'Manager', render: (r) => (r.manager ? `<div class="cell2">${KUI.avatar(r.manager.name)}<span>${esc(r.manager.name)}</span></div>` : '-') },
      { key: 'country', label: 'Country', render: (r) => `<b>${esc(r.country || '-')}</b><br><small class="caption">${esc(r.currency || '')}</small>` },
      { key: 'project', label: 'Project dates', render: (r) => `${day(r.startDate)} to ${day(r.endDate)}${r.delayDays > 0 ? ' ' + KUI.chip(`Delayed ${r.delayDays}d`, 'err') : ''}` },
      { key: 'accounts', label: 'Accounts', align: 'right', render: (r) => r.connectedAccounts ?? 0 },
      { key: 'createdAt', label: 'Created', sortable: true, render: (r) => day(r.createdAt) }],
    rowActions: [{ label: 'View', icon: 'eye', onClick: (r) => { location.href = 'client-detail.html?id=' + encodeURIComponent(r.id); } },
      { label: 'Edit', icon: 'edit', show: () => canEdit, onClick: (r) => KClientForm.open(r, () => t.reload()) },
      { label: 'Archive', icon: 'archive', danger: true, show: (r) => canEdit && r.status !== 'ARCHIVED', onClick: async (r) => { if (!(await KModal.confirm({ title: `Archive ${r.name}?`, message: 'Archived clients are hidden from lists and are free of charge. You can restore them later.', tone: 'danger', confirmLabel: 'Archive' }))) return; try { await KunashApi.del('/api/clients/' + r.id); KModal.toast({ type: 'success', message: 'Client archived' }); t.reload(); loadKpis(); } catch (e) { KunashApi.showError(e); } } }]
  });
  $('tpl').onclick = () => KImport.template('CLIENTS');
  $('imp').onclick = () => (KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE') ? KImport.open({ type: 'CLIENTS', onDone: () => { t.reload(); loadKpis(); } }) : KModal.toast({ type: 'info', message: 'Your role cannot import clients.' }));
  if (!canEdit) { $('imp').classList.add('hidden'); }
})();
