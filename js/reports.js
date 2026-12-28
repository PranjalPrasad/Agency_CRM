/* Reports. Real backend: GET/POST /api/reports, /preview, /{id}/pdf, /{id}/send, /{id}/schedule. Demo mode saves in this browser. */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, only = window.KAccess?.clientId, clients = (await KLookup.clients()).filter((c) => !only || String(c.value) === String(only)), f = (n) => new Intl.NumberFormat().format(n ?? 0), day = (d) => (d ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d)) : '-');
  const SEC = [['organic', 'Organic metrics'], ['campaigns', 'Campaign performance'], ['leads', 'Leads'], ['payments', 'Payments']], ST = { READY: ['Ready', 'ok'], GENERATING: ['Generating', 'info'], FAILED: ['Failed', 'err'] };
  const mailOk = (l) => l.length && l.every((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)), DEMO = !!window.DEMO, KEY = 'kunash.reports.v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const write = (list) => { if (window.KAccess && (KAccess.viewOnly || KAccess.expired() || !KAccess.can('reports', 'edit'))) throw new Error('You cannot change reports right now.'); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { throw new Error('Browser storage is full. The report was not saved.'); } };
  const patch = (id, v) => write(read().map((r) => (r.id === id ? { ...r, ...v } : r)));

  async function demoData({ clientId, from, to }) {
    const inRange = (d) => { const x = String(d || '').slice(0, 10); return x >= from && x <= to; }, mine = (x) => String(x.clientId) === String(clientId);
    const [c, o, inv, leads, agency] = await Promise.all([KunashApi.getPage('/api/campaigns', { size: 500, clientId }), KunashApi.get('/api/analytics/organic', { clientId, from, to }), KunashApi.getPage('/api/invoices', { size: 500, clientId }), window.KLeadStore ? KLeadStore.all() : [], KunashApi.get('/api/agency/me')]);
    const s = o.summary || {}, L = leads.filter((l) => mine(l) && inRange(l.receivedAt)), src = {};
    L.forEach((l) => { const k = String(l.source || 'Other').replace(/_/g, ' ').toLowerCase(); src[k] = (src[k] || 0) + 1; });
    return { branding: agency?.branding || { name: agency?.name }, client: { name: clients.find((x) => String(x.value) === String(clientId))?.label },
      organic: { audience: s.audience?.value, engagements: s.engagements?.value, postsSent: s.postsSent?.value, reach: (o.reach || []).reduce((t, x) => t + (x.reach || 0), 0) },
      campaigns: (c.content || []).filter(mine), leads: { total: L.length, bySource: Object.entries(src).map(([source, count]) => ({ source, count })) },
      payments: (inv.content || []).filter((x) => mine(x) && x.status === 'PAID' && inRange(x.issueDate)).map((x) => ({ number: x.number, date: x.issueDate, amount: x.amount, currency: x.currency || 'INR' })) };
  }
  const preview = (v) => (DEMO ? demoData(v) : KunashApi.post('/api/reports/preview', v));
  const all = async () => (DEMO ? read().filter((r) => !only || String(r.clientId) === String(only)) : (await KunashApi.getPage('/api/reports', { size: 500, sort: 'createdAt,desc' })).content || []);

  function reportHtml(d, sections, from, to) {
    const b = d.branding || {}, c = b.colors || {}, st = Object.entries(c).map(([k, v]) => `--brand-${k}:${v}`).join(';'), money = (v, cur) => KUI.money(v || 0, cur);
    const tbl = (head, rows) => `<div class="k-scroll"><table class="k-table" style="min-width:420px"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="muted">No data for this period.</td></tr>`}</tbody></table></div>`;
    let h = `<div style="${st};border:1px solid var(--line);border-radius:20px;overflow:hidden;background:var(--card-solid)"><div style="display:flex;gap:14px;align-items:center;padding:18px 22px;background:var(--brand-50);border-bottom:4px solid var(--brand-500)"><span id="rl" class="k-badge" style="width:44px;height:44px;border-radius:12px">${esc(KUI.initials(b.name))}</span><div><b style="font-size:16px">${esc(b.name || '')}</b><br><small class="muted">${esc(b.reportHeader || 'Performance report')} · ${esc(d.client?.name || '')}</small></div><span class="grow"></span><small class="muted">${esc(day(from))} to ${esc(day(to))}</small></div><div style="padding:20px 22px;display:grid;gap:22px">`;
    { const cs = d.campaigns || [], sum = (k) => cs.reduce((t, r) => t + (+r[k] || 0), 0), cur = cs[0]?.currency || 'INR', one = cs.every((r) => (r.currency || 'INR') === cur), leads = sum('leads'); h += `<section><h4 class="card-title" style="margin-bottom:8px">Summary</h4><div class="rsum">${[['Ad spend', one ? money(sum('spend'), cur) : '-'], ['Clicks', f(sum('clicks'))], ['Ad leads', f(leads)], ['Cost per lead', one && leads ? money(sum('spend') / leads, cur) : '-']].map(([l, v]) => `<div class="tile"><small class="muted">${l}</small><b style="font-size:18px;display:block">${v}</b></div>`).join('')}</div><p class="caption">Campaign figures are totals to date.</p><h4 style="margin:10px 0 4px">Spend by campaign</h4>${bars(cs.slice(0, 6).map((r) => [r.name, +r.spend || 0]))}</section>`; }
    if (sections.includes('organic')) { const o = d.organic || {}; h += `<section><h4 class="card-title" style="margin-bottom:8px">Organic metrics</h4><div class="grid g-4" style="gap:12px">${[['Audience', o.audience], ['Reach', o.reach], ['Engagements', o.engagements], ['Posts sent', o.postsSent]].map(([l, v]) => `<div class="tile"><small class="muted">${l}</small><b style="font-size:18px;display:block">${f(v)}</b></div>`).join('')}</div></section>`; }
    if (sections.includes('campaigns')) h += `<section><h4 class="card-title" style="margin-bottom:8px">Campaign performance</h4>${tbl(['Campaign', 'Spend', 'Clicks', 'Leads', 'CPC'], (d.campaigns || []).map((r) => `<tr><td>${esc(r.name)}</td><td>${money(r.spend, r.currency)}</td><td>${f(r.clicks)}</td><td>${f(r.leads)}</td><td>${r.clicks ? money(r.spend / r.clicks, r.currency) : '-'}</td></tr>`))}<p class="caption" style="margin-top:6px">CPC = spend divided by clicks, in each campaign's own currency.</p></section>`;
    if (sections.includes('leads')) h += `<section><h4 class="card-title" style="margin-bottom:8px">Leads</h4><p><b>${f(d.leads?.total)}</b> leads received.</p>${tbl(['Source', 'Leads'], (d.leads?.bySource || []).map((r) => `<tr><td>${esc(r.source)}</td><td>${f(r.count)}</td></tr>`))}</section>`;
    if (sections.includes('payments')) h += `<section><h4 class="card-title" style="margin-bottom:8px">Payments</h4>${tbl(['Invoice', 'Date', 'Amount'], (d.payments || []).map((r) => `<tr><td>${esc(r.number)}</td><td>${esc(day(r.date))}</td><td>${money(r.amount, r.currency)}</td></tr>`))}</section>`;
    return h + `</div><div style="padding:12px 22px;border-top:1px solid var(--line);color:var(--ink-600);font-size:11px">${esc(b.reportFooter || '')}</div></div>`;
  }


  const st = { page: 1, size: 10 }; let list = [], shown = [];
  function draw() {
    const q = $('q').value.trim().toLowerCase(), c = $('fc').value, t = $('ft').value;
    const rows = list.filter((r) => (!q || String(r.name).toLowerCase().includes(q)) && (!c || String(r.clientId) === c) && (!t || (t === 'sch' ? r.schedule : !r.schedule)));
    const pages = Math.max(1, Math.ceil(rows.length / st.size)); st.page = Math.min(st.page, pages); shown = rows.slice((st.page - 1) * st.size, st.page * st.size);
    $('tw').innerHTML = shown.length ? `<table class="tbl"><thead><tr><th>Report</th><th>Client</th><th>Period</th><th>Type</th><th>Status</th><th>Last sent</th><th>Actions</th></tr></thead><tbody>${shown.map((r, i) => `<tr data-i="${i}"><td><b>${esc(r.name)}</b><small>${r.sample ? 'Sample, ' : ''}created ${esc(day(r.createdAt))}</small></td><td>${esc(r.clientName || '-')}</td><td>${esc(day(r.from))} to ${esc(day(r.to))}</td><td>${r.schedule ? KUI.chip(String(r.schedule.frequency).toLowerCase(), 'info') : KUI.chip('one-off', 'draft')}</td><td>${KUI.chip(ST[r.status]?.[0] || r.status, ST[r.status]?.[1] || 'draft')}</td><td>${esc(day(r.sentAt))}</td><td><div class="ib">${[['view', 'eye', 'View'], ['pdf', 'download', 'Download PDF'], ['send', 'mail', 'Send'], ['sch', 'calendar', 'Schedule']].map(([a, ic, l]) => `<button data-a="${a}" title="${l}" aria-label="${l}">${KIcon(ic, 15)}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table>` : '<div class="k-state"><h3>No reports found</h3><p>Create a report for any client and period.</p></div>';
    KPager.render($('pg'), { number: st.page - 1, size: st.size, totalElements: rows.length, totalPages: pages }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; draw(); });
  }
  /* demo sample reports, pehli baar khali ho to */
  async function seed() {
    if (!DEMO || read().length || !clients.length) return;
    const out = [];
    for (let i = 0; i < 14; i++) {
      const c = clients[i % clients.length], end = new Date(Date.now() - i * 12 * 864e5);
      const v = { clientId: c.value, from: KUI.ymd(new Date(end - 30 * 864e5)), to: KUI.ymd(end), sections: ['organic', 'campaigns', 'leads'] };
      out.push({ ...v, id: Date.now() - i, name: `${c.label} report, ${day(v.from)} to ${day(v.to)}`, clientName: c.label, status: i === 5 ? 'FAILED' : i === 1 ? 'GENERATING' : 'READY', createdAt: end.toISOString(), sentAt: i > 1 && i % 3 === 0 ? end.toISOString() : '', schedule: i % 4 === 2 ? { frequency: i % 8 === 2 ? 'MONTHLY' : 'WEEKLY', recipients: ['client@example.com'] } : null, data: await demoData(v), sample: true });
    }
    write(out);
  }
  const bars = (rows, fmt = f) => { const max = Math.max(1, ...rows.map((r) => r[1])); return rows.map(([l, n]) => `<div class="rrow"><span title="${esc(l)}">${esc(l)}</span><div class="rline"><i style="width:${(n / max) * 100}%"></i></div><b>${fmt(n)}</b></div>`).join('') || '<p class="muted">No data yet.</p>'; };
  async function charts() {
    const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return [KUI.ymd(d).slice(0, 7), d.toLocaleDateString(undefined, { month: 'short' })]; });
    const counts = months.map(([k]) => list.filter((r) => KUI.ymd(new Date(r.createdAt)).slice(0, 7) === k).length), max = Math.max(1, ...counts);
    $('gm').innerHTML = `<div class="rcols">${months.map(([, l], i) => `<div><b>${counts[i]}</b><i style="height:${(counts[i] / max) * 110 + 2}px"></i><small>${l}</small></div>`).join('')}</div>`;
    try {
      const camps = (await KunashApi.getPage('/api/campaigns', { size: 500 })).content || [];
      const by = (key) => clients.map((c) => [c.label, camps.filter((x) => String(x.clientId) === String(c.value)).reduce((t, x) => t + (+x[key] || 0), 0)]).filter((r) => r[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);
      $('gs').innerHTML = bars(by('spend'), (n) => '₹' + new Intl.NumberFormat('en-IN', { notation: 'compact' }).format(n));
      $('gl').innerHTML = bars(by('leads'));
    } catch (e) { $('gs').innerHTML = $('gl').innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  async function refresh() {
    try { list = await all(); } catch (e) { KunashApi.showError(e); list = []; }
    const month = new Date().toISOString().slice(0, 7);
    $('kpis').innerHTML = [['Total reports', list.length, 'clipboard'], ['Ready', list.filter((r) => r.status === 'READY').length, 'approve'], ['Scheduled', list.filter((r) => r.schedule).length, 'calendar'], ['Sent', list.filter((r) => r.sentAt).length, 'target'], ['Created this month', list.filter((r) => String(r.createdAt).startsWith(month)).length, 'chart']].map(([l, v, i]) => `<div class="card kcard"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    draw(); charts();
  }
  function create() {
    const b = document.createElement('div'); b.className = 'rbody';
    b.innerHTML = `<div class="rsum"><label class="field">Client<select class="select" data-c><option value="">Choose client</option>${clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('')}</select></label><label class="field">From<input class="input" type="date" data-from value="${KUI.ymd(new Date(Date.now() - 30 * 864e5))}"></label><label class="field">To<input class="input" type="date" data-to value="${KUI.ymd(new Date())}"></label></div>
      <div class="acts">${SEC.map(([k, l]) => `<label class="chk"><input type="checkbox" value="${k}" ${k === 'payments' ? '' : 'checked'}> ${l}</label>`).join('')}</div><div data-out></div>`;
    const values = () => {
      const v = { clientId: b.querySelector('[data-c]').value, from: b.querySelector('[data-from]').value, to: b.querySelector('[data-to]').value, sections: [...b.querySelectorAll('input:checked')].map((i) => i.value) };
      const bad = !v.clientId ? 'Choose a client.' : !v.from || !v.to || v.to < v.from ? 'Choose a valid date range.' : !v.sections.length ? 'Pick at least one section.' : '';
      if (bad) { KModal.toast({ type: 'error', message: bad }); return null; } return v;
    };
    let run = 0, busy = false; b.onchange = () => { run++; b.querySelector('[data-out]').innerHTML = ''; };
    KModal.open({ title: 'Create report', icon: 'clipboard', size: 'lg', body: b, footer: [{ label: 'Cancel' },
      { label: 'Preview', onClick: async () => { const v = values(); if (!v) return; const mine = ++run; try { const d = await preview(v); if (mine === run) b.querySelector('[data-out]').innerHTML = reportHtml(d, v.sections, v.from, v.to); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Generate report', kind: 'primary', onClick: async (m) => {
        const v = values(); if (!v || busy) return; busy = true;
        try {
          if (DEMO) { const data = await demoData(v); write([{ ...v, id: Date.now(), name: `${data.client.name} report, ${day(v.from)} to ${day(v.to)}`, clientName: data.client.name, status: 'READY', createdAt: new Date().toISOString(), data }, ...read()]); }
          else await KunashApi.post('/api/reports', v);
          KModal.toast({ type: 'success', message: 'Report created' }); m.close(true); refresh();
        } catch (e) { KunashApi.showError(e); } finally { busy = false; }
      } }] });
  }
  /* demo keeps a snapshot; the real backend is asked for a fresh preview */
  const htmlOf = async (r) => reportHtml(r.data || (await preview({ clientId: r.clientId, from: r.from, to: r.to, sections: r.sections })), r.sections || SEC.map((x) => x[0]), r.from, r.to);
  async function view(r) { const b = document.createElement('div'); b.innerHTML = await htmlOf(r); KModal.open({ title: r.name, icon: 'eye', size: 'lg', body: b }); }
  async function pdf(r) {
    if (!DEMO) return KunashApi.download(`/api/reports/${r.id}/pdf`, {}, `${r.name}.pdf`);
    const w = window.open('', '_blank'); if (!w) throw new Error('Allow pop-ups to save the PDF.');
    w.document.write(`<title>${esc(r.name)}</title><link rel="stylesheet" href="${new URL('css/app.css', location.href)}"><link rel="stylesheet" href="${new URL('css/reports.css', location.href)}"><body>${await htmlOf(r)}`);
    w.document.close(); w.onload = () => {
      const ag = window.KAccess?.agency(), b = JSON.parse((ag && ag.id !== 'hq' && localStorage.getItem('kunash.branding.' + ag.id)) || '{}'), c = b.primary || '#E8630A';
      w.document.head.insertAdjacentHTML('beforeend', `<style>body{padding:24px}th{background:${c}!important;color:#fff!important}h1,h2,h3{color:${c}}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>`);
      w.document.body.insertAdjacentHTML('afterbegin', `<header style="display:flex;justify-content:space-between;align-items:center;border-bottom:4px solid ${c};padding-bottom:12px;margin-bottom:18px">${b.logoUrl ? `<img src="${b.logoUrl}" style="max-height:56px">` : `<b style="font-size:20px">${esc(ag?.name || 'Kunash')}</b>`}<span>${esc(r.name)}</span></header>`);
      w.print();
    };
  }
  const emails = { name: 'recipients', label: 'Recipients', type: 'tags', required: true, help: 'Type an email and press Enter', validate: (v) => (mailOk(v) ? '' : 'Every recipient must be a valid email.') };
  const send = (r) => KModal.form({ title: 'Send by email', subtitle: r.name, icon: 'mail', submitLabel: DEMO ? 'Mark as sent' : 'Send report', successMessage: DEMO ? 'Demo: marked as sent, no email went out' : 'Report sent', fields: [emails, { name: 'message', label: 'Message (optional)', type: 'textarea' }],
    onSubmit: async (v) => { if (DEMO) patch(r.id, { sentAt: new Date().toISOString(), sentTo: v.recipients }); else await KunashApi.post(`/api/reports/${r.id}/send`, v); refresh(); } });
  const schedule = (r) => KModal.form({ title: 'Schedule this report', subtitle: DEMO ? 'Demo: the schedule is saved but nothing is sent' : 'Send automatically', icon: 'calendar', submitLabel: 'Save schedule', successMessage: 'Schedule saved', fields: [{ name: 'frequency', label: 'How often', type: 'select', required: true, options: [{ value: 'WEEKLY', label: 'Every week' }, { value: 'MONTHLY', label: 'Every month' }], value: r.schedule?.frequency }, { ...emails, value: r.schedule?.recipients || [] }],
    onSubmit: async (v) => { if (DEMO) patch(r.id, { schedule: v }); else await KunashApi.post(`/api/reports/${r.id}/schedule`, v); refresh(); } });
  $('fc').insertAdjacentHTML('beforeend', clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join(''));
  ['q', 'fc', 'ft'].forEach((i) => ($(i).oninput = () => { st.page = 1; draw(); }));
  $('add').onclick = create;
  $('tw').onclick = async (e) => { const a = e.target.closest('[data-a]'); if (!a) return; const r = shown[a.closest('tr').dataset.i]; try { await { view, pdf, send, sch: schedule }[a.dataset.a](r); } catch (x) { KunashApi.showError(x); } };
  seed().catch((e) => KunashApi.showError(e)).then(refresh);
})();