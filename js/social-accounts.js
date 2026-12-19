(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const AC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs reconnect', 'err'] }, PL = { FACEBOOK: ['FB', ''], INSTAGRAM: ['IG', 'ig'], LINKEDIN: ['in', 'li'] };
  const key = (p) => (p === 'LINKEDIN' ? 'linkedin' : 'meta');
  let client = null, t; const qs = new URLSearchParams(location.search);
  const CARDS = [
    { k: 'meta', badge: '<span class="plat big">FB</span><span class="plat big ig">IG</span>', title: 'Facebook + Instagram', text: 'One login connects your Facebook Page and its linked Instagram Business account.' },
    { k: 'linkedin', badge: '<span class="plat big li">in</span>', title: 'LinkedIn', text: 'Connect a LinkedIn Company Page to publish and track posts.' }];
  function drawCards() {
    $('plats').innerHTML = CARDS.map((c) => `<article class="card plat-card"><div class="top"><div class="row" style="gap:6px">${c.badge}</div><div><h2 class="card-title">${c.title}</h2><p class="muted">${c.text}</p></div></div>
      <div><button class="btn primary" data-c="${c.k}" ${client && canEdit ? '' : 'disabled'}>${KIcon('plug', 16)}Connect ${c.title}</button>${client ? '' : '<span class="caption" style="margin-left:10px">Choose a client first</span>'}</div></article>`).join('');
  }
  function help() {
    KModal.open({ variant: 'drawer', title: 'Create an Instagram Business account', subtitle: 'Takes about five minutes', icon: 'image', body: `<ol class="stepsheet"><li><div><b>Open Instagram settings</b><p class="muted">In the Instagram app go to Settings and privacy, then Account type and tools.</p></div></li><li><div><b>Switch to a professional account</b><p class="muted">Choose Business (or Creator) and pick a category.</p></div></li><li><div><b>Link a Facebook Page</b><p class="muted">Under Accounts Center or Page settings, connect the Facebook Page this client owns.</p></div></li><li><div><b>Come back here</b><p class="muted">Click Connect Facebook + Instagram and approve access.</p></div></li></ol>` });
  }
  function guide(card) {
    const meta = card.k === 'meta', perms = meta ? ['Read your Page and Instagram profile details', 'Publish posts and stories on your behalf', 'Read insights such as reach and engagement'] : ['Read your Company Page details', 'Publish posts to the Page', 'Read post analytics'];
    const checks = meta ? ['Instagram is a Business or Creator account', 'It is linked to a Facebook Page', 'I am an admin of that Page'] : ['I am an admin of the LinkedIn Company Page'];
    const b = document.createElement('div');
    b.innerHTML = `<p class="muted" style="margin-bottom:10px">We will ask for these permissions for <b>${esc(client.label)}</b>. We never see or store passwords.</p><ul class="perm">${perms.map((p) => `<li>${KIcon('approve', 18)}<span>${p}</span></li>`).join('')}</ul>
      <h3 class="card-title" style="margin:16px 0 6px">Before you start</h3>${checks.map((c, i) => `<label class="chk" style="padding:6px 0"><input type="checkbox" data-ck> ${c}</label>`).join('')}${meta ? '<p style="margin-top:10px"><button type="button" class="btn ghost sm" id="hlp">Help me create an Instagram Business account</button></p>' : ''}`;
    const h = KModal.open({ title: `Connect ${card.title}`, subtitle: 'A quick safety check', icon: 'plug', size: 'md', body: b, footer: [{ label: 'Cancel' }, { label: 'Continue to ' + (meta ? 'Facebook' : 'LinkedIn'), kind: 'primary', onClick: async (m, btn) => {
      if ([...b.querySelectorAll('[data-ck]')].some((x) => !x.checked)) return KModal.toast({ type: 'info', message: 'Please tick every box first.' });
      try { const r = await KunashApi.post(`/api/social-accounts/connect/${card.k}`, { clientId: client.value }); if (r && r.authUrl) location.href = r.authUrl; else KModal.toast({ type: 'error', message: 'No sign-in link was returned.' }); } catch (e) { KunashApi.showError(e); } } }] });
    const hb = b.querySelector('#hlp'); if (hb) hb.onclick = help;
  }
  $('plats').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b && client) guide(CARDS.find((c) => c.k === b.dataset.c)); };
  KLookup.combo($('clientbox'), { placeholder: 'Search clients...', value: null, fetch: async (q) => ((await KunashApi.getPage('/api/clients', { q, size: 10 })).content || []).map((c) => ({ value: c.id, label: c.name })),
    onSelect: (i) => { client = i; drawCards(); history.replaceState(null, '', i ? '?clientId=' + encodeURIComponent(i.value) : location.pathname); t && t.setFilters(t.getState().filters); } });
  drawCards();
  const cid = qs.get('clientId'); if (cid) KunashApi.get('/api/clients/' + encodeURIComponent(cid)).then((c) => { client = { value: c.id, label: c.name }; $('clientbox').querySelector('input').value = c.name; drawCards(); t && t.setFilters(t.getState().filters); }).catch(() => {});
  const lastSync = (d) => (d ? KUI.dateTime(d) : 'Never');
  t = KTable.create({ el: '#list', searchPlaceholder: 'Search accounts...', defaultSort: 'name,asc', emptyState: { title: 'No accounts connected', message: 'Pick a client and use a Connect button above.' },
    fetch: (p, s) => KunashApi.getPage('/api/social-accounts', { ...p, ...(client || cid ? { clientId: client ? client.value : cid } : {}) }, s),
    filters: { title: 'Filter accounts', icon: 'filter', fields: [{ name: 'platform', label: 'Platform', type: 'select', options: Object.keys(PL) }, { name: 'status', label: 'Status', type: 'select', options: Object.keys(AC) }] },
    columns: [{ key: 'name', label: 'Account', sortable: true, render: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.clientName || '')}</small></div></div>` },
      { key: 'platform', label: 'Platform', render: (r) => `<span class="plat ${PL[r.platform]?.[1] || ''}" title="${esc(r.platform)}">${PL[r.platform]?.[0] || '?'}</span>` },
      { key: 'status', label: 'Status', render: (r) => { const [l, k] = AC[r.status] || [r.status, 'draft']; return KUI.chip(l, k); } }, { key: 'connectedBy', label: 'Connected by', render: (r) => esc(r.connectedBy || '-') }, { key: 'lastSyncAt', label: 'Last sync', render: (r) => lastSync(r.lastSyncAt) }],
    rowActions: [{ label: 'Reconnect', icon: 'plug', show: (r) => canEdit && r.status !== 'CONNECTED', onClick: async (r) => { try { const x = await KunashApi.post(`/api/social-accounts/connect/${key(r.platform)}`, { clientId: r.clientId, accountId: r.id }); if (x && x.authUrl) location.href = x.authUrl; } catch (e) { KunashApi.showError(e); } } },
      { label: 'Disconnect', icon: 'trash', danger: true, show: () => canEdit, onClick: async (r) => { if (!(await KModal.confirm({ title: `Disconnect ${r.name}?`, message: 'Scheduled posts for this account will stop publishing until you reconnect.', tone: 'danger', confirmLabel: 'Disconnect' }))) return; try { await KunashApi.del('/api/social-accounts/' + r.id); KModal.toast({ type: 'success', message: 'Account disconnected' }); t.reload(); } catch (e) { KunashApi.showError(e); } } }] });
})();
