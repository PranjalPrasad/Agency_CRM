/* Plans: GET/POST /api/admin/plans | PUT/DELETE /api/admin/plans/{id} */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, URL_ = '/api/admin/plans';
  const CUR = ['INR', 'USD', 'GBP', 'AED', 'EUR'];
  const LIMITS = [['includedClients', 'Clients'], ['maxUsers', 'Staff users'], ['maxAccounts', 'Social accounts'], ['maxPosts', 'Posts per month'], ['aiCredits', 'AI credits per month'], ['maxStorageGb', 'Storage (GB)']];
  const FEATURES = [['approvals', 'Client portal and approvals'], ['leadCrm', 'Lead CRM'], ['invoicing', 'Client invoicing'], ['analytics', 'Analytics and reports'], ['bulkImport', 'Bulk import'], ['whatsapp', 'WhatsApp'], ['apiAccess', 'API access'], ['prioritySupport', 'Priority support']];
  const STATUS = { ACTIVE: ['Active', 'ok'], DRAFT: ['Draft', 'warn'], ARCHIVED: ['Archived', 'draft'] };
  const st = { cur: 'INR', cycle: 'month', status: '' };
  let plans = [], agencies = [];

  const status = (p) => p.status || 'ACTIVE';
  const subs = (p) => agencies.filter((a) => (a.planId != null ? String(a.planId) === String(p.id) : a.plan === p.name));
  const mrr = (p) => subs(p).filter((a) => (a.currency || 'INR') === st.cur).reduce((t, a) => t + (a.mrr || 0), 0);
  const limit = (v) => v ?? 'Unlimited';
  const price = (p) => {
    const m = p.prices?.[st.cur]; if (m == null) return null;
    return st.cycle === 'year' ? Math.round(m * 12 * (1 - (p.yearlyDiscount || 0) / 100)) : m;
  };
  const priceText = (p) => (price(p) == null ? `No ${st.cur} price` : `${KUI.money(price(p), st.cur)} / ${st.cycle}`);
  const extra = (p) => (p.extraClientRates?.[st.cur] == null ? '-' : KUI.money(p.extraClientRates[st.cur], st.cur));
  const btn = (a, l, icon) => `<button type="button" data-a="${a}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;

  const card = (p) => `<article class="card plan-card ${p.popular ? 'popular' : ''}" data-id="${p.id}">
    <div class="row between"><h2 class="card-title">${esc(p.name)}</h2><span>${p.popular ? KUI.chip('Most popular', 'brand') : ''} ${KUI.chip(...STATUS[status(p)])}</span></div>
    <p class="muted">${esc(p.description || 'No description')}</p>
    <div class="price">${esc(priceText(p))}</div>
    <small class="muted">${p.trialDays ? p.trialDays + ' day free trial' : 'No free trial'}${st.cycle === 'year' && p.yearlyDiscount ? `, save ${p.yearlyDiscount}%` : ''}${p.isPublic === false ? ', private plan' : ''}</small>
    <div class="plan-stats"><div><small>Agencies</small><b>${subs(p).length}</b></div><div><small>MRR</small><b>${KUI.money(mrr(p), st.cur)}</b></div></div>
    <ul>${LIMITS.map(([k, l]) => `<li><span>${l}</span><b>${esc(limit(p[k]))}</b></li>`).join('')}<li><span>Extra client</span><b>${esc(extra(p))}</b></li></ul>
    <div class="ib">${btn('view', 'View', 'eye')}${btn('edit', 'Edit', 'edit')}${btn('copy', 'Duplicate', 'copy')}${status(p) === 'ARCHIVED' ? btn('restore', 'Restore', 'rocket') : btn('archive', 'Archive', 'archive')}${btn('delete', 'Delete', 'trash')}</div></article>`;

  function compare(list) {
    const row = (l, f) => `<tr><th scope="row">${l}</th>${list.map((p) => `<td>${esc(f(p))}</td>`).join('')}</tr>`;
    return `<h2 class="card-title">Compare plans</h2><div class="cmp-wrap"><table class="tbl"><thead><tr><th>Limit or feature</th>${list.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
      ${row('Price', priceText)}${LIMITS.map(([k, l]) => row(l, (p) => limit(p[k]))).join('')}${row('White-label', (p) => ({ BASIC: 'Basic', FULL: 'Full' })[p.whiteLabel] || 'None')}${FEATURES.map(([k, l]) => row(l, (p) => (p[k] ? '✓' : '-'))).join('')}</tbody></table></div>`;
  }

  function draw() {
    const list = plans.filter((p) => !st.status || status(p) === st.status).sort((a, b) => a.tier - b.tier);
    $('plans').innerHTML = list.length ? list.map(card).join('') : '<div class="card k-state" style="grid-column:1/-1"><h3>No plans found</h3><p>Change the status filter or create a plan.</p></div>';
    $('compare').innerHTML = list.length ? compare(list) : ''; $('compare').classList.toggle('hidden', !list.length);
    const total = plans.reduce((t, p) => t + mrr(p), 0), paying = agencies.filter((a) => a.mrr > 0 && (a.currency || 'INR') === st.cur).length;
    const top = [...plans].sort((a, b) => subs(b).length - subs(a).length)[0];
    $('kpis').innerHTML = SA.kpi('Active plans', plans.filter((p) => status(p) === 'ACTIVE').length, 'layers') + SA.kpi('Plan MRR', KUI.money(total, st.cur), 'wallet') + SA.kpi('Average per paying agency', KUI.money(paying ? total / paying : 0, st.cur), 'trend') + SA.kpi('Most subscribed', top && subs(top).length ? esc(top.name) : '-', 'users');
  }

  function form(p, copy) {
    const edit = p && !copy;
    const num = (name, label, value, o = {}) => ({ name, label, type: 'number', value, validate: (v) => (v < 0 ? 'Enter 0 or more.' : ''), ...o });
    KModal.form({ size: 'lg', title: edit ? `Edit ${p.name}` : copy ? `Duplicate ${p.name}` : 'New plan', subtitle: edit && subs(p).length ? `${subs(p).length} agencies are on this plan. Changes can affect them.` : 'Pricing, limits and features', icon: 'layers', submitLabel: edit ? 'Save plan' : 'Create plan', successMessage: 'Plan saved', fields: [
      { section: 'Basics' },
      { name: 'name', label: 'Plan name', required: true, value: copy ? p.name + ' copy' : p?.name, validate: (v) => (plans.some((x) => x.name.toLowerCase() === v.trim().toLowerCase() && !(edit && x.id === p.id)) ? 'A plan with this name already exists.' : '') },
      num('tier', 'Tier (1 is lowest)', p?.tier ?? plans.length + 1, { required: true }),
      { name: 'description', label: 'Short description', type: 'textarea', value: p?.description },
      { name: 'status', label: 'Status', type: 'select', required: true, options: Object.entries(STATUS).map(([value, v]) => ({ value, label: v[0] })), value: copy || !p ? 'DRAFT' : status(p) },
      num('trialDays', 'Free trial days', p?.trialDays ?? 14),
      { name: 'isPublic', label: 'Show on sign-up page', type: 'toggle', value: p?.isPublic ?? true },
      { name: 'popular', label: 'Mark as most popular', type: 'toggle', value: edit && p.popular },
      { section: 'Monthly price' }, ...CUR.map((c) => num('price_' + c, c, p?.prices?.[c])),
      num('yearlyDiscount', 'Yearly discount (%)', p?.yearlyDiscount ?? 0, { validate: (v) => (v < 0 || v > 90 ? 'Enter 0 to 90.' : '') }),
      { section: 'Extra client rate per month' }, ...CUR.map((c) => num('rate_' + c, c, p?.extraClientRates?.[c])),
      { section: 'Limits (empty means unlimited)' }, ...LIMITS.map(([k, l]) => num(k, l, p?.[k], { required: k === 'includedClients' })),
      { section: 'Features' },
      { name: 'whiteLabel', label: 'White-label level', type: 'select', options: [{ value: 'NONE', label: 'None' }, { value: 'BASIC', label: 'Basic' }, { value: 'FULL', label: 'Full' }], value: p?.whiteLabel || 'NONE' },
      ...FEATURES.map(([name, label]) => ({ name, label, type: 'toggle', value: p?.[name] }))],
      onSubmit: async (v) => {
        const body = { prices: {}, extraClientRates: {} };
        Object.entries(v).forEach(([k, x]) => { const m = k.match(/^(price|rate)_(.+)$/); if (!m) body[k] = x; else if (x != null) body[m[1] === 'price' ? 'prices' : 'extraClientRates'][m[2]] = x; });
        body.name = body.name.trim();
        if (body.status === 'ACTIVE' && !Object.keys(body.prices).length) { KModal.toast({ type: 'error', message: 'Add at least one price before activating.' }); throw { fields: { price_INR: 'Add a price.' } }; }
        if (body.popular) for (const x of plans.filter((x) => x.popular && !(edit && x.id === p.id))) await KunashApi.put(`${URL_}/${x.id}`, { ...x, popular: false });
        edit ? await KunashApi.put(`${URL_}/${p.id}`, body) : await KunashApi.post(URL_, body);
        load();
      } });
  }

  function view(p) {
    SA.infoForm({ title: p.name, subtitle: p.description || 'Plan details', icon: 'layers', submitLabel: 'Edit plan', rows: [
      ['Price', priceText(p)], ['Status', STATUS[status(p)][0]], ['Agencies', subs(p).map((a) => a.name).join(', ') || 'None'], ['MRR', KUI.money(mrr(p), st.cur)], ...LIMITS.map(([k, l]) => [l, limit(p[k])]), ['Features', FEATURES.filter(([k]) => p[k]).map(([, l]) => l).join(', ') || 'None']],
      onSubmit: async () => { setTimeout(() => form(p)); } });
  }

  function change(p, kind) {
    const n = subs(p).length;
    if (kind === 'delete' && n) return KModal.toast({ type: 'error', message: `${n} agencies use this plan. Archive it instead.` });
    const [label, note, done] = { archive: ['Archive', 'New agencies cannot pick it. Current subscribers stay on it.', 'archived'], restore: ['Restore', 'The plan becomes active again.', 'restored'], delete: ['Delete', 'This cannot be undone.', 'deleted'] }[kind];
    SA.infoForm({ title: `${label} ${p.name}?`, subtitle: note, icon: 'layers', submitLabel: label, danger: kind !== 'restore', rows: [['Plan', p.name], ['Agencies on this plan', n]],
      onSubmit: async () => {
        kind === 'delete' ? await KunashApi.del(`${URL_}/${p.id}`) : await KunashApi.put(`${URL_}/${p.id}`, { ...p, status: kind === 'archive' ? 'ARCHIVED' : 'ACTIVE', popular: false });
        KModal.toast({ type: 'success', message: `Plan ${done}` }); load();
      } });
  }

  function csv() {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const out = [['Plan', 'Status', 'Price', 'Agencies', ...LIMITS.map((l) => l[1])], ...plans.map((p) => [p.name, status(p), priceText(p), subs(p).length, ...LIMITS.map(([k]) => limit(p[k]))])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map((l) => l.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'plans.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  async function load() {
    $('plans').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:200px"></div></div>').join('');
    try {
      const [list, ag] = await Promise.all([KunashApi.get(URL_), KunashApi.getPage('/api/admin/agencies', { page: 1, size: 100000 })]);
      plans = list || []; agencies = ag.content || []; draw();
    } catch (e) { SA.errorState($('plans'), e, load); }
  }
  ['cur', 'cycle', 'status'].forEach((k) => ($(k).onchange = () => { st[k] = $(k).value; draw(); }));
  $('add').onclick = () => form(); $('exp').onclick = csv;
  $('plans').onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    const p = plans.find((x) => String(x.id) === e.target.closest('[data-id]').dataset.id);
    if (a === 'view') view(p); else if (a === 'edit') form(p); else if (a === 'copy') form(p, true); else change(p, a);
  };
  load();
})();