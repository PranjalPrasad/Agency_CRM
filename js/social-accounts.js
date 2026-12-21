/* js/social-accounts.js : Social Accounts page (no import / export / add-client here; table fits the screen without sideways scroll)
   API (every call is agency-scoped on the server):
   GET    /api/social-accounts?page&size&sort&q&clientId&platform&status&connectedById  -> PageResponse
   GET    /api/social-accounts/summary?clientId   -> { total, connected, expiring, needsReconnect }   (optional: page falls back to count calls; may also return byPlatform:{FACEBOOK,INSTAGRAM,LINKEDIN})
   POST   /api/social-accounts/connect/{meta|linkedin}  { clientId, accountId? }          -> { authUrl }
   POST   /api/social-accounts/bulk-delete  { ids }
   DELETE /api/social-accounts/{id}
   GET    /api/social-accounts/{id}/quota   -> { used, limit }                             */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;

  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const API = '/api/social-accounts', TABLE = 'social-accounts', FILTERS = ['clientId', 'platform', 'status', 'connectedById'];

  /* ---------- lookups ---------- */
  const STATUS = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs reconnect', 'err'] };
  const PLAT = { FACEBOOK: ['FB', '', 'Facebook'], INSTAGRAM: ['IG', 'ig', 'Instagram'], LINKEDIN: ['in', 'li', 'LinkedIn'] };
  const connectKey = (p) => (p === 'LINKEDIN' ? 'linkedin' : 'meta');
  const COLS = [
    { key: 'name', label: 'Account' }, { key: 'platform', label: 'Platform' }, { key: 'clientName', label: 'Client' }, { key: 'status', label: 'Status' },
    { key: 'connectedBy', label: 'Connected by' }, { key: 'lastSyncAt', label: 'Last sync' }];
  const ICON = (n) => KIcon(n, 15);

  /* ---------- state (page, size, sort, search and filters live in the URL) ---------- */
  const url = new URLSearchParams(location.search);
  const st = { page: Number(url.get('page')) || 1, size: Number(url.get('size')) || KPager.savedSize(TABLE, 10), sort: url.get('sort') || 'createdAt,desc', q: url.get('q') || '' };
  FILTERS.forEach((k) => (st[k] = url.get(k) || ''));
  const picked = new Map(); /* selected rows, kept across pages: key -> row */
  let rows = [], seq = 0, ctrl = null, stats = null, counts = null;
  const key = (r) => String(r.id);

  function syncUrl() {
    const p = new URLSearchParams();
    if (st.page > 1) p.set('page', st.page); if (st.size !== 10) p.set('size', st.size);
    if (st.sort && st.sort !== 'createdAt,desc') p.set('sort', st.sort); if (st.q) p.set('q', st.q);
    FILTERS.forEach((k) => st[k] && p.set(k, st[k]));
    const s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }
  const query = () => { const o = { sort: st.sort, q: st.q }; FILTERS.forEach((k) => st[k] && (o[k] = st[k])); return o; };
  const hasFilter = () => !!(st.q || FILTERS.some((k) => st[k]));

  /* ---------- small formatters ---------- */
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const daysLeft = (d) => Math.ceil((new Date(d) - Date.now()) / 864e5);
  function expiry(r) {
    if (!r.expiresAt) return '<span class="muted">No expiry</span>';
    const n = daysLeft(r.expiresAt);
    const t = n < 0 ? ['Expired', 'x-err'] : n <= 7 ? [`${n} day${n === 1 ? '' : 's'} left`, 'x-warn'] : [`${n} days left`, ''];
    return `${day(r.expiresAt)}<small class="${t[1]}">${t[0]}</small>`;
  }
  /* token life bar for the Status column (a token lasts about 60 days) */
  function tokenBar(r) {
    if (!r.expiresAt) return '';
    const n = daysLeft(r.expiresAt), pct = Math.max(4, Math.min(100, Math.round((n / 60) * 100))), tone = n < 0 ? 'err' : n <= 7 ? 'warn' : 'ok';
    return `<div class="tok ${tone}" title="Token expires ${esc(day(r.expiresAt))}"><i style="width:${n < 0 ? 100 : pct}%"></i></div><small class="${n < 0 ? 'x-err' : n <= 7 ? 'x-warn' : ''}">${n < 0 ? 'Token expired' : `Token: ${n} day${n === 1 ? '' : 's'} left`}</small>`;
  }
  const platBadge = (p) => { const x = PLAT[p]; return x ? `<span class="plt"><span class="plat ${x[1]}">${x[0]}</span>${x[2]}</span>` : esc(p || '-'); };
  const statusChip = (s) => { const [l, k] = STATUS[s] || [s || '-', 'draft']; return KUI.chip(l, k); };

  /* =====================================================================
     1. STAT CARDS
     ===================================================================== */
  const KCARDS = [
    { k: '', label: 'Total accounts', icon: 'share', tone: '', val: (s) => s.total },
    { k: 'CONNECTED', label: 'Connected', icon: 'approve', tone: 't-ok', val: (s) => s.connected },
    { k: 'EXPIRING', label: 'Expiring soon', icon: 'alert', tone: 't-warn', val: (s) => s.expiring },
    { k: 'NEEDS_RECONNECT', label: 'Needs reconnect', icon: 'plug', tone: 't-err', val: (s) => s.needsReconnect },
    { k: null, label: 'Connection health', icon: 'gauge', tone: '', val: (s) => (s.total ? Math.round((s.connected / s.total) * 100) + '%' : '-') }];
  const kInner = (c, s) => `<span class="k-tile">${KIcon(c.icon, 18)}</span><div><small>${c.label}</small><br><b>${s ? esc(String(c.val(s))) : ''}</b></div>`;

  function kpiSkeleton() { $('kpis').innerHTML = KCARDS.map((c) => `<div class="card kcard"><span class="k-tile skel"></span><div style="flex:1"><div class="skel" style="height:12px;width:70%;margin-bottom:8px"></div><div class="skel" style="height:20px;width:40%"></div></div></div>`).join(''); }
  function paintKpis() {
    $('kpis').innerHTML = KCARDS.map((c) => c.k === null
      ? `<div class="card kcard ${c.tone}">${kInner(c, stats)}</div>`
      : `<button type="button" class="card kcard ${c.tone}" data-k="${c.k}" ${c.k ? `aria-pressed="${st.status === c.k}"` : ''} title="${c.k ? 'Show only ' + c.label.toLowerCase() : 'Show all accounts'}">${kInner(c, stats)}</button>`).join('');
  }
  async function loadStats() {
    const scope = st.clientId ? { clientId: st.clientId } : {};
    try {
      let s = null;
      try { const r = await KunashApi.get(API + '/summary', scope); if (r && typeof r.total === 'number') s = r; } catch (e) { /* endpoint is optional */ }
      const n = async (o) => (await KunashApi.getPage(API, { ...scope, size: 1, ...o })).totalElements || 0;
      if (!s) {
        const [total, connected, expiring, needsReconnect] = await Promise.all([n({}), n({ status: 'CONNECTED' }), n({ status: 'EXPIRING' }), n({ status: 'NEEDS_RECONNECT' })]);
        s = { total, connected, expiring, needsReconnect };
      }
      if (!s.byPlatform) { const k = Object.keys(PLAT), v = await Promise.all(k.map((p) => n({ platform: p }))); s.byPlatform = Object.fromEntries(k.map((p, i) => [p, v[i]])); }
      stats = s; counts = s.byPlatform; paintKpis(); paintTabs(); paintAlert();
    } catch (e) {
      $('kpis').innerHTML = `<div class="card" style="grid-column:1/-1"><div class="row between"><span class="muted">Summary could not be loaded. ${esc(e.message || '')}</span><button class="btn sm primary" id="kretry" type="button">Retry</button></div></div>`;
      $('kretry').onclick = () => { kpiSkeleton(); loadStats(); };
    }
  }

  /* platform tabs with counts */
  function paintTabs() {
    const t = [['', 'All platforms', stats ? stats.total : null], ...Object.entries(PLAT).map(([k, p]) => [k, p[2], counts ? counts[k] : null])];
    $('ptabs').innerHTML = t.map(([k, l, c]) => `<button type="button" class="ptab" data-pt="${k}" aria-pressed="${st.platform === k}">${k ? `<span class="plat ${PLAT[k][1]}">${PLAT[k][0]}</span>` : ''}${l}${c == null ? '' : `<em>${c}</em>`}</button>`).join('');
  }
  $('ptabs').addEventListener('click', (e) => { const b = e.target.closest('[data-pt]'); if (!b) return; st.platform = b.dataset.pt; st.page = 1; paintTabs(); table(); });

  /* attention banner */
  function paintAlert() {
    const bad = stats ? stats.needsReconnect : 0, exp = stats ? stats.expiring : 0;
    if (!bad && !exp) { $('alert').innerHTML = ''; return; }
    const parts = [bad ? `${bad} need${bad === 1 ? 's' : ''} reconnecting` : '', exp ? `${exp} expiring soon` : ''].filter(Boolean).join(' and ');
    $('alert').innerHTML = `<div class="sa-alert ${bad ? 'err' : 'warn'}" role="alert"><span class="ai">${KIcon('alert', 18)}</span><div><b>${bad + exp} account${bad + exp === 1 ? '' : 's'} need attention</b><small>${parts}. Posts to these accounts may fail until they are reconnected.</small></div><button class="btn sm" id="alertGo" type="button">Review</button></div>`;
    $('alertGo').onclick = () => { st.status = bad ? 'NEEDS_RECONNECT' : 'EXPIRING'; st.page = 1; fillSelects(); paintKpis(); table(); };
  }
  $('kpis').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    st.status = st.status === b.dataset.k ? '' : b.dataset.k; st.page = 1; fillSelects(); paintKpis(); table();
  });

  /* =====================================================================
     2. TOOLBAR : filters beside the search box
     ===================================================================== */
  async function fillFilters() {
    const [clients, users] = await Promise.all([KLookup.clients(), KLookup.users()]);
    const opts = { clientId: clients, status: Object.entries(STATUS).map(([v, s]) => ({ value: v, label: s[0] })), connectedById: users };
    const all = { clientId: 'All clients', status: 'All statuses', connectedById: 'All users' };
    document.querySelectorAll('[data-f]').forEach((s) => {
      const k = s.dataset.f; s.setAttribute('aria-label', all[k]);
      s.innerHTML = `<option value="">${all[k]}</option>` + opts[k].map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
      s.value = st[k] || ''; if (s.value !== (st[k] || '')) st[k] = ''; /* ignore a filter that no longer exists */
    });
  }
  const fillSelects = () => document.querySelectorAll('[data-f]').forEach((s) => (s.value = st[s.dataset.f] || ''));
  const nameOf = (k, v) => { const s = document.querySelector(`[data-f="${k}"]`); const o = s && [...s.options].find((x) => x.value === String(v)); return o ? o.textContent : ''; };

  /* =====================================================================
     3. TABLE : checkbox column, sortable headers, icon actions in one line
     ===================================================================== */
  const span = COLS.length + 2;
  const head = () => `<thead><tr><th class="chk"><input type="checkbox" id="all" aria-label="Select all accounts on this page"></th>${COLS.map((c) => {
    const on = st.sort.startsWith(c.key + ','), dir = on ? st.sort.split(',')[1] : '';
    return `<th aria-sort="${on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" data-s="${c.key}">${c.label}<i class="srt">${on ? (dir === 'asc' ? '▲' : '▼') : ''}</i></button></th>`;
  }).join('')}<th class="act">Actions</th></tr></thead>`;

  const cell = (r, k) => {
    switch (k) {
      case 'name': return `<div class="cell2">${KUI.avatar(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.handle || r.externalId || '')}</small></div></div>`;
      case 'clientName': return esc(r.clientName || '-');
      case 'platform': return platBadge(r.platform);
      case 'status': return `${statusChip(r.status)}${tokenBar(r)}`;
      case 'connectedBy': return `${esc(r.connectedBy || '-')}<small>${r.createdAt ? 'on ' + day(r.createdAt) : ''}</small>`;
      case 'lastSyncAt': return r.lastSyncAt ? `${day(r.lastSyncAt)}<small>${new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(r.lastSyncAt))}</small>` : '<span class="muted">Never</span>';
      default: return esc(r[k] ?? '-');
    }
  };
  const actions = (r, i) => `<div class="ib">
      <button type="button" data-a="view" data-i="${i}" title="View details" aria-label="View ${esc(r.name)}">${ICON('eye')}</button>
      ${canEdit ? `<button type="button" data-a="reconnect" data-i="${i}" class="${r.status !== 'CONNECTED' ? 'hot' : ''}" title="${r.status !== 'CONNECTED' ? 'Reconnect (action needed)' : 'Reconnect'}" aria-label="Reconnect ${esc(r.name)}">${ICON('plug')}</button>
      <button type="button" data-a="delete" data-i="${i}" class="dng" title="Disconnect and delete" aria-label="Delete ${esc(r.name)}">${ICON('trash')}</button>` : ''}</div>`;

  function skeleton() {
    $('tw').innerHTML = `<table class="tbl">${head()}<tbody>${Array.from({ length: Math.min(st.size, 6) }, () => `<tr>${'<td><div class="skel" style="height:14px"></div></td>'.repeat(span)}</tr>`).join('')}</tbody></table>`;
    $('pg').innerHTML = '';
  }
  function message(icon, title, text, buttons) {
    $('tw').innerHTML = `<table class="tbl">${head()}<tbody><tr><td colspan="${span}"><div class="k-state"><div class="k-tile" style="width:56px;height:56px;border-radius:16px;background:var(--brand-100);box-shadow:none">${KIcon(icon, 26)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row" style="justify-content:center">${buttons || ''}</div></div></td></tr></tbody></table>`;
    $('pg').innerHTML = '';
  }

  async function table() {
    const my = ++seq; ctrl && ctrl.abort(); ctrl = new AbortController(); syncUrl(); skeleton(); selection();
    let r;
    try { r = await KunashApi.getPage(API, { ...query(), page: st.page, size: st.size }, ctrl.signal); }
    catch (e) { if (e.name === 'AbortError' || my !== seq) return; return message('alert', 'We could not load the accounts', e.message || 'Please check your connection.', '<button class="btn primary" type="button" data-a="retry">Retry</button>'); }
    if (my !== seq) return;
    rows = r.content || [];
    if (!rows.length && st.page > 1) { st.page = Math.max(1, r.totalPages || 1); return table(); } /* last row of a page was deleted */
    if (!rows.length) {
      return hasFilter()
        ? message('search', 'No accounts match', 'Try a different search or clear the filters.', '<button class="btn" type="button" data-a="clear">Clear filters</button>')
        : message('share', 'No accounts connected yet', 'Connect a client\'s Facebook, Instagram or LinkedIn account to start publishing.', canEdit ? `<button class="btn primary" type="button" data-a="connect">${ICON('plug')}Connect account</button>` : '');
    }
    $('tw').innerHTML = `<table class="tbl">${head()}<tbody>${rows.map((r, i) => `<tr data-i="${i}" class="${picked.has(key(r)) ? 'on' : ''}">
      <td class="chk" data-l=""><input type="checkbox" class="pick" aria-label="Select ${esc(r.name)}" ${picked.has(key(r)) ? 'checked' : ''}></td>
      ${COLS.map((c) => `<td class="${c.key === 'name' ? 'nm' : ''}" data-l="${c.label}">${cell(r, c.key)}</td>`).join('')}<td class="act" data-l="Actions">${actions(r, i)}</td></tr>`).join('')}</tbody></table>`;
    KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); }, { key: TABLE });
    selection();
  }

  function selection() {
    const n = picked.size; $('sel').classList.toggle('hidden', !n || !canEdit); $('selN').textContent = `${n} selected`;
    const all = $('all'); if (!all) return;
    const on = rows.filter((r) => picked.has(key(r))).length;
    all.checked = !!rows.length && on === rows.length; all.indeterminate = on > 0 && on < rows.length;
  }
  const refreshAll = () => { loadStats(); table(); };

  $('tw').addEventListener('click', (e) => {
    const t = e.target, a = t.closest('[data-a]');
    const sorter = t.closest('[data-s]'); if (sorter) { const k = sorter.dataset.s; st.sort = st.sort === k + ',asc' ? k + ',desc' : k + ',asc'; st.page = 1; return table(); }
    if (a && a.dataset.a === 'retry') return table();
    if (a && a.dataset.a === 'clear') return clearAll();
    if (a && a.dataset.a === 'connect') return connect();
    if (t.id === 'all') { $('tw').querySelectorAll('.pick').forEach((c) => { c.checked = t.checked; c.closest('tr').classList.toggle('on', t.checked); }); rows.forEach((r) => (t.checked ? picked.set(key(r), r) : picked.delete(key(r)))); return selection(); }
    const tr = t.closest('tr[data-i]'); if (!tr) return; const r = rows[Number(tr.dataset.i)];
    if (t.classList.contains('pick')) { t.checked ? picked.set(key(r), r) : picked.delete(key(r)); tr.classList.toggle('on', t.checked); return selection(); }
    if (!a) return;
    if (a.dataset.a === 'view') view(r); else if (a.dataset.a === 'reconnect') reconnect(r); else if (a.dataset.a === 'delete') remove([r]);
  });

  /* toolbar events */
  $('q').value = st.q;
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; table(); }, 400);
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { const k = s.dataset.f; st[k] = s.value; st.page = 1; if (k === 'clientId') loadStats(); else paintKpis(); table(); }));
  function clearAll() { st.q = $('q').value = ''; FILTERS.forEach((k) => (st[k] = '')); fillSelects(); st.page = 1; paintTabs(); refreshAll(); }
  $('clr').onclick = clearAll;
  $('selClear').onclick = () => { picked.clear(); $('tw').querySelectorAll('.pick').forEach((c) => { c.checked = false; c.closest('tr').classList.remove('on'); }); selection(); };
  $('bulk').onclick = () => remove([...picked.values()]);

  /* =====================================================================
     4. OVERLAYS : connect, reconnect, view, delete
     ===================================================================== */
  const META = {
    meta: { title: 'Facebook + Instagram', badge: '<span class="plat">FB</span><span class="plat ig">IG</span>', text: 'One login connects a Facebook Page and its linked Instagram Business account.', to: 'Facebook',
      perms: ['Read your Page and Instagram profile details', 'Publish posts and stories on your behalf', 'Read insights such as reach and engagement'],
      checks: ['Instagram is a Business or Creator account', 'It is linked to a Facebook Page', 'I am an admin of that Page'] },
    linkedin: { title: 'LinkedIn', badge: '<span class="plat li">in</span>', text: 'Connect a LinkedIn Company Page to publish and track posts.', to: 'LinkedIn',
      perms: ['Read your Company Page details', 'Publish posts to the Page', 'Read post analytics'], checks: ['I am an admin of the LinkedIn Company Page'] } };

  function instagramHelp() {
    KModal.open({ title: 'Create an Instagram Business account', subtitle: 'Takes about five minutes', icon: 'image', size: 'md', body:
      `<ol class="stepsheet"><li><div><b>Open Instagram settings</b><p class="muted">In the Instagram app go to Settings and privacy, then Account type and tools.</p></div></li>
        <li><div><b>Switch to a professional account</b><p class="muted">Choose Business (or Creator) and pick a category.</p></div></li>
        <li><div><b>Link a Facebook Page</b><p class="muted">Under Accounts Center or Page settings, connect the Facebook Page this client owns.</p></div></li>
        <li><div><b>Come back here</b><p class="muted">Start Connect account and approve access.</p></div></li></ol>` });
  }

  /* after the redirect link comes back (or in demo mode, where there is no real sign-in page) */
  function afterConnect(r) {
    if (r && r.authUrl) { location.href = r.authUrl; return; }
    if (window.DEMO) { KModal.toast({ type: 'success', message: 'Demo mode: account added without a sign-in window.' }); refreshAll(); return; }
    throw new Error('No sign-in link was returned. Please try again.');
  }

  /* 3-step overlay: Choose client + platform -> Safety check -> Sign in */
  function connect() {
    const first = st.clientId ? { value: st.clientId, label: nameOf('clientId', st.clientId) } : null;
    KModal.stepper({ title: 'Connect an account', subtitle: 'About a minute. We never see or store passwords.', icon: 'plug', size: 'md', finishLabel: 'Continue to sign-in',
      state: { client: first, platform: '', ticks: {} },
      steps: [
        { title: 'Choose', render: (el, s) => {
            el.innerHTML = `<div class="field" data-fc><label>Client <span class="req">*</span></label><div data-cb></div><div class="err"></div></div>
              <div class="field" data-fp style="margin-top:14px"><span class="lbl">Platform <span class="req">*</span></span><div class="pgrid">${Object.entries(META).map(([k, m]) => `<button type="button" class="pcard" data-p="${k}" aria-pressed="${s.platform === k}"><span class="row" style="gap:4px">${m.badge}</span><span><b>${m.title}</b><small>${m.text}</small></span></button>`).join('')}</div><div class="err"></div></div>`;
            KLookup.combo(el.querySelector('[data-cb]'), { placeholder: 'Search clients...', value: s.client,
              fetch: async (q) => (await KLookup.clients()).filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).slice(0, 25), onSelect: (i) => (s.client = i) });
            el.querySelector('.pgrid').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; s.platform = b.dataset.p; el.querySelectorAll('.pcard').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); };
          },
          validate: (s, el) => {
            const bad = (sel, m) => { const f = el.querySelector(sel); f.classList.add('invalid'); f.querySelector('.err').textContent = m; return false; };
            el.querySelectorAll('.field').forEach((f) => f.classList.remove('invalid'));
            if (!s.client) return bad('[data-fc]', 'Choose a client first.');
            if (!s.platform) return bad('[data-fp]', 'Choose a platform.');
          } },
        { title: 'Safety check', render: (el, s) => {
            const m = META[s.platform];
            el.innerHTML = `<p class="muted" style="margin-bottom:10px">We will ask for these permissions for <b>${esc(s.client.label)}</b>.</p><ul class="perm">${m.perms.map((p) => `<li>${KIcon('approve', 18)}<span>${p}</span></li>`).join('')}</ul>
              <h3 class="card-title" style="margin:14px 0 4px">Before you start</h3>${m.checks.map((c, i) => `<label class="chk"><input type="checkbox" data-ck="${i}" ${s.ticks[s.platform + i] ? 'checked' : ''}> ${c}</label>`).join('')}
              <div class="err" style="display:none;color:var(--fail-fg);font-size:12.5px;margin-top:6px"></div>
              ${s.platform === 'meta' ? '<p style="margin-top:10px"><button type="button" class="btn ghost sm" id="hlp">Help me create an Instagram Business account</button></p>' : ''}`;
            el.querySelectorAll('[data-ck]').forEach((c) => (c.onchange = () => (s.ticks[s.platform + c.dataset.ck] = c.checked)));
            const h = el.querySelector('#hlp'); if (h) h.onclick = instagramHelp;
          },
          validate: (s, el) => { if ([...el.querySelectorAll('[data-ck]')].some((c) => !c.checked)) { const e = el.querySelector('.err'); e.style.display = 'block'; e.textContent = 'Please tick every box to continue.'; return false; } } },
        { title: 'Sign in', render: (el, s) => {
            const m = META[s.platform];
            el.innerHTML = `<div class="k-success"><div class="tick" style="background:var(--brand-100);color:var(--brand-600)">${KIcon('plug', 28)}</div><h3>Ready to connect ${esc(m.title)}</h3><p class="muted" style="margin-top:6px">You will be taken to ${m.to} to approve access for <b>${esc(s.client.label)}</b>. You will come back here when it is done.</p></div>`;
          } }],
      onFinish: async (s) => afterConnect(await KunashApi.post(`${API}/connect/${s.platform}`, { clientId: s.client.value })) });
  }

  async function reconnect(r) {
    const to = r.platform === 'LINKEDIN' ? 'LinkedIn' : 'Facebook';
    if (!(await KModal.confirm({ title: `Reconnect ${r.name}?`, message: `You will be taken to ${to} to approve access again. Scheduled posts resume once the account is connected.`, tone: 'info', confirmLabel: 'Continue' }))) return;
    try { afterConnect(await KunashApi.post(`${API}/connect/${connectKey(r.platform)}`, { clientId: r.clientId, accountId: r.id })); } catch (e) { KunashApi.showError(e); }
  }

  async function remove(list) {
    if (!list.length) return;
    const one = list.length === 1;
    if (!(await KModal.confirm({ title: one ? `Delete ${list[0].name}?` : `Delete ${list.length} accounts?`, tone: 'danger', confirmLabel: 'Delete',
      message: 'The connection and its saved token are removed, and scheduled posts for ' + (one ? 'this account' : 'these accounts') + ' stop publishing. This cannot be undone.' }))) return;
    try {
      if (one) await KunashApi.del(`${API}/${encodeURIComponent(list[0].id)}`); else await KunashApi.post(`${API}/bulk-delete`, { ids: list.map((r) => r.id) });
      list.forEach((r) => picked.delete(key(r))); KModal.toast({ type: 'success', message: one ? 'Account deleted' : `${list.length} accounts deleted` }); refreshAll();
    } catch (e) { KunashApi.showError(e); }
  }

  function view(r) {
    const b = document.createElement('div');
    b.innerHTML = `<div class="kv2">${[['Client', esc(r.clientName || '-')], ['Platform', platBadge(r.platform)], ['Status', statusChip(r.status)], ['Connected by', esc(r.connectedBy || '-')],
      ['Connected on', day(r.createdAt)], ['Token expires', expiry(r)], ['Last sync', r.lastSyncAt ? esc(KUI.dateTime(r.lastSyncAt)) : 'Never'], ['Account ID', esc(r.handle || r.externalId || '-')]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
      <div class="quota hidden"><div class="row between"><b>Publishing quota today</b><span class="caption" data-qt></span></div><div class="track"><i data-qb style="width:0"></i></div></div>`;
    const footer = [{ label: 'Close' }];
    if (canEdit) footer.push({ label: 'Reconnect', onClick: async (m) => { m.close(true); reconnect(r); } }, { label: 'Delete', kind: 'danger', onClick: async (m) => { m.close(true); remove([r]); } });
    KModal.open({ title: r.name, subtitle: `${(PLAT[r.platform] || [])[2] || ''} account`, icon: 'share', size: 'md', body: b, footer });
    KunashApi.get(`${API}/${encodeURIComponent(r.id)}/quota`).then((q) => {
      if (!q || q.limit == null) return; const p = Math.min(100, Math.round((q.used / q.limit) * 100));
      b.querySelector('[data-qt]').textContent = `${q.used} of ${q.limit} posts`; b.querySelector('[data-qb]').style.width = p + '%'; b.querySelector('.quota').classList.remove('hidden');
    }).catch(() => {});
  }

  $('conn').onclick = connect;
  $('help').onclick = instagramHelp;

  /* ---------- start ---------- */
  const btn = (id, icon, label) => { $(id).innerHTML = ICON(icon) + label; };
  btn('conn', 'plug', 'Connect account'); btn('bulk', 'trash', 'Delete selected');
  if (!canEdit) $('conn').classList.add('hidden');
  kpiSkeleton(); skeleton(); paintTabs();
  fillFilters().then(refreshAll);
})();