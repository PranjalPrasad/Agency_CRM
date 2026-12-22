/* GET /api/admin/settings -> {sections:[{key,group,title,description,icon,integration,fields:[{name,label,type,value,isSet,options,help,optional,min,max,danger}]}]}
   PUT /settings/{key} | POST /settings/{key}/test | GET /settings/history. Secrets are never returned: only isSet. */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/admin/settings';
  let sections = [], history = [], group = '', term = '';
  const f = (s, name) => s.fields.find((x) => x.name === name);
  const show = (x) => (x.type === 'toggle' ? (x.value ? 'On' : 'Off') : x.type === 'password' ? (x.isSet ? '••••••••' : 'Not set') : x.options ? (x.options.find((o) => o.value === x.value)?.label ?? x.value) : Array.isArray(x.value) ? x.value.join(', ') : x.value);
  const filled = (x) => (x.type === 'password' ? x.isSet : x.value !== '' && x.value != null);
  const state = (s) => (!f(s, 'enabled')?.value ? ['Disabled', 'draft'] : s.fields.every((x) => x.optional || x.type === 'toggle' || filled(x)) ? ['Connected', 'ok'] : ['Setup needed', 'warn']);
  const btn = (a, k, l, icon) => `<button type="button" data-a="${a}" data-k="${esc(k)}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;

  function checks() {
    const v = (k, n) => { const s = sections.find((x) => x.key === k); return s && f(s, n)?.value; };
    return [['security', 'Require MFA for admins', v('security', 'mfa')], ['email', 'Connect email delivery', sections.some((s) => s.key === 'email' && state(s)[0] === 'Connected')], ['payments', 'Connect a payment gateway', sections.some((s) => s.key === 'payments' && state(s)[0] === 'Connected')], ['billing', 'Add your GSTIN', v('billing', 'gstin')], ['legal', 'Publish privacy policy and terms', v('legal', 'privacyUrl') && v('legal', 'termsUrl')]];
  }

  function draw() {
    const integ = sections.filter((s) => s.integration), list = checks(), pending = list.filter((c) => !c[2]);
    $('kpis').innerHTML = SA.kpi('Setup complete', `${list.length - pending.length} of ${list.length}`, 'approve') + SA.kpi('Integrations connected', `${integ.filter((s) => state(s)[0] === 'Connected').length} of ${integ.length}`, 'share') + SA.kpi('Sign-ups', sections.some((s) => s.key === 'signup' && f(s, 'open')?.value) ? 'Open' : 'Closed', 'user') + SA.kpi('Maintenance mode', sections.some((s) => s.key === 'maintenance' && f(s, 'maintenance')?.value) ? 'On' : 'Off', 'alert');
    $('todo').classList.toggle('hidden', !pending.length);
    $('todo').innerHTML = `<h2 class="card-title">Finish setting up</h2><div class="st-todo">${pending.map(([k, l]) => `<button type="button" class="btn sm" data-a="edit" data-k="${k}">${esc(l)}</button>`).join('')}</div>`;
    $('groups').innerHTML = ['', ...new Set(sections.map((s) => s.group).filter(Boolean))].map((g) => `<button type="button" data-g="${esc(g)}" aria-pressed="${g === group}">${esc(g || 'All')}</button>`).join('');
    const shown = sections.filter((s) => (!group || s.group === group) && (!term || [s.title, s.description, ...s.fields.map((x) => x.label)].join(' ').toLowerCase().includes(term)));
    $('sections').innerHTML = shown.length ? shown.map((s) => `<section class="card st-card"><div class="row between"><h2 class="card-title row" style="gap:10px"><span class="k-tile">${KIcon(s.icon || 'settings', 18)}</span>${esc(s.title)}</h2>${s.integration ? KUI.chip(...state(s)) : ''}</div>
      <p class="muted">${esc(s.description || '')}</p><div class="kv">${s.fields.slice(0, 4).map((x) => `<div><span>${esc(x.label)}</span><b>${esc(show(x) || '-')}</b></div>`).join('')}</div>
      <div class="ib">${btn('view', s.key, 'View all', 'eye')}${btn('edit', s.key, 'Edit', 'edit')}${s.integration ? btn('test', s.key, 'Test connection', 'rocket') : ''}${btn('log', s.key, 'Change history', 'clipboard')}</div></section>`).join('')
      : '<div class="card k-state" style="grid-column:1/-1"><h3>No settings match</h3><p>Try another word or group.</p></div>';
  }

  const rule = (s, x) => (v) => {
    if (x.type === 'number' && v != null && ((x.min != null && v < x.min) || (x.max != null && v > x.max))) return `Enter ${x.min} to ${x.max}.`;
    if (x.type === 'url' && v && !/^https:\/\//.test(v)) return 'Start the address with https://';
    return '';
  };

  function edit(s) {
    KModal.form({ size: 'lg', title: s.title, subtitle: s.description, icon: s.icon || 'settings', submitLabel: 'Save settings', fields: s.fields.map((x) => ({ ...x, value: x.type === 'password' ? '' : x.value, help: x.type === 'password' && x.isSet ? 'Saved. Leave empty to keep it.' : x.help, required: x.type !== 'toggle' && x.type !== 'password' && !x.optional && !s.integration, validate: rule(s, x) })),
      onSubmit: async (v) => {
        if (v.enabled) { const miss = s.fields.filter((x) => !x.optional && x.type !== 'toggle' && !(x.type === 'password' && x.isSet) && (v[x.name] === '' || v[x.name] == null)); if (miss.length) throw { fields: Object.fromEntries(miss.map((x) => [x.name, 'Needed while this is enabled.'])) }; }
        const risky = s.fields.filter((x) => x.danger && !!v[x.name] !== !!x.value);
        if (risky.length && !(await KModal.confirm({ title: 'Apply this platform-wide change?', message: `This affects every agency: ${risky.map((x) => x.label).join(', ')}.`, tone: 'info', confirmLabel: 'Apply' }))) throw { fields: {} };
        await KunashApi.put(`${API}/${encodeURIComponent(s.key)}`, v); KModal.toast({ type: 'success', message: 'Settings saved' }); load();
      } });
  }

  function view(s) {
    SA.infoForm({ title: s.title, subtitle: s.description, icon: s.icon || 'settings', submitLabel: 'Edit settings', rows: s.fields.map((x) => [x.label, show(x) || '-']), onSubmit: async () => { setTimeout(() => edit(s)); } });
  }

  function log(s) {
    const mine = history.filter((h) => h.key === s.key), body = document.createElement('div');
    body.innerHTML = mine.length ? mine.map((h) => `<p><b>${esc(h.fields)}</b><br><small class="muted">${esc(h.user)}, ${esc(KUI.dateTime(h.at))}</small></p>`).join('') : '<p class="muted">No changes recorded yet.</p>';
    KModal.open({ title: `${s.title} history`, subtitle: 'Latest changes first', icon: 'clipboard', body });
  }

  function test(s) {
    if (state(s)[0] !== 'Connected') return KModal.toast({ type: 'error', message: `Enable and complete ${s.title} first.` });
    SA.infoForm({ title: `Test ${s.title}`, subtitle: 'Checks the saved credentials', icon: 'rocket', submitLabel: 'Run test', rows: [['Integration', s.title]],
      onSubmit: async () => { const r = await KunashApi.post(`${API}/${encodeURIComponent(s.key)}/test`); KModal.toast({ type: r.ok ? 'success' : 'error', message: r.message }); } });
  }

  async function load() {
    try {
      const [s, h] = await Promise.all([KunashApi.get(API), KunashApi.get(API + '/history')]);
      sections = s.sections || []; history = h.items || []; draw();
    } catch (e) { SA.errorState($('sections'), e, load); }
  }
  $('page').onclick = (e) => {
    const g = e.target.closest('[data-g]'); if (g) { group = g.dataset.g; return draw(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const s = sections.find((x) => x.key === b.dataset.k); if (s) ({ view, edit, test, log })[b.dataset.a](s);
  };
  $('q').oninput = KUI.debounce(() => { term = $('q').value.trim().toLowerCase(); draw(); }, 200);
  load();
})();