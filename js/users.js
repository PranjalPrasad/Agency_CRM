/* API: GET /api/users (page,size,sort,q,role,status,clientId) | GET /api/users/seats | POST /api/users/invite | PUT /api/users/{id}
   POST /api/users/{id}/deactivate | /transfer-clients | /reset-password */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const esc = KUI.esc, $ = (id) => document.getElementById(id), isAdmin = KunashApi.can('AGENCY_ADMIN');
  const ROLES = [{ value: 'AGENCY_ADMIN', label: 'Agency Admin' }, { value: 'EXECUTIVE', label: 'Executive' }, { value: 'DESIGNER', label: 'Designer' }, { value: 'ACCOUNTANT', label: 'Accountant' }];
  /* Roles & Permissions mein banaye gaye roles bhi */
  const saved = await KunashApi.get('/api/roles/permissions').catch(() => null);
  Object.keys(saved?.roles || {}).filter((k) => !/^(CLIENT_|SUPER_ADMIN)/.test(k) && !ROLES.some((r) => r.value === k)).forEach((k) => ROLES.push({ value: k, label: saved.labels?.[k] || k.replace(/_/g, ' ') }));
  const RL = Object.fromEntries(ROLES.map((r) => [r.value, r.label])), SC = { ACTIVE: 'ok', INVITED: 'info', INACTIVE: 'draft' };
  const title = (s) => s.charAt(0) + s.slice(1).toLowerCase();
  const st = { page: 1, size: 10, sort: 'name,asc', q: '', role: '', status: '', clientId: '', userId: '', login: '' };
  let seats = { used: 0, limit: null }, rows = [], seq = 0, timer;
  const full = () => seats.limit != null && seats.used >= seats.limit;
  const refresh = () => { KLookup.reset(); kpis(); members(); table(); };

  async function kpis() {
    try {
      const count = async (status) => (await KunashApi.getPage('/api/users', { size: 1, status })).totalElements ?? 0;
      const [all, active, invited, inactive, s] = await Promise.all([count(''), count('ACTIVE'), count('INVITED'), count('INACTIVE'), KunashApi.get('/api/users/seats')]);
      seats = s;
      $('kpis').innerHTML = [['Total users', all, 'users'], ['Active', active, 'approve'], ['Invited', invited, 'mail'], ['Inactive', inactive, 'clipboard'], ['Seats used', `${s.used}${s.limit != null ? ' / ' + s.limit : ''}`, 'shield']]
        .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    } catch (e) {
      $('kpis').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rs">Retry</button></div>`; $('rs').onclick = kpis;
    }
  }

  async function form(u) {
    const [clients, projects] = await Promise.all([KLookup.clients(), KLookup.projects().catch(() => [])]);
    KModal.form({ variant: 'drawer', title: u ? 'Edit user' : 'Invite user', subtitle: u ? u.email : 'We will email an invite link', icon: 'users', submitLabel: u ? 'Save changes' : 'Send invite', successMessage: u ? 'User updated' : 'Invite sent', fields: [
      { name: 'name', label: 'Full name', required: true, value: u?.name }, { name: 'email', label: 'Email', type: 'email', required: true, value: u?.email, disabled: !!u },
      { name: 'role', label: 'Role', type: 'select', required: true, options: ROLES, value: u?.role },
      { name: 'clientIds', label: 'Assigned clients', type: 'multiselect', options: clients, value: (u?.clients || []).map((c) => String(c.id)), help: 'They will see only these clients' },
      ...(projects.length ? [{ name: 'projectIds', label: 'Projects', type: 'multiselect', options: projects, value: (u?.projectIds || []).map(String) }] : [])],
      onSubmit: async (v) => { await KunashApi[u ? 'put' : 'post'](u ? '/api/users/' + u.id : '/api/users/invite', v); refresh(); } });
  }
  async function transfer(u, then) {
    const [users, clients] = [(await KLookup.users()).filter((x) => String(x.value) !== String(u.id)), u.clients || []];
    const b = document.createElement('div'); b.innerHTML = `<div class="grid" style="gap:14px"><div class="field"><label for="to">Move clients to <span class="req">*</span></label><select class="select" id="to"><option value="">Select a teammate</option>${users.map((x) => `<option value="${esc(x.value)}">${esc(x.label)}</option>`).join('')}</select><div class="err"></div></div>
      <div class="field"><span class="lbl">Clients to move</span>${clients.length ? clients.map((c) => `<label class="chk" style="padding:6px 0"><input type="checkbox" value="${esc(c.id)}" checked> ${esc(c.name)}</label>`).join('') : '<p class="muted">No clients assigned.</p>'}</div></div>`;
    KModal.open({ title: `Transfer clients from ${u.name}`, subtitle: 'Required when someone leaves', icon: 'share', size: 'md', body: b, footer: [{ label: 'Cancel' }, { label: 'Transfer', kind: 'primary', onClick: async (h) => {
      const to = b.querySelector('#to'), ids = [...b.querySelectorAll('input:checked')].map((i) => i.value); const f = to.closest('.field');
      if (!to.value) { f.classList.add('invalid'); f.querySelector('.err').textContent = 'Choose who takes over.'; return; }
      try { await KunashApi.post(`/api/users/${u.id}/transfer-clients`, { targetUserId: to.value, clientIds: ids }); h.close(true); KModal.toast({ type: 'success', message: 'Clients transferred' }); refresh(); then && then(); } catch (e) { KunashApi.showError(e); } } }] });
  }
  const deactivate = async (u) => {
    if ((u.clients || []).length) { KModal.toast({ type: 'info', message: 'Transfer this user\'s clients first.' }); return transfer(u, () => deactivate({ ...u, clients: [] })); }
    if (!(await KModal.confirm({ title: `Deactivate ${u.name}?`, message: 'They will be signed out and lose access. This frees up a seat.', tone: 'danger', confirmLabel: 'Deactivate' }))) return;
    try { await KunashApi.post(`/api/users/${u.id}/deactivate`); KModal.toast({ type: 'success', message: 'User deactivated' }); refresh(); } catch (e) { KunashApi.showError(e); } };

  function reset(u) {
    const body = document.createElement('div'); body.className = 'rp';
    body.innerHTML = `<div class="rp-user"><i>${esc(KUI.initials(u.name))}</i><div><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div>${KUI.chip(RL[u.role] || u.role, 'brand')}</div>
      <p>A secure password reset link will be emailed to this address. The user chooses the new password, so you never see it.</p>
      <label class="rp-check"><input type="checkbox"> I have checked that this email address is correct</label><div class="rp-err" role="alert"></div>`;
    let busy = false;
    KModal.open({ title: 'Reset password', subtitle: 'Send a reset link', icon: 'shield', size: 'md', body, footer: [{ label: 'Cancel' }, { label: 'Send reset link', kind: 'primary', onClick: async (h) => {
      const err = body.querySelector('.rp-err');
      if (!body.querySelector('input').checked) { err.textContent = 'Please confirm the email address first.'; return; }
      if (busy) return; busy = true; err.textContent = '';
      try { await KunashApi.post(`/api/users/${u.id}/reset-password`); h.close(true); KModal.toast({ type: 'success', message: window.DEMO ? `Demo mode: no email sent to ${u.email}` : `Reset link sent to ${u.email}` }); }
      catch (e) { err.textContent = e.message; } finally { busy = false; }
    } }] });
  }

  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  /* key: [label, icon, visible(user), run(user)] */
  const ACTIONS = {
    edit: ['Edit', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', () => true, form],
    reset: ['Reset password', 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', (u) => u.status !== 'INACTIVE', reset],
    move: ['Transfer clients', 'M4 7h13l-3-3M20 17H7l3 3', (u) => (u.clients || []).length > 0, (u) => transfer(u)],
    off: ['Deactivate', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.6 5.6l12.8 12.8', (u) => u.status !== 'INACTIVE', deactivate]
  };

  const options = (id, all, list) => { $(id).innerHTML = `<option value="">${all}</option>` + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); };
  async function members() {
    try {
      const list = (await KunashApi.getPage('/api/users', { size: 100000, sort: 'name,asc' })).content;
      options('fu', 'All team members', list.map((u) => [u.id, u.name])); $('fu').value = st.userId;
    } catch (e) { KunashApi.showError(e); }
  }

  const row = (r) => `<tr data-id="${esc(r.id)}">
    <td><div class="who"><i>${esc(KUI.initials(r.name))}</i><div><b>${esc(r.name)}</b><small>${esc(r.email)}</small></div></div></td>
    <td>${KUI.chip(RL[r.role] || r.role, 'brand')}</td>
    <td title="${esc((r.clients || []).map((c) => c.name).join(', '))}">${(r.clients || []).length ? esc(r.clients[0].name) + (r.clients.length > 1 ? ` <span class="muted">+${r.clients.length - 1}</span>` : '') : '-'}</td>
    <td>${KUI.chip(String(r.status).toLowerCase(), SC[r.status] || 'draft')}</td>
    <td>${r.lastLoginAt ? esc(KUI.dateTime(r.lastLoginAt)) : 'Never'}</td>
    ${isAdmin ? `<td><div class="ib">${Object.entries(ACTIONS).filter(([, a]) => a[2](r)).map(([k, a]) => `<button type="button" data-a="${k}" title="${a[0]}" aria-label="${a[0]}">${svg(a[1])}</button>`).join('')}</div></td>` : ''}</tr>`;

  async function table() {
    const my = ++seq; let r;
    try { r = await KunashApi.getPage('/api/users', { ...st }); }
    catch (e) { if (my === seq) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('pg').innerHTML = ''; $('rt').onclick = table; } return; }
    if (my !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (label, key) => `<th>${key ? `<button type="button" data-s="${key}">${label}${st.sort.startsWith(key + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button>` : label}</th>`;
    $('tw').innerHTML = rows.length
      ? `<table class="tbl"><thead><tr>${th('User', 'name')}${th('Role')}${th('Clients')}${th('Status')}${th('Last login', 'lastLoginAt')}${isAdmin ? th('Actions') : ''}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`
      : '<div class="k-state"><h3>No users found</h3><p>Change the filters or invite a teammate.</p></div>';
    KPager.render($('pg'), { ...r, number: st.page - 1, size: st.size }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
  }
  const reload = () => { st.page = 1; table(); };

  async function exportCsv() {
    try {
      const list = (await KunashApi.getPage('/api/users', { ...st, page: 1, size: 100000 })).content;
      if (!list.length) return KModal.toast({ type: 'error', message: 'No users to export' });
      const q = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const data = [['Name', 'Email', 'Role', 'Clients', 'Status', 'Last login'], ...list.map((u) => [u.name, u.email, RL[u.role] || u.role, (u.clients || []).map((c) => c.name).join('; '), u.status, u.lastLoginAt])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'users.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  $('add').classList.toggle('hidden', !isAdmin);
  $('add').onclick = () => (full() ? KModal.upgrade({ message: `Your plan includes ${seats.limit} staff users. Upgrade to invite more.` }) : form());
  $('exp').onclick = exportCsv;
  $('q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value.trim(); reload(); }, 300); };
  const FIELDS = { fu: 'userId', fr: 'role', fc: 'clientId', fs: 'status', fl: 'login' };
  Object.entries(FIELDS).forEach(([id, k]) => { $(id).onchange = (e) => { st[k] = e.target.value; reload(); }; });
  $('clr').onclick = () => { clearTimeout(timer); Object.assign(st, { q: '', role: '', status: '', clientId: '', userId: '', login: '' }); ['q', ...Object.keys(FIELDS)].forEach((id) => { $(id).value = ''; }); reload(); };
  $('tw').onclick = (e) => {
    const s = e.target.closest('th [data-s]');
    if (s) { const k = s.dataset.s; st.sort = st.sort === k + ',asc' ? k + ',desc' : k + ',asc'; return reload(); }
    const b = e.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a][3](rows.find((x) => String(x.id) === b.closest('tr').dataset.id));
  };

  options('fr', 'All roles', ROLES.map((r) => [r.value, r.label]));
  options('fs', 'All statuses', Object.keys(SC).map((v) => [v, title(v)]));
  options('fl', 'Any last login', [['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['never', 'Never logged in']]);
  kpis(); members(); table();
  KLookup.clients().then((c) => options('fc', 'All clients', c.map((x) => [x.value, x.label])));
})();