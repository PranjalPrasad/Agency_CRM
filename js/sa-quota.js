(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc; let platforms = [], current = null, table;
  const setP = (k) => { current = k; $('pf').innerHTML = platforms.map((p) => `<button type="button" data-p="${esc(p.key)}" aria-pressed="${p.key === k}">${esc(p.name)}</button>`).join(''); table && table.reload(); };
  async function load() {
    $('gauges').innerHTML = [1, 2, 3, 4].map(() => '<div class="card"><div class="skel" style="height:150px"></div></div>').join('');
    try {
      const r = await KunashApi.get('/api/admin/quota'); platforms = r.platforms || [];
      $('gauges').innerHTML = platforms.map((p) => { const pc = p.limit ? (p.used / p.limit) * 100 : 0;
        return `<article class="card" style="text-align:center"><h2 class="card-title">${esc(p.name)}</h2>${KChart.gauge(pc, { label: `${p.used} of ${p.limit ?? '∞'}` })}<p class="muted">Calls today: <b>${p.callsToday ?? 0}</b></p>
        <p class="caption">Warn at ${p.warnPercent ?? 80}%</p><button class="btn sm" data-th="${esc(p.key)}">Set warning</button></article>`; }).join('') || '<div class="card k-state" style="grid-column:1/-1"><h3>No platform data yet</h3></div>';
      if (!current && platforms[0]) { current = platforms[0].key; } $('pf').innerHTML = platforms.map((p) => `<button type="button" data-p="${esc(p.key)}" aria-pressed="${p.key === current}">${esc(p.name)}</button>`).join('');
      if (!table && current) table = KTable.create({ el: '#list', urlKey: 'q', defaultSort: 'calls,desc', emptyState: { title: 'No usage yet', message: 'Agencies will appear once they start publishing.' },
        fetch: (p, s) => KunashApi.getPage('/api/admin/quota/consumers', { ...p, platform: current }, s),
        columns: [{ key: 'agency', label: 'Agency', render: SA.agencyCell }, { key: 'calls', label: 'Calls today', align: 'right', sortable: true }, { key: 'share', label: 'Share of quota', render: (r) => KChart.meter(r.sharePercent || 0, 100) }, { key: 'status', label: 'Status', render: (r) => (r.sharePercent >= 80 ? KUI.chip('High', 'warn') : KUI.chip('Normal', 'ok')) }] });
    } catch (e) { SA.errorState($('gauges'), e, load); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) setP(b.dataset.p);
    const t = e.target.closest('[data-th]'); if (t) { const p = platforms.find((x) => x.key === t.dataset.th);
      KModal.form({ title: `${p.name} warning threshold`, subtitle: 'Get a heads-up before the quota runs out', icon: 'gauge', submitLabel: 'Save threshold', successMessage: 'Threshold saved', fields: [{ name: 'percent', label: 'Warn when usage reaches (%)', type: 'number', required: true, value: p.warnPercent ?? 80, validate: (v) => (v < 1 || v > 100 ? 'Enter a value between 1 and 100.' : '') }],
        onSubmit: async (v) => { await KunashApi.put('/api/admin/quota/threshold', { platform: p.key, percent: v.percent }); load(); } }); } });
  load();
})();
