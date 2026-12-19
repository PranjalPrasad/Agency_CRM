/* Settings are server-driven: GET /api/admin/settings -> { sections:[{ key,title,description,icon,fields:[{name,label,type,value,options,help}] }] } */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc; let sections = [];
  const show = (f) => (f.type === 'toggle' ? (f.value ? 'On' : 'Off') : f.type === 'password' ? (f.value ? '••••••••' : 'Not set') : Array.isArray(f.value) ? f.value.join(', ') : f.value);
  function render() {
    $('sections').innerHTML = sections.length ? sections.map((s) => `<section class="card"><div class="row between" style="margin-bottom:8px"><h2 class="card-title row" style="gap:10px"><span class="k-tile" style="width:36px;height:36px;font-size:18px">${KIcon(s.icon || 'settings')}</span>${esc(s.title)}</h2><button class="btn sm" data-e="${esc(s.key)}">${KIcon('edit', 14)}Edit</button></div>
      ${s.description ? `<p class="muted" style="margin-bottom:8px">${esc(s.description)}</p>` : ''}<div class="kv" style="grid-template-columns:1fr">${s.fields.map((f) => `<div><span>${esc(f.label)}</span><b>${esc(show(f) || '-')}</b></div>`).join('')}</div></section>`).join('')
      : '<div class="card k-state" style="grid-column:1/-1"><h3>No settings available</h3></div>';
  }
  $('sections').onclick = (e) => { const k = e.target.closest('[data-e]')?.dataset.e; if (!k) return; const s = sections.find((x) => x.key === k);
    KModal.form({ variant: 'drawer', title: s.title, subtitle: s.description || 'Platform-wide setting', icon: s.icon || 'settings', submitLabel: 'Save settings', successMessage: 'Settings saved', fields: s.fields.map((f) => ({ ...f })),
      onSubmit: async (v) => { await KunashApi.put('/api/admin/settings/' + encodeURIComponent(k), v); s.fields.forEach((f) => { if (f.name in v) f.value = v[f.name]; }); render(); } }); };
  async function load() {
    $('sections').innerHTML = [1, 2, 3, 4].map(() => '<div class="card"><div class="skel" style="height:120px"></div></div>').join('');
    try { sections = (await KunashApi.get('/api/admin/settings')).sections || []; render(); } catch (e) { SA.errorState($('sections'), e, load); }
  }
  load();
})();
