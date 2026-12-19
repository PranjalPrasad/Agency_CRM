(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const esc = KUI.esc, $ = (id) => document.getElementById(id), money = KUI.money;
  let sub, usage, plans;
  const METERS = [['activeClients', 'Active clients', 'users'], ['staffUsers', 'Staff users', 'user'], ['socialAccounts', 'Social accounts', 'share'], ['postsThisMonth', 'Posts this month', 'calendar'], ['storageGb', 'Storage (GB)', 'folder']];
  const dt = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const STATUS = { ACTIVE: ['Active', 'ok'], TRIAL: ['Trial', 'info'], PAST_DUE: ['Past due', 'err'] };

  const skeleton = () => { $('plan').innerHTML = '<div class="skel" style="height:90px"></div>'; $('usage').innerHTML = METERS.map(() => '<div class="card"><div class="skel" style="height:110px"></div></div>').join(''); $('cost').innerHTML = '<div class="skel" style="height:24px"></div>'; $('banners').innerHTML = ''; };

  function cost(plan, clients) { const extra = Math.max(0, clients - (plan.includedClients || 0)); return { extra, total: Number(plan.price) + extra * Number(plan.extraClientRate || 0) }; }

  function render() {
    const cur = sub.plan, [stLabel, stKind] = STATUS[sub.status] || [sub.status, 'draft'], cl = usage.activeClients?.used ?? 0;
    $('banners').innerHTML =
      (sub.status === 'TRIAL' ? `<div class="k-banner warn" style="margin:0 0 20px;border-radius:16px">${KIcon('alert')}<span>Your trial ends in <b>${sub.trialDaysLeft}</b> day(s). Pick a plan to keep everything running.</span></div>` : '') +
      (sub.status === 'PAST_DUE' ? `<div class="k-banner err" style="margin:0 0 20px;border-radius:16px">${KIcon('alert')}<span>Payment is past due. You have <b>${sub.graceDaysLeft ?? 0}</b> of 7 grace days left before the workspace is suspended.</span><a class="btn primary" href="platform-invoices.html">Pay now</a></div>` : '');
    $('plan').innerHTML = `<div class="plan-hero"><div><div class="row" style="gap:10px"><h2 class="card-title">${esc(cur.name)} plan</h2><span class="chip chip-${stKind}">${stLabel}</span></div>
      <div class="price">${money(sub.price, sub.currency)}<small class="muted" style="font-size:13px;font-weight:500"> / ${esc(String(sub.cycle || 'month').toLowerCase())}</small></div></div>
      <div class="meta"><div><small>Renews on</small><b>${dt(sub.renewsAt)}</b></div><div><small>Included clients</small><b>${cur.includedClients}</b></div><div><small>Extra client rate</small><b>${money(cur.extraClientRate || 0, sub.currency)}</b></div></div>
      <div class="row"><button class="btn" id="manage">Manage</button><button class="btn primary" id="upgrade">${KIcon('rocket', 16)}Upgrade</button></div></div>`;
    $('usage').innerHTML = METERS.map(([k, label, icon]) => { const u = usage[k] || { used: 0, limit: null }, p = u.limit ? (u.used / u.limit) * 100 : 0;
      return `<div class="card usage-card">${KChart.ring(p, { label: u.limit ? Math.round(p) + '%' : '∞', sub: 'used' })}<b>${label}</b><small>${u.used} of ${u.limit ?? 'unlimited'}</small>${k === 'activeClients' ? '<button class="btn ghost sm" id="what">What counts as active?</button>' : ''}</div>`; }).join('');
    const c = cost(cur, cl), best = plans.filter((p) => p.tier > cur.tier).map((p) => ({ p, ...cost(p, cl) })).sort((a, b) => a.total - b.total)[0];
    $('cost').innerHTML = `<div class="cost"><div class="grow"><h2 class="card-title">This month's estimate</h2><p style="margin-top:6px">Base <b>${money(cur.price, sub.currency)}</b> + <b>${c.extra}</b> extra client${c.extra === 1 ? '' : 's'} × ${money(cur.extraClientRate || 0, sub.currency)} = <b>${money(c.total, sub.currency)}</b></p>
      ${best && best.total < c.total ? `<p class="chip chip-ok" style="margin-top:10px;height:auto;padding:6px 12px">${KIcon('trend', 14)} ${esc(best.p.name)} would cost ${money(best.total, sub.currency)} for your current clients</p>` : ''}</div>
      <button class="btn" id="export">${KIcon('download', 16)}Export my data</button></div>`;
    $('upgrade').onclick = openPlans; $('manage').onclick = openManage; $('export').onclick = exportData; const w = $('what'); if (w) w.onclick = explain;
  }

  function explain() {
    KModal.open({ title: 'What counts as an active client?', icon: 'users', size: 'sm', body: `<ul style="padding-left:18px;display:grid;gap:10px"><li>A client is <b>active</b> if its status was Active at any point this month.</li><li>Or if it has a connected social account or a scheduled post.</li><li>You are billed on the <b>peak</b> active count of the month.</li><li>Archived clients are free.</li></ul>` });
  }

  async function change(plan, mode) {
    const ok = await KModal.confirm({ title: mode === 'UPGRADE' ? `Upgrade to ${plan.name}?` : `Switch to ${plan.name} at renewal?`, message: mode === 'UPGRADE' ? 'The upgrade is immediate and the difference is prorated on your next invoice.' : `Your plan changes on ${dt(sub.renewsAt)}. Until then you keep your current plan.`, confirmLabel: mode === 'UPGRADE' ? 'Upgrade now' : 'Schedule change' });
    if (!ok) return;
    try { await KunashApi.post('/api/agency/subscription/change', { planId: plan.id, mode }); KModal.closeAll(); KModal.toast({ type: 'success', message: mode === 'UPGRADE' ? 'Plan upgraded' : 'Downgrade scheduled' }); if (mode === 'UPGRADE') KModal.confetti(); load(); } catch (e) { KunashApi.showError(e); }
  }
  function blockReason(p) {
    const r = []; if (p.maxUsers != null && usage.staffUsers.used > p.maxUsers) r.push(`${usage.staffUsers.used} staff users (limit ${p.maxUsers})`);
    if (p.maxAccounts != null && usage.socialAccounts.used > p.maxAccounts) r.push(`${usage.socialAccounts.used} social accounts (limit ${p.maxAccounts})`);
    if (p.maxStorageGb != null && usage.storageGb.used > p.maxStorageGb) r.push(`${usage.storageGb.used} GB storage (limit ${p.maxStorageGb})`);
    return r.length ? 'Remove first: ' + r.join(', ') : '';
  }
  function openPlans() {
    const cl = usage.activeClients.used, cur = sub.plan.id, ps = [...plans].sort((a, b) => a.tier - b.tier);
    const rows = [['Price', (p) => money(p.price, sub.currency) + ' / mo'], ['Included clients', (p) => p.includedClients], ['Staff users', (p) => p.maxUsers ?? 'Unlimited'], ['Social accounts', (p) => p.maxAccounts ?? 'Unlimited'], ['Extra client rate', (p) => money(p.extraClientRate || 0, sub.currency)], ['White-label', (p) => esc(p.whiteLabel || 'None')], ['Estimated total', (p) => money(cost(p, cl).total, sub.currency)]];
    const body = document.createElement('div'); body.className = 'plans-scroll';
    body.innerHTML = `<div class="plans"><div></div>${ps.map((p) => `<div class="h ${p.id === cur ? 'cur' : ''}">${esc(p.name)}${p.id === cur ? '<br><span class="chip chip-brand">Current</span>' : ''}</div>`).join('')}
      ${rows.map(([l, f]) => `<div class="l">${l}</div>${ps.map((p) => `<div class="c ${p.id === cur ? 'cur' : ''}">${f(p)}</div>`).join('')}`).join('')}
      <div></div>${ps.map((p) => { const up = p.tier > sub.plan.tier, br = !up && p.id !== cur ? blockReason(p) : '';
        return `<div class="btnrow ${p.id === cur ? 'cur' : ''}">${p.id === cur ? '<span class="muted">Your plan</span>' : up ? `<button class="btn primary sm" data-up="${p.id}">Upgrade</button>` : `<button class="btn sm" data-down="${p.id}" ${br ? 'disabled' : ''}>Downgrade</button>${br ? `<span class="blocked">${esc(br)}</span>` : ''}`}</div>`; }).join('')}</div>
      <p class="caption" style="margin-top:12px">Upgrades are immediate and prorated. Downgrades happen at renewal.</p>`;
    body.onclick = (e) => { const u = e.target.closest('[data-up]'), d = e.target.closest('[data-down]'); if (u) change(plans.find((p) => String(p.id) === u.dataset.up), 'UPGRADE'); if (d) change(plans.find((p) => String(p.id) === d.dataset.down), 'DOWNGRADE'); };
    KModal.open({ variant: 'drawer', size: 'lg', title: 'Compare plans', subtitle: 'Choose what fits your clients', icon: 'layers', body });
  }
  function openManage() {
    KModal.form({ title: 'Manage subscription', subtitle: 'Billing cycle and invoice email', icon: 'card', submitLabel: 'Save changes', fields: [
      { name: 'cycle', label: 'Billing cycle', type: 'select', required: true, options: [{ value: 'MONTHLY', label: 'Monthly' }, { value: 'YEARLY', label: 'Yearly' }], value: sub.cycle },
      { name: 'billingEmail', label: 'Invoice email', type: 'email', required: true, value: sub.billingEmail }],
      onSubmit: async (v) => { await KunashApi.post('/api/agency/subscription/change', { cycle: v.cycle, billingEmail: v.billingEmail }); KModal.toast({ type: 'success', message: 'Subscription updated' }); load(); } });
  }
  async function exportData() { try { await KunashApi.post('/api/agency/export'); KModal.toast({ type: 'success', message: 'Export started. We will email you a download link.' }); } catch (e) { KunashApi.showError(e); } }

  async function load() {
    skeleton();
    try { [sub, usage, plans] = await Promise.all([KunashApi.get('/api/agency/subscription'), KunashApi.get('/api/agency/usage'), KunashApi.get('/api/plans')]); render(); }
    catch (e) { $('plan').innerHTML = `<div class="k-state"><h3>We could not load billing details</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('usage').innerHTML = $('cost').innerHTML = ''; $('rt').onclick = load; }
  }
  load();
})();
