/* GET /api/portal/overview (scoped to the logged-in client) -> { client:{name}, accounts:[{name,platform,status}], scheduled:{count,next:[{caption,scheduledAt,timeZone}]}, pendingApprovals, latestCampaign:{name,currency,spend,clicks,leads}, outstanding:[{currency,amount}] } */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, PL = KComposer.PL, AC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs attention', 'err'] };
  const box = (t, i, inner) => `<section class="card"><h2 class="card-title row" style="gap:10px;margin-bottom:10px"><span class="k-tile" style="width:36px;height:36px;font-size:18px">${KIcon(i)}</span>${t}</h2>${inner}</section>`;
  async function load() {
    $('cards').innerHTML = [1, 2, 3, 4, 5].map(() => '<div class="card"><div class="skel" style="height:110px"></div></div>').join('');
    try { const d = await KunashApi.get('/api/portal/overview'), lc = d.latestCampaign;
      $('cards').innerHTML =
        `<section class="card" style="grid-column:1/-1;background:linear-gradient(120deg,var(--brand-100),var(--card-solid))"><h2 style="font-size:20px;font-weight:700">Hello, ${esc(d.client?.name || 'there')}</h2><p class="muted">Here is where your content and results stand today.</p></section>` +
        box('Connected accounts', 'share', (d.accounts || []).length ? d.accounts.map((a) => { const [l, k] = AC[a.status] || [a.status, 'draft']; return `<div class="listrow"><span class="plat ${PL[a.platform]?.[1] || ''}">${PL[a.platform]?.[0] || '?'}</span><div class="grow"><b>${esc(a.name)}</b></div>${KUI.chip(l, k)}</div>`; }).join('') : '<p class="muted">No accounts connected yet.</p>') +
        box('Scheduled this month', 'calendar', `<b style="font-size:26px">${d.scheduled?.count ?? 0}</b> <span class="muted">posts</span>${(d.scheduled?.next || []).slice(0, 3).map((p) => `<div class="listrow"><div class="grow"><b>${esc((p.caption || 'Post').slice(0, 40))}</b><br><small class="caption">${esc(KUI.dateTime(p.scheduledAt, p.timeZone))}</small></div></div>`).join('')}<a href="portal-calendar.html" style="display:inline-block;margin-top:8px">Open calendar</a>`) +
        box('Pending approvals', 'approve', `<b style="font-size:26px">${d.pendingApprovals ?? 0}</b> <span class="muted">waiting for you</span><div style="margin-top:12px"><a class="btn primary" href="portal-approvals.html">Review now</a></div>`) +
        box('Latest campaign result', 'megaphone', lc ? `<b>${esc(lc.name)}</b><div class="kv" style="grid-template-columns:1fr;margin-top:6px"><div><span>Spend</span><b>${KUI.money(lc.spend, lc.currency)}</b></div><div><span>Clicks</span><b>${new Intl.NumberFormat().format(lc.clicks ?? 0)}</b></div><div><span>Leads</span><b>${new Intl.NumberFormat().format(lc.leads ?? 0)}</b></div></div><a href="portal-campaigns.html">All campaigns</a>` : '<p class="muted">No campaign results yet.</p>') +
        box('Outstanding payment', 'wallet', (d.outstanding || []).length ? d.outstanding.map((x) => `<b style="font-size:22px;display:block">${KUI.money(x.amount, x.currency)}</b>`).join('') + '<a href="portal-payments.html" style="display:inline-block;margin-top:8px">View invoices</a>' : '<p class="muted">You are all paid up. Thank you!</p>');
    } catch (e) { $('cards').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><h3>We could not load your home page</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
  }
  load();
})();
