/* API: GET /api/payments (page,size,sort,q,clientId,method,from,to) | GET /api/invoices/summary | POST /api/payments | GET/POST/DELETE /api/payments/razorpay */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, isAdmin = KunashApi.can('AGENCY_ADMIN');
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const METHODS = ['BANK_TRANSFER', 'UPI', 'CARD', 'CASH', 'CHEQUE', 'RAZORPAY', 'OTHER'];
  const name = (m) => { const t = String(m || '').replace('_', ' ').toLowerCase(); return m === 'UPI' ? 'UPI' : t.charAt(0).toUpperCase() + t.slice(1); };
  const st = { page: 1, size: 10, sort: 'date,desc', q: '', clientId: '', method: '', from: '', to: '' };
  let seq = 0, timer;

  async function kpis() {
    try {
      const [pay, s] = await Promise.all([KunashApi.getPage('/api/payments', { size: 100000 }), KunashApi.get('/api/invoices/summary')]);
      const short = (x) => (x.currency === 'INR' ? (x.amount >= 100000 ? '₹' + +(x.amount / 100000).toFixed(2) + 'L' : '₹' + Math.round(x.amount).toLocaleString('en-IN')) : KUI.money(x.amount, x.currency));
      const money = (list) => ((list || []).length ? list.map(short).join(' + ') : '0');
      const sum = (rows) => Object.entries(rows.reduce((a, r) => ({ ...a, [r.currency]: (a[r.currency] || 0) + Number(r.amount) }), {})).map(([currency, amount]) => ({ currency, amount }));
      const month = KUI.ymd(new Date()).slice(0, 7);
      $('kpis').innerHTML = [['Total payments', pay.totalElements ?? 0, 'receipt'], ['Total received', money(sum(pay.content)), 'wallet'], ['Received this month', money(sum(pay.content.filter((r) => String(r.date).startsWith(month)))), 'approve'], ['Outstanding', money(s.outstanding), 'clipboard'], ['Overdue', money(s.overdue), 'alert']]
        .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    } catch (e) {
      $('kpis').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rs">Retry</button></div>`; $('rs').onclick = kpis;
    }
  }

  async function razor() {
    if (!isAdmin) return;
    const c = $('rz');
    try {
      const r = await KunashApi.get('/api/payments/razorpay');
      c.classList.remove('hidden');
      c.innerHTML = `<div class="row between wrap" style="gap:12px"><div class="row" style="gap:14px"><span class="k-tile">${KIcon('card', 18)}</span><div><h2 class="card-title">Razorpay (optional)</h2><p class="muted">${r.connected ? `Connected with key ${esc(r.keyId || '')}. Clients can pay invoices online.` : 'Let clients pay invoices online by card or UPI.'}</p></div></div>${r.connected ? KUI.chip('Connected', 'ok') + '<button class="btn" id="rd">Disconnect</button>' : '<button class="btn primary" id="rc">Connect Razorpay</button>'}</div>`;
      if ($('rc')) $('rc').onclick = () => KModal.form({ title: 'Connect Razorpay', subtitle: 'Keys are stored securely and never shown again', icon: 'card', submitLabel: 'Connect', successMessage: 'Razorpay connected', fields: [{ name: 'keyId', label: 'Key ID', required: true, full: true }, { name: 'keySecret', label: 'Key secret', type: 'password', required: true, full: true }, { name: 'webhookSecret', label: 'Webhook secret', type: 'password', full: true }], onSubmit: async (v) => { await KunashApi.post('/api/payments/razorpay', v); razor(); } });
      if ($('rd')) $('rd').onclick = async () => { if (!(await KModal.confirm({ title: 'Disconnect Razorpay?', message: 'Clients will no longer see an online payment option.', tone: 'danger', confirmLabel: 'Disconnect' }))) return; try { await KunashApi.del('/api/payments/razorpay'); razor(); } catch (e) { KunashApi.showError(e); } };
    } catch (e) { c.classList.add('hidden'); }
  }

  const tabs = () => { $('tabs').innerHTML = ['', ...METHODS].map((m) => `<button type="button" data-m="${m}" aria-pressed="${st.method === m}">${m ? name(m) : 'All'}</button>`).join(''); };

  async function table() {
    const my = ++seq; let r;
    try { r = await KunashApi.getPage('/api/payments', { ...st }); }
    catch (e) { if (my === seq) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('pg').innerHTML = ''; $('rt').onclick = table; } return; }
    if (my !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    const th = (label, key, cls = '') => `<th class="${cls}">${key ? `<button type="button" data-s="${key}">${label}${st.sort.startsWith(key + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button>` : label}</th>`;
    const filtered = st.q || st.clientId || st.method || st.from || st.to;
    $('tw').innerHTML = r.content.length
      ? `<table class="tbl"><thead><tr>${th('Date', 'date')}${th('Client')}${th('Invoice')}${th('Method')}${th('Amount', 'amount', 'num')}${th('Currency')}${th('Exchange rate', '', 'num')}${th('Reference')}</tr></thead><tbody>${r.content.map((x) => `<tr>
          <td>${esc(day(x.date))}</td><td><div class="who"><i>${esc(KUI.initials(x.clientName || '?'))}</i><b>${esc(x.clientName || '-')}</b></div></td><td>${esc(x.invoiceNumber || '-')}</td><td>${KUI.chip(name(x.method), 'brand')}</td>
          <td class="num"><b>${KUI.money(x.amount, x.currency)}</b></td><td>${esc(x.currency)}</td><td class="num">${esc(x.exchangeRate || '-')}</td><td>${esc(x.reference || '-')}</td></tr>`).join('')}</tbody></table>`
      : `<div class="k-state"><h3>${filtered ? 'No payments found' : 'No payments yet'}</h3><p>${filtered ? 'Change or clear the filters.' : 'Record a payment when a client pays an invoice.'}</p></div>`;
    KPager.render($('pg'), { ...r, number: st.page - 1, size: st.size }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
  }
  const reload = () => { st.page = 1; table(); };

  async function exportCsv() {
    try {
      const list = (await KunashApi.getPage('/api/payments', { ...st, page: 1, size: 100000 })).content;
      if (!list.length) return KModal.toast({ type: 'error', message: 'No payments to export' });
      const q = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const data = [['Date', 'Client', 'Invoice', 'Method', 'Amount', 'Currency', 'Exchange rate', 'Reference'], ...list.map((r) => [r.date, r.clientName, r.invoiceNumber, name(r.method), r.amount, r.currency, r.exchangeRate, r.reference])];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'payments.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  $('add').onclick = () => KPaymentForm.open({ onDone: () => { kpis(); table(); } });
  $('exp').onclick = exportCsv;
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { st.method = b.dataset.m; tabs(); reload(); } };
  $('q').oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value.trim(); reload(); }, 300); };
  const FIELDS = { fc: 'clientId', from: 'from', to: 'to' };
  Object.entries(FIELDS).forEach(([id, k]) => { $(id).onchange = (e) => { st[k] = e.target.value; reload(); }; });
  $('clr').onclick = () => { clearTimeout(timer); Object.assign(st, { q: '', clientId: '', method: '', from: '', to: '' }); ['q', ...Object.keys(FIELDS)].forEach((id) => { $(id).value = ''; }); tabs(); reload(); };
  $('tw').onclick = (e) => { const s = e.target.closest('th [data-s]'); if (s) { const k = s.dataset.s; st.sort = st.sort === k + ',asc' ? k + ',desc' : k + ',asc'; reload(); } };

  tabs(); kpis(); table(); razor();
  try {
    const clients = await KLookup.clients();
    $('fc').innerHTML = '<option value="">All clients</option>' + clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
  } catch (e) { KunashApi.showError(e); }
})();