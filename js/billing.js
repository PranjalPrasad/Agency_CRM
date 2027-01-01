/* Billing & Plan. The plan, price and discount are set by Kunash; the agency can only pay.
   GET /api/agency/subscription, /api/agency/subscription/payments, /api/agency/billing-details
   POST /api/agency/subscription/{preview,checkout,verify,cancelled} */
(function () {
  if (KunashApi.user().role === 'SUPER_ADMIN') { location.replace('subscriptions.html'); return; }
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const api = KunashApi, page = document.getElementById('page'), esc = KUI.esc, API = '/api/agency/subscription';
  const inr = (v) => '₹' + Number(v).toLocaleString('en-IN');
  const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
  const STATUS = { PAID: ['Successful', 'ok'], CREATED: ['Pending', 'warn'], FAILED: ['Failed', 'err'], CANCELLED: ['Cancelled', 'draft'] };
  let busy = false;

  const gateway = () => (window.Razorpay ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Payment window could not load.'));
    document.head.append(s);
  }));

  async function renew() {
    if (busy) return;
    busy = true;
    try {
      const q = await api.post(API + '/preview');
      const off = Number(q.discount) ? `Price ${inr(q.base)}, discount ${inr(q.discount)}. ` : '';
      if (!(await KModal.confirm({ title: 'Renew subscription?', message: `${off}Payable ${inr(q.total)} (tax ${inr(q.tax)}). Valid till ${day(q.validTill)}.`, confirmLabel: 'Pay now' }))) return;
      if (window.DEMO) { /* no real money: choose the result */
        KModal.form({ title: 'Demo payment', icon: 'card', submitLabel: 'Finish', fields: [{ name: 'status', label: 'Result', type: 'select', required: true, value: 'PAID', options: [{ value: 'PAID', label: 'Payment successful' }, { value: 'FAILED', label: 'Payment failed' }, { value: 'CANCELLED', label: 'Payment cancelled' }] }],
          onSubmit: async (v) => { await api.post(API + '/demo-pay', v); location.href = 'billing.html'; } });
        return;
      }
      await gateway();
      const o = await api.post(API + '/checkout');
      const report = (reason) => api.post(API + '/cancelled', { orderId: o.orderId, reason }).catch(() => {}).then(load);
      let paid = false, failed = false;
      const rzp = new Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'Subscription renewal',
        handler: async (r) => {
          paid = true;
          try { await api.post(API + '/verify', r); location.replace('billing.html'); } catch (x) { api.showError(x); load(); }
        },
        modal: { ondismiss: () => { if (!paid && !failed) report(''); } }
      });
      rzp.on('payment.failed', (r) => { failed = true; report(r.error?.description || 'Payment failed'); });
      rzp.open();
    } catch (x) { api.showError(x); } finally { busy = false; }
  }

  async function load() {
    try {
      const [sub, pays, gst] = await Promise.all([api.get(API), api.get(API + '/payments'), api.get('/api/agency/billing-details').catch(() => null)]);
      const state = sub.expired ? '<b>Expired.</b> Your data is saved. Renew to continue.' : sub.lastDay ? `Valid till <b>${day(sub.lastDay)}</b> (${Number(sub.daysLeft)} days left)` : 'No expiry date set.';
      const rows = pays.map((p) => {
        const [label, tone] = STATUS[p.status] || [p.status, 'draft'];
        return `<tr><td>${day(p.createdAt)}</td><td><small>${esc(p.orderId)}</small></td><td>${inr(p.total)}</td><td>${inr(p.discount)}</td><td>${esc(p.method || '-')}</td>
          <td>${KUI.chip(label, tone)}<small>${esc(p.failureReason || '')}</small></td>
          <td>${p.status === 'PAID' ? `<button type="button" class="btn sm" data-pdf="${esc(p.orderId)}">PDF</button>` : ''}</td></tr>`;
      }).join('');
      page.innerHTML = `<section class="card"><div class="dh wrap"><div><h2 class="card-title">${esc(sub.planName || 'No plan assigned')}</h2><p>${state}</p>
          <p class="muted">${sub.cycle ? (sub.cycle === 'YEARLY' ? 'Yearly plan. ' : 'Monthly plan. ') : ''}To change your plan, modules or price, contact Kunash.</p></div>
          ${sub.planId ? '<button type="button" class="btn primary" data-renew>Renew subscription</button>' : ''}</div></section>
        <section class="card"><h2 class="card-title">Payment history</h2><div class="tw">${rows ? `<table class="tbl"><thead><tr><th>Date</th><th>Order ID</th><th>Amount</th><th>Discount</th><th>Method</th><th>Status</th><th>Receipt</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>No payments yet.</p>'}</div></section>
        ${gst ? `<section class="card"><h2 class="card-title">GST details</h2>${[['legalName', 'Business name'], ['gstin', 'GSTIN'], ['address', 'Address']].map(([k, l]) => `<label class="field">${l}<input class="input" name="${k}" maxlength="300" value="${esc(gst[k] || '')}"></label>`).join('')}<button type="button" class="btn" data-gst>Save details</button></section>` : ''}`;
      if (new URLSearchParams(location.search).get('renew') === '1' && sub.planId) { history.replaceState(null, '', 'billing.html'); renew(); }
    } catch (x) {
      page.innerHTML = `<div class="card k-state"><h3>We could not load billing details</h3><p>${esc(x.message)}</p><button type="button" class="btn primary" data-retry>Retry</button></div>`;
    }
  }

  page.onclick = (e) => {
    const pdf = e.target.closest('[data-pdf]');
    if (pdf) return api.download(`/api/agency/platform-invoices/${encodeURIComponent(pdf.dataset.pdf)}/pdf`, {}, 'receipt.pdf').catch(api.showError);
    if (e.target.closest('[data-renew]')) return renew();
    if (e.target.closest('[data-retry]')) return load();
    if (e.target.closest('[data-gst]')) api.put('/api/agency/billing-details', Object.fromEntries([...page.querySelectorAll('input[name]')].map((i) => [i.name, i.value])))
      .then(() => KModal.toast({ type: 'success', message: 'GST details saved' }), api.showError);
  };
  load();
})();
