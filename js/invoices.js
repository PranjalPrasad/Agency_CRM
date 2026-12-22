/* API: GET /api/invoices (page,size,sort,q,clientId,status,from,to) | GET /api/invoices/summary | GET /api/invoices/{id}
   POST /api/invoices/{id}/send | /convert-proforma | GET /{id}/pdf | POST /api/payments */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc;
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const SC = { DRAFT: 'draft', SENT: 'info', PARTIAL: 'warn', PAID: 'ok', OVERDUE: 'err' };
  const title = (s) => s.charAt(0) + s.slice(1).toLowerCase();
  const url = new URLSearchParams(location.search);
  const st = { page: 1, size: 10, sort: 'issueDate,desc', q: url.get('q') || '', clientId: url.get('clientId') || '', status: url.get('status') || '', from: url.get('from') || '', to: url.get('to') || '' };
  let rows = [], seq = 0, timer;

  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const full = (r) => KunashApi.get('/api/invoices/' + r.id);
  const toast = (message) => KModal.toast({ type: 'success', message });

  /* key: [label, icon, visible(row), run(row)] */
  const ACTIONS = {
    view: ['Preview', 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', () => true, async (r) => KInvoiceForm.preview(await full(r))],
    edit: ['Edit', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', (r) => r.status === 'DRAFT', async (r) => KInvoiceForm.open(await full(r), refresh)],
    pdf: ['Download PDF', 'M12 3v12M7 10l5 5 5-5M4 21h16', () => true, async (r) => (window.DEMO ? KInvoiceForm.download(await full(r)) : KunashApi.download(`/api/invoices/${r.id}/pdf`, {}, `${r.number || 'invoice'}.pdf`))],
    send: ['Send email', 'M3 5h18v14H3zM3 6l9 7 9-7', (r) => r.status !== 'PAID', async (r) => {
      if (!(await KModal.confirm({ title: 'Email this invoice?', message: `${r.number || 'This draft'} will be sent to ${r.clientName}.`, confirmLabel: 'Send' }))) return;
      await KunashApi.post(`/api/invoices/${r.id}/send`); toast(window.DEMO ? 'Marked as sent (demo: no email goes out)' : 'Invoice emailed'); refresh(); }],
    pay: ['Record payment', 'M3 6h18v13H3zM3 10h18M16 15h2', (r) => r.status !== 'PAID' && r.status !== 'DRAFT', (r) => KPaymentForm.open({ invoice: r, onDone: refresh })],
    convert: ['Convert to invoice', 'M4 7h13l-3-3M20 17H7l3 3', (r) => r.type === 'PROFORMA', async (r) => {
      if (!(await KModal.confirm({ title: 'Convert to a tax invoice?', message: 'This creates the final invoice with a new number.', confirmLabel: 'Convert' }))) return;
      await KunashApi.post(`/api/invoices/${r.id}/convert-proforma`); toast('Converted to invoice'); refresh(); }]
  };
  async function run(key, r, btn) {
    if (btn) btn.disabled = true;
    try { await ACTIONS[key][3](r); } catch (e) { KunashApi.showError(e); } finally { if (btn) btn.disabled = false; }
  }

  const params = () => ({ ...st });
  const filtered = () => st.q || st.clientId || st.status || st.from || st.to;

  async function kpis() {
    try {
      const [s, all, drafts] = await Promise.all([KunashApi.get('/api/invoices/summary'), KunashApi.getPage('/api/invoices', { size: 1 }), KunashApi.getPage('/api/invoices', { size: 1, status: 'DRAFT' })]);
      /* Clients page jaisa short format: ₹1.85L, taaki card ki height same rahe */
      const short = (x) => (x.currency === 'INR' ? (x.amount >= 100000 ? '₹' + +(x.amount / 100000).toFixed(2) + 'L' : '₹' + Math.round(x.amount).toLocaleString('en-IN')) : KUI.money(x.amount, x.currency));
      const money = (list) => ((list || []).length ? list.map(short).join(' + ') : '0');
      $('kpis').innerHTML = [['Total invoices', all.totalElements ?? 0, 'receipt'], ['Drafts', drafts.totalElements ?? 0, 'edit'], ['Outstanding', money(s.outstanding), 'wallet'], ['Paid this month', money(s.paidThisMonth), 'approve'], ['Overdue', money(s.overdue), 'alert']]
        .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    } catch (e) {
      $('kpis').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rs">Retry</button></div>`; $('rs').onclick = kpis;
    }
  }

  const tabs = () => { $('tabs').innerHTML = ['', ...Object.keys(SC)].map((s) => `<button type="button" data-s="${s}" aria-pressed="${st.status === s}">${s ? title(s) : 'All'}</button>`).join(''); };

  const row = (r) => `<tr data-id="${esc(r.id)}">
    <td><b>${esc(r.number || 'Draft')}</b><small>${r.type === 'PROFORMA' ? 'Proforma' : 'Tax invoice'}</small></td>
    <td><div class="who"><i>${esc(KUI.initials(r.clientName || '?'))}</i><b>${esc(r.clientName || '-')}</b></div></td>
    <td>${esc(day(r.issueDate))}</td><td class="${r.status === 'OVERDUE' ? 'late' : ''}">${esc(day(r.dueDate))}</td>
    <td class="num"><b>${KUI.money(r.amount, r.currency)}</b></td><td class="num">${KUI.money(r.tax || 0, r.currency)}</td>
    <td>${KUI.chip(String(r.status).toLowerCase(), SC[r.status] || 'draft')}</td>
    <td><div class="ib">${Object.entries(ACTIONS).filter(([, a]) => a[2](r)).map(([k, a]) => `<button type="button" data-a="${k}" title="${a[0]}" aria-label="${a[0]}">${svg(a[1])}</button>`).join('')}</div></td></tr>`;

  async function table() {
    const my = ++seq; let r;
    try { r = await KunashApi.getPage('/api/invoices', params()); }
    catch (e) { if (my === seq) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('pg').innerHTML = ''; $('rt').onclick = table; } return; }
    if (my !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (label, key, cls = '') => `<th class="${cls}">${key ? `<button type="button" data-s="${key}">${label}${st.sort.startsWith(key + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button>` : label}</th>`;
    $('tw').innerHTML = rows.length
      ? `<table class="tbl"><thead><tr>${th('Invoice', 'number')}${th('Client')}${th('Issued')}${th('Due')}${th('Amount', 'amount', 'num')}${th('Tax', '', 'num')}${th('Status')}${th('Actions')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`
      : `<div class="k-state"><h3>${filtered() ? 'No invoices found' : 'No invoices yet'}</h3><p>${filtered() ? 'Change or clear the filters.' : 'Create your first invoice for a client.'}</p></div>`;
    KPager.render($('pg'), { ...r, number: st.page - 1, size: st.size }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
  }
  const reload = () => { st.page = 1; table(); };
  function refresh() { kpis(); table(); }

  async function exportCsv() {
    try {
      const list = (await KunashApi.getPage('/api/invoices', { ...params(), page: 1, size: 100000 })).content;
      if (!list.length) return KModal.toast({ type: 'error', message: 'No invoices to export' });
      /* leading =,+,-,@ is escaped so Excel does not run it as a formula */
      const q = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const data = [['Invoice', 'Type', 'Client', 'Issued', 'Due', 'Currency', 'Amount', 'Tax', 'Status'], ...list.map((r) => [r.number || 'Draft', r.type, r.clientName, r.issueDate, r.dueDate, r.currency, r.amount, r.tax || 0, r.status])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'invoices.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  $('add').onclick = () => KInvoiceForm.open(null, refresh);
  $('exp').onclick = exportCsv;
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) { st.status = b.dataset.s; tabs(); reload(); } };
  $('q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value.trim(); reload(); }, 300); };
  const FIELDS = { fc: 'clientId', from: 'from', to: 'to' };
  Object.entries(FIELDS).forEach(([id, k]) => { $(id).onchange = (e) => { st[k] = e.target.value; reload(); }; });
  $('clr').onclick = () => { clearTimeout(timer); Object.assign(st, { q: '', clientId: '', status: '', from: '', to: '' }); ['q', ...Object.keys(FIELDS)].forEach((id) => { $(id).value = ''; }); tabs(); reload(); };
  $('tw').onclick = (e) => {
    const s = e.target.closest('th [data-s]');
    if (s) { const k = s.dataset.s; st.sort = st.sort === k + ',asc' ? k + ',desc' : k + ',asc'; return reload(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const r = rows.find((x) => String(x.id) === tr.dataset.id), b = e.target.closest('[data-a]');
    run(b ? b.dataset.a : 'view', r, b);
  };

  $('q').value = st.q; $('from').value = st.from; $('to').value = st.to;
  tabs(); kpis(); table();
  try {
    const clients = await KLookup.clients();
    $('fc').innerHTML = '<option value="">All clients</option>' + clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
    $('fc').value = st.clientId;
  } catch (e) { KunashApi.showError(e); }
})();