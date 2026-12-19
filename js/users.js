(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const esc = KUI.esc, $ = (id) => document.getElementById(id), isAdmin = KunashApi.can('AGENCY_ADMIN');
  const ROLES = [{ value: 'AGENCY_ADMIN', label: 'Agency Admin' }, { value: 'EXECUTIVE', label: 'Executive' }, { value: 'DESIGNER', label: 'Designer' }];
  const RL = Object.fromEntries(ROLES.map((r) => [r.value, r.label])), SC = { ACTIVE: 'ok', INVITED: 'info', INACTIVE: 'draft' };
  let seats = { used: 0, limit: null }, t;

  async function loadSeats() { try { seats = await KunashApi.get('/api/users/seats'); $('seats').textContent = `${seats.used} of ${seats.limit ?? 'unlimited'} staff users`; $('seats').className = 'chip ' + (seats.limit && seats.used >= seats.limit ? 'chip-err' : 'chip-brand'); } catch (e) { $('seats').textContent = 'Seats unavailable'; } }
  const full = () => seats.limit != null && seats.used >= seats.limit;

  async function form(u) {
    const [clients, projects] = await Promise.all([KLookup.clients(), KLookup.projects()]);
    KModal.form({ variant: 'drawer', title: u ? 'Edit user' : 'Invite user', subtitle: u ? u.email : 'We will email an invite link', icon: 'users', submitLabel: u ? 'Save changes' : 'Send invite', successMessage: u ? 'User updated' : 'Invite sent', fields: [
      { name: 'name', label: 'Full name', required: true, value: u?.name }, { name: 'email', label: 'Email', type: 'email', required: true, value: u?.email, disabled: !!u },
      { name: 'role', label: 'Role', type: 'select', required: true, options: ROLES, value: u?.role },
      { name: 'clientIds', label: 'Assigned clients', type: 'multiselect', options: clients, value: (u?.clients || []).map((c) => String(c.id)), help: 'They will see only these clients' },
      ...(projects.length ? [{ name: 'projectIds', label: 'Projects', type: 'multiselect', options: projects, value: (u?.projectIds || []).map(String) }] : [])],
      onSubmit: async (v) => { await KunashApi[u ? 'put' : 'post'](u ? '/api/users/' + u.id : '/api/users/invite', v); t.reload(); loadSeats(); } });
  }
  async function transfer(u, then) {
    const [users, clients] = [(await KLookup.users()).filter((x) => String(x.value) !== String(u.id)), u.clients || []];
    const b = document.createElement('div'); b.innerHTML = `<div class="grid" style="gap:14px"><div class="field"><label for="to">Move clients to <span class="req">*</span></label><select class="select" id="to"><option value="">Select a teammate</option>${users.map((x) => `<option value="${esc(x.value)}">${esc(x.label)}</option>`).join('')}</select><div class="err"></div></div>
      <div class="field"><span class="lbl">Clients to move</span>${clients.length ? clients.map((c) => `<label class="chk" style="padding:6px 0"><input type="checkbox" value="${esc(c.id)}" checked> ${esc(c.name)}</label>`).join('') : '<p class="muted">No clients assigned.</p>'}</div></div>`;
    KModal.open({ title: `Transfer clients from ${u.name}`, subtitle: 'Required when someone leaves', icon: 'share', size: 'md', body: b, footer: [{ label: 'Cancel' }, { label: 'Transfer', kind: 'primary', onClick: async (h) => {
      const to = b.querySelector('#to'), ids = [...b.querySelectorAll('input:checked')].map((i) => i.value); const f = to.closest('.field');
      if (!to.value) { f.classList.add('invalid'); f.querySelector('.err').textContent = 'Choose who takes over.'; return; }
      try { await KunashApi.post(`/api/users/${u.id}/transfer-clients`, { targetUserId: to.value, clientIds: ids }); h.close(true); KModal.toast({ type: 'success', message: 'Clients transferred' }); t.reload(); then && then(); } catch (e) { KunashApi.showError(e); } } }] });
  }
  const deactivate = async (u) => {
    if ((u.clients || []).length) { KModal.toast({ type: 'info', message: 'Transfer this user\'s clients first.' }); return transfer(u, () => deactivate({ ...u, clients: [] })); }
    if (!(await KModal.confirm({ title: `Deactivate ${u.name}?`, message: 'They will be signed out and lose access. This frees up a seat.', tone: 'danger', confirmLabel: 'Deactivate' }))) return;
    try { await KunashApi.post(`/api/users/${u.id}/deactivate`); KModal.toast({ type: 'success', message: 'User deactivated' }); t.reload(); loadSeats(); } catch (e) { KunashApi.showError(e); } };

  loadSeats();
  t = KTable.create({
    el: '#list', searchPlaceholder: 'Search team...', addLabel: 'Invite user', defaultSort: 'name,asc', onAdd: isAdmin ? () => (full() ? KModal.upgrade({ message: `Your plan includes ${seats.limit} staff users. Upgrade to invite more.` }) : form()) : null,
    emptyState: { title: 'No team members yet', message: 'Invite your first teammate.' },
    fetch: (p, s) => KunashApi.getPage('/api/users', p, s),
    filters: { title: 'Filter team', icon: 'filter', fields: [{ name: 'role', label: 'Role', type: 'select', options: ROLES }, { name: 'status', label: 'Status', type: 'select', options: Object.keys(SC) }] },
    columns: [
      { key: 'name', label: 'User', sortable: true, render: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.email)}</small></div></div>` },
      { key: 'role', label: 'Role', render: (r) => KUI.chip(RL[r.role] || r.role, 'brand') },
      { key: 'clients', label: 'Clients', render: (r) => ((r.clients || []).length ? `<span class="stack" title="${esc(r.clients.map((c) => c.name).join(', '))}">${r.clients.slice(0, 4).map((c) => KUI.avatar(c.name)).join('')}</span>${r.clients.length > 4 ? ` <small class="caption">+${r.clients.length - 4}</small>` : ''}` : '<span class="caption">None</span>') },
      { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), SC[r.status] || 'draft') },
      { key: 'lastLoginAt', label: 'Last login', sortable: true, render: (r) => (r.lastLoginAt ? KUI.dateTime(r.lastLoginAt) : 'Never') }],
    rowActions: [
      { label: 'Edit', icon: 'edit', show: () => isAdmin, onClick: (r) => form(r) },
      { label: 'Reset password', icon: 'shield', show: () => isAdmin, onClick: async (r) => { if (await KModal.confirm({ title: 'Send password reset?', message: `${r.name} will get an email with a reset link.`, confirmLabel: 'Send link' })) try { await KunashApi.post(`/api/users/${r.id}/reset-password`); KModal.toast({ type: 'success', message: 'Reset link sent' }); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Transfer clients', icon: 'share', show: () => isAdmin, onClick: (r) => transfer(r) },
      { label: 'Deactivate', icon: 'trash', danger: true, show: (r) => isAdmin && r.status !== 'INACTIVE', onClick: deactivate }]
  });
})();
