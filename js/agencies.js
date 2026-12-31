/* Agency Control (super admin) / Activity Log (agency admin) */
(function () {
  const K = KAccess, esc = KUI.esc, $ = (id) => document.getElementById(id);
  if (!KunashApi.guard()) return;
  const sa = K.can('agencies', 'edit');
  if (!window.DEMO && KunashApi.can('SUPER_ADMIN')) { location.replace('subscriptions.html'); return; }
  if (!window.DEMO) { /* agency admin: real activity log */
    $('tabs').innerHTML = '<button class="on">Activity log</button>';
    KunashApi.getPage('/api/activity', { page: 1, size: 100 }).then(({ content }) => {
      $('view').innerHTML = `<table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Role</th><th>Action</th></tr></thead><tbody>${content.map((a) => `<tr><td>${esc(new Date(a.createdAt).toLocaleString('en-IN'))}</td><td>${esc(a.userName || '-')}</td><td>${esc(a.role || '-')}</td><td>${esc(a.action || '')}</td></tr>`).join('') || '<tr><td colspan="4">Nothing yet.</td></tr>'}</tbody></table>`;
    }).catch(KunashApi.showError);
    return;
  }
  let tab = sa ? 'list' : 'log';
  const ROLES = ['AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER', 'CLIENT_ADMIN', 'CLIENT_VIEWER'];
  const agencies = () => K.db().agencies.filter((a) => a.id !== 'hq');
  const table = (head, rows) => `<table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}">Nothing yet.</td></tr>`}</tbody></table>`;
  const tr = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const btn = (a, id, l) => `<button class="btn sm" data-a="${a}" data-id="${id}">${l}</button>`;
  const status = (a) => (a.status === 'SUSPENDED' ? KUI.chip('Suspended', 'err') : K.expired(a) ? KUI.chip('Expired', 'err') : KUI.chip('Active', 'ok'));

  function draw() {
    $('tabs').innerHTML = (sa ? [['list', 'Agencies'], ['given', 'Packages and roles given'], ['log', 'Logs']] : [['log', 'Activity log']]).map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${l}</button>`).join('');
    if (tab === 'list') $('view').innerHTML = '<button class="btn primary" data-a="new">Add agency</button>' + table(['Agency', 'Admin', 'Package', 'Valid till', 'Status', 'Actions'], agencies().map((a) => tr([`<b>${esc(a.name)}</b>`, esc(a.users.find((u) => u.role === 'AGENCY_ADMIN')?.email || '-'), K.PLANS[a.planId].name, a.expiresAt || '-', status(a), btn('view', a.id, 'View 360') + btn('edit', a.id, 'Package') + btn('mods', a.id, 'Modules') + btn('user', a.id, 'Add user')])));
    if (tab === 'given') $('view').innerHTML = table(['Agency', 'Package', 'Modules', 'Users and roles'], agencies().map((a) => tr([esc(a.name), K.PLANS[a.planId].name, K.modules(a).map((m) => K.MODULES[m]).join(', '), a.users.map((u) => `${esc(u.email)} (${u.role})`).join('<br>')])));
    if (tab === 'log') $('view').innerHTML = table(['When', 'Agency', 'Who', 'Role', 'Action', 'Detail'], K.db().log.filter((l) => sa || l.agencyId === K.tid).slice(0, 200).map((l) => tr([esc(KUI.dateTime(l.at)), esc(K.agency(l.agencyId)?.name || l.agencyId), esc(l.who), esc(l.role), esc(l.action), esc(l.detail)])));
  }
  const form = (title, fields, onSubmit) => KModal.form({ title, icon: 'building', submitLabel: 'Save', successMessage: 'Saved', fields, onSubmit: async (v) => { await onSubmit(v); draw(); } });
  const planField = (value) => ({ name: 'planId', label: 'Package', type: 'select', required: true, value, options: Object.entries(K.PLANS).map(([v, p]) => ({ value: v, label: p.name })) });
  const taken = (email) => K.db().agencies.some((a) => a.users.some((u) => u.email === email));
  const bad = (field, m) => { throw Object.assign(new Error(m), { fields: { [field]: m } }); };

  const ACT = {
    new: () => form('Add agency', [{ name: 'name', label: 'Agency name', required: true }, { name: 'email', label: 'Admin login email', type: 'email', required: true }, planField('1'), { name: 'days', label: 'Validity (days)', type: 'number', required: true, value: 30 }], (v) => {
      const email = v.email.trim().toLowerCase(); if (taken(email)) bad('email', 'This email is already used.');
      const d = K.db(), id = 'a' + Date.now(); d.agencies.push({ id, name: v.name.trim(), planId: +v.planId, expiresAt: K.plus(+v.days), blank: true, users: [{ name: v.name.trim() + ' Admin', email, role: 'AGENCY_ADMIN' }] }); K.put(d); K.log('Agency created', `${v.name}, ${K.PLANS[v.planId].name}`, id); }),
    edit: (a) => form(`Package: ${a.name}`, [planField(String(a.planId)), { name: 'expiresAt', label: 'Valid till (runs until midnight)', type: 'date', required: true, value: a.expiresAt }, { name: 'status', label: 'Status', type: 'select', value: a.status || 'ACTIVE', options: ['ACTIVE', 'SUSPENDED'] }], (v) => {
      const was = a.expiresAt && Date.now() > K.endOf(a.expiresAt), live = Date.now() <= K.endOf(v.expiresAt);
      K.update(a.id, { planId: +v.planId, expiresAt: v.expiresAt, status: v.status, modules: +v.planId === a.planId ? a.modules : null, ...(was && live ? { resume: { from: K.endOf(a.expiresAt).getTime(), to: Date.now() } } : {}) });
      K.log('Package changed', `${K.PLANS[v.planId].name}, till ${v.expiresAt}, ${v.status}`, a.id); }),
    user: (a) => form(`Add user: ${a.name}`, [{ name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Login email', type: 'email', required: true }, { name: 'role', label: 'Role', type: 'select', required: true, options: ROLES }, { name: 'clientId', label: 'Client number (only for client roles)', type: 'number' }], (v) => {
      const email = v.email.trim().toLowerCase(); if (taken(email)) bad('email', 'This email is already used.');
      if (/^CLIENT_/.test(v.role) && !+v.clientId) bad('clientId', 'Enter the client number.');
      K.update(a.id, { users: [...a.users, { name: v.name.trim(), email, role: v.role, clientId: +v.clientId || undefined }] }); K.log('Role given', `${email}: ${v.role}`, a.id); }),
    mods(a) {
      const on = K.modules(a), body = KUI.el(`<div>${Object.entries(K.MODULES).map(([k, l]) => `<label style="display:block;padding:4px 0"><input type="checkbox" value="${k}" ${on.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>`);
      KModal.open({ title: `Modules: ${a.name}`, icon: 'layers', body, footer: [{ label: 'Cancel' }, { label: 'Save', kind: 'primary', onClick: (m) => { const mods = [...body.querySelectorAll(':checked')].map((i) => i.value); K.update(a.id, { modules: mods }); K.log('Modules changed', mods.join(', '), a.id); m.close(true); draw(); } }] });
    },
    view: (a) => { K.log('Super admin viewed data', a.name, a.id); K360({ title: a.name, agencyId: a.id }); }
  };
  $('page').addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; return draw(); }
    const b = e.target.closest('[data-a]'); if (b && sa) ACT[b.dataset.a](K.agency(b.dataset.id));
  });
  draw();
})();