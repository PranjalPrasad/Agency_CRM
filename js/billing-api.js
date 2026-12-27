/* js/billing-api.js : Billing & Plan ka demo backend (data localStorage mein).
   api.js ke BAAD load karein. Real backend par window.DEMO = false hone par ye kuch nahi karta. */
(function () {
  if (!window.DEMO) return;
  const inner = window.fetch.bind(window), KEY = 'demo.billing.v2', DAY = 864e5, GST = 18, HOME_STATE = '27';
  const PLANS = [
    { id: 1, tier: 1, name: 'Starter', tagline: 'For freelancers and new agencies', monthly: 2999, limits: { activeClients: 5, staffUsers: 3, socialAccounts: 15, postsThisMonth: 60, storageGb: 5 }, features: ['Content calendar and composer', 'Lead management', 'Basic reports'] },
    { id: 2, tier: 2, name: 'Growth', tagline: 'For growing marketing teams', monthly: 7999, limits: { activeClients: 15, staffUsers: 10, socialAccounts: 50, postsThisMonth: 200, storageGb: 25 }, features: ['Everything in Starter', 'Client approval portal', 'Ad campaign tracking', 'Custom branding'] },
    { id: 3, tier: 3, name: 'Scale', tagline: 'For large agencies', monthly: 17999, limits: { activeClients: 50, staffUsers: 30, socialAccounts: 150, postsThisMonth: 1000, storageGb: 100 }, features: ['Everything in Growth', 'White-label domain', 'Advanced analytics', 'Priority support'] }
  ];
  const ADDONS = [
    { id: 'clients', name: 'Extra client pack', detail: '5 more active clients', price: 999, key: 'activeClients', size: 5 },
    { id: 'seats', name: 'Team seat', detail: '1 more staff user', price: 399, key: 'staffUsers', size: 1 },
    { id: 'accounts', name: 'Social account pack', detail: '10 more social accounts', price: 499, key: 'socialAccounts', size: 10 },
    { id: 'storage', name: 'Storage pack', detail: '10 GB more media storage', price: 299, key: 'storageGb', size: 10 }
  ];
  const COUPONS = { WELCOME10: 10, ANNUAL15: 15 };

  const round = (n) => Math.round(n * 100) / 100;
  const addMonths = (date, n) => { const d = new Date(date), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d.toISOString(); };
  const planOf = (id) => PLANS.find((p) => p.id === Number(id));
  const priceOf = (plan, cycle) => (cycle === 'YEARLY' ? plan.monthly * 10 : plan.monthly);
  const unit = (addon, cycle) => (cycle === 'YEARLY' ? addon.price * 10 : addon.price);
  const fraction = (s) => { const a = new Date(s.periodStart), b = new Date(s.renewsAt); return Math.max(0, Math.min(1, (b - Date.now()) / (b - a))); };

  function makeInvoice(s, subtotal, description, status, start, end) {
    const tax = round((subtotal * GST) / 100);
    s.seq += 1;
    s.invoices.unshift({ id: s.seq, number: `KN-${new Date(start).getFullYear()}-${String(s.seq).padStart(4, '0')}`, description, amount: round(subtotal), tax, currency: 'INR', status, periodStart: start, periodEnd: end, issuedAt: start, dueAt: new Date(new Date(start).getTime() + 7 * DAY).toISOString() });
  }

  function seed() {
    const start = new Date(Date.now() - 12 * DAY).toISOString();
    const s = { planId: 2, cycle: 'MONTHLY', status: 'ACTIVE', periodStart: start, renewsAt: addMonths(start, 1), addons: {}, coupon: '', history: [], scheduled: null, cancelAtEnd: false, seq: 0, invoices: [],
      methods: [{ id: 1, type: 'UPI', label: 'kunashmedia@okbank', primary: true }],
      details: { legalName: 'Kunash Media Solutions', email: 'accounts@kunash.demo', address: 'Pune, Maharashtra', stateCode: '27', gstin: '' } };
    for (let i = 13; i >= 0; i--) { const from = addMonths(start, -i); makeInvoice(s, 7999, 'Growth plan (monthly)', 'PAID', from, addMonths(from, 1)); }
    return s;
  }
  const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));

  /* bill ki har line: plan, add-ons, coupon */
  function estimate(s, planId, cycle) {
    const plan = planOf(planId), lines = [{ label: `${plan.name} plan (${cycle.toLowerCase()})`, amount: priceOf(plan, cycle) }];
    ADDONS.forEach((a) => { const q = s.addons[a.id] || 0; if (q) lines.push({ label: `${a.name} × ${q}`, amount: unit(a, cycle) * q }); });
    let subtotal = lines.reduce((t, l) => t + l.amount, 0);
    if (COUPONS[s.coupon]) { const off = round((subtotal * COUPONS[s.coupon]) / 100); lines.push({ label: `Coupon ${s.coupon}`, amount: -off }); subtotal -= off; }
    const tax = round((subtotal * GST) / 100);
    return { lines, subtotal: round(subtotal), tax, total: round(subtotal + tax), intraState: s.details.stateCode === HOME_STATE };
  }

  /* prepaid: auto renew nahi; package aur validity Agency Control wale record se */
  function load() {
    let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || !s.invoices) s = seed();
    const t = KAccess.agency();
    if (t.expiresAt) Object.assign(s, { planId: t.planId, renewsAt: KAccess.endOf(t.expiresAt).toISOString(), status: KAccess.expired(t) ? 'EXPIRED' : 'ACTIVE', scheduled: null });
    s.invoices.forEach((i) => { if (i.status === 'UNPAID' && new Date(i.dueAt) < new Date()) i.status = 'OVERDUE'; });
    save(s); return s;
  }

  const view = (s) => ({ status: s.status, cycle: s.cycle, currency: 'INR', plan: planOf(s.planId), periodStart: s.periodStart, renewsAt: s.renewsAt, addons: s.addons, coupon: s.coupon, cancelAtEnd: s.cancelAtEnd,
    scheduled: s.scheduled ? { ...s.scheduled, planName: planOf(s.scheduled.planId).name } : null, methods: s.methods, details: s.details, estimate: estimate(s, s.scheduled?.planId || s.planId, s.scheduled?.cycle || s.cycle) });

  const fail = (message, fields, status = 400) => ({ status, body: { message, fields } });
  const limitOf = (s, planId, key) => planOf(planId).limits[key] + ADDONS.filter((a) => a.key === key).reduce((t, a) => t + a.size * (s.addons[a.id] || 0), 0);

  async function usage(s) {
    const res = await inner('/api/agency/usage'), u = await res.json();
    Object.keys(u).forEach((k) => (u[k].limit = limitOf(s, s.planId, k)));
    return u;
  }

  /* upgrade abhi hota hai (prorated), downgrade renewal par */
  async function quote(s, planId, cycle) {
    const next = planOf(planId), cur = planOf(s.planId);
    if (!next || !['MONTHLY', 'YEARLY'].includes(cycle)) return { error: 'Choose a valid plan.' };
    if (next.id === cur.id && cycle === s.cycle && !['CANCELLED', 'EXPIRED'].includes(s.status)) return { error: 'This is already your plan.' };
    const toMonthly = s.cycle === 'YEARLY' && cycle === 'MONTHLY';
    const ended = ['CANCELLED', 'EXPIRED'].includes(s.status), immediate = ended || (!toMonthly && (next.tier > cur.tier || (next.tier === cur.tier && cycle === 'YEARLY')));
    const u = await usage(s);
    const over = Object.keys(u).filter((k) => k !== 'postsThisMonth' && u[k].used > limitOf(s, next.id, k));
    const names = { activeClients: 'active clients', staffUsers: 'staff users', socialAccounts: 'social accounts', storageGb: 'GB storage' };
    const blocked = over.map((k) => `${u[k].used} ${names[k]} (limit ${limitOf(s, next.id, k)})`).join(', ');
    let subtotal = 0;
    if (immediate) {
      const full = estimate(s, next.id, cycle).subtotal, old = estimate(s, cur.id, s.cycle).subtotal;
      if (ended) subtotal = full;
      else if (cycle === s.cycle) subtotal = (full - old) * fraction(s);
      else subtotal = full - old * fraction(s);
    }
    subtotal = round(Math.max(0, subtotal));
    const tax = round((subtotal * GST) / 100);
    return { immediate, blocked, subtotal, tax, total: round(subtotal + tax), renewsAt: s.renewsAt, newCyclePrice: estimate(s, next.id, cycle).total };
  }

  function charge(s, subtotal, description) {
    if (!subtotal) return null;
    if (!s.methods.length) return fail('Add a payment method first.', null, 402);
    makeInvoice(s, subtotal, description, 'PAID', new Date().toISOString(), s.renewsAt);
    return null;
  }

  const EVENTS = { change: 'Plan change', keep: 'Plan continues', cancel: 'Cancellation scheduled', coupon: 'Coupon updated', addons: 'Add-on changed', 'billing-details': 'Billing details edited', 'payment-methods': 'Payment method changed', primary: 'Primary method changed', pay: 'Invoice paid' };
  function record(s, path, body) {
    const action = EVENTS[path.split('/').reverse().find((part) => EVENTS[part])];
    if (!action) return;
    const plan = body.planId ? `${planOf(body.planId).name} (${String(body.cycle).toLowerCase()})` : '';
    const invoice = path.endsWith('/pay') ? s.invoices.find((i) => i.id === Number(path.split('/')[2]))?.number : '';
    const addon = ADDONS.find((a) => a.id === body.id);
    const detail = plan || invoice || (addon ? `${addon.name} ${body.change > 0 ? 'added' : 'removed'}` : '') || body.reason || body.code || '';
    s.history = [{ at: new Date().toISOString(), who: KunashApi.user().name, action, detail }, ...(s.history || [])].slice(0, 500);
  }
  const paged = (list, q) => {
    const size = Number(q.get('size')) || 10, page = Number(q.get('page')) || 0;
    return { content: list.slice(page * size, page * size + size), page, size, totalElements: list.length, totalPages: Math.ceil(list.length / size) };
  };

  function invoicesPage(s, q) {
    const term = (q.get('q') || '').toLowerCase(), status = q.get('status'), [key, dir] = (q.get('sort') || 'issuedAt,desc').split(',');
    const year = q.get('year');
    const list = s.invoices.filter((i) => (!status || i.status === status) && (!year || i.issuedAt.startsWith(year)) && (!term || `${i.number} ${i.description}`.toLowerCase().includes(term)))
      .sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (dir === 'asc' ? 1 : -1));
    return paged(list, q);
  }

  /* chhoti si asli PDF (sirf ASCII text) */
  function pdf(s, inv) {
    const d = s.details, day = (x) => new Date(x).toLocaleDateString('en-IN'), half = (inv.tax / 2).toFixed(2);
    const tax = d.stateCode === HOME_STATE ? [`CGST 9%: INR ${half}`, `SGST 9%: INR ${half}`] : [`IGST 18%: INR ${inv.tax.toFixed(2)}`];
    const text = [`TAX INVOICE ${inv.number}  (demo)`, '', `Billed to: ${d.legalName}`, d.address, d.gstin ? `GSTIN: ${d.gstin}` : '', '', inv.description, `Period: ${day(inv.periodStart)} to ${day(inv.periodEnd)}`, '', `Amount: INR ${inv.amount.toFixed(2)}`, ...tax, `Total: INR ${(inv.amount + inv.tax).toFixed(2)}`, `Status: ${inv.status}`];
    const clean = (t) => String(t).replace(/[^\x20-\x7E]/g, ' ').replace(/[\\()]/g, '\\$&');
    const stream = `BT /F1 12 Tf 60 780 Td 20 TL ${text.map((t) => `(${clean(t)}) Tj T*`).join(' ')} ET`;
    const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
    let out = '%PDF-1.4\n'; const offsets = [];
    objects.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Response(out, { headers: { 'Content-Type': 'application/pdf' } });
  }

  async function handle(path, method, q, body) {
    const s = load(); let m;
    const done = (extra) => { record(s, path, body); save(s); return { body: extra || view(s) }; };
    if (path === 'agency/billing-history') return { body: paged(s.history || [], q) };
    if (path === 'plans') return { body: PLANS };
    if (path === 'agency/addons') return { body: ADDONS };
    if (path === 'agency/usage') return { body: await usage(s) };
    if (path === 'agency/subscription' && method === 'GET') return { body: view(s) };
    if (path === 'agency/subscription/preview') { const x = await quote(s, body.planId, body.cycle); return x.error ? fail(x.error) : { body: x }; }
    if (path === 'agency/subscription/change') {
      const x = await quote(s, body.planId, body.cycle);
      if (x.error) return fail(x.error);
      if (x.blocked) return fail('Reduce usage first: ' + x.blocked);
      if (!x.immediate) { s.scheduled = { planId: Number(body.planId), cycle: body.cycle }; s.cancelAtEnd = false; return done(); }
      const restart = body.cycle !== s.cycle || s.status === 'CANCELLED', now = new Date().toISOString();
      const before = { periodStart: s.periodStart, renewsAt: s.renewsAt };
      if (restart) { s.periodStart = now; s.renewsAt = addMonths(now, body.cycle === 'YEARLY' ? 12 : 1); }
      const err = charge(s, x.subtotal, `Upgrade to ${planOf(body.planId).name} (${body.cycle.toLowerCase()})`);
      if (err) { Object.assign(s, before); return err; }
      Object.assign(s, { planId: Number(body.planId), cycle: body.cycle, status: 'ACTIVE', scheduled: null, cancelAtEnd: false });
      KAccess.update(KAccess.tid, { modules: null });
      if (restart || KAccess.expired()) KAccess.renew(KAccess.tid, body.cycle === 'YEARLY' ? 365 : 30, Number(body.planId)); else KAccess.update(KAccess.tid, { planId: Number(body.planId) });
      return done();
    }
    if (path === 'agency/subscription/renew') {
      const days = s.cycle === 'YEARLY' ? 365 : 30, err = charge(s, estimate(s, s.planId, s.cycle).subtotal, `${planOf(s.planId).name} recharge (${days} days)`);
      if (err) return err;
      KAccess.renew(KAccess.tid, days); save(s); return { body: { ok: true } };
    }
    if (path === 'agency/subscription/keep') { s.scheduled = null; s.cancelAtEnd = false; return done(); }
    if (path === 'agency/subscription/cancel') { if (!body.reason) return fail('Choose a reason.', { reason: 'Choose a reason.' }); s.cancelAtEnd = true; s.scheduled = null; s.cancelReason = body.reason; return done(); }
    if (path === 'agency/subscription/coupon') {
      const code = String(body.code || '').trim().toUpperCase();
      if (code && !COUPONS[code]) return fail('This coupon is not valid.', { code: 'This coupon is not valid.' });
      s.coupon = code; return done();
    }
    if (path === 'agency/subscription/addons') {
      const addon = ADDONS.find((a) => a.id === body.id), old = s.addons[body.id] || 0, qty = old + Number(body.change);
      if (!addon || qty < 0 || qty > 20) return fail('This quantity is not allowed.');
      if (s.status === 'CANCELLED') return fail('Choose a plan first.');
      const u = await usage(s);
      if (qty < old && u[addon.key].used > limitOf(s, s.planId, addon.key) - addon.size) return fail('You are using this capacity. Reduce usage first.');
      s.addons[addon.id] = qty;
      if (qty > old) { const err = charge(s, round(unit(addon, s.cycle) * (qty - old) * fraction(s)), `${addon.name} (prorated)`); if (err) return err; }
      return done();
    }
    if (path === 'agency/billing-details' && method === 'PUT') {
      const gstin = String(body.gstin || '').trim().toUpperCase();
      if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return fail('Enter a valid GSTIN.', { gstin: 'Enter a valid 15 character GSTIN.' });
      if (gstin && gstin.slice(0, 2) !== body.stateCode) return fail('GSTIN does not match the state.', { gstin: 'First 2 digits must match the selected state.' });
      s.details = { ...body, gstin }; return done();
    }
    if (path === 'agency/payment-methods' && method === 'POST') {
      const id = Math.max(0, ...s.methods.map((x) => x.id)) + 1;
      const label = body.type === 'UPI' ? body.upi : `Card ending in ${body.last4}`;
      s.methods.forEach((x) => (x.primary = false));
      s.methods.push({ id, type: body.type, label, primary: true }); return done();
    }
    if ((m = path.match(/^agency\/payment-methods\/(\d+)\/primary$/))) { s.methods.forEach((x) => (x.primary = x.id === Number(m[1]))); return done(); }
    if ((m = path.match(/^agency\/payment-methods\/(\d+)$/)) && method === 'DELETE') {
      const x = s.methods.find((y) => y.id === Number(m[1]));
      if (x?.primary && s.status !== 'CANCELLED' && !s.cancelAtEnd) return fail('Make another method primary first.');
      s.methods = s.methods.filter((y) => y.id !== Number(m[1])); return done();
    }
    if (path === 'agency/platform-invoices') return { body: invoicesPage(s, q) };
    if ((m = path.match(/^agency\/platform-invoices\/(\d+)\/(pay|pdf)$/))) {
      const inv = s.invoices.find((i) => i.id === Number(m[1]));
      if (!inv) return fail('Invoice not found.', null, 404);
      if (m[2] === 'pdf') return pdf(s, inv);
      if (!s.methods.length) return fail('Add a payment method first.', null, 402);
      inv.status = 'PAID'; return done({ paid: true });
    }
    if (path === 'agency/export') return { body: { data: { subscription: view(s), invoices: s.invoices } } };
    return null;
  }

  window.fetch = async (input, opt = {}) => {
    const url = new URL(input, location.href), i = url.pathname.indexOf('/api/');
    if (i < 0) return inner(input, opt);
    let body = {}; try { body = JSON.parse(opt.body); } catch (e) {}
    const r = await handle(url.pathname.slice(i + 5), opt.method || 'GET', url.searchParams, body);
    if (!r) return inner(input, opt);
    if (r instanceof Response) return r;
    return new Response(JSON.stringify(r.body), { status: r.status || 200, headers: { 'Content-Type': 'application/json' } });
  };
})();