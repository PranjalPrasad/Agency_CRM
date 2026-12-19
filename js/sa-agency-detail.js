(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, id = new URLSearchParams(location.search).get('id'), base = `/api/admin/agencies/${encodeURIComponent(id)}`;
  const TABS = [['overview', 'Overview'], ['usage', 'Usage'], ['subscription', 'Subscription and invoices'], ['users', 'Users'], ['audit', 'Audit']];
  let a, tab = new URLSearchParams(location.search).get('tab') || 'overview';
  if (!id) { $('page').innerHTML = '<div class="card k-state"><h3>No agency selected</h3><a class="btn primary" href="sa-agencies.html">Back to agencies</a></div>'; return; }

  const act = async (kind) => {
    const msg = { suspend: ['Suspend this agency?', 'Their workspace becomes read-only and sign-ins show a suspended message.', 'danger', 'Suspend'], activate: ['Activate this agency?', 'Their workspace returns to normal.', 'info', 'Activate'] }[kind];
    if (!(await KModal.confirm({ title: msg[0], message: msg[1], tone: msg[2], confirmLabel: msg[3] }))) return;
    try { await KunashApi.post(`${base}/${kind}`); KModal.toast({ type: 'success', message: kind === 'suspend' ? 'Agency suspended' : 'Agency activated' }); load(); } catch (e) { KunashApi.showError(e); }
  };
  const impersonate = async () => {
    if (!(await KModal.confirm({ title: `View as ${a.name}?`, message: 'You will see their workspace exactly as they do. Your actions are written to the audit log.', confirmLabel: 'Start viewing' }))) return;
    try { const r = await KunashApi.post(`${base}/impersonate`); localStorage.setItem('kunash.session.admin', localStorage.getItem('kunash.session')); localStorage.setItem('kunash.session', JSON.stringify({ token: r.token, user: r.user, agency: r.agency, flags: r.flags, impersonating: true })); location.href = 'dashboard.html'; } catch (e) { KunashApi.showError(e); }
  };
  function head() {
    const sus = a.status === 'SUSPENDED';
    $('head').innerHTML = `<div class="row between wrap" style="gap:16px"><div class="row" style="gap:16px"><span id="lg" class="k-badge" style="width:64px;height:64px;border-radius:18px;font-size:22px">${esc(KUI.initials(a.name))}</span>
      <div><h2 style="font-size:20px;font-weight:700">${esc(a.name)} ${SA.chip(a.status)}</h2><p class="muted">${esc(a.subdomain || '')} · ${esc(a.plan || 'No plan')}</p></div></div>
      <div class="row wrap"><button class="btn" id="b-create">${KIcon('plus', 16)}Create agency</button><button class="btn" id="b-over">Override plan</button><button class="btn" id="b-imp">${KIcon('eye', 16)}Impersonate</button>
      <button class="btn ${sus ? 'primary' : 'danger'}" id="b-st">${sus ? 'Activate' : 'Suspend'}</button></div></div>`;
    $('b-create').onclick = () => SA.createAgency(); $('b-over').onclick = () => SA.overridePlan(a, load); $('b-imp').onclick = impersonate; $('b-st').onclick = () => act(sus ? 'activate' : 'suspend');
    if (a.logoPath) KunashApi.blobUrl(a.logoPath).then((u) => { const l = $('lg'); if (l) l.outerHTML = `<img src="${u}" alt="" style="width:64px;height:64px;border-radius:18px;object-fit:cover">`; }).catch(() => {});
    document.title = `${a.name} | Agencies`;
  }
  function tabs() {
    $('tabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" id="t-${k}" aria-selected="${k === tab}" data-t="${k}">${l}</button>`).join('');
    $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; const u = new URL(location.href); u.search = `?id=${encodeURIComponent(id)}&tab=${tab}`; history.replaceState(null, '', u); tabs(); panel(); };
  }
  const kv = (rows) => `<div class="kv">${rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v ?? '-')}</b></div>`).join('')}</div>`;
  async function panel() {
    const p = $('panel'); p.innerHTML = '<div class="skel" style="height:120px"></div>';
    try {
      if (tab === 'overview') p.innerHTML = kv([['Country', a.country], ['Currency', a.currency], ['Time zone', a.timeZone], ['Admin email', a.adminEmail], ['Plan', a.plan], ['MRR', KUI.money(a.mrr || 0, a.currency || 'USD')], ['Created', SA.day(a.createdAt)], ['Overdue', a.overdueAmount ? KUI.money(a.overdueAmount, a.currency || 'USD') : 'None']]);
      else if (tab === 'usage') { const u = await KunashApi.get(`${base}/usage`), M = [['activeClients', 'Active clients'], ['staffUsers', 'Staff users'], ['socialAccounts', 'Social accounts'], ['postsThisMonth', 'Posts this month'], ['storageGb', 'Storage (GB)']];
        p.innerHTML = `<div class="usage-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px">${M.map(([k, l]) => { const x = u[k] || { used: 0, limit: null }, pc = x.limit ? (x.used / x.limit) * 100 : 0; return `<div style="text-align:center">${KChart.ring(pc, { label: x.limit ? Math.round(pc) + '%' : '∞', sub: 'used' })}<b style="display:block">${l}</b><small class="muted">${x.used} of ${x.limit ?? 'unlimited'}</small></div>`; }).join('')}</div>`; }
      else { const cfg = { subscription: ['/invoices', [{ key: 'number', label: 'Invoice' }, { key: 'amount', label: 'Amount', align: 'right', render: (r) => KUI.money(r.amount, r.currency) }, { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), r.status === 'PAID' ? 'ok' : r.status === 'OVERDUE' ? 'err' : 'warn') }, { key: 'dueAt', label: 'Due', render: (r) => SA.day(r.dueAt) }]],
          users: ['/users', [{ key: 'name', label: 'User', render: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.email)}</small></div></div>` }, { key: 'role', label: 'Role', render: (r) => KUI.chip(String(r.role).replace(/_/g, ' ').toLowerCase(), 'brand') }, { key: 'status', label: 'Status' }, { key: 'lastLoginAt', label: 'Last login', render: (r) => SA.day(r.lastLoginAt) }]],
          audit: ['/audit', [{ key: 'createdAt', label: 'When', render: (r) => KUI.dateTime(r.createdAt) }, { key: 'user', label: 'User' }, { key: 'action', label: 'Action', render: (r) => KUI.chip(r.action, 'info') }, { key: 'summary', label: 'Details' }]] }[tab];
        p.innerHTML = tab === 'subscription' ? `<div class="kv" style="margin-bottom:20px"><div><span>Plan</span><b>${esc(a.plan)}</b></div><div><span>Status</span>${SA.chip(a.status)}</div></div><div id="tt"></div>` : '<div id="tt"></div>';
        KTable.create({ el: '#tt', urlKey: tab.slice(0, 3), columns: cfg[1], fetch: (q, s) => KunashApi.getPage(base + cfg[0], q, s), emptyState: { title: 'Nothing here yet', message: 'Records will appear as this agency uses the platform.' } }); }
    } catch (e) { SA.errorState(p, e, panel); }
  }
  async function load() { try { a = await KunashApi.get(base); head(); tabs(); panel(); } catch (e) { SA.errorState($('head'), e, load); } }
  load();
})();
