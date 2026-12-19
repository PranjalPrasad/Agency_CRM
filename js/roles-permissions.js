/* GET /api/roles/permissions -> { modules:[{key,label,actions:['view','create','edit','delete','approve']}], roles:{ EXECUTIVE:{ clients:{view:true,create:true} } } }
   PUT /api/roles/permissions  { roles: { ... } } */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, ACTIONS = ['view', 'create', 'edit', 'delete', 'approve'];
  const TABS = [['AGENCY_ADMIN', 'Agency Admin'], ['EXECUTIVE', 'Executive'], ['DESIGNER', 'Designer'], ['CLIENT_ADMIN', 'Client Admin'], ['CLIENT_VIEWER', 'Client Viewer']];
  let data, work, role = 'EXECUTIVE', dirty = false;
  const tabs = () => { $('tabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === role}" data-r="${k}">${l}</button>`).join(''); };
  function matrix() {
    const locked = role === 'AGENCY_ADMIN', perms = work.roles[role] || {};
    $('matrix').innerHTML = `${locked ? '<p class="muted" style="margin-bottom:12px">Agency Admin always has full access. This cannot be changed.</p>' : ''}<div class="k-scroll"><table class="k-table" style="min-width:560px"><thead><tr><th>Module</th>${ACTIONS.map((a) => `<th style="text-align:center">${a[0].toUpperCase() + a.slice(1)}</th>`).join('')}</tr></thead><tbody>
      ${data.modules.map((m) => `<tr><td><b>${esc(m.label)}</b></td>${ACTIONS.map((a) => { const ok = (m.actions || ACTIONS).includes(a); return `<td style="text-align:center">${ok ? `<span class="switch"><input type="checkbox" data-m="${esc(m.key)}" data-a="${a}" aria-label="${esc(m.label)} ${a}" ${locked || perms[m.key]?.[a] ? 'checked' : ''} ${locked ? 'disabled' : ''}><i></i></span>` : '<span class="caption">n/a</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) { role = b.dataset.r; tabs(); matrix(); } };
  $('matrix').onchange = (e) => { const i = e.target; if (!i.dataset.m) return; ((work.roles[role] ||= {})[i.dataset.m] ||= {})[i.dataset.a] = i.checked; mark(); };
  function mark() { if (dirty) return; dirty = true; $('bar').innerHTML = `<div class="savebar" style="position:sticky;bottom:16px;display:flex;justify-content:space-between;gap:12px;align-items:center;padding:12px 18px;border-radius:18px;background:var(--card-solid);border:1px solid var(--brand-500);box-shadow:var(--shadow)"><b>Unsaved permission changes</b><span class="row"><button class="btn" id="dc">Discard</button><button class="btn primary" id="sv">Save changes</button></span></div>`;
    $('dc').onclick = () => { work = JSON.parse(JSON.stringify(data)); dirty = false; $('bar').innerHTML = ''; matrix(); };
    $('sv').onclick = async () => { if (!(await KModal.confirm({ title: 'Save permissions?', message: 'Changes apply to everyone with these roles the next time they load a page.', confirmLabel: 'Save' }))) return;
      try { await KunashApi.put('/api/roles/permissions', { roles: work.roles }); data = JSON.parse(JSON.stringify(work)); dirty = false; $('bar').innerHTML = ''; KModal.toast({ type: 'success', message: 'Permissions saved' }); } catch (err) { KunashApi.showError(err); } }; }
  async function load() { $('matrix').innerHTML = '<div class="skel" style="height:200px"></div>'; tabs();
    try { data = await KunashApi.get('/api/roles/permissions'); work = JSON.parse(JSON.stringify(data)); matrix(); } catch (e) { $('matrix').innerHTML = `<div class="k-state"><h3>We could not load permissions</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; } }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();
