/* Audit: GET /api/admin/audit (page,size,sort,q,agency,user,action,severity,result,flagged,from,to) | POST /api/admin/audit/{id}/review {flagged,note}
   Entries are read only: they cannot be edited or deleted. */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/admin/audit';
  const SEV = { INFO: ['Info', 'info'], WARNING: ['Warning', 'warn'], CRITICAL: ['Critical', 'err'] };
  const VIEWS = { '': {}, Critical: { severity: 'CRITICAL' }, 'Failed sign-ins': { action: 'LOGIN', result: 'FAILED' }, Flagged: { flagged: 'true' } };
  const st = { page: 1, size: KPager.savedSize('sa-audit', 10), sort: 'createdAt,desc', q: '', agency: '', user: '', action: '', severity: '', from: '', to: '' };
  let view = '', rows = [], seq = 0;
  const filters = () => ({ q: st.q, sort: st.sort, agency: st.agency, user: st.user, action: st.action, severity: st.severity, from: st.from, to: st.to, ...VIEWS[view] });
  const all = async (f = {}) => (await KunashApi.getPage(API, { page: 1, size: 100000, sort: 'createdAt,desc', ...f })).content;
  const nice = (a) => { const s = String(a || '').replace(/_/g, ' ').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
  const sev = (r) => KUI.chip(...(SEV[r.severity] || SEV.INFO));
  const result = (r) => KUI.chip(r.result === 'FAILED' ? 'Failed' : 'Success', r.result === 'FAILED' ? 'err' : 'ok');
  const btn = (a, l, icon) => `<button type="button" data-a="${a}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;

  async function summary() {
    try {
      const list = await all(), week = list.filter((r) => Date.now() - new Date(r.createdAt) < 7 * 86400000);
      $('kpis').innerHTML = SA.kpi('Events, last 7 days', week.length, 'clipboard') + SA.kpi('Critical, last 7 days', week.filter((r) => r.severity === 'CRITICAL').length, 'alert') + SA.kpi('Failed sign-ins, 7 days', week.filter((r) => r.action === 'LOGIN' && r.result === 'FAILED').length, 'shield') + SA.kpi('Flagged for review', list.filter((r) => r.flagged).length, 'approve');
      const set = (k, first, values, label = (v) => v) => { const el = document.querySelector(`[data-f=${k}]`); el.innerHTML = `<option value="">${first}</option>` + [...new Set(values.filter(Boolean))].sort().map((v) => `<option value="${esc(v)}">${esc(label(v))}</option>`).join(''); el.value = st[k]; };
      set('agency', 'All agencies', list.map((r) => r.agency)); set('user', 'All users', list.map((r) => r.user)); set('action', 'All actions', list.map((r) => r.action), nice); set('severity', 'All severities', Object.keys(SEV), (v) => SEV[v][0]);
    } catch (e) { KunashApi.showError(e); }
  }

  async function table() {
    const mine = ++seq; let r;
    try { r = await KunashApi.getPage(API, { page: st.page, size: st.size, ...filters() }); }
    catch (e) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; $('pg').innerHTML = ''; return; }
    if (mine !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (k, l) => `<th><button type="button" data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>`;
    $('tw').innerHTML = rows.length ? `<div class="tw"><table class="tbl"><thead><tr>${th('createdAt', 'When')}${th('user', 'User')}${th('agency', 'Agency')}${th('action', 'Action')}${th('severity', 'Severity')}<th>Result</th><th>IP address</th><th>Actions</th></tr></thead><tbody>${rows.map((x) => `<tr data-id="${esc(x.id)}">
      <td>${esc(KUI.dateTime(x.createdAt))}</td><td><b>${esc(x.user || '-')}</b><small>${esc(x.role || '')}</small></td><td>${esc(x.agency || 'Platform')}</td>
      <td><b>${esc(nice(x.action))}</b><small>${esc(x.summary || '')}</small></td><td>${sev(x)}</td><td>${result(x)}</td><td>${esc(x.ip || '-')}</td>
      <td><div class="ib">${btn('view', 'View details', 'eye')}${btn('timeline', 'User activity', 'user')}${btn('flag', x.flagged ? 'Edit review flag' : 'Flag for review', x.flagged ? 'approve' : 'alert')}</div></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="k-state"><h3>No audit entries found</h3><p>Change the search or filters.</p></div>';
    KPager.render($('pg'), { ...r, number: r.number ?? st.page - 1 }, (p) => {
      st.page = p.size !== st.size ? 1 : p.page; st.size = p.size;
      try { localStorage.setItem('kunash.pagesize.sa-audit', p.size); } catch (e) {}
      table();
    });
  }

  function detail(x) {
    const b = document.createElement('div'), kv = [['When', KUI.dateTime(x.createdAt)], ['User', x.user], ['Role', x.role], ['Agency', x.agency || 'Platform'], ['Action', nice(x.action)], ['Summary', x.summary], ['Result', x.result === 'FAILED' ? 'Failed' : 'Success'], ['IP address', x.ip], ['Device', x.device], ['Event ID', x.id], ['Review note', x.flagged ? x.note : null]];
    b.innerHTML = `<div class="kv au-kv">${kv.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      ${x.changes?.length ? `<h3 class="au-h">What changed</h3><div class="tw"><table class="tbl"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>${x.changes.map((c) => `<tr><td>${esc(c.field)}</td><td>${esc(c.from ?? '-')}</td><td>${esc(c.to ?? '-')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    KModal.open({ size: 'lg', title: 'Audit entry', subtitle: nice(x.action), icon: 'clipboard', body: b });
  }

  async function timeline(x) {
    try {
      const list = (await all({ user: x.user })).filter((r) => r.user === x.user).slice(0, 20), b = document.createElement('div');
      b.innerHTML = list.map((r) => `<p class="au-item"><b>${esc(nice(r.action))}</b> ${result(r)}<br><small class="muted">${esc(KUI.dateTime(r.createdAt))}, ${esc(r.agency || 'Platform')}, ${esc(r.ip || '-')}</small></p>`).join('');
      KModal.open({ title: x.user, subtitle: 'Latest 20 actions', icon: 'user', body: b });
    } catch (e) { KunashApi.showError(e); }
  }

  function flag(x) {
    KModal.form({ title: 'Review flag', subtitle: `${nice(x.action)} by ${x.user}`, icon: 'alert', submitLabel: 'Save review', fields: [
      { name: 'flagged', label: 'Flag this entry for review', type: 'toggle', value: x.flagged || !x.note },
      { name: 'note', label: 'Review note', type: 'textarea', required: true, value: x.note, help: 'The original entry is not changed' }],
      onSubmit: async (v) => { await KunashApi.post(`${API}/${encodeURIComponent(x.id)}/review`, v); KModal.toast({ type: 'success', message: 'Review saved' }); summary(); table(); } });
  }

  async function exportCsv() {
    try {
      const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const out = [['Event ID', 'When', 'User', 'Role', 'Agency', 'Action', 'Summary', 'Severity', 'Result', 'IP', 'Device'], ...(await all(filters())).map((r) => [r.id, r.createdAt, r.user, r.role, r.agency, r.action, r.summary, r.severity, r.result, r.ip, r.device])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map((l) => l.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'audit-log.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  const drawViews = () => ($('views').innerHTML = Object.keys(VIEWS).map((k) => `<button type="button" data-v="${k}" aria-pressed="${k === view}">${k || 'All events'}</button>`).join(''));
  const restart = () => { st.page = 1; table(); };
  $('views').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; drawViews(); restart(); };
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); restart(); }, 300);
  document.querySelectorAll('[data-f]').forEach((el) => (el.onchange = () => { st[el.dataset.f] = el.value; restart(); }));
  $('clr').onclick = () => { view = ''; st.q = $('q').value = ''; document.querySelectorAll('[data-f]').forEach((el) => (st[el.dataset.f] = el.value = '')); drawViews(); restart(); };
  $('exp').onclick = exportCsv;
  $('tw').onclick = (e) => {
    if (e.target.closest('[data-retry]')) return table();
    const s = e.target.closest('[data-s]'); if (s) { st.sort = st.sort === s.dataset.s + ',asc' ? s.dataset.s + ',desc' : s.dataset.s + ',asc'; return restart(); }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    const x = rows.find((r) => String(r.id) === e.target.closest('tr').dataset.id);
    ({ view: detail, timeline, flag })[a](x);
  };
  drawViews(); summary(); table();
})();