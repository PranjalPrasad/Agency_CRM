/* js/sa-common.js : helpers shared by the Super Admin pages */
(function () {
  const esc = KUI.esc;
  const STATUS = { ACTIVE: ['Active', 'ok'], TRIAL: ['Trial', 'info'], PAST_DUE: ['Past due', 'err'], SUSPENDED: ['Suspended', 'draft'] };
  const SA = {
    STATUS, esc,
    chip: (s) => { const [l, k] = STATUS[s] || [s || '-', 'draft']; return KUI.chip(l, k); },
    day: (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-'),
    kpi: (label, value, icon) => `<div class="card kpi"><span class="k-tile">${KIcon(icon, 20)}</span><div><small>${esc(label)}</small><b>${value}</b></div></div>`,
    kpiSkeleton: (n) => Array.from({ length: n }, () => '<div class="card kpi"><div class="skel" style="height:44px;width:100%"></div></div>').join(''),
    agencyCell: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.subdomain || '')}</small></div></div>`,
    usageBars: (u = {}) => `<div class="mini">${[['clients', 'Clients'], ['users', 'Users'], ['accounts', 'Accounts']].map(([k, l]) => { const x = u[k] || { used: 0, limit: null }; return `<div><span>${l}</span>${KChart.meter(x.used, x.limit)}<span>${x.used}/${x.limit ?? '∞'}</span></div>`; }).join('')}</div>`,
    errorState(el, e, retry) { el.innerHTML = `<div class="k-state"><h3>We could not load this</h3><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; el.querySelector('[data-retry]').onclick = retry; },
    async createAgency(onDone) {
      let plans = []; try { plans = (await KunashApi.get('/api/admin/plans')) || []; } catch (e) { return KunashApi.showError(e); }
      KModal.form({ variant: 'drawer', title: 'Create agency', subtitle: 'Set up a workspace and its first admin', icon: 'building', submitLabel: 'Create agency', successMessage: 'Agency created', fields: [
        { section: 'Agency' }, { name: 'name', label: 'Agency name', required: true }, { name: 'subdomain', label: 'Subdomain', required: true, help: 'Letters, numbers and dashes' },
        { name: 'country', label: 'Country', required: true }, { name: 'currency', label: 'Currency', required: true, help: 'For example INR' }, { name: 'timeZone', label: 'Time zone', required: true, help: 'For example Asia/Kolkata' },
        { name: 'planId', label: 'Plan', type: 'select', required: true, options: plans.map((p) => ({ value: p.id, label: p.name })) },
        { section: 'Admin' }, { name: 'adminName', label: 'Admin name', required: true }, { name: 'adminEmail', label: 'Admin email', type: 'email', required: true }],
        onSubmit: async (v) => { await KunashApi.post('/api/admin/agencies', v); onDone && onDone(); } });
    },
    async overridePlan(a, onDone) {
      let plans = []; try { plans = (await KunashApi.get('/api/admin/plans')) || []; } catch (e) { return KunashApi.showError(e); }
      KModal.form({ title: 'Override plan', subtitle: `Special terms for ${a.name}`, icon: 'layers', submitLabel: 'Apply override', successMessage: 'Plan overridden', fields: [
        { name: 'planId', label: 'Plan', type: 'select', required: true, options: plans.map((p) => ({ value: p.id, label: p.name })), value: a.planId },
        { name: 'price', label: 'Custom price', type: 'money', currency: a.currency || '', help: 'Leave empty to use the plan price' },
        { name: 'endDate', label: 'Override ends on', type: 'date' }, { name: 'reason', label: 'Reason', type: 'textarea', required: true, help: 'Saved in the audit log' }],
        onSubmit: async (v) => { await KunashApi.post(`/api/admin/agencies/${a.id}/plan-override`, { planId: v.planId, price: v.price?.amount, currency: v.price?.currency || a.currency, endDate: v.endDate || null, reason: v.reason }); onDone && onDone(); } });
    }
  };
  window.SA = SA;
})();
