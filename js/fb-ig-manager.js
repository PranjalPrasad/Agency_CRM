(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, iso = (d) => d.toISOString().slice(0, 10);
  const PL = { FACEBOOK: ['FB', ''], INSTAGRAM: ['IG', 'ig'] }; let accounts = [], channel = 'BOTH', acc = null, month = new Date(), posts = [], day = null;
  month.setDate(1);
  const vis = () => accounts.filter((a) => channel === 'BOTH' || a.platform === channel);
  function drawAccs() { const l = vis(); $('accs').innerHTML = l.length ? l.map((a) => `<button class="acc" data-id="${esc(a.id)}" aria-pressed="${acc && acc.id === a.id}"><span class="plat ${PL[a.platform][1]}">${PL[a.platform][0]}</span><span class="grow"><b>${esc(a.name)}</b><br><small class="caption">${esc(a.clientName || '')}</small></span></button>`).join('') : '<p class="muted">No connected accounts for this channel. <a href="social-accounts.html">Connect one</a></p>'; }
  function pick(a) { acc = a; drawAccs(); insights(); feed(); }
  async function insights() {
    if (!acc) { $('ins').innerHTML = ''; return; } $('ins').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:44px"></div></div>').join('');
    try { const i = await KunashApi.get(`/api/social-accounts/${acc.id}/insights`), f = (n) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(n ?? 0);
      $('ins').innerHTML = [['Followers', f(i.followers), i.followersChange], ['Reach', f(i.reach), i.reachChange], ['Engagement', (i.engagementRate ?? 0) + '%', i.engagementChange]].map(([l, v, ch]) => `<div class="card"><small class="muted">${l}</small><br><b>${v}</b>${ch != null ? ` <span class="chip chip-${ch >= 0 ? 'ok' : 'err'}">${ch >= 0 ? '+' : ''}${ch}%</span>` : ''}</div>`).join(''); }
    catch (e) { $('ins').innerHTML = `<div class="card k-state" style="grid-column:1/-1"><p>Insights are not available right now.</p></div>`; }
  }
  async function feed() {
    if (!acc) { $('feed').innerHTML = '<div class="k-state"><h3>Pick an account</h3><p>Posts for the chosen account appear here.</p></div>'; cal(); return; }
    $('feed').innerHTML = [1, 2, 3].map(() => '<div class="skel" style="height:84px;margin:10px 0"></div>').join('');
    const from = iso(month), to = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    try { const r = await KunashApi.get('/api/posts', { from, to, clientId: acc.clientId, accountId: acc.id, channel: acc.platform }); posts = Array.isArray(r) ? r : r.content || []; draw(); }
    catch (e) { $('feed').innerHTML = `<div class="k-state"><h3>We could not load posts</h3><p>${esc(e.message)}</p><button class="btn primary" id="rf">Retry</button></div>`; $('rf').onclick = feed; }
    cal();
  }
  function draw() {
    const l = posts.filter((p) => !day || String(p.scheduledAt).slice(0, 10) === day).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)); $('ft').textContent = day ? `Posts on ${day}` : 'Posts this month'; $('clr').classList.toggle('hidden', !day);
    $('feed').innerHTML = l.length ? l.map((p) => `<article class="post listrow"><div class="th" data-m="${esc(p.media?.[0]?.path || '')}">${KIcon('image', 26)}</div><div class="grow"><div class="row" style="gap:8px">${KUI.chip(String(p.status).replace('_', ' ').toLowerCase(), String(p.status).toLowerCase())}<small class="caption">${esc(KUI.dateTime(p.scheduledAt, p.timeZone))}</small></div><p>${esc(p.caption || 'No caption')}</p></div></article>`).join('')
      : '<div class="k-state"><h3>No posts here</h3><p>Schedule a post to see it in this feed.</p><button class="btn primary" data-new>New post</button></div>';
    $('feed').querySelectorAll('.th[data-m]').forEach((el) => { if (el.dataset.m) KunashApi.blobUrl(el.dataset.m).then((u) => { el.innerHTML = `<img alt="" src="${u}">`; }).catch(() => {}); });
  }
  function cal() {
    const y = month.getFullYear(), m = month.getMonth(), start = new Date(y, m, 1 - new Date(y, m, 1).getDay()), has = new Set(posts.map((p) => String(p.scheduledAt).slice(0, 10)));
    $('mt').textContent = month.toLocaleString(undefined, { month: 'long', year: 'numeric' });
    $('mc').innerHTML = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="h">${d}</span>`).join('') + Array.from({ length: 42 }, (_, i) => { const d = new Date(start.getTime() + i * 864e5), k = iso(d); return `<button type="button" data-d="${k}" class="${d.getMonth() !== m ? 'out' : ''} ${k === day ? 'on' : ''}" aria-label="${k}">${d.getDate()}${has.has(k) ? '<i></i>' : ''}</button>`; }).join('');
  }
  const newPost = (preset = {}) => (window.KComposer ? KComposer.open({ accountId: acc?.id, clientId: acc?.clientId, channel: acc?.platform, ...preset, onDone: feed }) : KModal.toast({ type: 'info', message: 'The composer arrives in the next module.' }));
  $('np').onclick = () => newPost(); $('feed').onclick = (e) => { if (e.target.closest('[data-new]')) newPost(); }; $('clr').onclick = () => { day = null; draw(); cal(); };
  $('ch').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; channel = b.dataset.c; $('ch').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); if (acc && !vis().includes(acc)) acc = null; drawAccs(); if (!acc && vis()[0]) pick(vis()[0]); else feed(); };
  $('accs').onclick = (e) => { const b = e.target.closest('[data-id]'); if (b) pick(accounts.find((a) => String(a.id) === b.dataset.id)); };
  $('mc').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; day = day === b.dataset.d ? null : b.dataset.d; draw(); cal(); };
  $('pm').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); day = null; feed(); }; $('nm').onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); day = null; feed(); };
  (async function boot() {
    $('accs').innerHTML = '<div class="skel" style="height:120px"></div>';
    try { const r = await KunashApi.getPage('/api/social-accounts', { size: 100, status: 'CONNECTED' }); accounts = (r.content || []).filter((a) => PL[a.platform]); drawAccs(); if (accounts[0]) pick(accounts[0]); else feed(); }
    catch (e) { $('accs').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rb">Retry</button></div>`; $('rb').onclick = boot; }
  })();
})();
