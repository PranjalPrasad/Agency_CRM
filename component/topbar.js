/* component/topbar.js : renders #topbar-root + status banner. */
(function () {
  const P = window.PAGE || {}, user = KunashApi.user(), agency = KunashApi.agency(), esc = KUI.esc;
  const first = String(user.name || '').split(' ')[0] || 'there';
  const theme = localStorage.getItem('kunash.theme') || 'light';
  document.documentElement.dataset.theme = theme;
  document.title = `${P.title || 'Dashboard'} | ${agency.name}`;

  const root = document.getElementById('topbar-root');
  root.innerHTML = `
    <header class="k-topbar">
      <button class="k-ibtn k-burger" id="k-burger" aria-label="Open menu">${KIcon('menu')}</button>
      <div class="k-title"><h1>${esc(P.title || '')}</h1><p>Hi, ${esc(first)}. Welcome back.</p></div>
      <div class="k-tools">
        <button class="k-search" id="k-search" aria-label="Search">${KIcon('search')}<span>Search anything</span></button>
        <button class="k-ibtn" id="k-theme" aria-label="Toggle theme">${KIcon(theme === 'dark' ? 'sun' : 'moon')}</button>
        <div class="k-menu-wrap"><button class="k-ibtn" id="k-bell" aria-label="Notifications" aria-haspopup="true">${KIcon('bell')}<span class="k-dot hidden" id="k-bdot"></span></button><div class="k-pop hidden" id="k-bpop" role="menu"></div></div>
        <div class="k-menu-wrap"><button class="k-avatar" id="k-ava" aria-label="Account menu" aria-haspopup="true">${esc(KUI.initials(user.name))}</button>
          <div class="k-pop hidden" id="k-apop" role="menu"><div class="head">${esc(user.name || '')}<div class="caption">${esc(user.email || '')}</div></div>
            <button class="item" id="k-logout">${KIcon('logout')}Logout</button></div></div>
      </div>
    </header>`;

  // banners
  const b = [], st = String(agency.status || '').toUpperCase(), s = KunashApi.session() || {};
  if (st === 'SUSPENDED') b.push(['err', 'Workspace suspended. You can view data but not make changes.']);
  if (st === 'TRIAL' && agency.trialDaysLeft != null) b.push(['warn', `Trial ends in ${agency.trialDaysLeft} day(s).`, 'Upgrade']);
  if (st === 'PAST_DUE') b.push(['err', 'Payment past due. Please pay to avoid suspension.', 'Upgrade']);
  if (s.impersonating) b.push(['info', `You are viewing as ${esc(agency.name)} (Super Admin impersonation).`, 'Exit', 'k-exit']);
  if (b.length) root.insertAdjacentHTML('beforeend', b.map(([k, m, a, id]) => `<div class="k-banner ${k}" role="status">${KIcon('alert')}<span>${m}</span>${a ? (id ? `<button class="btn primary" id="${id}">${a}</button>` : `<a class="btn primary" href="billing.html">${a}</a>`) : ''}</div>`).join(''));

  const $ = (id) => document.getElementById(id);
  $('k-burger').onclick = () => document.body.classList.add('nav-open');
  $('k-theme').onclick = () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; localStorage.setItem('kunash.theme', t); $('k-theme').innerHTML = KIcon(t === 'dark' ? 'sun' : 'moon');
  };
  const pops = [$('k-bpop'), $('k-apop')];
  const toggle = (p) => { pops.forEach((x) => x !== p && x.classList.add('hidden')); p.classList.toggle('hidden'); };
  $('k-ava').onclick = (e) => { e.stopPropagation(); toggle($('k-apop')); };
  $('k-bell').onclick = async (e) => {
    e.stopPropagation(); toggle($('k-bpop')); const p = $('k-bpop'); if (p.classList.contains('hidden')) return;
    p.innerHTML = '<div class="head">Notifications</div><div class="empty">Loading...</div>';
    try {
      const list = (await KunashApi.get('/api/notifications')) || [];
      p.innerHTML = '<div class="head">Notifications</div>' + (list.length ? list.slice(0, 8).map((n) => `<a href="${esc(n.href || '#')}">${KIcon('bell', 16)}<span>${esc(n.message)}<br><small class="caption">${esc(KUI.dateTime(n.createdAt))}</small></span></a>`).join('') : '<div class="empty">You are all caught up.</div>');
      $('k-bdot').classList.toggle('hidden', !list.some((n) => !n.read));
    } catch (err) { p.innerHTML = '<div class="head">Notifications</div><div class="empty">Could not load. Try again later.</div>'; }
  };
  document.addEventListener('click', () => pops.forEach((p) => p.classList.add('hidden')));
  const ex = $('k-exit'); if (ex) ex.onclick = () => { const adm = localStorage.getItem('kunash.session.admin'); if (adm) localStorage.setItem('kunash.session', adm); localStorage.removeItem('kunash.session.admin'); location.href = 'agencies.html'; };
  $('k-logout').onclick = async () => {
    const s = KunashApi.session();
    try { if (s && s.refreshToken) await KunashApi.post('/api/auth/logout', { refreshToken: s.refreshToken }); } catch (e) {}
    localStorage.removeItem('kunash.session'); location.href = 'index.html';
  };
  KunashApi.get('/api/notifications').then((l) => $('k-bdot').classList.toggle('hidden', !(l || []).some((n) => !n.read))).catch(() => {});

  // command-style global search (uses the sidebar menu config)
  function openSearch() {
    const ov = document.createElement('div'); ov.className = 'k-ov'; ov.style.alignItems = 'flex-start'; ov.style.paddingTop = '12vh';
    ov.innerHTML = `<div class="k-cmd" role="dialog" aria-modal="true" aria-label="Search"><input placeholder="Jump to a page..." aria-label="Search pages"><ul></ul></div>`;
    document.body.appendChild(ov); const inp = ov.querySelector('input'), ul = ov.querySelector('ul');
    const close = () => { ov.remove(); document.removeEventListener('keydown', key); $('k-search').focus(); };
    const draw = () => { const q = inp.value.toLowerCase(); const m = (window.KMenu || []).filter((i) => i.label.toLowerCase().includes(q));
      ul.innerHTML = m.length ? m.map((i, n) => `<li><a class="${n ? '' : 'sel'}" href="${i.href}">${KIcon(i.icon)}${esc(i.label)}</a></li>`).join('') : '<li class="k-state">No pages match.</li>'; };
    const key = (e) => { if (e.key === 'Escape') close(); if (e.key === 'Enter') { const a = ul.querySelector('a'); if (a) location.href = a.href; } };
    ov.onclick = (e) => e.target === ov && close(); inp.oninput = draw; document.addEventListener('keydown', key); draw(); inp.focus();
  }
  $('k-search').onclick = openSearch;
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); } });
})();

