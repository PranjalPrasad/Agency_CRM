/* API: GET /api/clients (page,size,sort,q,status,industry,country,manager) | GET /api/clients/summary | GET /api/clients/history
   POST /api/clients | PUT /api/clients/{id} | POST /api/clients/import {file,rows} | POST /api/clients/bulk-delete {ids} */
(async function () {
  if (!KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return KunashApi.guard('AGENCY_ADMIN');
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const COLS = [['name', 'Client'], ['contactName', 'Contact'], ['plan', 'Package'], ['manager', 'Manager'], ['campaigns', 'Campaigns'], ['spend', 'Ad spend'], ['leads', 'Leads'], ['products', 'Products'], ['range', 'Price range'], ['offers', 'Offers'], ['chg', 'Price changes (7d)'], ['out', 'Outdated creatives'], ['channels', 'Channels'], ['status', 'Status']];
  const SORTABLE = ['name', 'contactName', 'plan', 'manager', 'status'];
  const L = (n) => (n >= 100000 ? '₹' + +(n / 100000).toFixed(2) + 'L' : '₹' + Math.round(n || 0).toLocaleString('en-IN'));
  const CHN = [['meta', 'Meta', 'M'], ['google', 'Google', 'G'], ['wa', 'WhatsApp', 'W'], ['li', 'LinkedIn', 'L'], ['ig', 'Instagram', 'I']];
  const chans = (c) => `<div class="chs">${CHN.map(([k, n, l]) => { const on = (c.channels || []).includes(k); return `<span class="${on ? 'on' : ''}" title="${n}: ${on ? 'Connected' : 'Not connected'}">${l}</span>`; }).join('')}</div>`;
  const cell = (c, k) => { const s = c.stats || {}; switch (k) {
    case 'name': return `<b>${esc(c.name)}</b><small>${esc(c.industry || '')}</small>`;
    case 'contactName': return `${esc(c.contactName || '-')}<small>${esc(c.phone || '')}</small>`;
    case 'plan': return esc(c.plan || '-');
    case 'manager': return esc(c.manager?.name || '-');
    case 'spend': return L(s.spend);
    case 'range': return s.products ? `${L(s.lo)} – ${L(s.hi)}` : '-';
    case 'offers': return s.offers ? `${s.offers} <span class="muted">(up to ${s.maxd}%)</span>` : '-';
    case 'chg': case 'out': return s[k] ? KUI.chip(String(s[k]), k === 'out' ? 'err' : 'warn') : '-';
    case 'channels': return chans(c);
    case 'status': return KUI.chip(String(c.status).toLowerCase(), c.status === 'ACTIVE' ? 'ok' : 'draft');
    default: return s[k] || 0; } };
  const st = { page: 1, size: 10, sort: 'createdAt,desc', q: '' }, picked = new Set(); let rows = [], seq = 0;
  const params = () => ({ ...st, page: st.page - 1 });
  const everyone = async (extra) => (await KunashApi.get('/api/clients', { ...extra, page: 0, size: 100000 })).content;

  async function fillFilters() {
    const all = await everyone({});
    const opts = { status: ['ACTIVE', 'PAUSED', 'COMPLETED'], industry: all.map((c) => c.industry), country: all.map((c) => c.country), manager: all.map((c) => c.manager?.name) };
    const label = { status: 'All statuses', industry: 'All industries', country: 'All countries', manager: 'All managers' };
    document.querySelectorAll('[data-f]').forEach((s) => { const k = s.dataset.f; s.setAttribute('aria-label', label[k]); s.innerHTML = `<option value="">${label[k]}</option>` + [...new Set(opts[k].filter(Boolean))].sort().map((v) => `<option>${esc(v)}</option>`).join(''); s.value = st[k] || ''; });
  }
  async function kpis() {
    const s = await KunashApi.get('/api/clients/summary');
    $('kpis').innerHTML = [['Total clients', s.total, 'users'], ['Active', s.active, 'approve'], ['Paused', s.paused, 'clipboard'], ['Delayed projects', s.delayed, 'alert'], ['New this month', s.newThisMonth, 'calendar']].map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
  }
  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const ICON = { view: svg('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'), edit: svg('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'), del: svg('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6') };

  async function table() {
    const my = ++seq; let r;
    try { r = await KunashApi.get('/api/clients', params()); } catch (e) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p></div>`; return; }
    if (my !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const head = COLS.map(([k, l]) => (SORTABLE.includes(k) ? `<th><button data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>` : `<th>${l}</th>`)).join('');
    $('tw').innerHTML = rows.length ? `<table class="tbl"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all on this page" ${rows.every((c) => picked.has(c.id)) ? 'checked' : ''}></th>${head}<th>Actions</th></tr></thead><tbody>${rows.map((c) => `<tr data-id="${c.id}"><td><input type="checkbox" class="pick" aria-label="Select ${esc(c.name)}" ${picked.has(c.id) ? 'checked' : ''}></td>${COLS.map(([k]) => `<td>${cell(c, k)}</td>`).join('')}
      <td><div class="ib"><button data-a="view" title="View" aria-label="View">${ICON.view}</button>${canEdit ? `<button data-a="edit" title="Edit" aria-label="Edit">${ICON.edit}</button><button data-a="del" title="Delete" aria-label="Delete">${ICON.del}</button>` : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="k-state"><h3>No clients found</h3><p>Change the filters or add a client.</p></div>';
    KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
    selection();
  }
  const selection = () => { $('sel').classList.toggle('hidden', !picked.size || !canEdit); $('selN').textContent = `${picked.size} selected`; };
  const refresh = () => { KLookup.reset(); kpis(); fillFilters(); table(); };

  async function remove(ids) {
    if (!(await KModal.confirm({ title: `Delete ${ids.length} client${ids.length > 1 ? 's' : ''}?`, message: 'This cannot be undone. The deletion is recorded in history.', tone: 'danger', confirmLabel: 'Delete' }))) return;
    await KunashApi.post('/api/clients/bulk-delete', { ids }); ids.forEach((i) => picked.delete(i)); KModal.toast({ type: 'success', message: 'Deleted' }); refresh();
  }
  /* ---------- history (one client, or all) ---------- */
  async function timeline(box, clientId, page = 1, size = 10) {
    const r = await KunashApi.get('/api/clients/history', { clientId, page: page - 1, size });
    box.innerHTML = r.content.length ? `<ol class="tline">${r.content.map((x) => `<li><b>${esc(x.action)}</b>${clientId ? '' : ` <span class="muted">${esc(x.client || '')}</span>`}<p>${esc(x.detail).replace(/; /g, '<br>')}</p><small>${esc(x.who)}, ${esc(KUI.dateTime(x.at))}</small></li>`).join('')}</ol><div></div>` : '<p class="muted">No history yet. Changes from now on will appear here.</p>';
    if (r.content.length) KPager.render(box.lastElementChild, { ...r, number: r.page }, (p) => timeline(box, clientId, p.size !== size ? 1 : p.page, p.size));
  }
  function view(c, start = 'info') {
    const b = document.createElement('div');
    b.innerHTML = `<div class="k-chips" style="margin-bottom:14px"><button type="button" data-t="info">Details</button><button type="button" data-t="hist">History</button></div>
      <div data-p="info" class="kv2">${COLS.slice(1).map(([k, l]) => `<div><small>${l}</small><b>${cell(c, k)}</b></div>`).join('')}</div>
      <div data-p="hist">${canEdit ? '<div class="note"><select class="select" aria-label="Type of update"><option>Note</option><option>Call</option><option>Meeting</option><option>WhatsApp</option><option>Email</option><option>Work done</option></select><input class="input" placeholder="What was done or discussed?" aria-label="Update"><button type="button" class="btn primary">Add update</button></div>' : ''}<div class="hbox"></div></div>`;
    const box = b.querySelector('.hbox');
    const show = (t) => { b.querySelectorAll('[data-t]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.t === t)); b.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('hidden', x.dataset.p !== t)); if (t === 'hist') timeline(box, c.id); };
    b.onclick = async (e) => {
      if (e.target.dataset.t) return show(e.target.dataset.t);
      if (!e.target.closest('.note .btn')) return;
      const i = b.querySelector('.note input'); if (!i.value.trim()) return i.focus();
      await KunashApi.post(`/api/clients/${c.id}/notes`, { type: b.querySelector('.note select').value, text: i.value.trim() }); i.value = ''; timeline(box, c.id);
    };
    KModal.open({ title: c.name, subtitle: 'Client 360', icon: 'users', size: 'lg', body: b });
    show(start);
  }
  function historyBox() {
    const b = document.createElement('div');
    KModal.open({ title: 'All client history', subtitle: 'Latest changes first', icon: 'clipboard', size: 'lg', body: b });
    timeline(b, '');
  }

  /* ---------- Excel ---------- */
  const HEAD = { name: 'Name', contactName: 'Contact name', plan: 'Package', industry: 'Industry', country: 'Country', currency: 'Currency', status: 'Status', phone: 'Phone', email: 'Email', managerName: 'Manager', startDate: 'Start date', endDate: 'End date' };
  const sheet = (data, file) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data, { header: Object.values(HEAD) }), 'Clients'); XLSX.writeFile(wb, file); };
  const toDate = (v) => (v instanceof Date ? KUI.ymd(v) : String(v || '').trim());
  function importer() {
    const b = document.createElement('div'); let good = [], file = '';
    b.innerHTML = '<p class="muted">Upload .xlsx or .csv. Only Name is required. Dates: YYYY-MM-DD.</p><p style="margin:10px 0"><button type="button" class="btn sm" id="tpl">Download template</button></p><input class="input" type="file" id="file" accept=".xlsx,.csv" style="padding-top:8px"><div id="prev" style="margin-top:12px"></div>';
    KModal.open({ title: 'Import clients', subtitle: 'Add many clients from Excel', icon: 'upload', body: b, footer: [{ label: 'Cancel' }, { label: 'Import', kind: 'primary', onClick: async (m) => {
      if (!good.length) return KModal.toast({ type: 'error', message: 'Choose a file with at least one valid row.' });
      const r = await KunashApi.post('/api/clients/import', { file, rows: good }); KModal.toast({ type: 'success', message: `${r.added} added, ${r.skipped} duplicate skipped` }); m.close(true); refresh(); } }] });
    b.querySelector('#tpl').onclick = () => sheet([{ Name: 'Example Traders', 'Contact name': 'Asha Rao', Package: 'Growth', Industry: 'Retail', Country: 'IN', Currency: 'INR', Status: 'ACTIVE', Manager: 'Priya Kulkarni', 'Start date': '2026-12-01', 'End date': '2027-05-31' }], 'clients-template.xlsx');
    b.querySelector('#file').onchange = async (e) => {
      const f = e.target.files[0], out = b.querySelector('#prev'); good = []; if (!f) return;
      if (f.size > 5 * 1048576) { out.textContent = 'File must be 5 MB or smaller.'; return; }
      try {
        const wb = XLSX.read(await f.arrayBuffer(), { cellDates: true }), raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }), bad = []; file = f.name;
        raw.forEach((x, i) => { const r = {}; Object.entries(HEAD).forEach(([k, h]) => (r[k] = /Date$/.test(k) ? toDate(x[h]) : String(x[h] ?? '').trim()));
          r.status = r.status.toUpperCase() || 'ACTIVE'; r.currency = r.currency || 'INR'; if (r.managerName) r.manager = { name: r.managerName }; delete r.managerName;
          const why = !r.name ? 'Name is missing' : !['ACTIVE', 'PAUSED', 'COMPLETED'].includes(r.status) ? 'Unknown status' : ''; why ? bad.push(`Row ${i + 2}: ${why}`) : good.push(r); });
        out.innerHTML = `<b>${raw.length} rows: ${good.length} valid, ${bad.length} invalid</b>${bad.slice(0, 20).map((t) => `<div class="muted">${esc(t)}</div>`).join('')}`;
      } catch (err) { out.textContent = 'This file could not be read.'; }
    };
  }
  async function exporter() {
    const list = picked.size ? (await everyone({})).filter((c) => picked.has(c.id)) : await everyone({ ...st });
    sheet(list.map((c) => Object.fromEntries(Object.entries(HEAD).map(([k, h]) => [h, k === 'managerName' ? c.manager?.name || '' : c[k] || '']))), 'clients.xlsx');
  }
  /* ---------- events ---------- */
  $('add').onclick = () => KClientForm.open(null, refresh); $('imp').onclick = importer; $('exp').onclick = exporter; $('hist').onclick = historyBox;
  if (!canEdit) ['add', 'imp'].forEach((i) => $(i).classList.add('hidden'));
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; table(); }, 400);
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { st[s.dataset.f] = s.value; st.page = 1; table(); }));
  $('clr').onclick = () => { st.q = $('q').value = ''; document.querySelectorAll('[data-f]').forEach((s) => (st[s.dataset.f] = s.value = '')); st.page = 1; table(); };
  $('bulk').onclick = () => remove([...picked]);
  $('tw').onclick = (e) => {
    const s = e.target.closest('[data-s]'); if (s) { st.sort = `${s.dataset.s},${st.sort === s.dataset.s + ',asc' ? 'desc' : 'asc'}`; return table(); }
    if (e.target.id === 'all') { rows.forEach((c) => (e.target.checked ? picked.add(c.id) : picked.delete(c.id))); return table(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return; const c = rows.find((x) => x.id === Number(tr.dataset.id));
    if (e.target.classList.contains('pick')) { e.target.checked ? picked.add(c.id) : picked.delete(c.id); return selection(); }
    const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'view') view(c); if (a === 'edit') KClientForm.open({ ...c, managerId: c.managerId }, refresh); if (a === 'del') remove([c.id]);
  };
  refresh();
})();