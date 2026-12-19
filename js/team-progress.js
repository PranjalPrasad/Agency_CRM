/* GET /api/team/progress?from&to&page&size&sort -> paged [{ userId,name,role,tasksDone,tasksTotal,postsCreated,approvalsChased }] */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, iso = (d) => d.toISOString().slice(0, 10);
  const range = { from: iso(new Date(Date.now() - 30 * 864e5)), to: iso(new Date()) }; let t;
  const sync = () => { $('from').value = range.from; $('to').value = range.to; }; sync();
  $('preset').onchange = () => { const v = $('preset').value; if (v !== 'custom') { range.from = iso(new Date(Date.now() - v * 864e5)); range.to = iso(new Date()); sync(); refresh(); } };
  ['from', 'to'].forEach((k) => ($(k).onchange = () => { range[k] = $(k).value; $('preset').value = 'custom'; if (range.from && range.to && range.from <= range.to) refresh(); else KModal.toast({ type: 'error', message: 'The start date must be before the end date.' }); }));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  async function cards() {
    $('cards').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:140px"></div></div>').join('');
    try { const r = await KunashApi.getPage('/api/team/progress', { ...range, size: 6, sort: 'tasksDone,desc' }), l = r.content || [];
      $('cards').innerHTML = l.length ? l.map((u) => `<article class="card"><div class="row" style="gap:12px;margin-bottom:12px">${KUI.avatar(u.name)}<div><b>${esc(u.name)}</b><br><small class="caption">${esc(String(u.role || '').replace(/_/g, ' ').toLowerCase())}</small></div></div>
        <div class="row" style="gap:16px">${KChart.ring(pct(u.tasksDone, u.tasksTotal), { size: 92, sub: 'tasks done' })}<div class="grid" style="gap:6px"><div><b>${u.tasksDone}</b> <span class="muted">of ${u.tasksTotal} tasks</span></div><div><b>${u.postsCreated}</b> <span class="muted">posts created</span></div><div><b>${u.approvalsChased}</b> <span class="muted">approvals chased</span></div></div></div></article>`).join('')
        : '<div class="card k-state" style="grid-column:1/-1"><h3>No activity in this range</h3><p>Try a longer date range.</p></div>'; }
    catch (e) { $('cards').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rc">Retry</button></div>`; $('rc').onclick = cards; }
  }
  const refresh = () => { cards(); t.reload(); };
  t = KTable.create({ el: '#list', searchPlaceholder: 'Search team...', defaultSort: 'tasksDone,desc', emptyState: { title: 'No data yet', message: 'Progress appears once your team starts working.' },
    fetch: (p, s) => KunashApi.getPage('/api/team/progress', { ...p, ...range }, s),
    columns: [{ key: 'name', label: 'Employee', sortable: true, render: (r) => `<div class="cell2">${KUI.avatar(r.name)}<b>${esc(r.name)}</b></div>` }, { key: 'tasksDone', label: 'Tasks done', align: 'right', sortable: true, render: (r) => `${r.tasksDone} / ${r.tasksTotal}` },
      { key: 'completion', label: 'Completion', render: (r) => KChart.meter(pct(r.tasksDone, r.tasksTotal), 100) }, { key: 'postsCreated', label: 'Posts created', align: 'right', sortable: true }, { key: 'approvalsChased', label: 'Approvals chased', align: 'right', sortable: true }] });
  cards();
})();
