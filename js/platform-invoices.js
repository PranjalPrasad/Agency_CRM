/* API: GET /api/agency/platform-invoices (page,size,sort,q,status,year)
   POST /api/agency/platform-invoices/{id}/pay | GET /api/agency/platform-invoices/{id}/pdf */
(function () {
  if (KunashApi.user().role === 'SUPER_ADMIN') { location.replace('subscriptions.html'); return; }
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  if (!document.getElementById('kpis')) {
    document.getElementById('page').innerHTML = '<div class="card k-state"><h3>platform-invoices.html purani hai</h3><p>Nayi platform-invoices.html file replace karein aur Ctrl+F5 dabayein.</p></div>';
    return;
  }
  const $ = (id) => document.getElementById(id), esc = KUI.esc, URL_ = '/api/agency/platform-invoices';
  const money = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const STATUS = { PAID: 'ok', UNPAID: 'warn', OVERDUE: 'err' };
  const COLS = [['number', 'Invoice'], ['periodStart', 'Period'], ['issuedAt', 'Issued'], ['dueAt', 'Due date'], ['amount', 'Amount'], ['tax', 'GST'], ['total', 'Total'], ['status', 'Status']];
  const NUMERIC = ['amount', 'tax', 'total'], SORTABLE = ['number', 'periodStart', 'issuedAt', 'dueAt', 'amount', 'status'];
  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = { view: svg('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'), pdf: svg('M12 3v12M7 10l5 5 5-5M5 21h14'), pay: svg('M3 6h18v12H3zM3 10h18M7 15h3') };

  const st = { page: 1, size: KPager.savedSize('platform-invoices', 10), sort: 'issuedAt,desc', q: '', status: '', year: '' }, picked = new Set();
  let rows = [], all = [], seq = 0;

  const unpaid = (r) => r.status === 'UNPAID' || r.status === 'OVERDUE';
  const total = (r) => r.amount + (r.tax || 0);
  const chip = (r) => KUI.chip(r.status.toLowerCase(), STATUS[r.status] || 'draft');
  const list = async (extra) => (await KunashApi.getPage(URL_, { page: 1, size: 100000, ...extra })).content;
  const filters = () => ({ q: st.q, status: st.status, year: st.year, sort: st.sort });

  /* ---------- summary cards (click karne par filter lagta hai) ---------- */
  function kpis() {
    const sum = (items) => money(items.reduce((t, r) => t + total(r), 0));
    const by = (s) => all.filter((r) => r.status === s);
    const cards = [['Total invoices', all.length, 'receipt', ''], ['Total billed', sum(all), 'wallet', ''], ['Paid', sum(by('PAID')), 'approve', 'PAID'], ['Unpaid', sum(by('UNPAID')), 'clipboard', 'UNPAID'], ['Overdue', sum(by('OVERDUE')), 'alert', 'OVERDUE']];
    $('kpis').innerHTML = cards.map(([l, v, i, s]) => `<button type="button" class="card kcard" data-status="${s}" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${esc(v)}</b></div></button>`).join('');
  }

  function fillFilters() {
    const years = [...new Set(all.map((r) => r.issuedAt.slice(0, 4)))].sort().reverse();
    const options = { status: ['All statuses', [['PAID', 'Paid'], ['UNPAID', 'Unpaid'], ['OVERDUE', 'Overdue']]], year: ['All years', years.map((y) => [y, y])] };
    document.querySelectorAll('[data-f]').forEach((s) => {
      const [first, values] = options[s.dataset.f];
      s.innerHTML = `<option value="">${first}</option>` + values.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      s.value = st[s.dataset.f];
    });
  }

  /* ---------- table ---------- */
  async function table() {
    const mine = ++seq; let r;
    try { r = await KunashApi.getPage(URL_, { page: st.page, size: st.size, ...filters() }); }
    catch (e) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; $('pg').innerHTML = ''; return; }
    if (mine !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const arrow = (k) => (st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : '');
    const head = COLS.map(([k, l]) => `<th class="${NUMERIC.includes(k) ? 'num' : ''}">${SORTABLE.includes(k) ? `<button type="button" data-s="${k}">${l}${arrow(k)}</button>` : l}</th>`).join('');
    const button = (action, label) => `<button type="button" data-a="${action}" title="${label}" aria-label="${label}">${ICON[action]}</button>`;
    const body = rows.map((x) => `<tr data-id="${x.id}">
      <td><input type="checkbox" class="pick" aria-label="Select ${esc(x.number)}" ${picked.has(x.id) ? 'checked' : ''}></td>
      <td><b>${esc(x.number)}</b><small>${esc(x.description || '')}</small></td>
      <td>${day(x.periodStart)}<small>to ${day(x.periodEnd)}</small></td>
      <td>${day(x.issuedAt)}</td><td>${day(x.dueAt)}</td>
      <td class="num">${money(x.amount)}</td><td class="num">${money(x.tax || 0)}</td><td class="num"><b>${money(total(x))}</b></td>
      <td>${chip(x)}</td>
      <td><div class="ib">${button('view', 'View')}${button('pdf', 'Download PDF')}${unpaid(x) ? button('pay', 'Pay now') : ''}</div></td></tr>`).join('');
    $('tw').innerHTML = rows.length
      ? `<div class="tw"><table class="tbl"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all on this page" ${rows.every((x) => picked.has(x.id)) ? 'checked' : ''}></th>${head}<th>Actions</th></tr></thead><tbody>${body}</tbody></table></div>`
      : '<div class="k-state"><h3>No invoices found</h3><p>Change the search or filters.</p></div>';
    KPager.render($('pg'), { ...r, number: r.page }, (p) => {
      st.page = p.size !== st.size ? 1 : p.page; st.size = p.size;
      try { localStorage.setItem('kunash.pagesize.platform-invoices', p.size); } catch (e) {}
      table();
    });
    selection();
  }
  function selection() {
    $('sel').classList.toggle('hidden', !picked.size);
    $('selN').textContent = `${picked.size} selected`;
  }

  /* ---------- actions ---------- */
  async function download(r) {
    try { await KunashApi.download(`${URL_}/${r.id}/pdf`, {}, `${r.number}.pdf`); } catch (e) { KunashApi.showError(e); }
  }

  async function pay(items) {
    const open = items.filter(unpaid);
    if (!open.length) return KModal.toast({ type: 'info', message: 'Selected invoices are already paid.' });
    const amount = money(open.reduce((t, r) => t + total(r), 0));
    if (!(await KModal.confirm({ title: `Pay ${open.length} invoice${open.length > 1 ? 's' : ''}?`, message: `${amount} will be paid with your primary payment method.`, confirmLabel: 'Pay now' }))) return;
    try {
      for (const r of open) {
        const x = await KunashApi.post(`${URL_}/${r.id}/pay`);
        if (x && x.paymentUrl) { location.href = x.paymentUrl; return; }
      }
      picked.clear();
      KModal.toast({ type: 'success', message: 'Payment successful' });
    } catch (e) { KunashApi.showError(e); }
    refresh();
  }

  function view(r) {
    const facts = [['Status', chip(r)], ['Description', esc(r.description || '-')], ['Issued', day(r.issuedAt)], ['Due date', day(r.dueAt)], ['Period', `${day(r.periodStart)} to ${day(r.periodEnd)}`], ['Amount', money(r.amount)], ['GST', money(r.tax || 0)], ['Total', money(total(r))]];
    const footer = [{ label: 'Close', kind: 'secondary' }, { label: 'Download PDF', kind: unpaid(r) ? 'secondary' : 'primary', onClick: () => download(r) }];
    if (unpaid(r)) footer.push({ label: 'Pay now', kind: 'primary', onClick: (m) => { m.close(true); pay([r]); } });
    KModal.open({ title: r.number, subtitle: 'Platform invoice', icon: 'receipt', body: `<div class="kv2">${facts.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>`, footer });
  }

  /* selected rows ho to sirf wahi, warna current filter wale sab */
  async function exportCsv() {
    try {
      const items = picked.size ? (await list({})).filter((r) => picked.has(r.id)) : await list(filters());
      if (!items.length) return KModal.toast({ type: 'info', message: 'Nothing to export.' });
      const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const data = [['Invoice', 'Description', 'Period start', 'Period end', 'Issued', 'Due date', 'Amount', 'GST', 'Total', 'Status'],
        ...items.map((r) => [r.number, r.description, day(r.periodStart), day(r.periodEnd), day(r.issuedAt), day(r.dueAt), r.amount, r.tax, +total(r).toFixed(2), r.status])];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
      a.download = 'platform-invoices.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  async function refresh() {
    try { all = await list({}); } catch (e) { all = []; }
    kpis(); fillFilters(); table();
  }

  /* ---------- events ---------- */
  const restart = () => { st.page = 1; table(); };
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); picked.clear(); selection(); restart(); }, 400);
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { st[s.dataset.f] = s.value; picked.clear(); selection(); restart(); }));
  $('clr').onclick = () => { st.q = st.status = st.year = $('q').value = ''; picked.clear(); fillFilters(); selection(); restart(); };
  $('kpis').onclick = (e) => { const b = e.target.closest('[data-status]'); if (!b) return; st.status = b.dataset.status; picked.clear(); fillFilters(); selection(); restart(); };
  $('exp').onclick = exportCsv;
  $('bulkPay').onclick = async () => pay((await list({})).filter((r) => picked.has(r.id)));
  $('bulkPdf').onclick = async () => { for (const r of (await list({})).filter((x) => picked.has(x.id))) await download(r); };
  $('tw').onclick = (e) => {
    if (e.target.closest('[data-retry]')) return refresh();
    const s = e.target.closest('[data-s]');
    if (s) { st.sort = `${s.dataset.s},${st.sort === s.dataset.s + ',asc' ? 'desc' : 'asc'}`; return table(); }
    if (e.target.id === 'all') { rows.forEach((x) => (e.target.checked ? picked.add(x.id) : picked.delete(x.id))); return table(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    const r = rows.find((x) => x.id === Number(tr.dataset.id));
    if (e.target.classList.contains('pick')) { if (e.target.checked) picked.add(r.id); else picked.delete(r.id); return selection(); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'view') view(r); else if (a === 'pdf') download(r); else if (a === 'pay') pay([r]);
  };
  refresh();
})();