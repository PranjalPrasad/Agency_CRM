/* js/fb-ig-manager.js : Facebook + Instagram page
   Layout: 5 stat cards -> month calendar with post pills + side panel -> posts table.
   API: GET /api/social-accounts?page&size            -> PageResponse (accounts)
        GET /api/social-accounts/{id}/insights        -> { followers, followersChange, reach, reachChange, engagementRate, engagementChange }  (optional)
        GET /api/social-accounts/{id}/quota           -> { used, limit }                                                                        (optional)
        GET /api/posts?from&to&clientId&accountId&channel -> posts of the visible month (date range only, never everything)              */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, iso = KUI.ymd, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const ICON = (n, s) => KIcon(n, s || 16), TABLE = 'fb-posts';
  const PL = { FACEBOOK: ['FB', '', 'Facebook'], INSTAGRAM: ['IG', 'ig', 'Instagram'] };
  const ACC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs reconnect', 'err'] };
  const STS = [['SCHEDULED', 'Scheduled'], ['PUBLISHED', 'Published'], /* APPROVAL-SKIP ['IN_APPROVAL', 'In approval'],  */['APPROVED', 'Approved'], ['DRAFT', 'Draft'], ['FAILED', 'Failed']];
  const SL = Object.fromEntries(STS);
  let accounts = [], channel = 'BOTH', acc = null, month = new Date(), posts = [], day = null, sfilter = '', insight, seq = 0, iseq = 0, loaded = false;
  const T = { page: 1, size: KPager.savedSize(TABLE, 10) }; let view = [];
  month.setDate(1);

  const badge = (p) => (PL[p] ? `<span class="plat ${PL[p][1]}">${PL[p][0]}</span>` : '');
  const fmt = (n) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n ?? 0);
  const dkey = (p) => String(p.scheduledAt).slice(0, 10);
  const stKey = (p) => String(p.status || 'DRAFT').toUpperCase();
  const chip = (p) => KUI.chip(SL[stKey(p)] || stKey(p), stKey(p).toLowerCase());
  const tm = (p) => { try { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: p.timeZone || undefined }).format(new Date(p.scheduledAt)); } catch (e) { return ''; } };
  const longDay = (k) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(k + 'T00:00:00'));
  const vis = () => accounts.filter((a) => channel === 'BOTH' || a.platform === channel);
  const change = (v) => (v == null ? '' : `<span class="chg ${v >= 0 ? 'up' : 'dn'}">${v >= 0 ? '▲' : '▼'} ${Math.abs(v)}%</span>`);
  const count = (k) => posts.filter((p) => stKey(p) === k).length;
  const byTime = (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt);

  /* ===================== 1. FIVE STAT CARDS ===================== */
  function paintKpis() {
    const i = insight, none = !acc, pending = insight === undefined && !none;
    const v = (x, f) => (none ? '-' : pending ? '…' : i && x != null ? f(x) : '-');
    const failed = count('FAILED'), appr = count('IN_APPROVAL');
    const C = [
      { l: 'Followers', ic: 'users', t: '', v: v(i && i.followers, fmt), s: i ? change(i.followersChange) : '' },
      { l: 'Reach', ic: 'trend', t: '', v: v(i && i.reach, fmt), s: i ? change(i.reachChange) : '' },
      { l: 'Engagement rate', ic: 'chart', t: '', v: v(i && i.engagementRate, (x) => x + '%'), s: i ? change(i.engagementChange) : '' },
      { l: 'Posts this month', ic: 'calendar', t: 't-ok', v: none ? '-' : String(posts.length), s: none ? '' : `<span class="sub">${count('SCHEDULED')} scheduled · ${count('PUBLISHED')} published</span>` },
      { l: 'Needs attention', ic: 'alert', t: failed ? 't-err' : appr ? 't-warn' : 't-ok', v: none ? '-' : String(failed + appr), s: none ? '' : `<span class="sub">${failed} failed · ${appr} in approval</span>` }];
    $('kpis').innerHTML = C.map((c) => `<div class="card kcard ${c.t}"><span class="k-tile">${KIcon(c.ic, 18)}</span><div><small>${c.l}</small><br><b>${esc(c.v)}</b>${c.s}</div></div>`).join('');
  }
  const kpiSkeleton = () => { $('kpis').innerHTML = [1, 2, 3, 4, 5].map(() => '<div class="card kcard"><span class="k-tile skel"></span><div style="flex:1"><div class="skel" style="height:12px;width:70%;margin-bottom:8px"></div><div class="skel" style="height:20px;width:40%"></div></div></div>').join(''); };

  /* ===================== 2. CALENDAR HEADER (account, channel, month) ===================== */
  function drawChannels() { $('ch').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === channel))); }
  function drawSelect() {
    const l = vis();
    $('acs').innerHTML = l.length ? l.map((a) => `<option value="${esc(a.id)}" ${acc && acc.id === a.id ? 'selected' : ''}>${esc(a.name)} · ${esc(a.clientName || '')} (${PL[a.platform][0]})</option>`).join('') : '<option value="">No accounts</option>';
    $('acs').disabled = !l.length;
  }
  function drawWho() {
    if (!acc) { $('who').innerHTML = `<div class="who-empty">${accounts.length ? 'Pick an account to see its schedule.' : 'No Facebook or Instagram accounts yet.'} ${accounts.length ? '' : '<a class="btn primary sm" href="social-accounts.html">Connect account</a>'}</div>`; return; }
    const s = ACC[acc.status] || ['', 'draft'], left = acc.expiresAt ? Math.ceil((new Date(acc.expiresAt) - Date.now()) / 864e5) : null;
    $('who').innerHTML = `<div class="hava">${KUI.avatar(acc.name)}<span class="hb">${badge(acc.platform)}</span></div>
      <div class="grow"><h2>${esc(acc.name)}</h2><p>${esc(PL[acc.platform][2])} for <b>${esc(acc.clientName || '-')}</b></p></div>
      <div class="who-meta">${KUI.chip(s[0], s[1])}${left != null ? `<small class="${left <= 7 ? 'x-warn' : ''}">Token: ${left < 0 ? 'expired' : left + ' days left'}</small>` : ''}</div>
      <div class="hq hidden" id="hq"><div class="row between"><small>Publishing today</small><b data-qt></b></div><div class="qbar"><i data-qb style="width:0"></i></div></div>`;
    const ok = canEdit && acc.status !== 'NEEDS_RECONNECT';
    $('np').disabled = !ok; $('np').title = !canEdit ? '' : acc.status === 'NEEDS_RECONNECT' ? 'Reconnect this account first' : '';
    if (acc.platform === 'INSTAGRAM') KunashApi.get(`/api/social-accounts/${encodeURIComponent(acc.id)}/quota`).then((q) => {
      const h = $('hq'); if (!h || !q || q.limit == null) return;
      h.querySelector('[data-qt]').textContent = `${q.used} of ${q.limit}`; h.querySelector('[data-qb]').style.width = Math.min(100, Math.round((q.used / q.limit) * 100)) + '%'; h.classList.remove('hidden');
    }).catch(() => {});
  }

  async function pick(a) {
    acc = a; day = null; sfilter = ''; T.page = 1; insight = undefined; loaded = false; drawSelect(); drawWho(); paintKpis();
    const my = ++iseq;
    KunashApi.get(`/api/social-accounts/${encodeURIComponent(a.id)}/insights`).then((i) => { if (my === iseq) { insight = i || null; paintKpis(); } }).catch(() => { if (my === iseq) { insight = null; paintKpis(); } });
    return feed();
  }

  /* ===================== 3. MONTH GRID with post pills ===================== */
  function grid() {
    const y = month.getFullYear(), m = month.getMonth(), start = new Date(y, m, 1 - new Date(y, m, 1).getDay()), today = iso(new Date());
    const rowsN = Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7), by = {};
    posts.forEach((p) => (by[dkey(p)] = by[dkey(p)] || []).push(p));
    $('mt').textContent = $('mt2').textContent = month.toLocaleString(undefined, { month: 'long', year: 'numeric' });
    const head = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="gh">${d}</div>`).join('');
    const cells = Array.from({ length: rowsN * 7 }, (_, i) => {
      const d = new Date(start.getTime() + i * 864e5), k = iso(d), l = (by[k] || []).sort(byTime), out = d.getMonth() !== m;
      const pills = l.slice(0, 2).map((p) => `<button type="button" class="pill s-${stKey(p).toLowerCase()}" data-p="${posts.indexOf(p)}" title="${esc(p.caption || '')}"><span class="pb">${PL[p.platform || acc.platform][0]}</span><b>${esc(p.caption || 'No caption')}</b><small>${ICON('calendar', 11)} ${esc(tm(p))}</small></button>`).join('');
      return `<div class="cell ${out ? 'out' : ''} ${k === today ? 'today' : ''} ${k === day ? 'on' : ''}" data-k="${k}"><div class="ch"><button type="button" class="dn" data-d="${k}" aria-label="Show posts on ${k}">${d.getDate()}</button>${canEdit && acc && acc.status !== 'NEEDS_RECONNECT' && !out ? `<button type="button" class="ad" data-add="${k}" aria-label="Add post on ${k}" title="Add post">+</button>` : ''}</div>${pills}${l.length > 2 ? `<button type="button" class="more" data-d="${k}">+${l.length - 2} more</button>` : ''}${l.length ? `<span class="cdots">${l.slice(0, 4).map((p) => `<i class="d-${stKey(p).toLowerCase()}"></i>`).join('')}</span>` : ''}</div>`;
    }).join('');
    $('grid').innerHTML = `<div class="mgrid">${head}${cells}</div>`;
  }

  /* ===================== 4. SIDE PANEL: mini calendar, tiles, reminders ===================== */
  function mini() {
    const y = month.getFullYear(), m = month.getMonth(), start = new Date(y, m, 1 - new Date(y, m, 1).getDay()), today = iso(new Date());
    const by = {}; posts.forEach((p) => (by[dkey(p)] = by[dkey(p)] || []).push(stKey(p)));
    $('mc').innerHTML = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="h">${d}</span>`).join('') + Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getTime() + i * 864e5), k = iso(d), s = by[k] || [], u = [...new Set(s)].slice(0, 3);
      return `<button type="button" data-d="${k}" class="${d.getMonth() !== m ? 'out' : ''} ${k === day ? 'on' : ''} ${k === today ? 'today' : ''}" aria-label="${k}${s.length ? ', ' + s.length + ' posts' : ''}">${d.getDate()}${u.length ? `<span class="dots">${u.map((x) => `<i class="d-${x.toLowerCase()}"></i>`).join('')}</span>` : ''}</button>`;
    }).join('');
  }
  function tiles() {
    const c = {}; posts.forEach((p) => (c[dkey(p)] = (c[dkey(p)] || 0) + 1));
    const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0], next = posts.filter((p) => ['SCHEDULED', 'APPROVED'].includes(stKey(p)) && new Date(p.scheduledAt) > new Date()).sort(byTime)[0];
    $('tiles').innerHTML = `<div><small>Busiest day</small><button type="button" class="tile" ${best ? `data-d="${best[0]}"` : 'disabled'}><b>${best ? esc(longDay(best[0])) : '-'}</b><small>${best ? best[1] + ' post' + (best[1] > 1 ? 's' : '') : 'No posts yet'}</small></button></div>
      <div><small>Next post</small><button type="button" class="tile on" ${next ? `data-p="${posts.indexOf(next)}"` : 'disabled'}><b>${next ? esc(longDay(dkey(next))) : '-'}</b><small>${next ? esc(tm(next)) + ' · ' + esc(SL[stKey(next)]) : 'Nothing queued'}</small></button></div>`;
  }
  function reminders() {
    const R = [], f = count('FAILED'), a = count('IN_APPROVAL'), left = acc && acc.expiresAt ? Math.ceil((new Date(acc.expiresAt) - Date.now()) / 864e5) : null;
    if (f) R.push(['err', 'alert', `${f} post${f > 1 ? 's' : ''} failed to publish`, 'Review', 'FAILED']);
    /* APPROVAL-SKIP if (a) R.push(['warn', 'approve', `${a} post${a > 1 ? 's' : ''} waiting for approval`, 'View', 'IN_APPROVAL']); */
    if (acc && (acc.status === 'NEEDS_RECONNECT' || (left != null && left <= 14))) R.push([acc.status === 'NEEDS_RECONNECT' || left < 0 ? 'err' : 'warn', 'plug', acc.status === 'NEEDS_RECONNECT' || left < 0 ? 'Account needs to be reconnected' : `Token expires in ${left} day${left === 1 ? '' : 's'}`, 'Reconnect', '', 'social-accounts.html']);
    $('rem').innerHTML = R.length ? R.map((r) => `<div class="rm ${r[0]}"><span class="ri">${ICON(r[1], 16)}</span><span class="grow">${esc(r[2])}</span>${r[5] ? `<a href="${r[5]}">${r[3]}</a>` : `<button type="button" data-rs="${r[4]}">${r[3]}</button>`}</div>`).join('') : `<p class="muted" style="font-size:13px">All clear. Nothing needs your attention.</p>`;
  }

  /* ===================== 5. POSTS TABLE (paged, 10 / 20 / 50 / 100) ===================== */
  function table() {
    const base = posts.filter((p) => !day || dkey(p) === day), n = (k) => base.filter((p) => !k || stKey(p) === k).length;
    $('sf').innerHTML = [['', 'All'], ...STS].map(([k, l]) => `<button type="button" class="ptab" data-st="${k}" aria-pressed="${sfilter === k}">${l}<em>${n(k)}</em></button>`).join('');
    view = base.filter((p) => !sfilter || stKey(p) === sfilter).sort(byTime);
    $('ft').textContent = day ? `Posts on ${longDay(day)}` : `Posts in ${month.toLocaleString(undefined, { month: 'long', year: 'numeric' })}`;
    $('fsub').textContent = acc ? `${view.length} post${view.length === 1 ? '' : 's'} for ${acc.name}` : ''; $('clr').classList.toggle('hidden', !day);
    const pages = Math.max(1, Math.ceil(view.length / T.size)); T.page = Math.min(T.page, pages);
    const rows = view.slice((T.page - 1) * T.size, T.page * T.size);
    if (!loaded) { $('tw').innerHTML = `<div style="padding:12px">${[1, 2, 3, 4].map(() => '<div class="skel" style="height:44px;margin:8px 0;border-radius:10px"></div>').join('')}</div>`; $('pg').innerHTML = ''; return; }
    if (!rows.length) {
      $('tw').innerHTML = `<div class="k-state"><div class="k-tile" style="width:56px;height:56px;border-radius:16px;background:var(--brand-100);box-shadow:none">${KIcon('calendar', 26)}</div><h3>No posts here</h3><p>${sfilter || day ? 'Nothing matches this filter.' : 'Schedule a post to see it listed here.'}</p>${canEdit && acc && !sfilter && !day ? '<button class="btn primary" data-new type="button">New post</button>' : ''}</div>`; $('pg').innerHTML = ''; return;
    }
    $('tw').innerHTML = `<table class="tbl"><thead><tr><th>Post</th><th>Channel</th><th>Status</th><th>Scheduled for</th><th class="act">Actions</th></tr></thead><tbody>${rows.map((p) => `<tr>
      <td class="nm" data-l="Post"><div class="cell2"><div class="th" data-m="${esc(p.media?.[0]?.path || '')}">${KIcon('image', 18)}</div><div><b class="clamp">${esc(p.caption || 'No caption')}</b>${stKey(p) === 'FAILED' && p.error ? `<small class="x-err">${esc(p.error.message || 'Publishing failed')}</small>` : ''}</div></div></td>
      <td data-l="Channel"><span class="plt">${badge(p.platform || acc.platform)}${esc(PL[p.platform || acc.platform][2])}</span></td>
      <td data-l="Status">${chip(p)}</td>
      <td data-l="Scheduled for">${esc(KUI.dateTime(p.scheduledAt, p.timeZone))}<small>${esc(p.timeZone || '')}</small></td>
      <td class="act" data-l="Actions"><div class="ib"><button type="button" data-v="${posts.indexOf(p)}" title="View post" aria-label="View post">${ICON('eye')}</button></div></td></tr>`).join('')}</tbody></table>`;
    $('tw').querySelectorAll('.th[data-m]').forEach((el) => { if (el.dataset.m) KunashApi.blobUrl(el.dataset.m).then((u) => { el.innerHTML = `<img alt="" src="${u}">`; }).catch(() => {}); });
    KPager.render($('pg'), { content: rows, number: T.page - 1, size: T.size, totalElements: view.length, totalPages: pages }, (p) => { T.page = p.size !== T.size ? 1 : p.page; T.size = p.size; table(); }, { key: TABLE });
  }

  function drawAll() { grid(); mini(); tiles(); reminders(); table(); }

  async function feed() {
    loaded = false; if (!acc) { posts = []; paintKpis(); drawAll(); loaded = true; table(); return; }
    $('grid').innerHTML = `<div class="mgrid">${Array.from({ length: 35 }, () => '<div class="cell"><div class="skel" style="height:14px;width:30%"></div><div class="skel" style="height:34px;margin-top:8px;border-radius:8px"></div></div>').join('')}</div>`;
    table();
    const from = iso(month), to = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0)), my = ++seq;
    try {
      const r = await KunashApi.get('/api/posts', { from, to, clientId: acc.clientId, accountId: acc.id, channel: acc.platform });
      if (my !== seq) return;
      posts = (Array.isArray(r) ? r : r.content || []).filter((p) => (!p.platform || p.platform === acc.platform) && dkey(p) >= from && dkey(p) <= to);
      loaded = true; paintKpis(); drawAll();
    } catch (e) {
      if (my !== seq) return;
      $('grid').innerHTML = `<div class="k-state"><h3>We could not load posts</h3><p>${esc(e.message || '')}</p><button class="btn primary" id="rf" type="button">Retry</button></div>`; $('rf').onclick = feed;
      $('tw').innerHTML = ''; $('pg').innerHTML = '';
    }
  }

  function openPost(p) {
    if (!p) return;
    const b = document.createElement('div');
    b.innerHTML = `<div class="row" style="gap:8px;margin-bottom:12px;flex-wrap:wrap">${badge(p.platform || acc.platform)}${chip(p)}</div>
      <p style="white-space:pre-wrap;line-height:1.55">${esc(p.caption || 'No caption')}</p>
      <div class="kv2" style="margin-top:16px"><div><small>Scheduled for</small><b>${esc(KUI.dateTime(p.scheduledAt, p.timeZone))}</b></div><div><small>Time zone</small><b>${esc(p.timeZone || '-')}</b></div><div><small>Account</small><b>${esc(acc.name)}</b></div><div><small>Client</small><b>${esc(acc.clientName || '-')}</b></div></div>
      ${stKey(p) === 'FAILED' ? `<div class="hnote err" style="margin-top:14px">${ICON('alert', 16)}<span>${esc((p.error && p.error.message) || 'Publishing failed')}${p.error && p.error.attempts ? ' · ' + p.error.attempts + ' attempts' : ''}</span></div>` : ''}`;
    KModal.open({ title: 'Post details', subtitle: `${PL[p.platform || acc.platform][2]} · ${SL[stKey(p)] || ''}`, icon: 'calendar', size: 'md', body: b, footer: [{ label: 'Close' }, { label: 'Open calendar', kind: 'primary', onClick: async (m) => { m.close(true); location.href = 'calendar.html'; } }] });
  }

  /* ---------- events ---------- */
  const newPost = (preset = {}) => (window.KComposer ? KComposer.open({ accountId: acc?.id, clientId: acc?.clientId, channel: acc?.platform, ...preset, onDone: feed }) : KModal.toast({ type: 'info', message: 'The composer arrives in the next module.' }));
  const toTable = () => $('tbl').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const setDay = (k, scroll) => { day = day === k && !scroll ? null : k; T.page = 1; sfilter = sfilter; grid(); mini(); table(); if (scroll && day) toTable(); };
  $('np').onclick = () => newPost();
  $('clr').onclick = () => { day = null; T.page = 1; grid(); mini(); table(); };
  $('tw').onclick = (e) => { if (e.target.closest('[data-new]')) return newPost(); const v = e.target.closest('[data-v]'); if (v) openPost(posts[+v.dataset.v]); };
  $('sf').onclick = (e) => { const b = e.target.closest('[data-st]'); if (!b) return; sfilter = b.dataset.st; T.page = 1; table(); };
  $('grid').onclick = (e) => {
    const a = e.target.closest('[data-add]'); if (a) return newPost({ date: a.dataset.add });
    const p = e.target.closest('[data-p]'); if (p) return openPost(posts[+p.dataset.p]);
    const d = e.target.closest('[data-d]'); if (d) setDay(d.dataset.d, e.target.closest('.more'));
  };
  $('mc').onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) setDay(b.dataset.d); };
  $('tiles').onclick = (e) => { const t = e.target.closest('.tile'); if (!t) return; if (t.dataset.p) openPost(posts[+t.dataset.p]); else if (t.dataset.d) setDay(t.dataset.d, true); };
  $('rem').onclick = (e) => { const b = e.target.closest('[data-rs]'); if (!b) return; sfilter = b.dataset.rs; day = null; T.page = 1; grid(); mini(); table(); toTable(); };
  $('ch').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; channel = b.dataset.c; drawChannels(); if (acc && !vis().includes(acc)) acc = null; drawSelect(); if (!acc && vis()[0]) pick(vis()[0]); else if (!acc) { drawWho(); feed(); } };
  $('acs').onchange = () => { const a = accounts.find((x) => String(x.id) === $('acs').value); if (a) pick(a); };
  const go = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); day = null; T.page = 1; feed(); };
  $('pm').onclick = () => go(-1); $('nm').onclick = () => go(1);
  $('td').onclick = () => { month = new Date(); month.setDate(1); day = null; T.page = 1; feed(); };

  /* ---------- start ---------- */
  if (!canEdit) $('np').classList.add('hidden');
  (async function boot() {
    kpiSkeleton(); drawWho(); table();
    try {
      const r = await KunashApi.getPage('/api/social-accounts', { size: 100 });
      accounts = (r.content || []).filter((a) => PL[a.platform]); drawChannels(); drawSelect();
      const first = accounts.find((a) => a.status !== 'NEEDS_RECONNECT') || accounts[0];
      if (first) pick(first); else { loaded = true; paintKpis(); drawWho(); drawAll(); }
    } catch (e) { $('who').innerHTML = `<div class="who-empty">${esc(e.message || 'Could not load accounts.')} <button class="btn primary sm" id="rb" type="button">Retry</button></div>`; $('rb').onclick = boot; paintKpis(); }
  })();
})();