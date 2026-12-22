/* Agencies: GET /api/admin/agencies (page,size,sort,q,status,plan,country) + /summary | POST {id}/suspend|activate */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, URL_ = '/api/admin/agencies';
  const money = (v, c) => KUI.money(v || 0, c || 'INR'), picked = new Map();
  const st = { page: 1, size: KPager.savedSize('sa-agencies', 10), sort: 'createdAt,desc', q: '', status: '', plan: '', country: '' };
  let rows = [], seq = 0;
  const filters = () => ({ q: st.q, sort: st.sort, status: st.status, plan: st.plan, country: st.country });
  const all = async (f) => (await KunashApi.getPage(URL_, { page: 1, size: 100000, ...f })).content;
  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = { view: svg('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'), plan: svg('M12 3l9 5-9 5-9-5zM3 13l9 5 9-5'), suspend: svg('M9 5v14M15 5v14'), activate: svg('M7 4l13 8-13 8z') };
  const button = (a, l) => `<button type="button" data-a="${a}" title="${l}" aria-label="${l}">${ICON[a]}</button>`;
  const usage = (u = {}) => `<div class="use">${[['clients', 'Clients'], ['users', 'Users'], ['accounts', 'Accounts']].map(([k, l]) => {
    const x = u[k] || { used: 0, limit: null }, pc = x.limit ? Math.min(100, (x.used / x.limit) * 100) : 0;
    return `<div class="${x.limit && x.used >= x.limit ? 'full' : ''}"><small>${l}</small><b>${x.used}/${x.limit ?? '∞'}</b><i><s style="width:${pc}%"></s></i></div>`;
  }).join('')}</div>`;

  async function kpis() {
    try {
      const s = await KunashApi.get(URL_ + '/summary'), suspended = s.total - s.active - s.trial - s.pastDue;
      $('kpis').innerHTML = [['Total agencies', s.total, 'building', ''], ['Active', s.active, 'approve', 'ACTIVE'], ['Trial', s.trial, 'rocket', 'TRIAL'], ['Past due', s.pastDue, 'alert', 'PAST_DUE'], ['Suspended', suspended, 'shield', 'SUSPENDED'], ['MRR', new Intl.NumberFormat('en-IN', { style: 'currency', currency: s.currency || 'INR', maximumFractionDigits: 0 }).format(s.mrr || 0), 'trend', null]]
        .map(([l, v, i, f]) => `<button type="button" class="card kcard" style="display:flex" ${f === null ? 'data-go="sa-revenue.html"' : `data-status="${f}" aria-pressed="${st.status === f}"`}><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><b>${esc(v)}</b></div></button>`).join('');
    } catch (e) { KunashApi.showError(e); }
  }

  async function table() {
    const mine = ++seq; let r;
    try { r = await KunashApi.getPage(URL_, { page: st.page, size: st.size, ...filters() }); }
    catch (e) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; $('pg').innerHTML = ''; return; }
    if (mine !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (k, l, c = '') => `<th class="${c}"><button type="button" data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>`;
    $('tw').innerHTML = rows.length ? `<div class="tw"><table class="tbl"><thead><tr><th><input type="checkbox" id="all" aria-label="Select page" ${rows.every((x) => picked.has(x.id)) ? 'checked' : ''}></th>${th('name', 'Agency')}<th>Plan</th><th>Status</th><th class="c-use">Usage</th>${th('mrr', 'MRR', 'num')}${th('createdAt', 'Joined', 'c-date')}<th>Actions</th></tr></thead><tbody>${rows.map((x) => `<tr data-id="${x.id}">
      <td class="c-pick"><input type="checkbox" class="pick" aria-label="Select ${esc(x.name)}" ${picked.has(x.id) ? 'checked' : ''}></td>
      <td class="c-who"><div class="who" title="${esc(x.name)} · ${esc(x.adminEmail || '')}">${KUI.avatar(x.name)}<div><b>${esc(x.name)}</b><small>${esc(x.adminEmail || x.subdomain || '')}</small></div></div></td>
      <td data-l="Plan">${esc(x.plan || '-')}</td><td data-l="Status">${SA.chip(x.status)}</td><td class="c-use">${usage(x.usage)}</td>
      <td class="num" data-l="MRR"><b>${money(x.mrr, x.currency)}</b>${x.overdueAmount ? `<small class="due">Due ${money(x.overdueAmount, x.currency)}</small>` : ''}</td>
      <td class="c-date" data-l="Joined">${SA.day(x.createdAt)}</td>
      <td class="c-act"><div class="ib">${button('view', 'View')}${button('plan', 'Override plan')}${x.status === 'SUSPENDED' ? button('activate', 'Activate') : button('suspend', 'Suspend')}</div></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="k-state"><h3>No agencies found</h3><p>Change the search or filters.</p></div>';
    KPager.render($('pg'), { ...r, number: r.number ?? st.page - 1 }, (p) => {
      st.page = p.size !== st.size ? 1 : p.page; st.size = p.size;
      try { localStorage.setItem('kunash.pagesize.sa-agencies', p.size); } catch (e) {}
      table();
    });
    selection();
  }
  function selection() { $('sel').classList.toggle('hidden', !picked.size); $('selN').textContent = `${picked.size} selected`; }
  const restart = () => { st.page = 1; picked.clear(); selection(); table(); };
  const refresh = () => { picked.clear(); selection(); kpis(); table(); };

  function setStatus(list, kind) {
    const targets = list.filter((x) => (kind === 'suspend' ? x.status !== 'SUSPENDED' : x.status === 'SUSPENDED'));
    if (!targets.length) return KModal.toast({ message: 'Nothing to change in this selection.' });
    SA.statusForm(targets, kind, refresh);
  }
  function csv(list) {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const out = [['Agency', 'Admin email', 'Plan', 'Status', 'MRR', 'Overdue', 'Joined'], ...list.map((x) => [x.name, x.adminEmail, x.plan, x.status, x.mrr, x.overdueAmount, String(x.createdAt).slice(0, 10)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map((l) => l.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'agencies.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  async function fillFilters() {
    let plans = [], list = [];
    try { [plans, list] = await Promise.all([KunashApi.get('/api/admin/plans'), all({})]); } catch (e) { KunashApi.showError(e); }
    const set = (k, first, values) => { const s = document.querySelector(`[data-f=${k}]`); s.innerHTML = `<option value="">${first}</option>` + values.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); s.value = st[k]; };
    set('status', 'All statuses', Object.entries(SA.STATUS).map(([k, v]) => [k, v[0]]));
    set('plan', 'All plans', (plans || []).map((p) => [p.name, p.name]));
    set('country', 'All countries', [...new Set(list.map((x) => x.country).filter(Boolean))].sort().map((c) => [c, c]));
  }

  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); restart(); }, 300);
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { st[s.dataset.f] = s.value; restart(); kpis(); }));
  $('clr').onclick = () => { st.q = st.status = st.plan = st.country = $('q').value = ''; document.querySelectorAll('[data-f]').forEach((s) => (s.value = '')); restart(); kpis(); };
  $('kpis').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) return (location.href = b.dataset.go); st.status = b.dataset.status; document.querySelector('[data-f=status]').value = st.status; restart(); kpis(); };
  $('add').onclick = () => SA.createAgency(() => { fillFilters(); refresh(); });
  $('exp').onclick = async () => csv(await all(filters()));
  $('bulkExp').onclick = () => csv([...picked.values()]);
  $('bulkSus').onclick = () => setStatus([...picked.values()], 'suspend');
  $('bulkAct').onclick = () => setStatus([...picked.values()], 'activate');
  $('tw').onclick = (e) => {
    if (e.target.closest('[data-retry]')) return table();
    const s = e.target.closest('[data-s]'); if (s) { st.sort = st.sort === s.dataset.s + ',asc' ? s.dataset.s + ',desc' : s.dataset.s + ',asc'; st.page = 1; return table(); }
    if (e.target.id === 'all') { rows.forEach((x) => (e.target.checked ? picked.set(x.id, x) : picked.delete(x.id))); $('tw').querySelectorAll('.pick').forEach((c) => (c.checked = e.target.checked)); return selection(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const x = rows.find((y) => String(y.id) === tr.dataset.id);
    if (e.target.matches('.pick')) { e.target.checked ? picked.set(x.id, x) : picked.delete(x.id); return selection(); }
    if (e.target.closest('.c-pick')) return;
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'view') return SA.viewAgency(x);
    if (a === 'plan') return SA.overridePlan(x, refresh);
    if (a === 'suspend' || a === 'activate') return setStatus([x], a);
    location.href = 'sa-agency-detail.html?id=' + encodeURIComponent(x.id);
  };
  kpis(); fillFilters(); table();
})();