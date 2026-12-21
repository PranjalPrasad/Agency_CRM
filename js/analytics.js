/* Analytics: GET /api/campaigns, /api/analytics/organic, /api/analytics/top-posts, /api/leads */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, clients = await KLookup.clients();
  const num = (n) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
  const inr = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN'), pct = (a, b) => (b ? ((a / b) * 100).toFixed(2) + '%' : '-'), per = (a, b) => (b ? inr(a / b) : '-');
  $('cl').insertAdjacentHTML('beforeend', clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join(''));
  let camps = [], seq = 0;
  const cp = { page: 1, size: 10 }, pp = { page: 1, size: 5 };
  const pager = (el, st, info, draw) => KPager.render($(el), info, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; draw(); });
  const table = (head, body) => (body.length ? `<div class="tw"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>` : '<p class="muted">No data for this selection.</p>');
  const bars = (rows) => { const max = Math.max(1, ...rows.map((r) => r[1])); return rows.map(([l, n]) => `<div class="arow"><span>${esc(l)}</span><div class="abarline"><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b></div>`).join(''); };
  const block = async (ids, fn) => { try { await fn(); } catch (e) { ids.forEach((i) => ($(i).innerHTML = `<p class="muted">${esc(e.message)}</p>`)); } };

  function load() {
    const my = ++seq, clientId = $('cl').value, platform = $('pf').value;
    const params = { clientId, platform, from: KUI.ymd(new Date(Date.now() - $('pr').value * 864e5)), to: KUI.ymd(new Date()) };
    const live = () => my === seq;
    block(['kpis', 'camp'], async () => {
      const r = await KunashApi.getPage('/api/campaigns', { size: 500, clientId }); if (!live()) return;
      camps = (r.content || []).filter((c) => !clientId || String(c.clientId) === clientId);
      const sum = (k) => camps.reduce((t, c) => t + (+c[k] || 0), 0), spend = sum('spend'), imp = sum('impressions'), clicks = sum('clicks'), leads = sum('leads');
      $('kpis').innerHTML = [['Ad spend', inr(spend), 'target'], ['Impressions', num(imp), 'chart'], ['Clicks', num(clicks), 'approve', 'CTR ' + pct(clicks, imp)], ['Ad leads', num(leads), 'users'], ['Cost per lead', per(spend, leads), 'clipboard']].map(([l, v, i, s]) => `<div class="card kcard"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div></div>`).join('');
      campTable();
    });
    function campTable() {
      const total = camps.length, pages = Math.max(1, Math.ceil(total / cp.size)); cp.page = Math.min(cp.page, pages);
      $('camp').innerHTML = table(['Campaign', 'Status', 'Spend', 'Budget used', 'Impressions', 'Clicks', 'CTR', 'CPC', 'Leads', 'CPL'], [...camps].sort((a, b) => b.spend - a.spend).slice((cp.page - 1) * cp.size, cp.page * cp.size).map((c) => `<tr data-id="${c.id}"><td><b>${esc(c.name)}</b><small>${esc(c.clientName || '')}</small></td><td>${KUI.chip(String(c.status).toLowerCase(), c.status === 'ACTIVE' ? 'ok' : 'draft')}</td><td>${inr(c.spend)}</td><td><div class="abarline"><i style="width:${Math.min(100, (c.spend / c.budget) * 100 || 0)}%"></i></div><small>${pct(c.spend, c.budget)}</small></td><td>${num(c.impressions)}</td><td>${num(c.clicks)}</td><td>${pct(c.clicks, c.impressions)}</td><td>${per(c.spend, c.clicks)}</td><td><b>${c.leads || 0}</b></td><td>${per(c.spend, c.leads)}</td></tr>`));
      pager('campPg', cp, { number: cp.page - 1, size: cp.size, totalElements: total, totalPages: pages }, campTable);
    }
    block(['g1', 'g2', 'org'], async () => {
      const r = await KunashApi.get('/api/analytics/organic', params); if (!live()) return; const s = r.summary || {};
      $('g1').innerHTML = KChart.line((r.audienceGrowth || []).map((d) => ({ label: String(d.date).slice(5), value: d.value })), { format: num });
      $('g2').innerHTML = KChart.bars2((r.reach || []).map((d) => ({ label: String(d.date).slice(5), a: d.reach, b: d.impressions })), [['a', 'Reach'], ['b', 'Impressions']], { format: num });
      $('org').innerHTML = [['Audience', 'audience'], ['Engagements', 'engagements'], ['Posts sent', 'postsSent'], ['Mentions', 'mentions']].map(([l, k]) => { const x = s[k] || {}; return `<div class="card"><small>${l}</small><b>${num(x.value)}</b>${x.change == null ? '' : KUI.chip(`${x.change >= 0 ? '+' : ''}${x.change}%`, x.change >= 0 ? 'ok' : 'err')}</div>`; }).join('');
    });
    block(['fun', 'src'], async () => {
      const count = async (key, list) => Promise.all(list.map(async ([v, l]) => [l, (await KunashApi.getPage('/api/leads', { size: 1, clientId, [key]: v })).totalElements || 0]));
      const [a, b] = await Promise.all([count('stage', [['NEW', 'New'], ['CONTACTED', 'Contacted'], ['QUALIFIED', 'Qualified'], ['PROPOSAL', 'Proposal'], ['WON', 'Won'], ['LOST', 'Lost']]), count('source', [['META_FORM', 'Meta form'], ['LINKEDIN_FORM', 'LinkedIn form'], ['SHEET_IMPORT', 'Sheet import'], ['MANUAL', 'Manual']])]);
      if (live()) { $('fun').innerHTML = bars(a); $('src').innerHTML = bars(b); }
    });
    postsTable();
    function postsTable() {
    block(['posts'], async () => {
      const r = await KunashApi.getPage('/api/analytics/top-posts', { ...params, page: pp.page, size: pp.size }); if (!live()) return;
      $('posts').innerHTML = table(['Post', 'Platform', 'Reach', 'Engagements', 'Rate'], (r.content || []).map((p) => `<tr><td><b>${esc(p.caption || '-')}</b></td><td>${KUI.chip(String(p.platform || '-').toLowerCase(), 'info')}</td><td>${num(p.reach)}</td><td>${num(p.engagements)}</td><td>${(+p.engagementRate || 0).toFixed(1)}%</td></tr>`));
      pager('postsPg', pp, r, postsTable);
    });
    }
  }
  $('camp').onclick = (e) => {
    const c = camps.find((x) => String(x.id) === e.target.closest('tr[data-id]')?.dataset.id); if (!c) return;
    const b = document.createElement('div'); b.className = 'kv2';
    b.innerHTML = [['Client', c.clientName], ['Objective', String(c.objective || '-').replace(/_/g, ' ').toLowerCase()], ['Budget', inr(c.budget)], ['Spend', inr(c.spend)], ['Impressions', num(c.impressions)], ['Clicks', num(c.clicks)], ['Leads', c.leads || 0], ['Cost per lead', per(c.spend, c.leads)]].map(([k, v]) => `<div><small>${k}</small>${esc(v ?? '-')}</div>`).join('');
    KModal.open({ title: c.name, icon: 'chart', body: b });
  };
  $('exp').onclick = () => {
    const keys = ['name', 'clientName', 'status', 'budget', 'spend', 'impressions', 'clicks', 'leads'], q = (v) => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [keys, ...camps.map((c) => keys.map((k) => c[k]))].map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'campaign-performance.csv'; a.click();
  };
  ['cl', 'pf', 'pr'].forEach((i) => ($(i).onchange = () => { cp.page = pp.page = 1; load(); }));
  load();
})();