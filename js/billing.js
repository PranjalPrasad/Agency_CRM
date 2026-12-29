/* js/billing.js : Billing & Plan
   GET  /api/agency/subscription, /api/agency/usage, /api/agency/addons, /api/plans, /api/agency/platform-invoices
   POST /api/agency/subscription/{preview,change,keep,cancel,coupon,addons}, /api/agency/payment-methods
   PUT  /api/agency/billing-details */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  if (!window.DEMO) { liveBilling(); return; }
/* real backend: plans, preview, Razorpay checkout aur invoices */
  async function liveBilling() {
    const api = KunashApi, page = document.getElementById('page'), esc = KUI.esc;
    const inr = (v) => '₹' + Number(v).toLocaleString('en-IN'), day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
    try {
      const [sub, plans] = await Promise.all([api.get('/api/agency/subscription'), api.get('/api/platform/plans')]);
      // expired plan par invoices band ho sakte hain, tab bhi payment chalna chahiye
      const inv = await api.get('/api/agency/platform-invoices').catch(() => null);
      page.innerHTML = `<div class="card"><h2 class="card-title">Your plan</h2><p>${sub.expired ? '<b>Expired.</b> Recharge to continue from where you stopped.' : `Valid till <b>${day(sub.lastDay)}</b> (${Number(sub.daysLeft) || 0} days left)`}</p></div>
        <div class="card"><h2 class="card-title">Recharge or change plan</h2>${plans.map((p) => `<p><b>${esc(p.name)}</b> ${['MONTHLY', 'YEARLY'].map((c) => `<button type="button" class="btn" data-id="${Number(p.id)}" data-c="${c}">${c === 'YEARLY' ? 'Yearly' : 'Monthly'}</button> `).join('')}</p>`).join('') || '<p>No plans are available.</p>'}</div>
        <div class="card"><h2 class="card-title">Payments</h2>${inv?.content?.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Description</th><th>Amount</th></tr></thead><tbody>${inv.content.map((i) => `<tr><td>${day(i.issuedAt)}</td><td>${esc(i.description)}</td><td>${inr(i.total)}</td></tr>`).join('')}</tbody></table>` : '<p>No payments to show.</p>'}</div>`;
      let busy = false;
      page.onclick = async (e) => {
        const b = e.target.closest('[data-id]'); if (!b || busy) return;
        busy = true;
        const choice = { planId: Number(b.dataset.id), cycle: b.dataset.c };
        try {
          const q = await api.post('/api/agency/subscription/preview', choice);
          if (!(await KModal.confirm({ title: 'Pay and recharge?', message: `${inr(q.total)} (tax ${inr(q.tax)}). New validity: ${day(q.validTill)}.`, confirmLabel: 'Pay now' }))) return;
          const o = await api.post('/api/agency/subscription/checkout', choice);
          if (!window.Razorpay) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Payment window could not load')); document.head.append(s); });
          new Razorpay({ key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'Plan recharge',
            handler: async (r) => { try { await api.post('/api/agency/subscription/verify', r); location.replace('billing.html'); } catch (x) { api.showError(x); } } }).open();
        } catch (x) { api.showError(x); } finally { busy = false; }
      };
    } catch (x) { api.showError(x); }
  }
  const esc = KUI.esc, $ = (id) => document.getElementById(id);
  const money = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
  const date = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const TABS = [['overview', 'Overview'], ['plans', 'Plans and add-ons'], ['invoices', 'Invoices'], ['payment', 'Payment and GST']];
  const METERS = [['activeClients', 'Active clients'], ['staffUsers', 'Staff users'], ['socialAccounts', 'Social accounts'], ['postsThisMonth', 'Posts this month'], ['storageGb', 'Storage (GB)']];
  const STATES = [['27', 'Maharashtra'], ['24', 'Gujarat'], ['29', 'Karnataka'], ['07', 'Delhi'], ['33', 'Tamil Nadu'], ['36', 'Telangana'], ['09', 'Uttar Pradesh'], ['19', 'West Bengal'], ['08', 'Rajasthan'], ['23', 'Madhya Pradesh'], ['30', 'Goa'], ['32', 'Kerala']];
  const STATUS = { PAID: 'ok', UNPAID: 'warn', OVERDUE: 'err' };
  const svg = (d) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = { view: svg('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'), download: svg('M12 3v12M7 10l5 5 5-5M5 21h14'), pay: svg('M3 6h18v12H3zM3 10h18M7 15h3'), del: svg('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6'), star: svg('M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z') };
  const iconButton = (attrs, label, icon) => `<button type="button" ${attrs} title="${label}" aria-label="${label}">${ICON[icon]}</button>`;
  const table = (head, body) => `<div class="tw"><table class="tbl"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  let sub, usage, plans, addons, due = [], invoices = [];
  /* invoice table ki state: clients module jaisi */
  const st = { page: 1, size: KPager.savedSize('billing', 10), sort: 'issuedAt,desc', q: '', status: '', year: '' }, picked = new Set();
  let rows = [], seq = 0;
  let tab = TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  let cycle = 'MONTHLY';

  /* purani (ya cached) billing.html ho to zaroori dabbe aur CSS yahin bana do */
  if (!$('view') || !$('kpis')) {
    $('page').className = 'dash';
    $('page').innerHTML = '<div id="alerts" class="bl-alerts" aria-live="polite"></div><section id="kpis" class="kpis" aria-label="Billing summary"></section><nav class="bl-tabs" id="tabs" role="tablist" aria-label="Billing sections"></nav><div id="view" class="bl-view"></div>';
    ['css/dashboard.css', 'css/clients.css?v=7', 'css/billing.css?v=3'].forEach((href) => document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href })));
  }

  const toast = (message) => KModal.toast({ type: 'success', message });
  /* koi bhi action: call karo, message dikhao, page refresh karo */
  async function act(call, message) {
    try { await call(); toast(message); await load(true); } catch (e) { KunashApi.showError(e); }
  }
  const lines = (list) => `<div class="bl-lines">${list.map((l) => `<div class="bl-line"><span>${esc(l.label)}</span><b>${money(l.amount)}</b></div>`).join('')}</div>`;
  const card = (title, body, side = '') => `<section class="card"><div class="dh wrap"><h2 class="card-title">${title}</h2>${side}</div>${body}</section>`;
  const primary = () => sub.methods.find((m) => m.primary);

  function alerts() {
    const out = [], add = (kind, text, button = '') => out.push(`<div class="bl-alert ${kind}" role="status">${KIcon(kind === 'info' ? 'info' : 'alert')}<span>${text}</span>${button}</div>`);
    if (sub.status === 'EXPIRED') add('err', `Plan expired on <b>${date(sub.renewsAt)}</b>. All work is paused.`, '<button class="btn primary sm" data-renew>Recharge now</button>');
    else add('info', `Valid till <b>${date(sub.renewsAt)}</b>, 12 midnight.`, '<button class="btn sm" data-renew>Recharge early</button>');
    if (sub.status === 'CANCELLED') add('err', 'Your subscription has ended. Choose a plan to continue.', '<button class="btn primary sm" data-go="plans">Choose a plan</button>');
    if (due.length) add('err', `${due.length} invoice(s) are waiting for payment.`, '<button class="btn primary sm" data-go="invoices">Pay now</button>');
    if (sub.cancelAtEnd && sub.status !== 'CANCELLED') add('warn', `Your subscription ends on <b>${date(sub.renewsAt)}</b>.`, '<button class="btn sm" data-keep>Resume subscription</button>');
    if (sub.scheduled) add('info', `You move to <b>${esc(sub.scheduled.planName)}</b> (${sub.scheduled.cycle.toLowerCase()}) on <b>${date(sub.renewsAt)}</b>.`, '<button class="btn sm" data-keep>Cancel this change</button>');
    const full = METERS.filter(([k]) => usage[k] && usage[k].used >= usage[k].limit).map((m) => m[1].toLowerCase());
    if (full.length) add('warn', `You have reached the limit for ${full.join(', ')}.`, '<button class="btn sm" data-go="plans">Get more</button>');
    $('alerts').innerHTML = out.join('');
  }

  function overview() {
    const e = sub.estimate, method = primary(), ended = sub.status === 'CANCELLED';
    const state = ended ? ['Ended', 'err'] : sub.cancelAtEnd ? ['Ending', 'warn'] : ['Active', 'ok'];
    const gst = e.intraState ? `<div class="bl-line"><span>CGST 9%</span><b>${money(e.tax / 2)}</b></div><div class="bl-line"><span>SGST 9%</span><b>${money(e.tax / 2)}</b></div>` : `<div class="bl-line"><span>IGST 18%</span><b>${money(e.tax)}</b></div>`;
    const facts = [['Plan', `${esc(sub.plan.name)} ${KUI.chip(state[0], state[1])}`], ['Billing cycle', sub.cycle === 'YEARLY' ? 'Yearly' : 'Monthly'], [ended || sub.cancelAtEnd ? 'Access until' : 'Renews on', date(sub.renewsAt)],
      ['Paying with', method ? esc(method.label) : '<a href="#payment" data-go="payment">Add a method</a>']];
    const acts = `<div class="acts"><button class="btn" data-history>History</button><button class="btn" data-export>Export</button>${!ended && !sub.cancelAtEnd ? '<button class="btn" data-cancel>Cancel subscription</button>' : ''}<button class="btn primary" data-go="plans">Change plan</button></div>`;
    return `${card('Subscription', `<div class="kv2 bl-facts">${facts.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>`, acts)}
      <section class="bl-meters" aria-label="Plan usage">${METERS.map(([k, label]) => { const u = usage[k], p = u.limit ? (u.used / u.limit) * 100 : 0;
        return `<div class="card bl-meter ${p >= 100 ? 'full' : p >= 80 ? 'warn' : ''}"><small>${label}</small><b>${esc(u.used)} <em>/ ${esc(u.limit)}</em></b><div class="track"><i style="width:${Math.min(100, p)}%"></i></div><small>${Math.round(p)}% used</small></div>`; }).join('')}</section>
      <div class="duo wide">
        ${card('Next invoice estimate', `${lines(e.lines)}<div class="bl-lines">${gst}<div class="bl-line total"><span>Total</span><span>${money(e.total)}</span></div></div>`)}
        ${card('Coupon', `${sub.coupon ? `<p><span class="chip chip-ok">${esc(sub.coupon)} applied</span></p><button class="btn sm" data-uncoupon style="margin-top:12px">Remove coupon</button>` : '<p class="muted">Have a discount code? Apply it to your next invoice.</p><button class="btn sm" data-coupon style="margin-top:12px">Apply coupon</button>'}`)}
      </div>`;
  }

  function plansView() {
    const yearly = cycle === 'YEARLY';
    const items = [['activeClients', 'active clients'], ['staffUsers', 'staff users'], ['socialAccounts', 'social accounts'], ['postsThisMonth', 'posts a month'], ['storageGb', 'GB storage']];
    return `<div class="bl-cycle"><div class="bl-tabs" role="group" aria-label="Billing cycle"><button data-cycle="MONTHLY" aria-selected="${!yearly}">Monthly</button><button data-cycle="YEARLY" aria-selected="${yearly}">Yearly</button></div><span class="chip chip-ok">Yearly gives 2 months free</span></div>
      <div class="bl-plans">${plans.map((p) => {
        const same = p.id === sub.plan.id && cycle === sub.cycle && sub.status !== 'CANCELLED';
        const label = same ? 'Current plan' : p.tier > sub.plan.tier ? 'Upgrade' : p.tier < sub.plan.tier ? 'Downgrade' : sub.status === 'CANCELLED' ? 'Restart' : 'Switch to ' + cycle.toLowerCase();
        return `<section class="card bl-plan ${p.id === sub.plan.id ? 'cur' : ''}">
          <div class="row between"><h2 class="card-title">${esc(p.name)}</h2>${p.id === sub.plan.id ? '<span class="chip chip-brand">Your plan</span>' : ''}</div>
          <p class="muted">${esc(p.tagline)}</p>
          <div class="bl-price">${money(yearly ? p.monthly * 10 : p.monthly)} <small>/ ${yearly ? 'year' : 'month'} + GST</small></div>
          <ul>${items.map(([k, l]) => `<li>${KIcon('approve', 16)}<span><b>${p.limits[k]}</b> ${l}</span></li>`).join('')}${p.features.map((f) => `<li>${KIcon('approve', 16)}<span>${esc(f)}</span></li>`).join('')}</ul>
          <button class="btn ${p.tier > sub.plan.tier ? 'primary' : ''}" data-plan="${p.id}" ${same ? 'disabled' : ''}>${label}</button>
        </section>`; }).join('')}</div>
      ${card('Add-ons', table('<th>Add-on</th><th>What you get</th><th class="num">Price</th><th>Quantity</th>', addons.map((a) => { const q = sub.addons[a.id] || 0;
        return `<tr><td><b>${esc(a.name)}</b></td><td>${esc(a.detail)}</td><td class="num">${money(sub.cycle === 'YEARLY' ? a.price * 10 : a.price)} / ${sub.cycle === 'YEARLY' ? 'year' : 'month'}</td>
          <td><div class="bl-step ib"><button type="button" data-addon="${a.id}" data-change="-1" aria-label="Remove one ${esc(a.name)}" ${q ? '' : 'disabled'}>−</button><b>${q}</b><button type="button" data-addon="${a.id}" data-change="1" aria-label="Add one ${esc(a.name)}" ${sub.status === 'CANCELLED' ? 'disabled' : ''}>+</button></div></td></tr>`; }).join('')))}`;
  }

  /* ---------- invoices: search, filter, sort, select, pagination ---------- */
  function invoicesView() {
    const years = [...new Set(invoices.map((i) => i.issuedAt.slice(0, 4)))].sort().reverse();
    const select = (key, all, options) => `<select class="select" data-filter="${key}" aria-label="${all}"><option value="">${all}</option>${options.map(([v, l]) => `<option value="${v}" ${st[key] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    return card('All invoices', `<div class="bar"><input class="input" id="q" type="search" placeholder="Search invoices" aria-label="Search invoices" value="${esc(st.q)}">
        ${select('status', 'All statuses', [['PAID', 'Paid'], ['UNPAID', 'Unpaid'], ['OVERDUE', 'Overdue']])}${select('year', 'All years', years.map((y) => [y, y]))}
        <button class="btn" data-clear>Clear</button></div>
      <div class="sel hidden" id="sel"><b id="selN"></b><button class="btn sm primary" data-bulk="pay">Pay selected</button><button class="btn sm" data-bulk="pdf">Download PDFs</button></div>
      <div id="tw"></div><div id="pager"></div>`,
      '<div class="acts"><button class="btn" data-history>History</button><button class="btn primary" data-csv>Export CSV</button></div>');
  }

  const COLS = [['number', 'Invoice'], ['issuedAt', 'Date'], ['dueAt', 'Due date'], ['amount', 'Amount'], ['tax', 'GST'], ['total', 'Total'], ['status', 'Status']];
  const NUMERIC = ['amount', 'tax', 'total'], unpaid = (r) => r.status === 'UNPAID' || r.status === 'OVERDUE';
  const query = () => ({ status: st.status, year: st.year, q: st.q, sort: st.sort });

  async function drawTable() {
    const mine = ++seq; let r;
    try { r = await KunashApi.getPage('/api/agency/platform-invoices', { page: st.page, size: st.size, ...query() }); }
    catch (e) { if ($('tw')) $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p></div>`; return; }
    if (mine !== seq || !$('tw')) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return drawTable(); }
    rows = r.content;
    const head = `<th><input type="checkbox" id="all" aria-label="Select all on this page" ${rows.length && rows.every((x) => picked.has(x.id)) ? 'checked' : ''}></th>`
      + COLS.map(([k, l]) => `<th class="${NUMERIC.includes(k) ? 'num' : ''}">${k === 'total' || k === 'tax' ? l : `<button type="button" data-sort="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button>`}</th>`).join('') + '<th>Actions</th>';
    const body = rows.map((x) => `<tr data-id="${x.id}"><td><input type="checkbox" class="pick" aria-label="Select ${esc(x.number)}" ${picked.has(x.id) ? 'checked' : ''}></td>
      <td><b>${esc(x.number)}</b><small>${esc(x.description || '')}</small></td><td>${date(x.issuedAt)}</td><td>${date(x.dueAt)}</td>
      <td class="num">${money(x.amount)}</td><td class="num">${money(x.tax || 0)}</td><td class="num"><b>${money(x.amount + (x.tax || 0))}</b></td>
      <td>${KUI.chip(x.status.toLowerCase(), STATUS[x.status] || 'draft')}</td>
      <td><div class="ib">${iconButton('data-row="view"', 'View', 'view')}${iconButton('data-row="pdf"', 'Download PDF', 'download')}${unpaid(x) ? iconButton('data-row="pay"', 'Pay now', 'pay') : ''}</div></td></tr>`).join('');
    $('tw').innerHTML = rows.length ? table(head, body) : '<div class="k-state"><h3>No invoices found</h3><p>Change the search or filters.</p></div>';
    KPager.render($('pager'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; try { localStorage.setItem('kunash.pagesize.billing', p.size); } catch (e) {} drawTable(); });
    selection();
  }
  function selection() {
    if (!$('sel')) return;
    $('sel').classList.toggle('hidden', !picked.size);
    $('selN').textContent = `${picked.size} selected`;
  }

  async function download(r) {
    try { await KunashApi.download(`/api/agency/platform-invoices/${r.id}/pdf`, {}, `${r.number}.pdf`); } catch (e) { KunashApi.showError(e); }
  }
  async function pay(list) {
    const open = list.filter(unpaid);
    if (!open.length) return KModal.toast({ type: 'info', message: 'Selected invoices are already paid.' });
    const total = open.reduce((t, r) => t + r.amount + r.tax, 0), method = primary();
    if (!(await KModal.confirm({ title: `Pay ${open.length} invoice${open.length > 1 ? 's' : ''}?`, message: `${money(total)} will be paid with ${method ? method.label : 'your payment method'}.`, confirmLabel: 'Pay now' }))) return;
    act(async () => {
      for (const r of open) {
        const x = await KunashApi.post(`/api/agency/platform-invoices/${r.id}/pay`);
        if (x && x.paymentUrl) { location.href = x.paymentUrl; return; }
      }
      picked.clear();
    }, 'Payment successful');
  }
  function viewInvoice(r) {
    const facts = [['Status', KUI.chip(r.status.toLowerCase(), STATUS[r.status] || 'draft')], ['Invoice date', date(r.issuedAt)], ['Due date', date(r.dueAt)], ['Period', `${date(r.periodStart)} to ${date(r.periodEnd)}`], ['Amount', money(r.amount)], ['GST', money(r.tax)], ['Total', money(r.amount + r.tax)], ['Billed to', esc(sub.details.legalName)]];
    const footer = [{ label: 'Close', kind: 'secondary' }, { label: 'Download PDF', kind: unpaid(r) ? 'secondary' : 'primary', onClick: () => download(r) }];
    if (unpaid(r)) footer.push({ label: 'Pay now', kind: 'primary', onClick: (m) => { m.close(true); pay([r]); } });
    KModal.open({ title: r.number, subtitle: r.description, icon: 'receipt', body: `<div class="kv2">${facts.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>`, footer });
  }
  const everyInvoice = async (extra) => (await KunashApi.getPage('/api/agency/platform-invoices', { page: 1, size: 100000, ...extra })).content;
  async function exportCsv() {
    try {
      const list = picked.size ? (await everyInvoice({})).filter((r) => picked.has(r.id)) : await everyInvoice(query());
      const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const data = [['Invoice', 'Description', 'Date', 'Due date', 'Amount', 'GST', 'Total', 'Status'], ...list.map((r) => [r.number, r.description, date(r.issuedAt), date(r.dueAt), r.amount, r.tax, +(r.amount + r.tax).toFixed(2), r.status])];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
      a.download = 'invoices.csv'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  async function timeline(box, page = 1, size = 10) {
    try {
      const r = await KunashApi.getPage('/api/agency/billing-history', { page, size });
      box.innerHTML = r.content.length ? `<ol class="tline">${r.content.map((x) => `<li><b>${esc(x.action)}</b><p>${esc(x.detail)}</p><small>${esc(x.who)}, ${esc(KUI.dateTime(x.at))}</small></li>`).join('')}</ol><div></div>` : '<p class="muted">No history yet. Changes from now on will appear here.</p>';
      if (r.content.length) KPager.render(box.lastElementChild, { ...r, number: r.page }, (p) => timeline(box, p.size !== size ? 1 : p.page, p.size));
    } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  function history_() {
    const box = document.createElement('div');
    KModal.open({ title: 'Billing history', subtitle: 'Latest changes first', icon: 'clipboard', size: 'lg', body: box });
    timeline(box);
  }

  function paymentView() {
    const d = sub.details, state = STATES.find((s) => s[0] === d.stateCode);
    const methods = sub.methods.length ? table('<th>Method</th><th>Type</th><th>Status</th><th>Actions</th>', sub.methods.map((m) => `<tr><td><b>${esc(m.label)}</b></td><td>${m.type === 'UPI' ? 'UPI' : 'Card'}</td>
      <td>${m.primary ? KUI.chip('Primary', 'ok') : KUI.chip('Backup', 'draft')}</td><td><div class="ib">${m.primary ? '' : iconButton(`data-primary="${m.id}"`, 'Make primary', 'star')}${iconButton(`data-remove="${m.id}"`, 'Remove', 'del')}</div></td></tr>`).join('')) : '<p class="muted">No payment method added.</p>';
    const rows = [['Legal name', d.legalName], ['Invoice email', d.email], ['Address', d.address], ['State', state?.[1]], ['GSTIN', d.gstin || 'Not added']];
    return `<div class="duo">
      ${card('Payment methods', methods, '<div class="acts"><button class="btn primary" data-method>Add method</button></div>')}
      ${card('Billing and GST details', `<div class="kv2">${rows.map(([l, v]) => `<div><small>${l}</small><b>${esc(v || '-')}</b></div>`).join('')}</div>`, '<div class="acts"><button class="btn" data-details>Edit</button></div>')}
    </div>`;
  }

  function kpis() {
    const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString(), sum = (list) => list.reduce((t, r) => t + r.amount + r.tax, 0);
    const ending = sub.status === 'CANCELLED' || sub.cancelAtEnd;
    const items = [['Current plan', sub.plan.name, 'layers'], [ending ? 'Next payment' : 'Next payment on ' + date(sub.renewsAt), ending ? 'None' : money(sub.estimate.total), 'calendar'], ['Paid in last 12 months', money(sum(invoices.filter((r) => r.status === 'PAID' && r.issuedAt >= yearAgo))), 'approve'], ['Amount due', money(sum(due)), 'alert'], ['Total invoices', invoices.length, 'receipt']];
    $('kpis').innerHTML = items.map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${esc(l)}</small><br><b>${esc(v)}</b></div></div>`).join('');
  }

  function render() {
    alerts(); kpis();
    $('tabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-go="${k}">${l}</button>`).join('');
    $('view').innerHTML = { overview, plans: plansView, invoices: invoicesView, payment: paymentView }[tab]();
    if (tab === 'invoices') drawTable();
  }

  async function changePlan(plan) {
    let q;
    try { q = await KunashApi.post('/api/agency/subscription/preview', { planId: plan.id, cycle }); } catch (e) { return KunashApi.showError(e); }
    const body = q.blocked
      ? `<p class="bl-blocked">Reduce usage before you move to ${esc(plan.name)}: ${esc(q.blocked)}</p>`
      : q.immediate
        ? `<p class="muted" style="margin-bottom:10px">Your new plan starts now.</p>${lines([{ label: 'Prorated amount', amount: q.subtotal }, { label: 'GST 18%', amount: q.tax }])}<div class="bl-line total"><span>Pay today</span><span>${money(q.total)}</span></div>`
        : `<p>Your current plan stays until <b>${date(q.renewsAt)}</b>. After that you pay <b>${money(q.newCyclePrice)}</b> per ${cycle === 'YEARLY' ? 'year' : 'month'}, including GST. Nothing is charged today.</p>`;
    const footer = [{ label: q.blocked ? 'Close' : 'Cancel', kind: 'secondary' }];
    if (!q.blocked) footer.push({ label: q.immediate ? 'Confirm and pay' : 'Schedule change', kind: 'primary', onClick: async (m) => {
      try { await KunashApi.post('/api/agency/subscription/change', { planId: plan.id, cycle }); m.close(true); toast(q.immediate ? 'Plan changed' : 'Change scheduled'); await load(true); } catch (e) { KunashApi.showError(e); }
    } });
    KModal.open({ title: `${plan.name} plan`, icon: 'layers', size: 'sm', body, footer });
  }

  async function changeAddon(id, change) {
    const a = addons.find((x) => x.id === id);
    const ok = await KModal.confirm({ title: change > 0 ? `Add ${a.name}?` : `Remove ${a.name}?`, message: change > 0 ? 'The prorated amount plus GST is charged now.' : 'The limit reduces now. No refund is given for this period.', confirmLabel: change > 0 ? 'Add' : 'Remove' });
    if (ok) act(() => KunashApi.post('/api/agency/subscription/addons', { id, change }), 'Add-ons updated');
  }

  const form = (o, url, message, method = 'post') => KModal.form({ ...o, onSubmit: async (v) => { await KunashApi[method](url, v); toast(message); await load(true); } });
  const coupon = () => form({ title: 'Apply coupon', icon: 'receipt', submitLabel: 'Apply', fields: [{ name: 'code', label: 'Coupon code', required: true, placeholder: 'WELCOME10' }] }, '/api/agency/subscription/coupon', 'Coupon applied');
  const cancel = () => form({ title: 'Cancel subscription', subtitle: `You keep access until ${date(sub.renewsAt)}`, icon: 'alert', submitLabel: 'Cancel subscription', fields: [
    { name: 'reason', label: 'Why are you leaving?', type: 'select', required: true, options: ['Too expensive', 'Missing a feature', 'Moving to another tool', 'Closing the agency', 'Other'] },
    { name: 'comment', label: 'Anything we should know?', type: 'textarea' }] }, '/api/agency/subscription/cancel', 'Cancellation scheduled');
  const addMethod = () => form({ title: 'Add payment method', subtitle: 'It becomes your primary method', icon: 'card', submitLabel: 'Add method', fields: [
    { name: 'type', label: 'Type', type: 'select', required: true, value: 'UPI', options: [{ value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' }] },
    { name: 'upi', label: 'UPI ID', required: true, placeholder: 'name@bank', show: (v) => v.type === 'UPI', validate: (v) => (/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(v) ? '' : 'Enter a valid UPI ID.') },
    { name: 'last4', label: 'Card: last 4 digits only', required: true, show: (v) => v.type === 'CARD', help: 'The full card number is entered only on the payment gateway page.', validate: (v) => (/^\d{4}$/.test(v) ? '' : 'Enter exactly 4 digits.') }] }, '/api/agency/payment-methods', 'Payment method added');
  const editDetails = () => form({ title: 'Billing and GST details', icon: 'building', submitLabel: 'Save details', fields: [
    { name: 'legalName', label: 'Legal name', required: true, value: sub.details.legalName },
    { name: 'email', label: 'Invoice email', type: 'email', required: true, value: sub.details.email },
    { name: 'address', label: 'Address', type: 'textarea', required: true, value: sub.details.address },
    { name: 'stateCode', label: 'State', type: 'select', required: true, value: sub.details.stateCode, options: STATES.map(([value, label]) => ({ value, label })) },
    { name: 'gstin', label: 'GSTIN (optional)', value: sub.details.gstin }] }, '/api/agency/billing-details', 'Billing details saved', 'put');

  async function exportData() {
    try {
      const r = await KunashApi.post('/api/agency/export');
      if (!r || !r.data) return toast('Export started. We will email you a download link.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' }));
      a.download = 'billing-data.json'; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { KunashApi.showError(e); }
  }

  $('page').addEventListener('click', (e) => {
    const t = e.target.closest('[data-renew],[data-go],[data-cycle],[data-plan],[data-addon],[data-keep],[data-coupon],[data-uncoupon],[data-cancel],[data-method],[data-primary],[data-remove],[data-details],[data-export],[data-history],[data-csv],[data-clear],[data-sort],[data-bulk],[data-row]');
    if (!t || !sub) return;
    const d = t.dataset;
    if ('renew' in d) KModal.confirm({ title: 'Recharge plan?', message: `${money(sub.estimate.total)} will be charged.`, confirmLabel: 'Pay and recharge' }).then(async (ok) => { if (!ok) return; try { await KunashApi.post('/api/agency/subscription/renew'); location.reload(); } catch (e) { KunashApi.showError(e); } });
    else if (d.go) { e.preventDefault(); tab = d.go; history.replaceState(null, '', '#' + tab); render(); }
    else if (d.cycle) { cycle = d.cycle; render(); }
    else if (d.plan) changePlan(plans.find((p) => String(p.id) === d.plan));
    else if (d.addon) changeAddon(d.addon, Number(d.change));
    else if ('keep' in d) act(() => KunashApi.post('/api/agency/subscription/keep'), 'Your plan continues');
    else if ('coupon' in d) coupon();
    else if ('uncoupon' in d) act(() => KunashApi.post('/api/agency/subscription/coupon', { code: '' }), 'Coupon removed');
    else if ('cancel' in d) cancel();
    else if ('method' in d) addMethod();
    else if ('details' in d) editDetails();
    else if ('export' in d) exportData();
    else if ('history' in d) history_();
    else if ('csv' in d) exportCsv();
    else if ('clear' in d) { Object.assign(st, { q: '', status: '', year: '', page: 1 }); picked.clear(); render(); }
    else if (d.sort) { st.sort = `${d.sort},${st.sort === d.sort + ',asc' ? 'desc' : 'asc'}`; drawTable(); }
    else if (d.bulk) everyInvoice({}).then((all) => { const list = all.filter((r) => picked.has(r.id)); if (d.bulk === 'pay') pay(list); else list.forEach(download); });
    else if (d.row) { const r = rows.find((x) => x.id === Number(t.closest('tr').dataset.id)); if (d.row === 'view') viewInvoice(r); else if (d.row === 'pdf') download(r); else pay([r]); }
    else if (d.primary) act(() => KunashApi.post(`/api/agency/payment-methods/${d.primary}/primary`), 'Primary method changed');
    else if (d.remove) KModal.confirm({ title: 'Remove payment method?', tone: 'danger', confirmLabel: 'Remove' }).then((ok) => ok && act(() => KunashApi.del(`/api/agency/payment-methods/${d.remove}`), 'Payment method removed'));
  });

  const search = KUI.debounce((value) => { st.q = value.trim(); st.page = 1; drawTable(); }, 400);
  $('page').addEventListener('input', (e) => { if (e.target.id === 'q') search(e.target.value); });
  $('page').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.filter) { st[t.dataset.filter] = t.value; st.page = 1; drawTable(); }
    else if (t.id === 'all') { rows.forEach((r) => (t.checked ? picked.add(r.id) : picked.delete(r.id))); drawTable(); }
    else if (t.classList.contains('pick')) { const id = Number(t.closest('tr').dataset.id); if (t.checked) picked.add(id); else picked.delete(id); selection(); }
  });

  async function load(silent) {
    if (!silent) $('view').innerHTML = '<div class="card"><div class="skel" style="height:140px"></div></div><div class="card"><div class="skel" style="height:220px"></div></div>';
    try {
      const [s, u, p, a, inv] = await Promise.all([KunashApi.get('/api/agency/subscription'), KunashApi.get('/api/agency/usage'), KunashApi.get('/api/plans'), KunashApi.get('/api/agency/addons'), KunashApi.getPage('/api/agency/platform-invoices', { page: 1, size: 100000 })]);
      if (!s || !s.plan) throw new Error('Billing data nahi mila. Check karein ki js/billing-api.js file maujood hai.');
      sub = s; usage = u; plans = p; addons = a;
      invoices = inv.content || [];
      due = invoices.filter((i) => i.status === 'UNPAID' || i.status === 'OVERDUE');
      if (!silent) cycle = sub.cycle;
      render();
    } catch (e) {
      $('view').innerHTML = `<div class="card k-state"><h3>We could not load billing details</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`;
      $('rt').onclick = () => load();
    }
  }
  /* billing-api.js HTML mein na ho to yahin se load karo */
  if (window.DEMO && !document.querySelector('script[src*="billing-api.js"]')) {
    const script = Object.assign(document.createElement('script'), { src: 'js/billing-api.js?v=2' });
    script.onload = script.onerror = () => load();
    document.body.appendChild(script);
  } else load();
})();
/* popup se aaye (?renew=1) to payment confirm seedha khulta hai */
if (new URLSearchParams(location.search).get('renew') === '1') {
  const wait = setInterval(() => { const b = document.querySelector('#page [data-renew]'); if (b) { clearInterval(wait); history.replaceState(null, '', 'billing.html'); b.click(); } }, 200);
  setTimeout(() => clearInterval(wait), 8000);
}
