/* GET /api/roles/permissions -> { modules:[{key,label,actions:['view','create','edit','delete','approve']}], roles:{ EXECUTIVE:{ clients:{view:true} } } }
   PUT /api/roles/permissions  { roles: { ... }, labels: { CUSTOM_KEY: 'Name' } }
   PUT replaces all roles: a new key creates a role, a missing custom key deletes it. */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, ACTIONS = ['view', 'create', 'edit', 'delete', 'approve'];
  const BUILT_IN = [['AGENCY_ADMIN', 'Agency Admin', 'shield'], ['EXECUTIVE', 'Executive', 'megaphone'], ['DESIGNER', 'Designer', 'palette'], ['CLIENT_ADMIN', 'Client Admin', 'building'], ['CLIENT_VIEWER', 'Client Viewer', 'eye']];
  const API = '/api/roles/permissions', DEMO = 'kunash.roles.demo';
  let data, work, role = 'EXECUTIVE', dirty = false, sample = false;

  /* used only when the API sends no module list (demo mode); never saved */
  function sampleData() {
    const modules = ['Clients', 'Leads', 'Campaigns', 'Creatives', 'Calendar', 'Reports', 'Invoices', 'Team'].map((label) => ({ key: label.toLowerCase(), label, actions: ACTIONS }));
    const give = (actions, keys) => Object.fromEntries(keys.map((k) => [k, Object.fromEntries(actions.map((a) => [a, true]))]));
    const all = modules.map((m) => m.key);
    return { modules, roles: { EXECUTIVE: give(['view', 'create', 'edit'], all.slice(0, 6)), DESIGNER: give(['view', 'create', 'edit'], ['creatives', 'calendar']), CLIENT_ADMIN: give(['view', 'approve'], ['campaigns', 'creatives', 'calendar', 'reports']), CLIENT_VIEWER: give(['view'], ['campaigns', 'calendar', 'reports']) } };
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isCustom = (k) => !BUILT_IN.some((r) => r[0] === k);
  const title = (k) => work.labels?.[k] || k.toLowerCase().split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const roles = () => [...BUILT_IN, ...Object.keys(work.roles).filter(isCustom).map((k) => [k, title(k), 'user'])];
  const locked = (r = role) => r === 'AGENCY_ADMIN';
  const allowed = (m) => ACTIONS.filter((a) => (m.actions || ACTIONS).includes(a));
  const has = (r, m, a) => locked(r) || !!work.roles[r]?.[m]?.[a];
  const count = (r) => work.modules.reduce((n, m) => n + allowed(m).filter((a) => has(r, m.key, a)).length, 0);
  const max = () => work.modules.reduce((n, m) => n + allowed(m).length, 0);
  const share = (r) => (max() ? Math.round((count(r) / max()) * 100) : 0);

  function level(m) {
    const list = allowed(m), on = list.filter((a) => has(role, m.key, a));
    if (!on.length) return ['No access', 'chip-err'];
    if (on.length === list.length) return ['Full access', 'chip-ok'];
    if (on.length === 1 && on[0] === 'view') return ['View only', 'chip-info'];
    return ['Partial', 'chip-warn'];
  }

  function summary() {
    const open = work.modules.filter((m) => allowed(m).some((a) => has(role, m.key, a))).length;
    $('kpis').innerHTML = [['Roles', roles().length, 'users'], ['Modules open', `${open} / ${work.modules.length}`, 'layers'], ['Permissions on', `${count(role)} / ${max()}`, 'approve'], ['Access level', share(role) + '%', 'gauge']]
      .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    $('roles').innerHTML = roles().map(([k, l, i]) => `<button type="button" class="rp-role" data-r="${k}" aria-pressed="${k === role}"><span class="rp-ic">${KIcon(i, 18)}</span><b>${esc(l)}</b><small>${share(k)}% access</small><span class="rp-meter"><i style="width:${share(k)}%"></i></span></button>`).join('');
  }

  function matrix() {
    const q = $('q').value.trim().toLowerCase(), list = work.modules.filter((m) => m.label.toLowerCase().includes(q));
    $('title').textContent = `${roles().find((r) => r[0] === role)[1]} permissions`;
    $('del').hidden = !isCustom(role);
    $('note').textContent = locked() ? 'Always full access' : sample ? 'Demo mode, saved in this browser only' : 'Editable';
    $('matrix').innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Module</th>${ACTIONS.map((a) => `<th class="rp-c">${a[0].toUpperCase() + a.slice(1)}</th>`).join('')}<th>Access</th><th>Quick set</th></tr></thead><tbody>${list.map((m) => {
      const [label, cls] = level(m), full = cls === 'chip-ok';
      return `<tr><td><b>${esc(m.label)}</b></td>${ACTIONS.map((a) => `<td class="rp-c">${allowed(m).includes(a) ? `<label class="switch"><input type="checkbox" data-m="${esc(m.key)}" data-a="${a}" aria-label="${esc(m.label)} ${a}" ${has(role, m.key, a) ? 'checked' : ''} ${locked() ? 'disabled' : ''}><i></i></label>` : '<span class="rp-na">n/a</span>'}</td>`).join('')}
        <td><span class="chip ${cls}">${label}</span></td><td><div class="acts">${allowed(m).includes('view') ? `<button class="btn sm" data-view="${esc(m.key)}" ${locked() ? 'disabled' : ''}>View only</button>` : ''}<button class="btn sm" data-set="${esc(m.key)}" data-on="${full ? '' : 1}" ${locked() ? 'disabled' : ''}>${full ? 'Remove all' : 'Allow all'}</button></div></td></tr>`;
    }).join('')}</tbody></table>` : '<div class="k-state"><h3>No module found</h3><p>Try a different name.</p></div>';
  }

  const render = () => { summary(); matrix(); };
  const perm = (m) => ((work.roles[role] ||= {})[m] ||= {});
  const reset = () => { dirty = false; $('bar').innerHTML = ''; };

  function mark() {
    if (dirty) return; dirty = true;
    $('bar').innerHTML = '<div class="rp-save"><b>Unsaved permission changes</b><span class="acts"><button class="btn" id="dc">Discard</button><button class="btn primary" id="sv">Save changes</button></span></div>';
    $('dc').onclick = () => { work = clone(data); if (!roles().some((r) => r[0] === role)) role = 'EXECUTIVE'; reset(); render(); };
    $('sv').onclick = async () => {
      if (!(await KModal.confirm({ title: 'Save permissions?', message: 'Changes apply to everyone with these roles the next time they load a page.', confirmLabel: 'Save' }))) return;
      try {
        const body = { roles: work.roles, labels: work.labels || {} };
        if (sample) localStorage.setItem(DEMO, JSON.stringify(body)); else await KunashApi.put(API, body);
        data = clone(work); reset(); KModal.toast({ type: 'success', message: 'Permissions saved' }); }
      catch (e) { KunashApi.showError(e); }
    };
  }

  function addRole() {
    if (!work) return;
    KModal.form({
      title: 'Add role', submitLabel: 'Add role',
      fields: [
        { name: 'name', label: 'Role name', type: 'text', required: true, placeholder: 'e.g. SEO Specialist' },
        { name: 'from', label: 'Copy permissions from', type: 'select', options: [{ value: '', label: 'Start with no access' }, ...roles().filter((r) => !locked(r[0])).map(([value, label]) => ({ value, label }))] }
      ],
      onSubmit: async ({ name, from }) => {
        const label = String(name).trim(), key = label.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
        const fail = (m) => { throw Object.assign(new Error(m), { fields: { name: m } }); };
        if (!key) fail('Enter a name with letters or numbers.');
        if (work.roles[key] || !isCustom(key) || roles().some((r) => r[1].toLowerCase() === label.toLowerCase())) fail('A role with this name already exists.');
        work.roles[key] = from ? clone(work.roles[from] || {}) : {};
        (work.labels ||= {})[key] = label;
        role = key; mark(); render();
      }
    });
  }

  async function removeRole() {
    if (!isCustom(role)) return;
    if (!(await KModal.confirm({ title: 'Delete this role?', message: 'Move its users to another role first. The role is removed when you save changes.', confirmLabel: 'Delete' }))) return;
    delete work.roles[role]; delete work.labels?.[role];
    role = 'EXECUTIVE'; mark(); render();
  }

  $('add').onclick = addRole;
  $('del').onclick = removeRole;
  $('roles').onclick = (e) => { const b = e.target.closest('[data-r]'); if (b && work) { role = b.dataset.r; render(); } };
  $('q').oninput = () => work && matrix();
  $('matrix').onchange = (e) => { const { m, a } = e.target.dataset; if (!m || locked()) return; const on = e.target.checked, p = perm(m), mod = work.modules.find((x) => x.key === m);
    p[a] = on;
    if (allowed(mod).includes('view')) {
      if (a === 'view' && !on) allowed(mod).forEach((x) => (p[x] = false)); /* no view = no other action */
      else if (on) p.view = true; /* any action needs view */
    }
    mark(); render(); $('matrix').querySelector(`[data-m="${m}"][data-a="${a}"]`)?.focus(); };
  $('matrix').onclick = (e) => {
    const b = e.target.closest('[data-set], [data-view]'); if (!b || locked()) return;
    const m = work.modules.find((x) => x.key === (b.dataset.set || b.dataset.view));
    allowed(m).forEach((a) => (perm(m.key)[a] = b.dataset.view ? a === 'view' : !!b.dataset.on)); mark(); render();
  };

  async function load() {
    $('matrix').innerHTML = '<div class="skel" style="height:260px"></div>';
    try {
      const res = await KunashApi.get(API);
      sample = !res?.modules?.length;
      let saved; try { saved = JSON.parse(localStorage.getItem(DEMO)); } catch (e) {}
      data = sample ? { ...sampleData(), ...saved } : { ...res, roles: res.roles || {} };
      work = clone(data); render();
    } catch (e) {
      $('matrix').innerHTML = `<div class="k-state"><h3>We could not load permissions</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`;
      $('rt').onclick = load;
    }
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();