if (!window.DEMO) document.addEventListener('DOMContentLoaded', () => document.body.appendChild(Object.assign(document.createElement('script'), { src: 'js/subscription.js' })));

/* Suspended workspace = read only. Plan limit = Upgrade popup. Loaded on every app page; the server must enforce both too. */
document.addEventListener('DOMContentLoaded', () => {
  const api = window.KunashApi; if (!api) return;
  const suspended = () => String(api.agency()?.status || '').toUpperCase() === 'SUSPENDED';
  const allowed = /\/api\/(auth|agency\/subscription|agency\/platform-invoices)/; /* login and paying dues stay open */
  ['post', 'put', 'patch', 'del', 'upload'].forEach((name) => {
    const run = api[name]; if (!run) return;
    api[name] = async (...a) => {
      const path = name === 'upload' ? a[1] : a[0];
      if (suspended() && !allowed.test(path)) { const e = new Error('Workspace is suspended. You can view data but cannot add or change it.'); e.status = 423; throw e; }
      try { return await run.apply(api, a); }
      catch (e) { if (e.status === 402 || e.code === 'PLAN_LIMIT') window.KModal?.upgrade({ message: e.message }); throw e; }
    };
  });
  if (suspended()) { const st = document.createElement('style'); st.textContent = '#add,#imp,#all,#new,[data-new],[data-a="APPROVE"],[data-a="CHANGES"]{opacity:.45;pointer-events:none}'; document.head.appendChild(st); }
});