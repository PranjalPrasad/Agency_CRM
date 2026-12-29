/* Real backend (window.DEMO = false): expiry popup, block screen and Razorpay recharge. */
(function () {
  if (window.DEMO) return;
  const api = KunashApi, admin = api.user().role === 'AGENCY_ADMIN';
  const box = (html) => { const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:1100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center'; el.innerHTML = `<div class="card" style="background:var(--card-solid);max-width:420px;text-align:center">${html}</div>`; document.body.append(el); return el; };
  const gateway = () => window.Razorpay ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = no; document.head.append(s); });

  async function recharge() {
    try {
      const plans = await api.get('/api/platform/plans');
      const el = box(`<h2>Recharge</h2>${plans.map((p) => ['MONTHLY', 'YEARLY'].map((c) => `<button class="btn" data-id="${p.id}" data-c="${c}">${KUI.esc(p.name)} (${c.toLowerCase()})</button> `).join('')).join('<br>')}<p><button class="btn" data-x>Close</button></p>`);
      el.onclick = async (e) => {
        if (e.target.closest('[data-x]')) return el.remove();
        const b = e.target.closest('[data-id]'); if (!b) return;
        try {
          const o = await api.post('/api/agency/subscription/checkout', { planId: +b.dataset.id, cycle: b.dataset.c });
          await gateway(); el.remove();
          new Razorpay({ key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'Plan recharge',
            handler: async (r) => { try { await api.post('/api/agency/subscription/verify', r); location.reload(); } catch (x) { api.showError(x); } } }).open();
        } catch (x) { api.showError(x); }
      };
    } catch (x) { api.showError(x); }
  }

  api.get('/api/agency/subscription/status').then((s) => {
    const pay = admin ? '<button class="btn primary" data-pay>Pay and renew</button>' : '<p>Ask your agency admin to recharge.</p>';
    let el;
    if (s.expired) el = box(`<h2>Your plan has expired</h2><p>Your work is saved.</p>${pay}`);
    else if (s.daysLeft && s.daysLeft <= 7) {
      const seen = 'plan-pop.' + new Date().toDateString(); if (sessionStorage.getItem(seen)) return; sessionStorage.setItem(seen, 1);
      el = box(`<h2>Your plan expires ${s.daysLeft === 1 ? 'today at midnight' : 'in ' + s.daysLeft + ' days'}</h2>${pay} <button class="btn" data-x>Later</button>`);
    }
    if (el) el.onclick = (e) => { if (e.target.closest('[data-pay]')) recharge(); if (e.target.closest('[data-x]')) el.remove(); };
  }, () => {});
  window.KRecharge = recharge;
})();