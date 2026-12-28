(function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, qs = new URLSearchParams(location.search), id = qs.get('id'), canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  if (!id) { $('page').innerHTML = '<div class="card k-state"><h3>No client selected</h3><a class="btn primary" href="clients.html">Back to clients</a></div>'; return; }
  const base = '/api/clients/' + encodeURIComponent(id), day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const TABS = [['overview', 'Overview'], ['contacts', 'Contacts'], ['social', 'Social Accounts'], ['timeline', 'Communication Timeline'], ['project', 'Project and package'], ['leads', 'Leads'], ['campaigns', 'Campaigns'], ['invoices', 'Invoices']];
  const SC = { ACTIVE: 'ok', PAUSED: 'warn', COMPLETED: 'info', ARCHIVED: 'draft' }, AC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs reconnect', 'err'] };
  let c, tab = qs.get('tab') || 'overview';
  const kv = (rows) => `<div class="kv">${rows.map(([k, v]) => `<div><span>${k}</span><b style="text-align:right">${esc(v ?? '-')}</b></div>`).join('')}</div>`;

  function head() {
    $('head').innerHTML = `<div class="row between wrap" style="gap:16px"><div class="row" style="gap:16px"><span id="lg"></span><div><h2 style="font-size:20px;font-weight:700">${esc(c.name)} ${KUI.chip(String(c.status).toLowerCase(), SC[c.status] || 'draft')}</h2>
      <p class="muted">${esc(c.industry || 'No industry set')} · Manager: ${esc(c.manager?.name || 'Unassigned')}</p></div></div>
      <div class="row wrap">${canEdit ? `<button class="btn" id="b-edit">${KIcon('edit', 16)}Edit</button><button class="btn" id="b-note">${KIcon('pen', 16)}Add note</button>` : ''}<a class="btn primary" href="social-accounts.html?clientId=${encodeURIComponent(id)}">${KIcon('share', 16)}Connect accounts</a></div></div>`;
    $('lg').appendChild(KClientForm.logo(c, 64)); document.title = `${c.name} | Clients`;
    if (canEdit) { $('b-edit').onclick = () => KClientForm.open(c, load); $('b-note').onclick = () => { tab = 'timeline'; tabs(); panel().then(addNote); }; }
  }
  function tabs() { $('tabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-t="${k}">${l}</button>`).join('');
    $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; const u = new URL(location.href); u.search = `?id=${encodeURIComponent(id)}&tab=${tab}`; history.replaceState(null, '', u); tabs(); panel(); }; }
  function addNote() { KModal.form({ title: 'Add a note', subtitle: 'Visible to your team in the timeline', icon: 'pen', submitLabel: 'Save note', successMessage: 'Note added', fields: [{ name: 'type', label: 'Type', type: 'select', options: ['Note', 'Call', 'Meeting', 'Email', 'WhatsApp'], value: 'Note', required: true }, { name: 'note', label: 'Note', type: 'textarea', required: true }],
    onSubmit: async (v) => { await KunashApi.post(base + '/timeline', v); if (tab === 'timeline') panel(); } }); }
  function addContact() { KModal.form({ title: 'Add contact', subtitle: 'Someone at this client', icon: 'users', submitLabel: 'Add contact', successMessage: 'Contact added', fields: [{ name: 'name', label: 'Name', required: true }, { name: 'role', label: 'Role' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Phone', type: 'phone' }],
    onSubmit: async (v) => { await KunashApi.post(base + '/contacts', v); panel(); } }); }
  const sub = (el, path, columns, extra = {}) => KTable.create({ el, urlKey: tab.slice(0, 3), columns, fetch: (p, s) => KunashApi.getPage(path, { ...p, clientId: id }, s), emptyState: { title: 'Nothing here yet', message: 'Records for this client will show up here.' }, ...extra });

  async function panel() {
    const p = $('panel'); p.innerHTML = '<div class="skel" style="height:140px"></div>';
    try {
      if (tab === 'overview') p.innerHTML = kv([['Business type', c.businessType], ['Country', c.country], ['Currency', c.currency], ['Time zone', c.timeZone], ['Phone', c.phone], ['Tax ID', c.taxId], ...(c.gstin ? [['GSTIN', c.gstin], ['State', c.state], ['City', c.city]] : []), ['Created', day(c.createdAt)]]);
      else if (tab === 'project') p.innerHTML = kv([['Package link', c.packageLink], ['Start date', day(c.startDate)], ['End date', day(c.endDate)], ['Manager', c.manager?.name], ['Status', c.status]]);
      else if (tab === 'contacts') { const l = (await KunashApi.get(base + '/contacts')) || [];
        p.innerHTML = `<div class="row between" style="margin-bottom:8px"><h3 class="card-title">Contacts</h3>${canEdit ? `<button class="btn sm primary" id="ac">${KIcon('plus', 14)}Add contact</button>` : ''}</div>` + (l.length ? l.map((x) => `<div class="listrow">${KUI.avatar(x.name)}<div class="grow"><b>${esc(x.name)}</b><br><small class="caption">${esc(x.role || '')}</small></div><div style="text-align:right"><div>${esc(x.email || '')}</div><small class="caption">${esc(x.phone || '')}</small></div></div>`).join('') : '<div class="k-state"><h3>No contacts yet</h3><p>Add the people you work with at this client.</p></div>');
        if ($('ac')) $('ac').onclick = addContact; }
      else if (tab === 'social') { const r = await KunashApi.getPage('/api/social-accounts', { clientId: id, size: 50 }), l = r.content || [];
        p.innerHTML = `<div class="row between" style="margin-bottom:8px"><h3 class="card-title">Connected accounts</h3><a class="btn sm primary" href="social-accounts.html?clientId=${encodeURIComponent(id)}">Connect with OAuth</a></div>` + (l.length ? l.map((a) => { const [lb, k] = AC[a.status] || [a.status, 'draft']; return `<div class="listrow"><span class="plat ${a.platform === 'INSTAGRAM' ? 'ig' : a.platform === 'LINKEDIN' ? 'li' : ''}">${a.platform === 'INSTAGRAM' ? 'IG' : a.platform === 'LINKEDIN' ? 'in' : 'FB'}</span><div class="grow"><b>${esc(a.name)}</b></div>${KUI.chip(lb, k)}</div>`; }).join('') : '<div class="k-state"><h3>No accounts connected</h3><p>Use the secure Connect button. We never store client passwords.</p></div>'); }
      else if (tab === 'timeline') { p.innerHTML = '<div id="tt"></div>'; KTable.create({ el: '#tt', urlKey: 'tl', addLabel: 'Add note', onAdd: canEdit ? addNote : null, columns: [{ key: 'createdAt', label: 'When', render: (r) => KUI.dateTime(r.createdAt) }, { key: 'user', label: 'By', render: (r) => `<div class="cell2">${KUI.avatar(r.user)}<span>${esc(r.user || '')}</span></div>` }, { key: 'type', label: 'Type', render: (r) => KUI.chip(r.type || 'Note', 'info') }, { key: 'note', label: 'Note' }], fetch: (q, s) => KunashApi.getPage(base + '/timeline', q, s), emptyState: { title: 'No activity yet', message: 'Calls, meetings and notes will build up here.' } }); }
      else { p.innerHTML = '<div id="tt"></div>'; const m = { leads: ['/api/leads', [{ key: 'name', label: 'Lead' }, { key: 'company', label: 'Company' }, { key: 'stage', label: 'Stage', render: (r) => KUI.chip(r.stage, 'info') }, { key: 'receivedAt', label: 'Received', render: (r) => day(r.receivedAt) }]],
          campaigns: ['/api/campaigns', [{ key: 'name', label: 'Campaign' }, { key: 'objective', label: 'Objective' }, { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), 'info') }, { key: 'spend', label: 'Spend', align: 'right', render: (r) => KUI.money(r.spend || 0, r.currency || c.currency) }]],
          invoices: ['/api/invoices', [{ key: 'number', label: 'Invoice' }, { key: 'amount', label: 'Amount', align: 'right', render: (r) => KUI.money(r.amount, r.currency) }, { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), r.status === 'PAID' ? 'ok' : r.status === 'OVERDUE' ? 'err' : 'warn') }, { key: 'dueAt', label: 'Due', render: (r) => day(r.dueAt) }]] }[tab];
        sub('#tt', m[0], m[1]); }
    } catch (e) { p.innerHTML = `<div class="k-state"><h3>We could not load this section</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = panel; }
  }
  async function side() {
    $('side').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:90px"></div></div>').join('');
    try { const s = await KunashApi.get(base + '/summary'), d = s.delay || {};
      $('side').innerHTML = `<section class="card"><h3 class="card-title" style="margin-bottom:8px">Delay status</h3>${d.days > 0 ? `<p>${KUI.chip(`Delayed ${d.days} day(s)`, 'err')}</p><p class="muted" style="margin-top:8px">Planned end: ${day(d.endDate)}</p>` : `<p>${KUI.chip('On track', 'ok')}</p><p class="muted" style="margin-top:8px">${d.endDate ? 'Planned end: ' + day(d.endDate) : 'No end date set.'}</p>`}</section>
        <section class="card"><h3 class="card-title" style="margin-bottom:8px">Upcoming posts</h3>${(s.upcomingPosts || []).length ? s.upcomingPosts.slice(0, 5).map((x) => `<div class="listrow"><div class="grow"><b>${esc((x.caption || '').slice(0, 48) || 'Untitled post')}</b><br><small class="caption">${esc(KUI.dateTime(x.scheduledAt, c.timeZone))}</small></div></div>`).join('') : '<p class="muted">Nothing scheduled.</p>'}</section>
        ${/* APPROVAL-SKIP `<section class="card"><h3 class="card-title" style="margin-bottom:8px">Pending approvals</h3>${(s.pendingApprovals || []).length ? s.pendingApprovals.slice(0, 5).map((x) => `<div class="listrow"><div class="grow"><b>${esc((x.title || x.caption || 'Item').slice(0, 48))}</b><br><small class="caption">Requested ${day(x.requestedAt)}</small></div></div>`).join('') + '<a href="approvals.html" style="display:inline-block;margin-top:8px">Open approvals</a>' : '<p class="muted">Nothing waiting.</p>'}</section>` */ ''}`; }
    catch (e) { $('side').innerHTML = `<div class="card k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rs">Retry</button></div>`; $('rs').onclick = side; }
  }
  async function load() { try { c = await KunashApi.get(base); head(); tabs(); panel(); side(); } catch (e) { $('head').innerHTML = `<div class="k-state"><h3>We could not load this client</h3><p>${esc(e.message)}</p><button class="btn primary" id="rl">Retry</button></div>`; $('rl').onclick = load; } }
  load();
})();
