/* Quota: GET /api/admin/quota, /quota/consumers?platform= | PUT /quota/threshold, /quota/agency | POST /quota/notify */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/admin/quota';
  const num = (v) => Number(v || 0).toLocaleString('en-IN');
  const HEALTH = { ok: ['Healthy', 'ok'], warn: ['Warning', 'warn'], err: ['Critical', 'err'] };
  let platforms = [], current = null, table;

  const pct = (p) => (p.limit ? (p.used / p.limit) * 100 : 0);
  const health = (p) => (pct(p) >= (p.criticalPercent ?? 95) ? 'err' : pct(p) >= (p.warnPercent ?? 80) ? 'warn' : 'ok');
  const resetIn = (d) => { if (!d) return 'Not reported'; const m = Math.max(0, Math.round((new Date(d) - Date.now()) / 60000)); return `${Math.floor(m / 60)}h ${m % 60}m`; };
  const state = (r) => (r.paused ? ['Paused', 'draft'] : r.cap && r.calls >= r.cap ? ['Over cap', 'err'] : r.cap && r.calls >= r.cap * 0.8 ? ['Near cap', 'warn'] : ['Normal', 'ok']);
  const btn = (a, id, l, icon) => `<button type="button" data-qa="${a}" data-id="${esc(id)}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;
  const active = () => platforms.find((p) => p.key === current);

  const card = (p) => `<article class="card q-card ${p.key === current ? 'on' : ''}">
    <div class="row between"><h2 class="card-title">${esc(p.name)}</h2>${KUI.chip(...HEALTH[health(p)])}</div>
    ${KChart.gauge(pct(p), { label: `${num(p.used)} of ${p.limit == null ? '∞' : num(p.limit)}` })}
    <dl><div><dt>Remaining</dt><dd>${p.limit == null ? 'Unlimited' : num(Math.max(0, p.limit - p.used))}</dd></div><div><dt>Calls today</dt><dd>${num(p.callsToday)}</dd></div>
    <div><dt>Failed today</dt><dd>${num(p.errorsToday)}</dd></div><div><dt>Resets in</dt><dd>${resetIn(p.resetAt)}</dd></div></dl>
    <div class="ib">${btn('view', p.key, 'View details', 'eye')}${btn('rules', p.key, 'Alert rules', 'edit')}</div></article>`;

  function draw() {
    $('gauges').innerHTML = platforms.map(card).join('') || '<div class="card k-state" style="grid-column:1/-1"><h3>No platform data yet</h3><p>Connect a social platform to start tracking quota.</p></div>';
    const bad = platforms.filter((p) => health(p) !== 'ok'), sum = (k) => platforms.reduce((t, p) => t + (p[k] || 0), 0), calls = sum('callsToday');
    $('kpis').innerHTML = SA.kpi('API calls today', num(calls), 'trend') + SA.kpi('Platforms at risk', `${bad.length} of ${platforms.length}`, 'alert') + SA.kpi('Failure rate', calls ? ((sum('errorsToday') / calls) * 100).toFixed(1) + '%' : '0%', 'shield') + SA.kpi('Connected accounts', num(sum('accounts')), 'share');
    $('alert').classList.toggle('hidden', !bad.length);
    $('alert').textContent = bad.length ? `${bad.map((p) => `${p.name} is at ${Math.round(pct(p))}%`).join(', ')}. Check the top agencies below and set a daily cap or pause publishing.` : '';
    $('pf').innerHTML = platforms.map((p) => `<button type="button" data-p="${esc(p.key)}" aria-pressed="${p.key === current}">${esc(p.name)}</button>`).join('');
    const p = active();
    $('trendT').textContent = p ? `${p.name} quota used, last 7 days` : 'Quota trend';
    $('trend').innerHTML = KChart.line(p?.history || [], { height: 200, format: (v) => v + '%' });
  }

  const rows = async (q = {}) => KunashApi.getPage(API + '/consumers', { page: 1, size: 100000, ...q, platform: current });

  function rules(p) {
    const percent = (name, label, value) => ({ name, label, type: 'number', required: true, value, validate: (v) => (v < 1 || v > 100 ? 'Enter 1 to 100.' : '') });
    KModal.form({ title: `${p.name} alert rules`, subtitle: 'Get warned before the quota runs out', icon: 'gauge', submitLabel: 'Save rules', successMessage: 'Alert rules saved', fields: [
      percent('percent', 'Warning at (%)', p.warnPercent ?? 80), percent('criticalPercent', 'Critical at (%)', p.criticalPercent ?? 95),
      { name: 'alertEmail', label: 'Send alerts to', type: 'email', value: p.alertEmail },
      { name: 'autoPause', label: 'Pause scheduled publishing at critical level', type: 'toggle', value: p.autoPause }],
      onSubmit: async (v) => {
        if (v.criticalPercent <= v.percent) throw { fields: { criticalPercent: 'Must be higher than the warning level.' } };
        await KunashApi.put(API + '/threshold', { platform: p.key, ...v }); load();
      } });
  }

  function view(p) {
    SA.infoForm({ title: p.name, subtitle: 'Quota details', icon: 'gauge', submitLabel: 'Edit alert rules', rows: [
      ['Status', HEALTH[health(p)][0]], ['Used', `${num(p.used)} of ${p.limit == null ? '∞' : num(p.limit)}`], ['7 day peak', p.history?.length ? Math.max(...p.history.map((h) => h.value)) + '%' : '-'], ['Connected accounts', num(p.accounts)],
      ['Warning / critical', `${p.warnPercent ?? 80}% / ${p.criticalPercent ?? 95}%`], ['Alert email', p.alertEmail || 'Not set'], ['Auto pause', p.autoPause ? 'On' : 'Off'], ['Resets in', resetIn(p.resetAt)]],
      onSubmit: async () => { setTimeout(() => rules(p)); } });
  }

  async function agencyAction(kind, id) {
    let r; try { r = (await rows()).content.find((x) => String(x.id) === id); } catch (e) { return KunashApi.showError(e); }
    if (!r) return;
    const p = active(), target = { platform: p.key, agencyId: r.id }, done = (message) => { KModal.toast({ type: 'success', message }); table.reload(); };
    if (kind === 'agency') return SA.infoForm({ title: r.name, subtitle: `${p.name} usage today`, icon: 'building', submitLabel: 'Open agency', rows: [
      ['Plan', r.plan || '-'], ['Calls today', num(r.calls)], ['Daily cap', r.cap ? num(r.cap) : 'No cap'], ['Share of calls', r.sharePercent + '%'], ['Status', state(r)[0]]],
      onSubmit: async () => { location.href = 'sa-agency-detail.html?tab=usage&id=' + encodeURIComponent(r.id); } });
    if (kind === 'cap') return KModal.form({ title: `Daily cap for ${r.name}`, subtitle: `${p.name}: ${num(r.calls)} calls today`, icon: 'gauge', submitLabel: 'Save cap', fields: [
      { name: 'dailyCap', label: 'Calls per day', type: 'number', value: r.cap, help: 'Leave empty to remove the cap', validate: (v) => (v < 1 || !Number.isInteger(v) ? 'Enter a whole number above 0.' : '') },
      { name: 'reason', label: 'Reason', type: 'textarea', required: true, help: 'Saved in the audit log' }],
      onSubmit: async (v) => { await KunashApi.put(API + '/agency', { ...target, ...v }); done('Daily cap saved'); } });
    if (kind === 'notify') return KModal.form({ title: `Message ${r.name}`, subtitle: 'Sent to the agency admin', icon: 'building', submitLabel: 'Send message', fields: [
      { name: 'message', label: 'Message', type: 'textarea', required: true, value: `Your ${p.name} API usage is high today. Please spread scheduled posts across the day.` }],
      onSubmit: async (v) => { await KunashApi.post(API + '/notify', { ...target, ...v }); done('Message sent'); } });
    const label = r.paused ? 'Resume' : 'Pause';
    SA.infoForm({ title: `${label} publishing for ${r.name}?`, subtitle: r.paused ? 'Scheduled posts will run again.' : `Scheduled ${p.name} posts will wait until you resume.`, icon: 'shield', submitLabel: label, danger: !r.paused, rows: [['Agency', r.name], ['Platform', p.name]],
      onSubmit: async () => { await KunashApi.put(API + '/agency', { ...target, paused: !r.paused }); done(`Publishing ${r.paused ? 'resumed' : 'paused'}`); } });
  }

  async function csv() {
    try {
      const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const out = [['Agency', 'Platform', 'Calls today', 'Daily cap', 'Share %', 'Status'], ...(await rows()).content.map((r) => [r.name, active().name, r.calls, r.cap, r.sharePercent, state(r)[0]])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map((l) => l.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = `quota-${current}.csv`; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  async function load() {
    try {
      platforms = (await KunashApi.get(API)).platforms || [];
      if (!active()) current = platforms[0]?.key || null;
      draw();
      if (!table && current) table = KTable.create({ el: '#list', urlKey: 'q', defaultSort: 'calls,desc', searchPlaceholder: 'Search agencies', onExport: csv, emptyState: { title: 'No usage yet', message: 'Agencies will appear once they start publishing.' },
        fetch: (q, s) => KunashApi.getPage(API + '/consumers', { ...q, platform: current }, s),
        columns: [{ key: 'name', label: 'Agency', sortable: true, render: SA.agencyCell }, { key: 'calls', label: 'Calls today', align: 'right', sortable: true, render: (r) => num(r.calls) }, { key: 'cap', label: 'Daily cap', align: 'right', render: (r) => (r.cap ? num(r.cap) : 'No cap') },
          { key: 'sharePercent', label: 'Share of calls', sortable: true, render: (r) => `${KChart.meter(r.sharePercent || 0, 100)}<small class="muted">${r.sharePercent}%</small>` }, { key: 'status', label: 'Status', render: (r) => KUI.chip(...state(r)) },
          { key: 'act', label: 'Actions', render: (r) => `<div class="ib">${btn('agency', r.id, 'View', 'eye')}${btn('cap', r.id, 'Set daily cap', 'edit')}${btn('notify', r.id, 'Message agency', 'share')}${btn('pause', r.id, r.paused ? 'Resume publishing' : 'Pause publishing', r.paused ? 'rocket' : 'archive')}</div>` }] });
    } catch (e) { SA.errorState($('gauges'), e, load); }
  }

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-p]'); if (tab) { current = tab.dataset.p; draw(); return table?.reload(); }
    const b = e.target.closest('[data-qa]'); if (!b) return;
    const { qa, id } = b.dataset, p = platforms.find((x) => x.key === id);
    if (qa === 'view') view(p); else if (qa === 'rules') rules(p); else agencyAction(qa, id);
  });
  $('refresh').onclick = () => { load(); table?.reload(); };
  load();
})();