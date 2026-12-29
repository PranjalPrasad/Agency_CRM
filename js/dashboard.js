/* GET /api/dashboard/summary -> { activeClients, postsThisWeek, pendingApprovals, leadsThisMonth, publishedThisMonth,
   weeklyLeads:[{date,value}], postStatus:[{label,value}], upcomingPosts:[], recentActivity:[], campaignSpend:{byCurrency:[{currency,spend,budget}]} } */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const COLORS = ['var(--brand-500)', 'color-mix(in srgb,var(--brand-500) 60%,#fff)', '#6B7280', '#D1D5DB'];
  const kc = (l, v, i, href) => `<a class="card kcard" href="${href}" style="color:inherit;text-decoration:none"><span class="k-tile">${KIcon(i, 20)}</span><div><small>${l}</small><br><b>${esc(String(v ?? 0))}</b></div></a>`;
  const QA = [['New post', 'megaphone', () => KComposer.open({})], ['Add client', 'users', () => KClientForm.open(null, () => (location.href = 'clients.html'))], ['Upload creative', 'upload', () => KCreativeForm.open(() => (location.href = 'creatives.html'))], ['Add lead', 'target', () => KLeadForm.open(null, () => (location.href = 'leads.html'))]];
  $('qa').innerHTML = QA.map(([l, i], n) => `<button class="qa" data-q="${n}"><span class="k-tile">${KIcon(i, 18)}</span>${l}</button>`).join('');
  $('qa').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) QA[b.dataset.q][2](); };
  if (!canEdit) $('qa').closest('.card').classList.add('hidden');
  const money = (v, c) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(v);
  const empty = '<p class="muted">Nothing to show yet.</p>';

  async function load() {
    try {
      const d = await KunashApi.get('/api/dashboard/summary');
      $('kpis').innerHTML = kc('Active clients', d.activeClients, 'users', 'clients.html') + kc('Posts this week', d.postsThisWeek, 'calendar', 'calendar.html?view=week') + /* APPROVAL-SKIP kc('Pending approvals', d.pendingApprovals, 'approve', 'calendar.html') +  */kc('Leads this month', d.leadsThisMonth, 'target', 'leads.html') + kc('Published this month', d.publishedThisMonth, 'megaphone', 'calendar.html') + kc('Team members', (KAccess.agency()?.users || []).filter((u) => !/^(SUPER_ADMIN|CLIENT_)/.test(u.role)).length || 4, 'user', 'users.html');

      const w = d.weeklyLeads || [], max = Math.max(1, ...w.map((x) => x.value));
      $('bar').innerHTML = w.length ? `<div class="bars">${w.map((x) => `<div><b>${x.value}</b><i style="height:${(x.value / max) * 78}%"></i>${new Date(x.date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</div>`).join('')}</div>` : empty;

      const ps = d.postStatus || [], total = ps.reduce((a, x) => a + x.value, 0); let at = 0;
      const stops = ps.map((x, i) => { const from = at; at += (x.value / total) * 100; return `${COLORS[i % 4]} ${from}% ${at}%`; }).join(',');
      $('donut').innerHTML = total ? `<div class="donut" style="background:conic-gradient(${stops})" role="img" aria-label="Posts by status"><span><b>${total}</b>posts</span></div>${ps.map((x, i) => `<div class="leg"><i style="background:${COLORS[i % 4]}"></i>${esc(x.label)}<b>${x.value}</b></div>`).join('')}` : empty;

      $('up').innerHTML = (d.upcomingPosts || []).slice(0, 5).map((p) => `<a class="item" href="calendar.html?date=${esc(String(p.scheduledAt).slice(0, 10))}"><div><b>${esc(p.caption || 'No caption')}</b><br><small class="muted">${esc(p.clientName || '')}, ${esc(KUI.dateTime(p.scheduledAt, p.timeZone))}</small></div><span class="tag">${esc(String(p.status).replace('_', ' ').toLowerCase())}</span></a>`).join('') || empty;
      $('act').innerHTML = (d.recentActivity || []).map((a) => `<div class="item"><span><b>${esc(a.user)}</b> ${esc(a.text)}</span><small class="muted">${esc(KUI.dateTime(a.at))}</small></div>`).join('') || empty;
      $('sp').innerHTML = (d.campaignSpend?.byCurrency || []).map((x) => { const pc = x.budget ? Math.min(100, Math.round((x.spend / x.budget) * 100)) : 0; return `<b style="font-size:26px">${money(x.spend, x.currency)}</b><div class="track"><i style="width:${pc}%"></i></div><p class="muted">${pc}% of ${money(x.budget, x.currency)} budget used</p>`; }).join('') || empty;
    } catch (e) {
      $('kpis').innerHTML = `<div class="card"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load;
    }
  }
  load();
})();