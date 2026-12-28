/* Client dashboard: banner, KPI cards, leads, campaigns, approvals, posts */
(async function () {
  const page = document.getElementById('page'), esc = (s) => KUI.esc(String(s ?? ''));
  const me = JSON.parse(localStorage.getItem('kunash.session') || '{}').user || {}, clientId = window.KAccess?.clientId || me.clientId;
  const money = (v) => '₹' + Math.round(v).toLocaleString('en-IN'), day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const get = async (p) => { try { const r = await (p === 'posts' ? KunashApi.get('/api/posts', { clientId }) : KunashApi.getPage('/api/' + p, { clientId, page: 1, size: 100 })); return r.content || r || []; } catch (e) { return []; } };
  page.textContent = 'Loading…';
  const [leads, camps, posts] = await Promise.all(['leads', 'campaigns', /* APPROVAL-SKIP 'approvals', */ 'posts'].map(get));
  const /* APPROVAL-SKIP pending = apps.filter((a) => a.status === 'PENDING'), */ spend = camps.reduce((n, c) => n + (+c.spend || 0), 0);
  const upcoming = [].concat(posts).filter((p) => new Date(p.scheduledAt) > new Date()).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)).slice(0, 5);
  const bar = (label, value, pct) => `<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:8px"><span>${label}</span><b>${value}</b></div><div style="height:8px;border-radius:9px;background:var(--brand-100)"><div style="height:8px;border-radius:9px;width:${Math.min(100, pct)}%;background:var(--brand-500)"></div></div></div>`;
  const box = (title, html, empty, link = '') => `<section class="card"><h2 class="card-title">${title}</h2>${html || `<p class="muted">${empty}</p>`}${link}</section>`;
  const stages = [...new Set(leads.map((l) => l.stage))].map((s) => [s, leads.filter((l) => l.stage === s).length]);
  const week = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return [d.toLocaleDateString('en-IN', { weekday: 'short' }), leads.filter((l) => new Date(l.receivedAt).toDateString() === d.toDateString()).length]; });
  const top = Math.max(1, ...week.map((w) => w[1]));
  const trend = `<div style="display:flex;align-items:flex-end;gap:10px;height:150px">${week.map(([d, n]) => `<div style="flex:1;text-align:center"><b>${n}</b><div style="height:${Math.round((n / top) * 100)}px;border-radius:8px 8px 0 0;background:linear-gradient(var(--brand-500),var(--brand-600))"></div><span class="muted">${d}</span></div>`).join('')}</div>`;
  const quick = `<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px">${[/* APPROVAL-SKIP ['portal-approvals', 'Review approvals'],  */['portal-calendar', 'Content calendar'], ['portal-leads', 'My leads'], ['portal-payments', 'Invoices and payments']].map(([h, l]) => `<a class="btn" href="${h}.html">${l}</a>`).join('')}</div>`;
  page.innerHTML = `<section style="background:linear-gradient(120deg,var(--brand-500),var(--brand-600));color:#fff;border-radius:18px;padding:24px;margin-bottom:16px"><h1 style="margin:0;font-size:24px;color:#fff">Welcome, ${esc(me.name)}</h1>${/* APPROVAL-SKIP `<p style="margin:6px 0 0">${pending.length ? `${pending.length} item(s) are waiting for your approval.` : 'You have nothing waiting for approval.'}</p>` */ ''}</section>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-bottom:16px">${[['Total leads', leads.length], ['Active campaigns', camps.filter((c) => c.status === 'ACTIVE').length], ['Ad spend', money(spend)]/* APPROVAL-SKIP , ['Pending approvals', pending.length] */].map(([l, v]) => `<div class="card kcard"><div><small>${l}</small><b style="display:block;font-size:24px">${v}</b></div></div>`).join('')}</div>
  ${quick}
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">
  ${box('Leads in the last 7 days', trend, '')}
  ${box('Leads by stage', stages.map(([s, n]) => bar(esc(s), n, (n / leads.length) * 100)).join(''), 'No leads yet.', '<a href="portal-leads.html">See all leads</a>')}
  ${box('Campaign budget used', camps.map((c) => bar(esc(c.name), `${money(+c.spend || 0)} of ${money(+c.budget || 0)}`, c.budget ? (c.spend / c.budget) * 100 : 0)).join(''), 'No campaigns yet.')}
  ${/* APPROVAL-SKIP box('Waiting for your approval', pending.slice(0, 5).map((a) => `<p><b>${esc(a.title)}</b><br><span class="muted">${a.scheduledAt ? day(a.scheduledAt) : ''}</span></p>`).join(''), 'All done.', '<a href="portal-approvals.html">Open approvals</a>') */ ''}
  ${box('Upcoming posts', upcoming.map((p) => `<p><b>${esc(p.title || p.caption)}</b><br><span class="muted">${day(p.scheduledAt)}</span></p>`).join(''), 'No posts scheduled.')}
  </div>`;
})();
