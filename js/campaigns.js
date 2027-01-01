/* GET /api/campaigns (paged: q,clientId,status,objective,from,to) | GET /api/campaigns/stats | POST/PUT /api/campaigns | POST /api/campaigns/{id}/pause|resume | GET /api/campaigns/{id}/insights | GET /api/ad-accounts?clientId= */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE'), clients = await KLookup.clients();
  const OBJ = [['LEAD_GENERATION', 'Lead Generation', 'Collect enquiries with instant forms', '🎯'], ['AWARENESS', 'Awareness', 'Reach more people', '📣'], ['TRAFFIC', 'Traffic', 'Send visitors to a page', '🚦'], ['ENGAGEMENT', 'Engagement', 'Get likes, comments, shares', '💬'], ['SALES', 'Sales', 'Drive purchases', '🛍️']];
  const OL = Object.fromEntries(OBJ.map((o) => [o[0], o[1]])), SC = { ACTIVE: ['Active', 'ok'], PAUSED: ['Paused', 'warn'], DRAFT: ['Draft', 'draft'], COMPLETED: ['Completed', 'info'], FAILED: ['Failed', 'err'] };
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-'), f = (n) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(n ?? 0);

  /* ---------- new campaign (3 steps) ---------- */
  function create() {
    let accounts = [];
    KModal.stepper({ title: 'New campaign', subtitle: 'Three quick steps', icon: 'megaphone', size: 'lg', finishLabel: 'Create campaign', successMessage: 'Campaign created', state: { objective: 'LEAD_GENERATION', budgetType: 'DAILY' },
      steps: [
        { title: 'Basics', render: (el, s) => {
            el.innerHTML = `<div class="k-form"><div class="field"><label for="c1">Client <span class="req">*</span></label><select class="select" id="c1"><option value="">Select a client</option>${clients.map((c) => `<option value="${esc(c.value)}" ${String(c.value) === String(s.clientId) ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select><div class="err"></div></div>
              <div class="field"><label for="c2">Ad account <span class="req">*</span></label><select class="select" id="c2"><option value="">Select a client first</option></select><div class="err"></div></div>
              <div class="field full"><label for="c3">Campaign name <span class="req">*</span></label><input class="input" id="c3" value="${esc(s.name || '')}"><div class="err"></div></div>
              <div class="field full"><span class="lbl">Objective</span><div id="ob" style="display:grid;gap:10px"></div></div>
              <div class="field"><label for="c4">Currency <span class="req">*</span></label><input class="input" id="c4" maxlength="3" value="${esc(s.currency || '')}" placeholder="INR"><div class="err"></div></div></div>`;
            const drawO = () => { el.querySelector('#ob').innerHTML = OBJ.map(([k, l, d, i], n) => `<button type="button" data-o="${k}" aria-pressed="${s.objective === k}" class="chbtn" style="${n === 0 ? 'padding:16px;width:100%;justify-content:flex-start;border-width:2px' : ''}"><span style="font-size:${n === 0 ? 28 : 20}px">${i}</span><span style="text-align:left"><b>${l}</b>${n === 0 ? ' <span class="chip chip-brand">Recommended</span>' : ''}<br><small class="caption">${d}</small></span></button>`).join(''); }; drawO();
            el.querySelector('#ob').onclick = (e) => { const b = e.target.closest('[data-o]'); if (b) { s.objective = b.dataset.o; drawO(); } };
            const loadAcc = async () => { const a = el.querySelector('#c2'); if (!s.clientId) { a.innerHTML = '<option value="">Select a client first</option>'; return; } a.innerHTML = '<option>Loading...</option>';
              try { accounts = (await KunashApi.get('/api/ad-accounts', { clientId: s.clientId })) || []; a.innerHTML = `<option value="">${accounts.length ? 'Select an ad account' : 'No ad accounts connected'}</option>` + accounts.map((x) => `<option value="${esc(x.id)}" ${String(x.id) === String(s.adAccountId) ? 'selected' : ''}>${esc(x.name)}</option>`).join(''); } catch (e) { a.innerHTML = '<option value="">Could not load</option>'; } };
            el.querySelector('#c1').onchange = (e) => { s.clientId = e.target.value; s.adAccountId = ''; loadAcc(); }; el.querySelector('#c2').onchange = (e) => { s.adAccountId = e.target.value; const a = accounts.find((x) => String(x.id) === s.adAccountId); if (a && a.currency) { s.currency = a.currency; el.querySelector('#c4').value = a.currency; } };
            el.querySelector('#c3').oninput = (e) => (s.name = e.target.value); el.querySelector('#c4').oninput = (e) => (s.currency = e.target.value.toUpperCase()); if (s.clientId) loadAcc(); },
          validate: (s, el) => { let bad = false; const m = (id, ok, msg) => { const fl = el.querySelector(id).closest('.field'); fl.classList.toggle('invalid', !ok); fl.querySelector('.err').textContent = ok ? '' : msg; if (!ok) bad = true; };
            m('#c1', !!s.clientId, 'Choose a client.'); m('#c2', !!s.adAccountId, 'Choose an ad account.'); m('#c3', !!(s.name || '').trim(), 'Give the campaign a name.'); m('#c4', /^[A-Z]{3}$/.test(s.currency || ''), 'Use a 3-letter currency code.'); return bad ? false : undefined; } },
        { title: 'Budget and schedule', render: (el, s) => {
            el.innerHTML = `<div class="k-form"><div class="field full"><span class="lbl">Budget type</span><div class="seg" role="group"><button type="button" data-b="DAILY" aria-pressed="${s.budgetType === 'DAILY'}">Daily</button><button type="button" data-b="LIFETIME" aria-pressed="${s.budgetType === 'LIFETIME'}">Lifetime</button></div></div>
              <div class="field"><label for="b1">Amount (${esc(s.currency)}) <span class="req">*</span></label><input class="input" id="b1" type="number" min="1" step="0.01" value="${esc(s.budget ?? '')}"><div class="err"></div></div><div></div>
              <div class="field"><label for="b2">Start date <span class="req">*</span></label><input class="input" id="b2" type="date" value="${esc(s.startDate || '')}"><div class="err"></div></div><div class="field"><label for="b3">End date ${s.budgetType === 'LIFETIME' ? '<span class="req">*</span>' : '(optional)'}</label><input class="input" id="b3" type="date" value="${esc(s.endDate || '')}"><div class="err"></div></div></div>`;
            el.querySelector('.seg').onclick = (e) => { const b = e.target.closest('[data-b]'); if (b) { s.budgetType = b.dataset.b; el.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', x === b)); el.querySelector('label[for=b3]').innerHTML = `End date ${s.budgetType === 'LIFETIME' ? '<span class="req">*</span>' : '(optional)'}`; } };
            el.querySelector('#b1').oninput = (e) => (s.budget = e.target.value); el.querySelector('#b2').oninput = (e) => (s.startDate = e.target.value); el.querySelector('#b3').oninput = (e) => (s.endDate = e.target.value); },
          validate: (s, el) => { let bad = false; const m = (id, ok, msg) => { const fl = el.querySelector(id).closest('.field'); fl.classList.toggle('invalid', !ok); fl.querySelector('.err').textContent = ok ? '' : msg; if (!ok) bad = true; };
            m('#b1', Number(s.budget) > 0, 'Enter a budget above zero.'); m('#b2', !!s.startDate, 'Pick a start date.'); m('#b3', !(s.budgetType === 'LIFETIME' && !s.endDate) && !(s.endDate && s.endDate < s.startDate), s.endDate ? 'End date must be after the start date.' : 'Lifetime budgets need an end date.'); return bad ? false : undefined; } },
        { title: 'Review', render: (el, s) => { const cl = clients.find((c) => String(c.value) === String(s.clientId)), ac = accounts.find((a) => String(a.id) === String(s.adAccountId));
            el.innerHTML = `<div class="card" style="background:var(--brand-50);box-shadow:none">${[['Client', cl?.label], ['Ad account', ac?.name], ['Name', s.name], ['Objective', OL[s.objective]], ['Budget', `${KUI.money(Number(s.budget), s.currency)} ${s.budgetType === 'DAILY' ? 'per day' : 'in total'}`], ['Dates', `${day(s.startDate)} to ${s.endDate ? day(s.endDate) : 'No end date'}`]].map(([k, v]) => `<div class="sumrow"><span class="muted">${k}</span><b>${esc(v || '-')}</b></div>`).join('')}</div><p class="caption" style="margin-top:10px">The campaign is created as a draft. Review it in Meta before going live.</p>`; } }],
      onFinish: async (s) => { await KunashApi.post('/api/campaigns', { clientId: s.clientId, adAccountId: s.adAccountId, name: s.name.trim(), objective: s.objective, currency: s.currency, budgetType: s.budgetType, budget: Number(s.budget), startDate: s.startDate, endDate: s.endDate || null }); load(); } });
  }
  /* ---------- detail drawer ---------- */
  function enquiry(r) {
    const field = (name, label, attrs = '') => `<label class="field">${label}<input class="input" name="${name}" ${attrs}></label>`;
    const form = KUI.el(`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">${field('name', 'Full name *', 'maxlength="150"')}${field('phone', 'Mobile number *', 'type="tel" maxlength="15"')}${field('email', 'Email', 'type="email" maxlength="190"')}${field('city', 'City', 'maxlength="100"')}<label class="field" style="grid-column:1/-1">Requirement<textarea class="input" name="notes" rows="3" maxlength="500"></textarea></label></div>`);
    let busy = false;
    KModal.open({ title: 'New enquiry', icon: 'user', body: form, footer: [{ label: 'Cancel' }, { label: 'Save enquiry', kind: 'primary', onClick: async (m) => {
      const v = Object.fromEntries([...form.querySelectorAll('[name]')].map((i) => [i.name, i.value.trim()]));
      if (busy) return;
      if (!v.name || !/^\+?[0-9 ]{10,15}$/.test(v.phone)) return KunashApi.showError(new Error('Enter the name and a valid mobile number.'));
      busy = true;
      try { await KunashApi.post('/api/leads', { ...v, email: v.email || null, clientId: r.clientId, campaignId: r.id }); m.close(true); }
      catch (e) { KunashApi.showError(e); } finally { busy = false; }
    } }] });
  }

  async function detail(r) {
    const b = document.createElement('div'); b.className = 'grid'; b.style.gap = '16px'; b.innerHTML = '<div class="skel" style="height:240px"></div>';
    // Lead forms ke andar se naya enquiry, isi campaign aur client ke naam
    b.addEventListener('click', (e) => { if (e.target.closest('[data-enq]')) enquiry(r); });
    KModal.open({ variant: 'drawer', size: 'lg', title: r.name, subtitle: `${r.clientName || ''} · ${OL[r.objective] || r.objective}`, icon: 'megaphone', body: b, footer: [{ label: 'Close' }] });
    try { const d = await KunashApi.get(`/api/campaigns/${r.id}/insights`), cur = d.currency || r.currency; let metric = 'spend';
      const fm = (m) => (v) => (m === 'spend' ? KUI.money(v, cur) : f(v));
      b.innerHTML = `<div class="row wrap" style="gap:8px">${KUI.chip(SC[r.status]?.[0] || r.status, SC[r.status]?.[1] || 'draft')}<span class="muted">${esc(day(r.startDate))} to ${esc(r.endDate ? day(r.endDate) : 'ongoing')}</span></div>
        <div class="mx">${[['Budget', KUI.money(r.budget || 0, cur)], ['Spent', KUI.money(r.spend || 0, cur)], ['Impressions', f(r.impressions)], ['Clicks', f(r.clicks)], ['CTR', r.impressions ? ((r.clicks / r.impressions) * 100).toFixed(2) + '%' : '-'], ['CPC', r.clicks ? KUI.money(r.spend / r.clicks, cur) : '-'], ['CPM', r.impressions ? KUI.money((r.spend / r.impressions) * 1000, cur) : '-'], ['Cost per lead', r.results ? KUI.money(r.spend / r.results, cur) : '-']].map(([k, v]) => `<div><small>${k}</small><b>${esc(String(v))}</b></div>`).join('')}</div>
        <div class="seg" id="mt" role="group" aria-label="Metric"><button data-m="spend" aria-pressed="true">Spend</button><button data-m="clicks" aria-pressed="false">Clicks</button><button data-m="leads" aria-pressed="false">Leads</button></div><div id="ch"></div>
        <div class="card" style="box-shadow:none;background:var(--brand-50)"><div class="row between"><div><small class="muted">Leads from this campaign</small><br><b style="font-size:22px">${d.leadsCount ?? 0}</b></div><a class="btn primary" href="leads.html?campaignId=${encodeURIComponent(r.id)}">View leads</a></div></div>
        <div><h4 class="card-title" style="margin-bottom:6px">Lead forms</h4><button type="button" class="btn primary" data-enq style="margin-bottom:8px">Add enquiry</button>${(d.leadForms || []).length ? d.leadForms.map((x) => `<div class="listrow">${KIcon('file', 18)}<b>${esc(x.name)}</b></div>`).join('') : '<p class="muted">No lead forms linked.</p>'}</div>`;
      const paint = () => { b.querySelector('#ch').innerHTML = KChart.line((d.daily || []).map((x) => ({ label: String(x.date).slice(5), value: x[metric] || 0 })), { format: fm(metric) }); }; paint();
      b.querySelector('#mt').onclick = (e) => { const x = e.target.closest('[data-m]'); if (!x) return; metric = x.dataset.m; b.querySelectorAll('#mt button').forEach((y) => y.setAttribute('aria-pressed', y === x)); paint(); };
    } catch (e) { b.innerHTML = `<div class="k-state"><p>${esc(e.message)}</p></div>`; }
  }
  const edit = (r) => KModal.form({ title: 'Edit campaign', subtitle: r.name, icon: 'edit', submitLabel: 'Save changes', successMessage: 'Campaign updated', fields: [{ name: 'name', label: 'Name', required: true, value: r.name, full: true }, { name: 'budget', label: `Budget (${r.currency})`, type: 'number', required: true, value: r.budget }, { name: 'endDate', label: 'End date', type: 'date', value: (r.endDate || '').slice(0, 10) }], onSubmit: async (v) => { await KunashApi.put('/api/campaigns/' + r.id, { ...r, ...v }); load(); } });

  /* ---------- list (same layout as Clients page) ---------- */
  const st = { page: 1, size: 10, q: '', clientId: '', status: '', objective: '' }; let seq = 0, rows = []; const picked = new Set();
  const toast = (message) => KModal.toast({ type: 'success', message });
  const empty = (x) => `<div class="k-state"><h3>${esc(x)}</h3></div>`;
  const ICON = { view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', pause: 'M8 5v14M16 5v14', resume: 'M7 4l13 8-13 8z' };
  const btn = (a, label) => `<button type="button" data-a="${a}" title="${label}" aria-label="${label}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[a]}"/></svg></button>`;
  const bar = () => { $('sel').classList.toggle('hidden', !picked.size); $('selN').textContent = `${picked.size} selected`; };
  const opts = (l) => l.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  $('fc').insertAdjacentHTML('beforeend', opts(clients.map((c) => [c.value, c.label])));
  /* agency / Super Admin ke apne campaigns, Leads ke 'Agency leads' tab jaisa */
  KunashApi.get('/api/leads/own-client').then(({ clientId }) => {
    const own = String(clientId || ''); if (!own || ![...$('fc').options].some((o) => o.value === own)) return;
    const bar = KUI.el('<div role="group" aria-label="Whose campaigns" style="display:flex;gap:8px;margin-bottom:12px"><button type="button" class="btn primary" data-w="">All campaigns</button><button type="button" class="btn" data-w="own">Our campaigns</button></div>');
    document.querySelector('main').prepend(bar);
    const mark = () => bar.querySelectorAll('button').forEach((x) => x.classList.toggle('primary', (x.dataset.w === 'own') === ($('fc').value === own)));
    bar.onclick = (e) => { const x = e.target.closest('[data-w]'); if (!x) return; $('fc').value = x.dataset.w === 'own' ? own : ''; $('fc').dispatchEvent(new Event('change')); };
    $('fc').addEventListener('change', mark);
  }).catch(() => {});
  const money = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v || 0);
  const amt = (v, cur) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur || 'INR', maximumFractionDigits: 0 }).format(v || 0);
  const pct = (a, b) => (b ? ((a / b) * 100).toFixed(2) + '%' : '-');
  $('fo').insertAdjacentHTML('beforeend', opts(OBJ.map((o) => [o[0], o[1]])));

  async function load() {
    const my = ++seq;
    try {
      const [r, s] = await Promise.all([KunashApi.getPage('/api/campaigns', st), KunashApi.get('/api/campaigns/stats')]);
      if (my !== seq) return;
      rows = r.content || [];
      if (!rows.length && st.page > 1) { st.page--; return load(); }
      picked.clear(); bar();
      const by = s.byCurrency || [], spend = by.reduce((t, x) => t + (x.spend || 0), 0), one = by.length === 1 ? by[0].currency : 'INR', mixed = by.length > 1;
      $('kpis').innerHTML = [['Amount spent', mixed ? by.map((x) => amt(x.spend, x.currency)).join(' · ') : amt(spend, one), 'wallet'], ['Impressions', f(s.impressions), 'eye'], ['Clicks', f(s.clicks), 'target'], ['CTR', pct(s.clicks, s.impressions), 'trend'], ['Leads', f(s.leads), 'users'], ['Cost per lead', !mixed && s.leads ? amt(spend / s.leads, one) : '-', 'megaphone']]
        .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${esc(String(v))}</b></div></div>`).join('');
      $('trend').innerHTML = (s.daily || []).length ? KChart.line(s.daily.map((x) => ({ label: String(x.date).slice(5), value: x.leads })), { format: f }) : empty('No trend data yet');
      $('top').innerHTML = (s.top || []).map((x) => `<div class="top"><span title="${esc(x.name)}">${esc(x.name)}</span><b>${f(x.leads)}</b></div>`).join('') || empty('No leads yet');
      const n = s.statusCounts || {};
      $('tabs').innerHTML = [['', 'All'], ...Object.entries(SC).filter(([k]) => k !== 'FAILED').map(([k, v]) => [k, v[0]])].map(([k, l]) => `<button type="button" role="tab" data-s="${k}" aria-selected="${st.status === k}">${l}${n[k || 'ALL'] != null ? ` (${n[k || 'ALL']})` : ''}</button>`).join('');
      $('tw').innerHTML = rows.length ? `<table class="tbl cmpg"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all on this page"></th>${['Campaign', 'Status', 'Budget used', 'Results', 'Clicks / CTR', 'Actions'].map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((c) => `<tr data-id="${esc(c.id)}"><td><input type="checkbox" class="pick" aria-label="Select ${esc(c.name)}"></td>
        <td><b>${esc(c.name)}</b><small>${esc(c.clientName || '-')} · ${esc(OL[c.objective] || c.objective)}</small><small>${esc(day(c.startDate))} to ${esc(c.endDate ? day(c.endDate) : 'ongoing')}</small></td><td>${KUI.chip(SC[c.status]?.[0] || c.status, SC[c.status]?.[1] || 'draft')}</td>
        <td class="pace">${amt(c.spend, c.currency)}<small>of ${amt(c.budget, c.currency)} ${c.budgetType === 'DAILY' ? 'per day' : 'total'}</small>${c.budgetType === 'DAILY' ? '' : KChart.meter(c.spend || 0, c.budget || 0)}</td>
        <td><b>${f(c.results)}</b> leads<small>${c.results ? amt(c.spend / c.results, c.currency) + ' per lead' : '-'}</small></td><td>${f(c.clicks)}<small>${pct(c.clicks, c.impressions)} CTR</small></td>
        <td><div class="ib">${btn('view', 'View')}${canEdit ? btn('edit', 'Edit') + (c.status === 'ACTIVE' ? btn('pause', 'Pause') : c.status === 'PAUSED' ? btn('resume', 'Resume') : '') : ''}</div></td></tr>`).join('')}</tbody></table>` : empty('No campaigns found');
      KPager.render($('pg'), { ...r, number: r.page ?? r.number }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; load(); });
    } catch (e) { $('tw').innerHTML = empty(e.message); }
  }
  async function change(list, action) {
    const from = action === 'pause' ? 'ACTIVE' : 'PAUSED', ok = list.filter((c) => c.status === from);
    if (!ok.length) return KModal.toast({ type: 'info', message: `No ${from.toLowerCase()} campaign selected.` });
    if (action === 'pause' && !(await KModal.confirm({ title: `Pause ${ok.length} campaign${ok.length > 1 ? 's' : ''}?`, message: 'Ads stop showing until you resume.', confirmLabel: 'Pause' }))) return;
    try { await Promise.all(ok.map((c) => KunashApi.post(`/api/campaigns/${c.id}/${action}`))); toast(action === 'pause' ? 'Paused' : 'Resumed'); }
    catch (e) { KunashApi.showError(e); }
    load();
  }
  async function history() {
    const b = document.createElement('div'); b.innerHTML = '<p class="muted">Loading...</p>';
    KModal.open({ variant: 'drawer', size: 'lg', title: 'Campaign history', subtitle: 'Who did what, and when', icon: 'clipboard', body: b, footer: [{ label: 'Close' }] });
    try { const r = await KunashApi.getPage('/api/campaigns/history', { page: 1, size: 30 }); b.innerHTML = r.content.length ? `<ol class="tline">${r.content.map((x) => `<li><b>${esc(x.action)}</b> <span class="muted">${esc(x.name)}</span><small style="display:block">${esc(x.by)}, ${esc(KUI.dateTime(x.at))}</small></li>`).join('')}</ol>` : '<p class="muted">No history yet. Changes will appear here.</p>'; }
    catch (e) { b.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  async function exportCsv() {
    try {
      const r = await KunashApi.getPage('/api/campaigns', { ...st, page: 1, size: 1000 });
      const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const csv = [['Campaign', 'Client', 'Objective', 'Status', 'Budget', 'Spend', 'Leads', 'Start', 'End'], ...r.content.map((c) => [c.name, c.clientName, OL[c.objective] || c.objective, c.status, c.budget, c.spend, c.results, c.startDate, c.endDate])].map((x) => x.map(cell).join(',')).join('\r\n');
      const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); l.download = 'campaigns.csv'; document.body.appendChild(l); l.click(); l.remove();
    } catch (e) { KunashApi.showError(e); }
  }
  $('tw').onclick = (e) => {
    if (e.target.id === 'all') $('tw').querySelectorAll('.pick').forEach((c) => (c.checked = e.target.checked));
    if (e.target.matches('#all,.pick')) { picked.clear(); $('tw').querySelectorAll('.pick:checked').forEach((c) => picked.add(c.closest('tr').dataset.id)); return bar(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return; const c = rows.find((x) => String(x.id) === tr.dataset.id), a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'pause' || a === 'resume') change([c], a); else if (a === 'edit') edit(c); else if (a === 'view') detail(c);
  };
  const chosen = () => rows.filter((c) => picked.has(String(c.id)));
  $('bpause').onclick = () => change(chosen(), 'pause'); $('bres').onclick = () => change(chosen(), 'resume');
  $('add').onclick = create; $('hist').onclick = history; $('exp').onclick = exportCsv;
  if (!canEdit) { $('add').classList.add('hidden'); $('bpause').classList.add('hidden'); $('bres').classList.add('hidden'); }
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; load(); }, 400);
  $('tabs').onclick = (e) => { const t = e.target.closest('[data-s]'); if (t) { st.status = t.dataset.s; st.page = 1; load(); } };
  for (const [id, k] of [['fc', 'clientId'], ['fo', 'objective']]) $(id).onchange = () => { st[k] = $(id).value; st.page = 1; load(); };
  $('clr').onclick = () => { Object.assign(st, { page: 1, q: '', clientId: '', status: '', objective: '' }); $('q').value = $('fc').value = $('fo').value = ''; load(); };
  load();
})();