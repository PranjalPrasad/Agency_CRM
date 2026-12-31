/* Super Admin: plans, agency validity and manual discount, payment monitoring. */
(function () {
  if (KunashApi.user().role !== 'SUPER_ADMIN') { location.replace('billing.html'); return; }
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const api = KunashApi, $ = (id) => document.getElementById(id), esc = KUI.esc;
  const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN');
  const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '-');
  const STATUS = { PAID: ['Successful', 'ok'], CREATED: ['Pending', 'warn'], FAILED: ['Failed', 'err'], CANCELLED: ['Cancelled', 'draft'] };
  const MODULES = ['dashboard', 'clients', 'composer', 'calendar', 'campaigns', 'leads', 'analytics', 'reports', 'invoices', 'payments', 'users', 'tasks', 'team-progress', 'integrations'];
  const chip = (s) => (s ? KUI.chip(...(STATUS[s] || [s, 'draft'])) : '-');
  const table = (head, rows) => (rows.length ? `<table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>` : '<p>Nothing yet.</p>');
  let plans = [], agencies = [];

  async function load() {
    try {
      const [p, a, pays] = await Promise.all([api.get('/api/admin/plans'), api.get('/api/admin/subscriptions'), api.get('/api/admin/subscription-payments')]);
      plans = p; agencies = a;
      $('plans').innerHTML = table(['Plan', 'Monthly price', 'Modules', 'Status', ''], plans.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${inr(x.prices?.INR)}</td><td>${esc((x.modules || []).join(', ') || 'All')}</td><td>${esc(x.status)}</td><td><button type="button" class="btn sm" data-plan="${x.id}">Edit</button></td></tr>`));
      $('agencies').innerHTML = table(['Agency', 'Plan', 'Discount', 'Valid till', 'State', 'Last payment', 'Renewals paid', ''], agencies.map((x) => `<tr><td><b>${esc(x.agencyName)}</b></td><td>${esc(x.planName || 'Not assigned')}<small>${esc(x.cycle || '')}</small></td>
        <td>${Number(x.discountValue) ? (x.discountType === 'PERCENT' ? Number(x.discountValue) + '%' : inr(x.discountValue)) : '-'}</td><td>${x.validTill ? day(new Date(x.validTill) - 1) : '-'}</td>
        <td>${x.status === 'SUSPENDED' ? KUI.chip('Suspended', 'err') : Number(x.expired) ? KUI.chip('Expired', 'err') : KUI.chip('Active', 'ok')}</td><td>${chip(x.lastPaymentStatus)}</td><td>${Number(x.paidCount)}</td>
        <td><button type="button" class="btn sm" data-agency="${x.agencyId}">Configure</button> <button type="button" class="btn sm" data-brand="${x.agencyId}">Branding</button> <button type="button" class="btn sm" data-domain="${x.agencyId}">Domain</button> <button type="button" class="btn sm" data-toggle="${x.agencyId}">${x.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}</button></td></tr>`));
      $('payments').innerHTML = table(['Date', 'Agency', 'Plan', 'Price', 'Discount', 'Tax', 'Payable', 'Method', 'Order ID', 'Status'], pays.map((x) => `<tr><td>${day(x.createdAt)}</td><td><b>${esc(x.agencyName)}</b></td><td>${esc(x.planName || '-')}</td><td>${inr(x.originalAmount)}</td><td>${inr(x.discount)}</td><td>${inr(x.tax)}</td><td><b>${inr(x.total)}</b></td><td>${esc(x.method || '-')}</td><td><small>${esc(x.orderId)}</small></td><td>${chip(x.status)}<small>${esc(x.failureReason || '')}</small></td></tr>`));
    } catch (e) { api.showError(e); }
  }

  function planForm(plan) {
    KModal.form({ title: plan ? 'Edit plan' : 'New plan', icon: 'layers', submitLabel: 'Save plan', fields: [
      { name: 'name', label: 'Plan name', required: true, value: plan?.name },
      { name: 'price', label: 'Monthly price in INR', type: 'number', required: true, value: plan?.prices?.INR },
      { name: 'yearlyDiscount', label: 'Discount on yearly billing (%)', type: 'number', value: plan?.yearlyDiscount || 0 },
      { name: 'modules', label: 'Modules, comma separated (empty = all)', type: 'textarea', value: (plan?.modules || MODULES).join(', ') }],
      onSubmit: async (v) => {
        const modules = String(v.modules || '').split(',').map((m) => m.trim().toLowerCase()).filter(Boolean);
        const wrong = modules.filter((m) => !MODULES.includes(m));
        if (wrong.length) throw new Error('Unknown module: ' + wrong.join(', '));
        const { id, ...old } = plan || {};
        const body = { ...old, name: v.name, status: 'ACTIVE', isPublic: false, prices: { ...old.prices, INR: Number(v.price) }, yearlyDiscount: Number(v.yearlyDiscount || 0), modules };
        await (plan ? api.put('/api/admin/plans/' + id, body) : api.post('/api/admin/plans', body));
        load();
      } });
  }

  function agencyForm(a) {
    const active = plans.filter((p) => p.status === 'ACTIVE');
    if (!active.length) return api.showError(new Error('Create a plan first.'));
    KModal.form({ title: a.agencyName, subtitle: 'Plan, validity and discount', icon: 'building', submitLabel: 'Save', fields: [
      { name: 'planId', label: 'Plan', type: 'select', required: true, value: String(a.planId || active[0].id), options: active.map((p) => ({ value: String(p.id), label: p.name })) },
      { name: 'cycle', label: 'Duration', type: 'select', required: true, value: a.cycle || 'MONTHLY', options: [{ value: 'MONTHLY', label: 'Monthly (30 days)' }, { value: 'YEARLY', label: 'Yearly (365 days)' }] },
      { name: 'extraModules', label: 'Extra modules for this agency, comma separated', value: a.extraModules || '' },
      { name: 'validTill', label: 'Extend or set last valid day (empty = keep)', type: 'date' },
      { name: 'discountType', label: 'Discount type', type: 'select', value: a.discountType || 'FLAT', options: [{ value: 'FLAT', label: 'Amount (INR)' }, { value: 'PERCENT', label: 'Percentage' }] },
      { name: 'discountValue', label: 'Discount (applies until you change it)', type: 'number', value: Number(a.discountValue || 0) }],
      onSubmit: async (v) => {
        const extraModules = String(v.extraModules || '').split(',').map((m) => m.trim().toLowerCase()).filter(Boolean);
        const wrong = extraModules.filter((m) => !MODULES.includes(m));
        if (wrong.length) throw new Error('Unknown module: ' + wrong.join(', '));
        await api.put(`/api/admin/agencies/${a.agencyId}/subscription`, { extraModules, planId: Number(v.planId), cycle: v.cycle, validTill: v.validTill || null, discountType: v.discountType, discountValue: Number(v.discountValue || 0) });
        load();
      } });
  }

  function newAgency() {
    KModal.form({ title: 'New agency', icon: 'building', submitLabel: 'Create agency', fields: [
      { name: 'name', label: 'Agency name', required: true },
      { name: 'subdomain', label: 'Subdomain (small letters, numbers, -)', required: true },
      { name: 'admin', label: 'Admin name', required: true },
      { name: 'email', label: 'Admin email', required: true },
      { name: 'password', label: 'Temporary password', required: true }],
      onSubmit: async (v) => {
        await api.post('/api/admin/agencies', { acceptTerms: true,
          agency: { name: v.name.trim(), subdomain: v.subdomain.trim().toLowerCase(), country: 'IN', currency: 'INR', timeZone: 'Asia/Kolkata' },
          admin: { name: v.admin.trim(), email: v.email.trim(), password: v.password } });
        KModal.toast({ type: 'success', message: 'Agency created. Now assign a plan and branding.' });
        load();
      } });
  }

  /* logo aur favicon file inputs: KModal.form mein file field par depend nahi karte */
  function brandForm(a) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = `<div role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px">
      <form class="card" style="background:var(--card-solid);width:100%;max-width:420px;display:grid;gap:10px"><h2 class="card-title">Branding: ${esc(a.agencyName)}</h2>
      <label>Brand name<input class="input" name="name" maxlength="150"></label>
      <label>Theme colour<input class="input" name="primary" placeholder="#F47B20" pattern="#[0-9a-fA-F]{6}"></label>
      <label>Logo (up to 300 KB)<input type="file" name="logo" accept="image/png,image/jpeg,image/webp"></label>
      <label>Favicon (up to 60 KB)<input type="file" name="favicon" accept="image/png,image/x-icon"></label>
      <div><button class="btn primary">Save</button> <button type="button" class="btn" data-x>Close</button></div></form></div>`;
    const form = box.querySelector('form');
    api.get(`/api/admin/agencies/${a.agencyId}/branding`).then((b) => { form.elements.name.value = b.name || ''; form.elements.primary.value = b.primary || ''; }).catch(api.showError);
    box.querySelector('[data-x]').onclick = () => box.remove();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const el = form.elements;
      try { await api.upload('PUT', `/api/admin/agencies/${a.agencyId}/branding`, { name: el.name.value.trim(), primary: el.primary.value.trim() }, { logo: el.logo.files[0], favicon: el.favicon.files[0] }); box.remove(); KModal.toast({ type: 'success', message: 'Branding saved' }); }
      catch (x) { api.showError(x); }
    };
  }

  async function domainForm(a) {
    try {
      const d = await api.get(`/api/admin/agencies/${a.agencyId}/domain`);
      KModal.form({ title: 'Domain: ' + a.agencyName, subtitle: d.requested ? 'Agency asked for ' + d.requested : 'DNS and SSL must also be set on the server', icon: 'building', submitLabel: 'Save',
        fields: [{ name: 'domain', label: 'Custom domain (empty = remove)', value: d.domain || d.requested || '' }],
        onSubmit: async (v) => { await api.put(`/api/admin/agencies/${a.agencyId}/domain`, { domain: v.domain || '' }); } });
    } catch (e) { api.showError(e); }
  }

  async function toggle(a) {
    const action = a.status === 'SUSPENDED' ? 'activate' : 'suspend';
    if (!(await KModal.confirm({ title: `${action === 'activate' ? 'Activate' : 'Suspend'} ${a.agencyName}?`, confirmLabel: 'Yes' }))) return;
    try { await api.post(`/api/admin/agencies/${a.agencyId}/${action}`); load(); } catch (e) { api.showError(e); }
  }

  $('newPlan').onclick = () => planForm();
  $('newAgency').onclick = newAgency;
  $('page').addEventListener('click', (e) => {
    const p = e.target.closest('[data-plan]'), a = e.target.closest('[data-agency]');
    if (p) planForm(plans.find((x) => String(x.id) === p.dataset.plan));
    if (a) agencyForm(agencies.find((x) => String(x.agencyId) === a.dataset.agency));
    const t = e.target.closest('[data-toggle]');
    const br = e.target.closest('[data-brand]');
    if (br) brandForm(agencies.find((x) => String(x.agencyId) === br.dataset.brand));
    const dm = e.target.closest('[data-domain]');
    if (dm) domainForm(agencies.find((x) => String(x.agencyId) === dm.dataset.domain));
    if (t) toggle(agencies.find((x) => String(x.agencyId) === t.dataset.toggle));
  });
  load();
})();
