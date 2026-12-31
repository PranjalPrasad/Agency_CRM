/* One row per connected account, plus one row for each client with nothing connected.
   GET /api/social-accounts, /api/clients/options | GET /api/social-accounts/oauth/{meta|linkedin}/start
   POST .../complete | DELETE /api/social-accounts/{id} */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'SUPER_ADMIN')) return;
  const api = KunashApi, $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/social-accounts';
  const PLATFORM = { FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram', LINKEDIN: 'LinkedIn' };
  const STATUS = { CONNECTED: ['Connected', 'ok', 'Healthy'], EXPIRING: ['Expiring', 'warn', 'Reconnect soon'], NEEDS_RECONNECT: ['Needs reconnect', 'err', 'Posting will fail'], NONE: ['Not connected', 'draft', '-'] };
  const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
  let rows = [], clients = [], page = 1, size = 10;

  async function load() {
    try {
      const own = await api.get('/api/leads/own-client').catch(() => null); /* creates the agency's own record */
      clients = (await api.get('/api/clients/options')).map((c) => ({ id: Number(c.id), name: (c.name || c.label) + (own && Number(c.id) === Number(own.clientId) ? ' (your agency)' : '') }));
      let accounts = [];
      for (let p = 1, more = true; more; p++) {
        const r = await api.getPage(API, { page: p, size: 100 });
        accounts = accounts.concat(r.content); more = p < r.totalPages;
      }
      const name = (id, fallback) => clients.find((c) => c.id === Number(id))?.name || fallback;
      const used = new Set(accounts.map((a) => Number(a.clientId)));
      rows = accounts.map((a) => ({ ...a, clientName: name(a.clientId, a.clientName) }))
        .concat(clients.filter((c) => !used.has(c.id)).map((c) => ({ clientId: c.id, clientName: c.name, status: 'NONE' })))
        .sort((a, b) => String(a.clientName).localeCompare(String(b.clientName)));
      const chosen = $('client').value;
      $('client').innerHTML = '<option value="">All clients</option>' + clients.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
      $('client').value = chosen;
      draw();
    } catch (e) { $('tw').innerHTML = `<div class="k-state"><h3>Could not load connections</h3><p>${esc(e.message)}</p></div>`; }
  }

  function draw() {
    const q = $('q').value.trim().toLowerCase(), c = $('client').value, p = $('platform').value, s = $('status').value;
    const list = rows.filter((r) => (!c || String(r.clientId) === c) && (!p || r.platform === p) && (!s || r.status === s)
      && (!q || `${r.clientName} ${r.name || ''}`.toLowerCase().includes(q)));
    const pages = Math.max(1, Math.ceil(list.length / size));
    page = Math.min(page, pages);
    const body = list.slice((page - 1) * size, page * size).map((r) => {
      const [label, tone, health] = STATUS[r.status] || [r.status, 'draft', '-'];
      const actions = r.status === 'NONE'
        ? `<button type="button" class="btn sm primary" data-a="connect" data-client="${r.clientId}">Connect</button>`
        : `<button type="button" class="btn sm" data-a="re" data-client="${r.clientId}" data-platform="${r.platform}">Reconnect</button><button type="button" class="btn sm danger" data-a="del" data-id="${Number(r.id)}">Disconnect</button>`;
      return `<tr><td><b>${esc(r.clientName || '-')}</b><small data-noicon>${esc(api.agency().name || '')}</small></td><td>${PLATFORM[r.platform] || '-'}</td><td data-noicon>${esc(r.name || 'Not connected')}<small>${esc(r.handle || '')}</small></td>
        <td>${KUI.chip(label, tone)}</td><td>${health}<small>${r.expiresAt ? 'Token till ' + date(r.expiresAt) : ''}</small><small>${r.lastSyncAt || r.createdAt ? 'Last sync ' + date(r.lastSyncAt || r.createdAt) : ''}</small></td><td><div class="acts">${actions}</div></td></tr>`;
    }).join('');
    $('tw').innerHTML = body ? `<table class="tbl"><thead><tr><th>Client</th><th>Platform</th><th>Connected account</th><th>Status</th><th>Health / last sync</th><th>Actions</th></tr></thead><tbody>${body}</tbody></table>`
      : '<div class="k-state"><h3>Nothing found</h3><p>Change the filters or add a client.</p></div>';
    KPager.render($('pg'), { number: page, page, size, totalElements: list.length, totalPages: pages }, (n) => { page = n.size !== size ? 1 : n.page; size = n.size; draw(); });
  }

  async function signIn(provider, clientId) {
    try {
      if (window.DEMO) { await api.post(`${API}/connect/${provider}`, { clientId }); KModal.toast({ type: 'success', message: 'Demo account connected' }); return load(); }
      sessionStorage.setItem('oauth.provider', provider);
      const r = await api.get(`${API}/oauth/${provider}/start`, { clientId, from: location.origin });
      location.assign(r.url);
    } catch (e) { api.showError(e); }
  }

  /* more than one page: the person picks the ones that belong to this client */
  function choose(provider, r) {
    const fields = r.pages.map((p, i) => ({ name: 'p' + i, type: 'select', label: p.name + (p.instagram ? ` (Instagram: ${p.instagram})` : ''),
      value: 'no', options: p.usedBy ? [{ value: 'no', label: 'Already used by ' + p.usedBy }] : [{ value: 'no', label: 'Do not connect' }, { value: 'yes', label: 'Connect to this client' }] }));
    KModal.form({ title: 'Choose pages for this client', icon: 'plug', submitLabel: 'Connect', fields, onSubmit: async (v) => {
      const ids = r.pages.filter((p, i) => v['p' + i] === 'yes').map((p) => p.id);
      if (!ids.length) throw new Error('Choose at least one page.');
      await api.post(`${API}/oauth/${provider}/select`, { ticket: r.ticket, ids });
      KModal.toast({ type: 'success', message: 'Account connected' });
      load();
    } });
  }

  function connect(clientId) {
    if (!clients.length) return api.showError(new Error('Add a client first.'));
    KModal.form({ title: 'Connect account', icon: 'plug', submitLabel: 'Continue to sign-in', fields: [
      { name: 'clientId', label: 'Client', type: 'select', required: true, value: String(clientId || $('client').value || clients[0].id), options: clients.map((c) => ({ value: String(c.id), label: c.name })) },
      { name: 'provider', label: 'Platform', type: 'select', required: true, value: 'meta', options: [{ value: 'meta', label: 'Facebook and Instagram' }, { value: 'linkedin', label: 'LinkedIn' }] }],
      onSubmit: (v) => signIn(v.provider, v.clientId) });
  }

  $('connect').onclick = () => connect();
  ['client', 'platform', 'status'].forEach((id) => ($(id).onchange = () => { page = 1; draw(); }));
  $('q').oninput = () => { page = 1; draw(); };
  $('tw').onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'connect') return connect(b.dataset.client);
    if (b.dataset.a === 're') return signIn(b.dataset.platform === 'LINKEDIN' ? 'linkedin' : 'meta', b.dataset.client);
    if (!(await KModal.confirm({ title: 'Disconnect this account?', message: 'Scheduled posts for it will stop publishing.', tone: 'danger', confirmLabel: 'Disconnect' }))) return;
    try { await api.del(`${API}/${b.dataset.id}`); load(); } catch (x) { api.showError(x); }
  };

  /* back from Meta or LinkedIn */
  (async () => {
    const q = new URLSearchParams(location.search), provider = sessionStorage.getItem('oauth.provider');
    if (q.get('error')) api.showError(new Error(q.get('error_description') || 'Sign in was cancelled.'));
    let pending = null;
    if (q.get('code') && q.get('state') && provider) {
      try {
        const r = await api.post(`${API}/oauth/${provider}/complete`, { code: q.get('code'), state: q.get('state') });
        if (r.connected) KModal.toast({ type: 'success', message: 'Account connected' });
        else pending = r;
      } catch (e) { api.showError(e); }
    }
    if (location.search && !q.get('client')) history.replaceState(null, '', 'integrations.html');
    await load();
    if (pending) return choose(provider, pending);
    if (q.get('client')) { history.replaceState(null, '', 'integrations.html'); connect(q.get('client')); }
  })();
})();
