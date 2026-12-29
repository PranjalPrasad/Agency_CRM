/* Invoices DEMO data (sirf jab window.DEMO = true). Data browser localStorage mein save hota hai.
   Real backend par ye file kuch nahi karti. */
(function () {
  if (!window.DEMO) return;
  const api = window.KunashApi, orig = { get: api.get, post: api.post, put: api.put, getPage: api.getPage, download: api.download };
  const KEY = 'demo.invoices.v5', ymd = (n = 0) => KUI.ymd(new Date(Date.now() + n * 864e5));
  window.KInvoiceSeller = { address: 'Sample address, Pune, Maharashtra', gstin: '27AAAAA0000A1Z5', email: 'accounts@example.com', bank: ['Bank: Sample Bank', 'A/c no: 000000000000', 'IFSC: SAMP0000000'] };
  const money = (v) => Math.round(v * 100) / 100;
  let list, loading;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} };
  function totals(d) {
    const sub = d.items.reduce((a, i) => a + i.qty * i.price, 0), tax = sub * (Number(d.gstRate ?? d.taxRate) || 0) / 100;
    return { ...d, subtotal: money(sub), tax: money(tax), amount: money(sub + tax), total: money(sub + tax) };
  }
  const nextNumber = (type) => { const p = type === 'PROFORMA' ? 'PI' : 'INV'; return `${p}-2026-` + (list.reduce((m, r) => (String(r.number).startsWith(p + '-') ? Math.max(m, Number(r.number.split('-')[2]) || 0) : m), 100) + 1); };
  const view = (r) => ({ ...r, status: ['SENT', 'PARTIAL'].includes(r.status) && r.dueDate < ymd() ? 'OVERDUE' : r.status, balance: money(r.amount - (r.paid || 0)) });

  async function seed() {
    const clients = (await (window.KAccess?.raw || orig).get('/api/clients', { page: 0, size: 8 })).content;
    const services = ['SEO retainer', 'Social media management', 'Meta ads management', 'LinkedIn ads management', 'Creative design pack'];
    list = Array.from({ length: 37 }, (_, i) => {
      const c = clients[i % clients.length], status = ['SENT', 'PAID', 'PAID', 'DRAFT', 'PAID', 'SENT'][i % 6];
      const r = totals({ id: i + 1, number: 'INV-2026-' + (101 + i), type: 'TAX', clientId: c.id, clientName: c.name, clientCountry: 'IN', currency: 'INR', gstRate: 18, tdsRate: 0,
        issueDate: ymd(i * 2 - 72), dueDate: ymd(i * 2 - 58), status, items: [{ description: services[i % 5], qty: 1, price: 15000 + (i % 7) * 2500 }, { description: 'Reporting and support', qty: 2, price: 1500 }] });
      return status === 'PAID' ? { ...r, paid: r.amount, paidOn: ymd(-(i % 20)), payments: [{ amount: r.amount, date: ymd(-(i % 20)), method: ['UPI', 'BANK_TRANSFER', 'CARD'][Math.floor(i / 3) % 3], reference: 'TXN' + (88210 + i) }] } : r;
    });
    [3, 9].forEach((i) => { Object.assign(list[i], { type: 'PROFORMA', number: 'PI-2026-' + (101 + i) }); });
    save();
  }
  function ready() {
    if (!loading) loading = (async () => { try { list = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!list) await seed(); })();
    return loading;
  }
  const find = (id) => { const r = list.find((x) => String(x.id) === String(id)); if (!r) throw new Error('Invoice not found'); return r; };
  async function store(body, old) {
    const c = await orig.get('/api/clients/' + body.clientId);
    const r = totals({ ...old, ...body, id: old?.id || list.reduce((m, x) => Math.max(m, x.id), 0) + 1, number: old && old.type === body.type ? old.number : nextNumber(body.type), clientName: c.name, clientCountry: c.country, status: body.send ? 'SENT' : 'DRAFT' });
    delete r.send;
    if (old) list[list.indexOf(old)] = r; else list.unshift(r);
    save(); return view(r);
  }

  /* Razorpay demo: sirf connected/disconnected yaad rakhta hai, secret save nahi hota */
  const del = api.del, RZ = 'demo.razorpay';
  api.del = async (path) => { if (path !== '/api/payments/razorpay') return del(path); localStorage.removeItem(RZ); return {}; };
  api.get = async (path, params) => {
    if (path === '/api/payments/razorpay') { const keyId = localStorage.getItem(RZ); return { connected: Boolean(keyId), keyId }; }
    const m = path.match(/^\/api\/invoices\/(summary|\d+)$/);
    if (!m) return orig.get(path, params);
    await ready();
    if (m[1] !== 'summary') return view(find(m[1]));
    const all = list.map(view), sum = (rows, k) => [{ currency: 'INR', amount: money(rows.reduce((a, r) => a + (r[k] || 0) * (Number(r.exchangeRate) || 1), 0)) }];
    return { outstanding: sum(all.filter((r) => !['PAID', 'DRAFT'].includes(r.status)), 'balance'), overdue: sum(all.filter((r) => r.status === 'OVERDUE'), 'balance'),
      paidThisMonth: sum(all.filter((r) => String(r.paidOn || '').startsWith(ymd().slice(0, 7))), 'paid') };
  };
  api.getPage = async (path, p = {}, signal) => {
    if (path === '/api/payments') {
      await ready();
      const { page = 1, size = 10, sort = 'date,desc', q = '', clientId, method, from, to } = p, [key, dir] = sort.split(',');
      const rows = list.flatMap((r) => (r.payments || []).map((x) => ({ ...x, currency: r.currency, clientId: r.clientId, clientName: r.clientName, invoiceNumber: r.number })))
        .filter((r) => (!q || `${r.clientName} ${r.invoiceNumber} ${r.reference || ''}`.toLowerCase().includes(q.toLowerCase())) && (!clientId || String(r.clientId) === String(clientId)) && (!method || r.method === method) && (!from || r.date >= from) && (!to || r.date <= to))
        .sort((a, b) => (dir === 'asc' ? 1 : -1) * (key === 'amount' ? a.amount - b.amount : String(a[key]).localeCompare(String(b[key]))));
      return { content: rows.slice((page - 1) * size, page * size), number: page - 1, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
    }
    if (path !== '/api/invoices') return orig.getPage(path, p, signal);
    await ready();
    const { page = 1, size = 10, sort = 'issueDate,desc', q = '', clientId, status, from, to } = p, [key, dir] = sort.split(',');
    const rows = list.map(view).filter((r) => (!q || `${r.number} ${r.clientName}`.toLowerCase().includes(q.toLowerCase())) && (!clientId || String(r.clientId) === String(clientId))
      && (!status || (status === 'UNPAID' ? !['PAID', 'DRAFT'].includes(r.status) : r.status === status)) && (!from || r.issueDate >= from) && (!to || r.issueDate <= to))
      .sort((a, b) => (dir === 'asc' ? 1 : -1) * (key === 'amount' ? a.amount - b.amount : String(a[key]).localeCompare(String(b[key]))));
    return { content: rows.slice((page - 1) * size, page * size), number: page - 1, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
  };
  api.post = async (path, body) => {
    if (path === '/api/payments/razorpay') { localStorage.setItem(RZ, body.keyId); return {}; }
    if (path === '/api/invoices') { await ready(); return store(body); }
    if (path === '/api/payments') {
      await ready(); const r = find(body.invoiceId);
      if (!(Number(body.amount) > 0) || Number(body.amount) > view(r).balance) { const e = new Error('Amount balance se zyada ya zero nahi ho sakta.'); e.fields = { amount: e.message }; throw e; }
      r.paid = money((r.paid || 0) + Number(body.amount)); r.status = r.paid >= r.amount ? 'PAID' : 'PARTIAL'; r.paidOn = body.date;
      (r.payments = r.payments || []).push({ amount: Number(body.amount), date: body.date, method: body.method, reference: body.reference, exchangeRate: body.exchangeRate, notes: body.notes }); save(); return {};
    }
    const m = path.match(/^\/api\/invoices\/(\d+)\/(send|convert-proforma)$/);
    if (!m) return orig.post(path, body);
    await ready(); const r = find(m[1]);
    if (m[2] === 'send') { if (r.status === 'DRAFT') r.status = 'SENT'; } else { r.type = 'TAX'; r.number = nextNumber('TAX'); }
    save(); return view(r);
  };
  api.put = async (path, body) => {
    const m = path.match(/^\/api\/invoices\/(\d+)$/);
    if (!m) return orig.put(path, body);
    await ready(); return store(body, find(m[1]));
  };
  api.download = async (path, params, filename) => {
    if (path.startsWith('/api/invoices/')) throw new Error('PDF real backend se banega. Demo mode mein Preview use karein.');
    return orig.download(path, params, filename);
  };
})();