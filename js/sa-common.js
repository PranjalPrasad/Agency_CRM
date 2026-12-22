/* js/sa-common.js : helpers shared by the Super Admin pages */
(function () {
  const esc = KUI.esc;
  const STATUS = { ACTIVE: ['Active', 'ok'], TRIAL: ['Trial', 'info'], PAST_DUE: ['Past due', 'err'], SUSPENDED: ['Suspended', 'draft'] };
  const SA = {
    STATUS, esc,
    chip: (s) => { const [l, k] = STATUS[s] || [s || '-', 'draft']; return KUI.chip(l, k); },
    day: (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-'),
    kpi: (label, value, icon) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(icon, 18)}</span><div><small>${esc(label)}</small><b>${value}</b></div></div>`,
    kpiSkeleton: (n) => PanelUI.skeleton(n),
    agencyCell: (r) => `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.subdomain || '')}</small></div></div>`,
    usageBars: (u = {}) => `<div class="mini">${[['clients', 'Clients'], ['users', 'Users'], ['accounts', 'Accounts']].map(([k, l]) => { const x = u[k] || { used: 0, limit: null }; return `<div><span>${l}</span>${KChart.meter(x.used, x.limit)}<span>${x.used}/${x.limit ?? '∞'}</span></div>`; }).join('')}</div>`,
    errorState(el, e, retry) { el.innerHTML = `<div class="k-state"><h3>We could not load this</h3><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; el.querySelector('[data-retry]').onclick = retry; },
    /* read-only details wala overlay form */
    infoForm({ rows, danger, ...o }) {
      const h = KModal.form({ ...o, fields: rows.map(([label, value], i) => ({ name: 'f' + i, label, value: value ?? '-', disabled: true })) });
      const b = h.el.querySelector('.btn.primary'); if (danger) b.classList.replace('primary', 'danger'); b.focus();
    },
    viewAgency(x) {
      const u = x.usage || {}, use = (k) => `${u[k]?.used ?? 0} / ${u[k]?.limit ?? '∞'}`;
      SA.infoForm({ title: x.name, subtitle: 'Agency details', icon: 'building', submitLabel: 'Open full page', rows: [
        ['Admin email', x.adminEmail], ['Subdomain', x.subdomain], ['Plan', x.plan], ['Status', STATUS[x.status]?.[0] || x.status], ['MRR', KUI.money(x.mrr || 0, x.currency || 'INR')], ['Joined', SA.day(x.createdAt)], ['Clients', use('clients')], ['Users', use('users')], ['Accounts', use('accounts')]],
        onSubmit: async () => { location.href = 'sa-agency-detail.html?id=' + encodeURIComponent(x.id); } });
    },
    statusForm(list, kind, onDone) {
      const sus = kind === 'suspend', label = sus ? 'Suspend' : 'Activate', name = list.length === 1 ? list[0].name : `${list.length} agencies`;
      SA.infoForm({ title: `${label} ${name}?`, subtitle: sus ? 'Workspace becomes read-only and sign-ins show a suspended message.' : 'Workspace returns to normal.', icon: sus ? 'shield' : 'approve', submitLabel: label, danger: sus,
        rows: list.length === 1 ? [['Agency', name], ['Current status', STATUS[list[0].status]?.[0] || list[0].status]] : [['Agencies', list.map((x) => x.name).join(', ')]],
        onSubmit: async () => {
          try { for (const x of list) await KunashApi.post(`/api/admin/agencies/${x.id}/${kind}`); KModal.toast({ type: 'success', message: `${label} done` }); }
          finally { onDone && onDone(); }
        } });
    },
    async createAgency(onDone) {
      let plans = []; try { plans = (await KunashApi.get('/api/admin/plans')) || []; } catch (e) { return KunashApi.showError(e); }
      KModal.form({ variant: 'drawer', title: 'Create agency', subtitle: 'Set up a workspace and its first admin', icon: 'building', submitLabel: 'Create agency', successMessage: 'Agency created', fields: [
        { section: 'Agency' }, { name: 'name', label: 'Agency name', required: true }, { name: 'subdomain', label: 'Subdomain', required: true, help: 'Letters, numbers and dashes' },
        { name: 'country', label: 'Country', required: true }, { name: 'currency', label: 'Currency', required: true, help: 'For example INR' }, { name: 'timeZone', label: 'Time zone', required: true, help: 'For example Asia/Kolkata' },
        { name: 'planId', label: 'Plan', type: 'select', required: true, options: plans.filter((p) => (p.status || 'ACTIVE') === 'ACTIVE').map((p) => ({ value: p.id, label: p.name })) },
        { section: 'Admin' }, { name: 'adminName', label: 'Admin name', required: true }, { name: 'adminEmail', label: 'Admin email', type: 'email', required: true }],
        onSubmit: async (v) => { await KunashApi.post('/api/admin/agencies', v); onDone && onDone(); } });
    },
    async overridePlan(a, onDone) {
      let plans = []; try { plans = (await KunashApi.get('/api/admin/plans')) || []; } catch (e) { return KunashApi.showError(e); }
      KModal.form({ title: 'Override plan', subtitle: `Special terms for ${a.name}`, icon: 'layers', submitLabel: 'Apply override', successMessage: 'Plan overridden', fields: [
        { name: 'planId', label: 'Plan', type: 'select', required: true, options: plans.filter((p) => (p.status || 'ACTIVE') === 'ACTIVE' || p.id === a.planId).map((p) => ({ value: p.id, label: p.name })), value: a.planId },
        { name: 'price', label: 'Custom price', type: 'money', currency: a.currency || '', help: 'Leave empty to use the plan price' },
        { name: 'endDate', label: 'Override ends on', type: 'date' }, { name: 'reason', label: 'Reason', type: 'textarea', required: true, help: 'Saved in the audit log' }],
        onSubmit: async (v) => { await KunashApi.post(`/api/admin/agencies/${a.id}/plan-override`, { planId: v.planId, price: v.price?.amount, currency: v.price?.currency || a.currency, endDate: v.endDate || null, reason: v.reason }); onDone && onDone(); } });
    }
  };
  window.SA = SA;
})();