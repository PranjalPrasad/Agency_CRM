/* GET /api/posts?from=&to=&clientId=&channel=&status=  (date range only)  | GET /api/posts/{id} | PATCH /api/posts/{id}/reschedule
   POST /api/posts/{id}/retry | /duplicate | DELETE /api/posts/{id} | GET /api/posts/days?month=YYYY-MM | GET /api/calendar/side?month= | GET /api/campaigns?status=ACTIVE */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, ymd = KUI.ymd, H = 96, agencyTz = KunashApi.agency().timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const PL = { FACEBOOK: 'FB', INSTAGRAM: 'IG', LINKEDIN: 'in' }, FIN = ['PUBLISHED'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), sow = (d) => addD(d, -d.getDay());
  const clients = await KLookup.clients(); $('cl').insertAdjacentHTML('beforeend', clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join(''));
  const q = new URLSearchParams(location.search);
  const st = { view: q.get('view') || 'week', date: q.get('date') ? parse(q.get('date')) : new Date(), clientId: q.get('clientId') || '', channel: q.get('channel') || '', status: q.get('status') || '', list: q.get('list') === '1', q: '' };
  let posts = [], days = new Set(), seq = 0, sideData = null, sideMonth = '';

  const loc = (p) => KTime.utcToZoned(p.scheduledAt, p.timeZone || agencyTz), sk = (p) => String(p.status || 'DRAFT').toLowerCase();
  const chans = (p) => [...new Set((p.channels || (p.platform ? [{ platform: p.platform }] : [])).map((c) => c.platform))];
  function range() { if (st.view === 'month') { const s = sow(new Date(st.date.getFullYear(), st.date.getMonth(), 1)); return [s, addD(s, 41)]; } if (st.view === 'week') { const s = addD(st.date, -((st.date.getDay() + 6) % 7)); return [s, addD(s, 6)]; } return [st.date, st.date]; }
  function sync() { const p = new URLSearchParams(); p.set('view', st.view); p.set('date', ymd(st.date)); if (st.clientId) p.set('clientId', st.clientId); if (st.channel) p.set('channel', st.channel); if (st.status) p.set('status', st.status); if (st.list) p.set('list', '1'); history.replaceState(null, '', '?' + p); }
  function label() { const [a, b] = range(), f = (d, o) => d.toLocaleDateString(undefined, o); return st.view === 'month' ? f(st.date, { month: 'long', year: 'numeric' }) : st.view === 'week' ? `${f(a, { day: 'numeric', month: 'short' })} - ${f(b, { day: 'numeric', month: 'short', year: 'numeric' })}` : f(st.date, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }); }

  /* ---------- load ---------- */
  async function load() {
    sync(); const my = ++seq, [a, b] = range(); $('lb').textContent = label();
    document.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === st.view)); $('lv').setAttribute('aria-pressed', st.list); $('lv').classList.toggle('primary', st.list);
    $('grid').innerHTML = '<div class="skel" style="height:420px;border-radius:16px"></div>';
    try { const r = await KunashApi.get('/api/posts', { from: ymd(addD(a, -1)), to: ymd(addD(b, 1)), clientId: st.clientId, channel: st.channel, status: st.status }); if (my !== seq) return;
      const all = Array.isArray(r) ? r : r.content || [], f = ymd(a), t = ymd(b); posts = all.filter((p) => { const d = loc(p).slice(0, 10); return d >= f && d <= t; });
      $('cnt').textContent = `${posts.filter((p) => p.status === 'SCHEDULED').length} scheduled posts`; draw(); }
    catch (e) { $('grid').innerHTML = `<div class="k-state"><h3>We could not load posts</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
    side();
  }
  const shown = () => posts.filter((p) => !st.q || (p.caption || '').toLowerCase().includes(st.q));
  function draw() { const l = shown(); if (!posts.length && st.view === 'month' && !st.list) { month(); $('grid').insertAdjacentHTML('afterbegin', '<div class="k-state" style="padding:14px"><p>No posts this month yet. Click a day to plan one.</p></div>'); return; } st.list ? listView(l) : st.view === 'month' ? month(l) : tgrid(l); }

  /* ---------- month ---------- */
  const pill = (p) => `<button class="pill s-${sk(p)}" draggable="${!FIN.includes(p.status)}" data-id="${esc(p.id)}" title="${esc(p.caption || '')}"><span class="pc">${chans(p).map((c) => PL[c]).join(' ')}</span><b>${loc(p).slice(11, 16)}</b><span class="t">${esc((p.caption || '').slice(0, 30))}</span></button>`;
  function month(l = shown()) {
    const [s] = range(), by = {}; l.forEach((p) => (by[loc(p).slice(0, 10)] ||= []).push(p)); Object.values(by).forEach((a) => a.sort((x, y) => loc(x).localeCompare(loc(y)))); const today = ymd(new Date());
    $('grid').innerHTML = `<div class="mbody"><div class="mhead">${DOW.map((d) => `<div>${d}</div>`).join('')}</div><div class="mrow" style="grid-template-columns:repeat(7,minmax(0,1fr));display:grid">${Array.from({ length: 42 }, (_, i) => { const d = addD(s, i), k = ymd(d), items = by[k] || [];
      return `<div class="mcell ${d.getMonth() !== st.date.getMonth() ? 'out' : ''} ${k === today ? 'today' : ''}" data-d="${k}"><span class="n">${d.getDate()}</span>${items.slice(0, 3).map(pill).join('')}${items.length > 3 ? `<button class="more" data-more="${k}">+${items.length - 3} more</button>` : ''}</div>`; }).join('')}</div></div>`;
  }
  /* ---------- week / day ---------- */
  function lanes(items) { items.sort((a, b) => a.start - b.start); const out = []; let cl = [], end = 0; const flush = () => { const cols = []; cl.forEach((it) => { let c = cols.findIndex((e) => e <= it.start); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.end; it.col = c; }); cl.forEach((it) => (it.cols = cols.length)); out.push(...cl); cl = []; end = 0; };
    items.forEach((it) => { if (cl.length && it.start >= end) flush(); cl.push(it); end = Math.max(end, it.end); }); if (cl.length) flush(); return out; }
  function tgrid(l) {
    const nz = KTime.utcToZoned(new Date().toISOString(), agencyTz), nm = Number(nz.slice(11, 13)) * 60 + Number(nz.slice(14, 16));
    const [s] = range(), n = st.view === 'week' ? 7 : 1, ds = Array.from({ length: n }, (_, i) => addD(s, i)), today = nz.slice(0, 10), showNow = ds.some((d) => ymd(d) === today);
    $('grid').innerHTML = `<div class="tg" style="--n:${n};--h:${H}px"><div class="tg-head"><div></div>${ds.map((d) => `<div class="${ymd(d) === today ? 'today' : ''}">${d.toLocaleDateString(undefined, { weekday: 'long' })}<small>${d.getDate()} ${d.toLocaleDateString(undefined, { month: 'short' })}</small></div>`).join('')}</div>
      <div class="tg-body" id="tb"><div class="tg-cols"><div class="tg-time">${Array.from({ length: 47 }, (_, i) => `<span style="top:${(i + 1) * H / 2}px">${String(Math.floor((i + 1) / 2)).padStart(2, '0')}:${i % 2 ? '00' : '30'}</span>`).join('')}${showNow ? `<span class="nt" style="top:${nm / 60 * H}px">${nz.slice(11, 16)}</span>` : ''}</div>${ds.map((d) => `<div class="tg-col" data-d="${ymd(d)}"></div>`).join('')}</div></div></div>`;
    ds.forEach((d) => { const col = $('grid').querySelector(`[data-d="${ymd(d)}"]`), items = lanes(l.filter((p) => loc(p).slice(0, 10) === ymd(d)).map((p) => { const [h, m] = loc(p).slice(11, 16).split(':').map(Number), start = h * 60 + m; return { p, start, end: start + 45 }; }));
      items.forEach((it) => { const b = document.createElement('button'); b.className = `blk s-${sk(it.p)}`; b.dataset.id = it.p.id; b.draggable = !FIN.includes(it.p.status); b.style.cssText = `top:${(it.start / 60) * H}px;height:${(45 / 60) * H - 2}px;left:calc(${(it.col / it.cols) * 100}% + 2px);width:calc(${100 / it.cols}% - 4px)`; b.innerHTML = `${loc(it.p).slice(11, 16)} ${chans(it.p).map((c) => PL[c]).join(' ')}<span class="t">${esc((it.p.caption || '').slice(0, 40))}</span>`; col.appendChild(b); });
      });
    if (showNow) $('grid').querySelector('.tg-cols').insertAdjacentHTML('beforeend', `<div class="now" style="top:${nm / 60 * H}px"></div>`);
    $('tb').scrollTop = Math.max(0, (Math.min(Math.floor(nm / 60), 20) - 1) * H);
    if (!l.length) $('grid').insertAdjacentHTML('beforeend', '<p class="muted" style="padding:10px;text-align:center">No posts in this period. Click the grid to plan one.</p>');
  }
  function listView(l) {
    if (!l.length) { $('grid').innerHTML = '<div class="k-state"><h3>No posts in this period</h3><p>Try another range or add a new post.</p><button class="btn primary" data-new>New post</button></div>'; return; }
    const by = {}; l.slice().sort((a, b) => loc(a).localeCompare(loc(b))).forEach((p) => (by[loc(p).slice(0, 10)] ||= []).push(p));
    $('grid').innerHTML = Object.entries(by).map(([d, a]) => `<div class="ls-day"><h3>${parse(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>${a.map((p) => `<button class="pill s-${sk(p)}" data-id="${esc(p.id)}" style="padding:10px 12px;margin-top:6px"><span class="pc">${chans(p).map((c) => PL[c]).join(' ')}</span><b>${loc(p).slice(11, 16)}</b><span class="t">${esc((p.caption || '').slice(0, 90))}</span><span style="margin-left:auto">${KUI.chip(String(p.status).replace('_', ' ').toLowerCase(), sk(p))}</span></button>`).join('')}</div>`).join('');
  }

  /* ---------- side column ---------- */
  async function side() {
    const ym = `${st.date.getFullYear()}-${String(st.date.getMonth() + 1).padStart(2, '0')}`; 
    if (sideMonth !== ym + st.clientId) { sideMonth = ym + st.clientId; try { days = new Set((await KunashApi.get('/api/posts/days', { month: ym, clientId: st.clientId })) || []); } catch (e) { days = new Set(posts.map((p) => loc(p).slice(0, 10))); } try { sideData = await KunashApi.get('/api/calendar/side', { month: ym, clientId: st.clientId }); } catch (e) { sideData = null; } }
    const first = new Date(st.date.getFullYear(), st.date.getMonth(), 1), s0 = sow(first), [ra, rb] = range(), sel = ymd(st.date);
    let h = `<section class="card"><div class="row between" style="margin-bottom:10px"><b>${st.date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><span class="row" style="gap:4px"><button class="sqb" data-mn="-1" aria-label="Previous month">&lsaquo;</button><button class="sqb fill" data-mn="1" aria-label="Next month">&rsaquo;</button></span></div><div class="mini">${DOW.map((d) => `<span class="h">${d[0]}</span>`).join('')}${Array.from({ length: 42 }, (_, i) => { const d = addD(s0, i), k = ymd(d); return `<button data-go="${k}" class="${d.getMonth() !== first.getMonth() ? 'out' : ''} ${k === sel ? 'on' : (st.view === 'week' && k >= ymd(ra) && k <= ymd(rb)) ? 'rng' : ''}" aria-label="${k}">${d.getDate()}${days.has(k) ? '<i></i>' : ''}</button>`; }).join('')}</div></section>`;
    const rem = ((sideData && sideData.reminders) || []).filter((r) => r.kind !== 'APPROVAL'); /* APPROVAL-SKIP */
    h += `<section><h3 class="card-title" style="margin:0 0 10px">Ongoing campaigns</h3><div class="stackv" id="ong"><div class="skel" style="height:80px"></div></div></section>`;
    if (rem.length) h += `<section class="card"><h3 class="card-title">Reminders</h3>${rem.slice(0, 5).map((r) => `<div class="rem"><span class="grow">${esc(r.message)}</span>${r.href ? `<a href="${esc(r.href)}">View</a>` : ''}</div>`).join('')}</section>`;
    $('side').innerHTML = h;
    try { const r = await KunashApi.getPage('/api/campaigns', { status: 'ACTIVE', size: 3, clientId: st.clientId }), l = r.content || [];
      $('ong').innerHTML = l.length ? l.map((c) => { const pc = c.budget ? Math.min(100, Math.round((c.spend / c.budget) * 100)) : 0; return `<div class="ongo"><div class="grow"><small>${esc(c.clientName || '')}</small><small>${c.startDate ? esc(parse(String(c.startDate).slice(0, 10)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) : ''}</small><b>${esc(c.name)}</b></div><span class="ring" style="--p:${pc}" title="Budget spent">${pc}%</span></div>`; }).join('') : '<p class="muted">No active campaigns.</p>'; }
    catch (e) { $('ong').innerHTML = '<p class="muted">Campaigns are not available.</p>'; }
  }

  /* ---------- actions ---------- */
  const compose = (o = {}) => KComposer.open({ clientId: st.clientId, ...o, onDone: () => { sideMonth = ''; load(); } });
  async function openPost(id) {
    let p; try { p = await KunashApi.get('/api/posts/' + encodeURIComponent(id)); } catch (e) { return KunashApi.showError(e); }
    const tz = p.timeZone || agencyTz, b = document.createElement('div'); b.className = 'grid'; b.style.gap = '16px';
    b.innerHTML = `<div class="row wrap" style="gap:8px">${KUI.chip(String(p.status).replace('_', ' ').toLowerCase(), sk(p))}${/* APPROVAL-SKIP p.approval ? KUI.chip('Approval: ' + String(p.approval.status).toLowerCase(), p.approval.status === 'APPROVED' ? 'ok' : 'warn') : '' */ ''}${chans(p).map((c) => `<span class="plat ${c === 'INSTAGRAM' ? 'ig' : c === 'LINKEDIN' ? 'li' : ''}">${PL[c]}</span>`).join('')}</div>
      ${p.status === 'FAILED' ? `<div class="au-alert err" style="padding:12px 14px;border-radius:14px;background:var(--fail-bg);color:var(--fail-fg)"><b>Publishing failed</b><p style="font-weight:500">${esc(p.error?.message || 'Unknown error')}</p><small>${p.error?.attempts ? p.error.attempts + ' attempt(s)' : ''}</small></div>` : ''}
      <div><h4 class="card-title">Caption</h4><p style="white-space:pre-wrap;margin-top:6px">${esc(p.caption || 'No caption')}</p></div><div class="mlist" id="pm"></div>
      <div class="kv" style="grid-template-columns:1fr"><div><span>Scheduled for</span><b>${esc(KUI.dateTime(p.scheduledAt, tz))} ${esc(KTime.label(tz))}</b></div><div><span>Time zone</span><b>${esc(tz)}</b></div></div>
      <div><h4 class="card-title" style="margin-bottom:6px">Status timeline</h4>${(p.timeline || []).map((t) => `<div class="listrow">${KUI.chip(String(t.status).replace('_', ' ').toLowerCase(), String(t.status).toLowerCase())}<span class="grow muted">${esc(t.by || '')}</span><small class="caption">${esc(KUI.dateTime(t.at, tz))}</small></div>`).join('') || '<p class="muted">No history yet.</p>'}</div>`;
    (p.media || []).forEach((m) => b.querySelector('#pm').appendChild(KMedia.thumb(m.thumbPath || m.path, { video: m.type === 'VIDEO' })));
    const h = KModal.open({ variant: 'drawer', title: 'Post details', subtitle: p.clientName || '', icon: 'calendar', body: b, footer: [
      ...(p.status === 'FAILED' ? [{ label: 'Retry', kind: 'primary', onClick: async (m) => { try { await KunashApi.post(`/api/posts/${p.id}/retry`); KModal.toast({ type: 'success', message: 'Retry started' }); m.close(true); load(); } catch (e) { KunashApi.showError(e); } } }] : []),
      { label: 'Delete', kind: 'danger', onClick: async (m) => { if (!(await KModal.confirm({ title: 'Delete this post?', message: 'It will be removed from the calendar and will not be published.', tone: 'danger', confirmLabel: 'Delete' }))) return; try { await KunashApi.del('/api/posts/' + p.id); KModal.toast({ type: 'success', message: 'Post deleted' }); m.close(true); load(); } catch (e) { KunashApi.showError(e); } } },
      ...(['SCHEDULED', 'APPROVED'].includes(p.status) ? [{ label: 'Mark as posted', onClick: async (m) => { try { await KunashApi.post(`/api/posts/${p.id}/publish`); m.close(true); load(); } catch (e) { KunashApi.showError(e); } } }] : []),
      { label: 'Duplicate', onClick: async (m) => { try { await KunashApi.post(`/api/posts/${p.id}/duplicate`); KModal.toast({ type: 'success', message: 'Post duplicated as a draft' }); m.close(true); load(); } catch (e) { KunashApi.showError(e); } } },
      { label: 'Edit', kind: 'primary', onClick: (m) => { m.close(true); compose({ post: p }); } }] });
  }
  function dayOverlay(k) { const l = shown().filter((p) => loc(p).slice(0, 10) === k).sort((a, b) => loc(a).localeCompare(loc(b))), b = document.createElement('div');
    b.innerHTML = l.map((p) => `<button class="pill s-${sk(p)}" data-id="${esc(p.id)}" style="padding:10px 12px;margin-top:8px"><span class="pc">${chans(p).map((c) => PL[c]).join(' ')}</span><b>${loc(p).slice(11, 16)}</b><span class="t">${esc((p.caption || '').slice(0, 70))}</span></button>`).join('');
    const h = KModal.open({ title: parse(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), subtitle: `${l.length} posts`, icon: 'calendar', size: 'sm', body: b, footer: [{ label: 'Close' }, { label: 'Add post', kind: 'primary', onClick: (m) => { m.close(true); compose({ date: k }); } }] });
    b.onclick = (e) => { const x = e.target.closest('[data-id]'); if (x) { h.close(true); openPost(x.dataset.id); } }; }
  async function resched(id, k, time) {
    const p = posts.find((x) => String(x.id) === String(id)); if (!p || FIN.includes(p.status)) return KModal.toast({ type: 'info', message: 'Published posts cannot be moved.' });
    const tz = p.timeZone || agencyTz, t = time || loc(p).slice(11, 16), utc = KTime.zonedToUtc(`${k}T${t}`, tz);
    if (!(await KModal.confirm({ title: 'Move this post?', message: `It will be rescheduled to ${KUI.dateTime(utc, tz)} (${KTime.label(tz)}).`, confirmLabel: 'Move post' }))) return;
    try { await KunashApi.patch(`/api/posts/${id}/reschedule`, { scheduledAt: utc }); KModal.toast({ type: 'success', message: 'Post moved' }); load(); } catch (e) { KunashApi.showError(e); }
  }

  /* ---------- events ---------- */
  const g = $('grid'); let dragId = null;
  g.addEventListener('click', (e) => { const x = e.target.closest('[data-id]'); if (x) return openPost(x.dataset.id); const m = e.target.closest('[data-more]'); if (m) return dayOverlay(m.dataset.more); if (e.target.closest('[data-new]')) return compose({ date: ymd(st.date) });
    const c = e.target.closest('.mcell'); if (c) return compose({ date: c.dataset.d }); const col = e.target.closest('.tg-col'); if (col) { const mins = Math.floor(((e.offsetY / H) * 60) / 30) * 30; compose({ date: col.dataset.d, time: `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}` }); } });
  g.addEventListener('dragstart', (e) => { const x = e.target.closest('[data-id]'); if (x) { dragId = x.dataset.id; e.dataTransfer.effectAllowed = 'move'; } });
  g.addEventListener('dragover', (e) => { const c = e.target.closest('.mcell,.tg-col'); if (c && dragId) { e.preventDefault(); g.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); c.classList.add('over'); } });
  g.addEventListener('drop', (e) => { const c = e.target.closest('.mcell,.tg-col'); g.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); if (!c || !dragId) return; e.preventDefault(); const id = dragId; dragId = null; let time; if (c.classList.contains('tg-col')) { const mins = Math.floor((((e.clientY - c.getBoundingClientRect().top) / H) * 60) / 15) * 15; time = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`; } resched(id, c.dataset.d, time); });
  g.addEventListener('dragend', () => { dragId = null; });
  $('side').addEventListener('click', (e) => { const d = e.target.closest('[data-go]'); if (d) { st.date = parse(d.dataset.go); load(); } const m = e.target.closest('[data-mn]'); if (m) { st.date = new Date(st.date.getFullYear(), st.date.getMonth() + Number(m.dataset.mn), 1); load(); } });
  const step = (n) => { st.date = st.view === 'month' ? new Date(st.date.getFullYear(), st.date.getMonth() + n, 1) : addD(st.date, n * (st.view === 'week' ? 7 : 1)); load(); };
  $('addnew').onclick = () => compose({ date: ymd(st.date) });
  $('pv').onclick = () => step(-1); $('nx').onclick = () => step(1); $('td').onclick = () => { st.date = new Date(); load(); };
  document.querySelector('.seg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { st.view = b.dataset.v; load(); } };
  $('cl').value = st.clientId; $('cl').onchange = () => { st.clientId = $('cl').value; load(); }; $('stt').value = st.status; $('stt').onchange = () => { st.status = $('stt').value; load(); };
  $('ch').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === st.channel)); $('ch').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; st.channel = b.dataset.c; $('ch').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); load(); };
  $('lv').onclick = () => { st.list = !st.list; load(); }; $('imp').onclick = () => KImport.open({ type: 'CALENDAR', title: 'Import calendar from Excel', onDone: () => { sideMonth = ''; load(); } });
  $('qs').oninput = KUI.debounce(() => { st.q = $('qs').value.trim().toLowerCase(); draw(); }, 400);
  load();
})();