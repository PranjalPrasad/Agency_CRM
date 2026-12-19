(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, CUR = ['INR', 'USD', 'GBP', 'AED', 'EUR'];
  let plans = [];
  const card = (p) => `<article class="card plan-card"><div class="row between"><h2 class="card-title">${esc(p.name)}</h2><button class="btn sm" data-edit="${p.id}">${KIcon('edit', 14)}Edit</button></div>
    <div class="price">${Object.entries(p.prices || {}).slice(0, 2).map(([c, v]) => KUI.money(v, c)).join(' / ') || '-'}<small class="muted" style="font-size:12px;font-weight:500"> per month</small></div>
    <ul><li>${KIcon('users', 16)}${p.includedClients} clients included</li><li>${KIcon('user', 16)}${p.maxUsers ?? 'Unlimited'} staff users</li><li>${KIcon('share', 16)}${p.maxAccounts ?? 'Unlimited'} social accounts</li><li>${KIcon('folder', 16)}${p.maxStorageGb ?? 'Unlimited'} GB storage</li>
    <li>${KIcon('wallet', 16)}Extra client: ${esc(Object.entries(p.extraClientRates || {}).map(([c, v]) => KUI.money(v, c)).join(' / ') || '-')}</li></ul>
    <div class="k-chips">${KUI.chip('White-label: ' + (p.whiteLabel || 'none'), 'brand')}${p.bulkImport ? KUI.chip('Bulk import', 'ok') : ''}${p.whatsapp ? KUI.chip('WhatsApp', 'ok') : ''}</div></article>`;
  function form(p) {
    const num = (n, l, v, extra = {}) => ({ name: n, label: l, type: 'number', value: v, ...extra });
    KModal.form({ variant: 'drawer', title: p ? `Edit ${p.name}` : 'New plan', subtitle: 'Pricing, limits and features', icon: 'layers', submitLabel: p ? 'Save plan' : 'Create plan', successMessage: 'Plan saved', fields: [
      { section: 'Basics' }, { name: 'name', label: 'Plan name', required: true, value: p?.name }, num('tier', 'Tier (1 is lowest)', p?.tier ?? 1, { required: true }),
      { section: 'Monthly price per currency' }, ...CUR.map((c) => num('price_' + c, c, p?.prices?.[c])),
      { section: 'Extra client rate per currency' }, ...CUR.map((c) => num('rate_' + c, c, p?.extraClientRates?.[c])),
      { section: 'Included' }, num('includedClients', 'Included clients', p?.includedClients, { required: true }), num('maxUsers', 'Staff users', p?.maxUsers, { help: 'Empty means unlimited' }), num('maxAccounts', 'Social accounts', p?.maxAccounts, { help: 'Empty means unlimited' }), num('maxStorageGb', 'Storage (GB)', p?.maxStorageGb, { help: 'Empty means unlimited' }),
      { section: 'Features' }, { name: 'whiteLabel', label: 'White-label level', type: 'select', options: [{ value: 'NONE', label: 'None' }, { value: 'BASIC', label: 'Basic' }, { value: 'FULL', label: 'Full' }], value: p?.whiteLabel || 'NONE' },
      { name: 'bulkImport', label: 'Bulk import', type: 'toggle', value: p?.bulkImport }, { name: 'whatsapp', label: 'WhatsApp', type: 'toggle', value: p?.whatsapp }],
      onSubmit: async (v) => { const body = { name: v.name, tier: v.tier, includedClients: v.includedClients, maxUsers: v.maxUsers, maxAccounts: v.maxAccounts, maxStorageGb: v.maxStorageGb, whiteLabel: v.whiteLabel, bulkImport: v.bulkImport, whatsapp: v.whatsapp, prices: {}, extraClientRates: {} };
        CUR.forEach((c) => { if (v['price_' + c] != null) body.prices[c] = v['price_' + c]; if (v['rate_' + c] != null) body.extraClientRates[c] = v['rate_' + c]; });
        p ? await KunashApi.put('/api/admin/plans/' + p.id, body) : await KunashApi.post('/api/admin/plans', body); load(); } });
  }
  async function load() {
    $('plans').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:200px"></div></div>').join('');
    try { plans = (await KunashApi.get('/api/admin/plans')) || [];
      $('plans').innerHTML = plans.length ? plans.sort((a, b) => a.tier - b.tier).map(card).join('') : '<div class="card k-state" style="grid-column:1/-1"><h3>No plans yet</h3><p>Create the first plan agencies can subscribe to.</p><button class="btn primary" data-new>New plan</button></div>'; }
    catch (e) { SA.errorState($('plans'), e, load); }
  }
  $('add').onclick = () => form(); $('plans').onclick = (e) => { const b = e.target.closest('[data-edit]'); if (b) form(plans.find((p) => String(p.id) === b.dataset.edit)); if (e.target.closest('[data-new]')) form(); };
  load();
})();
