/* component/sidebar.js : ek hi menu sabke liye (super admin, agency, client), role ke hisab se filter */
(function () {
  const K = KAccess, api = KunashApi, esc = KUI.esc, P = window.PAGE || {}, user = api.user(), ag = K.agency() || { name: 'Agency', id: K.tid };
  const bare = String(P.key).replace(/^portal-/, ''), key = { creatives: 'composer', media: 'composer', home: 'dashboard' }[bare] || bare;
  const embed = !!K.ctx.embed, paused = K.expired();
  if (!embed && user.role) localStorage.setItem('brandAgency', user.role === 'SUPER_ADMIN' ? 'hq' : ag.id); /* login page isi brand mein khulega */
  if (K.viewOnly) { const o = api.agency.bind(api); api.agency = () => ({ ...o(), id: ag.id, name: ag.name, logoUrl: '', logoPath: null, colors: null }); }
  const agency = api.agency();

  /* ---- brand colour: poore panel par ---- */
  let brand = {}; try { brand = JSON.parse(ag.id !== 'hq' && localStorage.getItem('kunash.branding.' + ag.id)) || {}; } catch (e) {}
  const colors = brand.colors || (brand.primary ? KUI.tints(brand.primary) : null);
  KUI.applyBrand = (c) => { if (!c) return; const st = document.getElementById('brand-vars') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand-vars' }));
    st.textContent = `:root{--brand-500:${c[500]};--brand-600:${c[600]};--brand-100:${c[100]};--brand-50:${c[50]};--page-to:${c[50]}}:root[data-theme="dark"]{--brand-100:color-mix(in srgb,${c[500]} 30%,#1E232C);--brand-50:color-mix(in srgb,${c[500]} 16%,#1E232C);--page-to:#15171c}`; };
  KUI.applyBrand(colors || agency.colors);
  window.KLogo = () => { const c = getComputedStyle(document.documentElement).getPropertyValue('--brand-500').trim() || '#E8630A';
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="18" fill="${c}"/><text x="32" y="41" font-family="sans-serif" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${KUI.initials(ag.name)}</text></svg>`); };

  /* ---- role based access ---- */
  api.can = (...r) => { const l = r.flat(); if (l.includes('SUPER_ADMIN')) return user.role === 'SUPER_ADMIN';
    if (l.includes('DESIGNER')) return K.can(key, 'view'); if (l.includes('EXECUTIVE')) return K.can(key, 'edit');
    if (l.includes('AGENCY_ADMIN')) return ['AGENCY_ADMIN', 'SUPER_ADMIN'].includes(user.role) && !K.viewOnly; return l.includes(user.role); };
  api.guard = () => { if (K.can(key)) return true; const p = document.getElementById('page'); if (p) p.innerHTML = '<div class="card k-state"><h3>You do not have access to this module</h3><p>It is not part of your package or role.</p></div>'; return false; };
  const modOf = (p) => { const s = p.replace('/api/', ''); if (/^agency\/(subscription|payment|addons|billing|platform|export)/.test(s)) return 'billing';
    const h = s.split('/')[0]; return { posts: 'composer', creatives: 'composer', media: 'composer', 'ad-accounts': 'campaigns', 'social-accounts': 'clients', agency: 'agency-profile', roles: 'roles-permissions', team: 'team-progress' }[h] || h; };
  /* demo scripts (invoice, task, user, lead) baad mein api.get/post badalte hain,
     isliye har naya function bhi apne aap check se guzarta hai */
  K.raw = { get: api.get.bind(api), getPage: api.getPage.bind(api) };
  const lock = (f, make) => { let cur = make(api[f].bind(api)); Object.defineProperty(api, f, { configurable: true, enumerable: true, get: () => cur, set: (v) => { cur = make(v); } }); };
  let last = '';
  ['post', 'put', 'patch', 'del', 'upload'].forEach((f) => lock(f, (o) => async (...a) => {
    const path = f === 'upload' ? a[1] : a[0];
    if (path.includes('/api/auth/') || path.endsWith('/preview')) return o(...a);
    const mod = modOf(path), act = f === 'del' || /delete|deactivate/.test(path) ? 'delete' : /decision|\/status$/.test(path) ? 'approve' : f === 'post' && !/\/\d+/.test(path) ? 'create' : 'edit';
    const why = K.viewOnly ? 'Super admin can only view agency data.' : K.expired() && mod !== 'billing' ? 'Plan expired. Recharge to continue.' : !K.can(mod, act) ? 'Your role does not allow this.' : '';
    if (why) throw new Error(why);
    if (path === '/api/roles/permissions') { K.update(K.tid, { roles: a[1].roles, labels: a[1].labels }); K.log('Roles changed', Object.keys(a[1].roles).join(', ')); return {}; }
    const res = await o(...a), line = `${mod}|${act}|${path}|${Math.floor(Date.now() / 1000)}`;
    if (line !== last) { last = line; K.log(`${K.MODULES[mod] || mod}: ${act}`, path.replace('/api/', '')); }
    return res; }));
  const mine = (r) => { if (K.clientId && r?.clientId && String(r.clientId) !== String(K.clientId)) throw new Error('You do not have permission to see this.'); return r; };
  lock('get', (o) => async (path, params) => {
    if (path === '/api/roles/permissions') { const a = K.agency(), mods = K.modules(a).filter((m) => m !== 'roles-permissions');
      return { modules: mods.map((m) => ({ key: m, label: K.MODULES[m], actions: K.ACTIONS })), roles: { ...K.DEFAULTS, ...a.roles }, labels: a.labels || {} }; }
    return mine(await o(path, K.clientId ? { ...params, clientId: K.clientId } : params)); });
  lock('getPage', (o) => (path, opts, signal) => o(path, K.clientId ? { ...opts, clientId: K.clientId } : opts, signal));

  /* ---- menu ---- */
  const MENU = [
    ['Main Menu', 'dashboard', 'Dashboard'], ['Main Menu', 'users', 'Clients', 'clients'], ['Main Menu', 'calendar', 'Content Calendar', 'calendar'], ['Main Menu', 'pen', 'Composer', 'composer'], ['Main Menu', 'approve', 'Approvals', 'approvals'],
    ['Marketing', 'megaphone', 'Campaigns', 'campaigns'], ['Marketing', 'target', 'Leads', 'leads'], ['Marketing', 'chart', 'Analytics', 'analytics'], ['Marketing', 'file', 'Reports', 'reports'],
    ['Finance', 'receipt', 'Invoices', 'invoices'], ['Finance', 'wallet', 'Payments', 'payments'],
    ['Team', 'user', 'Users', 'users'], ['Team', 'tasks', 'Tasks', 'tasks'], ['Team', 'trend', 'Team Progress', 'team-progress'], ['Team', 'shield', 'Roles & Permissions', 'roles-permissions'],
    ['Others', 'plug', 'Integrations', 'integrations'], ['Others', 'building', 'Brand Studio', 'agency-profile'], ['Others', 'card', 'Billing & Plan', 'billing'], ['Others', 'receipt', 'Platform Invoices', 'platform-invoices'],
    ['Platform', 'layers', user.role === 'SUPER_ADMIN' ? 'Agency Control' : 'Activity Log', 'agencies']
  ].map(([group, icon, label, k = 'dashboard']) => ({ group, icon, label, key: k, href: k + '.html' }));
  const items = MENU.filter((m) => K.can(m.key));
  window.KMenu = items;
  const root = document.getElementById('sidebar-root');
  root.innerHTML = `<aside class="k-sidebar" aria-label="Main navigation">
    <div class="k-brand"><img class="k-logo" src="${esc(brand.logoUrl || agency.logoUrl || KLogo())}" alt="${esc(ag.name)}"><button type="button" class="k-toggle" id="k-toggle" aria-label="Collapse or expand sidebar">«</button></div>
    <nav class="k-nav">${[...new Set(items.map((i) => i.group))].map((g) => `<div class="k-group"><button class="k-group-btn">${g}${KIcon('down', 14)}</button><div class="k-items">${items.filter((i) => i.group === g).map((i) => `<a class="k-link ${i.key === key ? 'active' : ''}" href="${i.href}" title="${i.label}">${KIcon(i.icon)}<span>${i.label}</span></a>`).join('')}</div></div>`).join('')}</nav>
    <div class="k-foot">&copy; ${new Date().getFullYear()} ${esc(ag.name)}</div></aside>`;
  const scrim = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'k-scrim' })); scrim.onclick = () => document.body.classList.remove('nav-open');
  document.body.classList.toggle('nav-mini', localStorage.getItem('kunash.nav.mini') === '1');
  document.getElementById('k-toggle').onclick = () => { if (innerWidth <= 640) return document.body.classList.remove('nav-open'); localStorage.setItem('kunash.nav.mini', document.body.classList.toggle('nav-mini') ? '1' : '0'); };
  root.querySelectorAll('.k-group-btn').forEach((b) => (b.onclick = () => b.parentElement.classList.toggle('closed')));

  /* ---- styles: tabs, overlay, calendar colours ---- */
  const COLORS = [['published', 'Posted', '#dc2626'], ['scheduled', 'Scheduled', '#2563eb'], ['draft', 'Draft', '#6b7280'], ['in_approval', 'Waiting approval', '#ca8a04'], ['approved', 'Approved', '#16a34a'], ['publishing', 'Publishing', '#7c3aed'], ['failed', 'Failed', '#111827']];
  document.head.appendChild(document.createElement('style')).textContent = `.k-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px;align-items:center}.k-tabs a,.k-tabs button{padding:7px 13px;border-radius:10px;border:1px solid var(--brand-500);color:var(--brand-600);background:transparent;cursor:pointer}.k-tabs .on{background:var(--brand-500);color:#fff}
  .k360{position:fixed;inset:0;z-index:999;background:var(--card-solid);color:var(--ink-900);display:flex;flex-direction:column;padding:14px;overflow:auto}.k360 .k-tabs:first-child{border-bottom:1px solid var(--brand-500);padding-bottom:12px}.k360 .k-tabs:first-child b{font-size:19px}.k360 .k-tabs button.on{background:var(--brand-500);color:#fff}.k-brand img.k-logo{width:100%;max-width:180px;height:auto;max-height:88px;object-fit:contain}.k360[role=dialog]{inset:4vh 4vw;border-radius:16px;box-shadow:0 0 0 100vmax rgba(0,0,0,.55)}.k360 iframe{flex:1;min-height:420px;border:0;width:100%}
  ${COLORS.map(([s, , c]) => `.pill.s-${s},.blk.s-${s}{background:${c}!important;border-color:${c}!important;color:#fff!important}.pill.s-${s} *,.blk.s-${s} *{color:#fff!important}`).join('')}
  .mcell:has(.s-published),.tg-col:has(.s-published){background-color:rgba(220,38,38,.12);box-shadow:inset 0 0 0 2px #dc2626}.mcell:has(.s-published) .n{background:#dc2626;color:#fff}
  ${embed ? '#sidebar-root,#topbar-root,.k-banner,#chatbot-root{display:none!important}main#page{margin-left:0!important}' : ''}`;

  /* ---- 360 overlay (client ya agency) ---- */
  const CLIENT_TABS = [['client-detail', 'Overview', 'clients'], ['social-accounts', 'Social Accounts', 'clients'], ['fb-ig-manager', 'Facebook + Instagram', 'clients'], ['calendar', 'Calendar'], ['approvals', 'Approvals'], ['campaigns', 'Campaigns'], ['leads', 'Leads'], ['payments', 'Payments']];
  window.K360 = ({ title, clientId, agencyId }) => {
    const tabs = agencyId ? MENU.filter((m) => !['agencies', 'billing', 'platform-invoices'].includes(m.key)).map((m) => [m.key, m.label]) : CLIENT_TABS.filter(([k, , m]) => K.can(m || k));
    const el = KUI.el(`<div class="k360" role="dialog" aria-modal="true"><div class="k-tabs"><b>${esc(title)} · 360</b>${clientId && !K.viewOnly ? '<button data-int style="margin-left:auto">Set up integrations</button>' : ''}<button data-x>Close</button></div><div class="k-tabs" data-sum></div><div class="k-tabs">${tabs.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('')}</div><iframe title="360 data"></iframe></div>`);
    const frame = el.querySelector('iframe');
    frame.name = 'k360:' + JSON.stringify({ embed: 1, agency: agencyId || K.ctx.agency, clientId });
    const open = (k) => { frame.src = `${k}.html${clientId ? `?id=${clientId}&clientId=${clientId}` : ''}`; el.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', b.dataset.k === k)); };
    el.onclick = (e) => { if (e.target.closest('[data-x]')) el.remove(); const k = e.target.dataset.k; if (k) open(k); if (e.target.closest('[data-int]')) KSetup.open({ clientId, name: title }); };
    document.body.append(el); open(tabs[0][0]);
    if (agencyId && user.role === 'SUPER_ADMIN') {
      const login = KUI.el('<form class="k-tabs"><b>Agency admin login</b><input class="input" type="email" name="email" placeholder="Email" required autocomplete="off" style="width:220px"><input class="input" name="pass" placeholder="Password (min 8)" minlength="8" required autocomplete="off" style="width:180px"><button>Save login</button><span role="status"></span></form>');
      const current = K.agency(agencyId).users.find((u) => u.role === 'AGENCY_ADMIN');
      login.email.value = current?.email || ''; el.querySelector('[data-sum]').before(login);
      login.onsubmit = (e) => {
        e.preventDefault();
        const email = login.email.value.trim().toLowerCase(), note = login.querySelector('[role=status]');
        if (K.db().agencies.some((a) => a.id !== agencyId && a.users.some((u) => u.email === email))) return void (note.textContent = 'This email belongs to another agency.');
        const users = K.agency(agencyId).users, old = users.find((u) => u.email === email);
        const row = { ...(old || { name: title }), email, role: 'AGENCY_ADMIN', pass: login.pass.value };
        K.update(agencyId, { users: old ? users.map((u) => (u === old ? row : u)) : [...users, row] });
        K.log('Login set', email, agencyId); note.textContent = `Saved. Share: ${new URL('index.html?agency=' + agencyId, location.href).href} | ${email} / ${row.pass}`;
      };
      const key = 'kunash.branding.' + agencyId, old = JSON.parse(localStorage.getItem(key) || '{}');
      const pick = KUI.el(`<label style="margin-left:auto">Brand colour <input type="color" value="${old.primary || '#e8630a'}"></label>`);
      el.querySelector('[data-x]').before(pick);
      const up = KUI.el('<label>Agency logo <input type="file" accept="image/*" style="max-width:190px"></label>'); pick.after(up);
      up.querySelector('input').onchange = (e) => {
        const file = e.target.files[0]; if (!file) return;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'), w = Math.min(480, img.width); c.width = w; c.height = Math.max(1, Math.round(img.height * w / img.width));
          const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
          const px = g.getImageData(0, 0, c.width, c.height).data, seen = {};
          for (let i = 0; i < px.length; i += 4) {
            const [r, gr, b, a] = px.slice(i, i + 4), max = Math.max(r, gr, b);
            if (a < 200 || max - Math.min(r, gr, b) < 40) continue; /* safed, grey aur transparent chhodo */
            const t = (seen[[r >> 5, gr >> 5, b >> 5]] ||= [0, 0, 0, 0]); t[0]++; t[1] += r; t[2] += gr; t[3] += b;
          }
          const top = Object.values(seen).sort((m, n) => n[0] - m[0])[0];
          const primary = top ? '#' + top.slice(1).map((v) => Math.round(v / top[0]).toString(16).padStart(2, '0')).join('') : '#111111';
          /* logo ke charon taraf ki khali jagah kaato, taaki logo bada dikhe */
          let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
          for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3] < 20 || Math.min(px[i], px[i + 1], px[i + 2]) > 244) continue;
            const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
          const cut = document.createElement('canvas');
          if (x1 > x0 && y1 > y0) { cut.width = x1 - x0 + 1; cut.height = y1 - y0 + 1; cut.getContext('2d').drawImage(c, x0, y0, cut.width, cut.height, 0, 0, cut.width, cut.height); }
          localStorage.setItem(key, JSON.stringify({ name: old.name, primary, logoUrl: (cut.width === x1 - x0 + 1 ? cut : c).toDataURL('image/png') }));
          pick.querySelector('input').value = primary; K.log('Logo and brand colour changed', primary, agencyId); open(tabs[0][0]);
          URL.revokeObjectURL(img.src);
        };
        img.src = URL.createObjectURL(file);
      };
      pick.querySelector('input').onchange = (e) => { const { colors, ...rest } = old; localStorage.setItem(key, JSON.stringify({ ...rest, primary: e.target.value })); K.log('Brand colour changed', e.target.value, agencyId); open(tabs[0][0]); };
    }
    if (clientId) Promise.all([['social-accounts', 'Accounts'], ['campaigns', 'Campaigns'], ['leads', 'Leads'], ['approvals', 'Approvals']].map(([p, l]) => api.getPage('/api/' + p, { clientId, size: 1 }).then((r) => `<span class="chip">${l}: <b>${r.totalElements ?? 0}</b></span>`, () => ''))).then((h) => (el.querySelector('[data-sum]').innerHTML = h.join('')));
  };

  addEventListener('DOMContentLoaded', () => {
    const main = document.querySelector('main'); if (!main) return;
    if (!K.can(key) && P.key !== 'profile') return api.guard();
    /* branding sirf super admin ke haath mein */
    if (user.role !== 'SUPER_ADMIN') document.querySelector('[data-h="branding"]')?.remove();
    if (P.key === 'portal-home' || (P.key === 'dashboard' && K.tid !== 'hq')) document.head.appendChild(document.createElement('style')).textContent = '.kcard{background:linear-gradient(135deg,var(--brand-500),var(--brand-600))!important;border:0!important}.kcard,.kcard *{color:#fff!important}';
    if (P.key === 'dashboard' && !K.clientId && ['SUPER_ADMIN', 'AGENCY_ADMIN'].includes(user.role)) {
      const d = K.db(), every = user.role === 'SUPER_ADMIN' && K.tid === 'hq';
      const rows = d.log.filter((l) => every || l.agencyId === K.tid).slice(0, 50);
      main.insertAdjacentHTML('beforeend', `<section class="card" style="margin-top:16px"><h2 class="card-title">Activity log</h2><div class="tw" style="max-height:360px;overflow:auto"><table class="tbl"><thead><tr>${['Time', 'Agency', 'Who', 'Role', 'Change', 'Details'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((l) => `<tr>${[new Date(l.at).toLocaleString('en-IN'), d.agencies.find((x) => x.id === l.agencyId)?.name, l.who, l.role, l.action, l.detail].map((v) => `<td>${esc(v || '-')}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="6">No activity yet.</td></tr>'}</tbody></table></div></section>`);
    }
    if (['campaigns', 'analytics'].includes(P.key) && !K.clientId) api.getPage('/api/campaigns', { page: 1, size: 1000 }).then(({ content }) => {
      const by = {};
      content.forEach((c) => { const t = (by[c.clientId] ||= { name: c.clientName, n: 0, active: 0, spend: 0, leads: 0 }); t.n++; t.active += c.status === 'ACTIVE' ? 1 : 0; t.spend += +c.spend || 0; t.leads += +c.leads || 0; });
      const money = (v) => '₹' + Math.round(v).toLocaleString('en-IN');
      main.insertAdjacentHTML('afterbegin', `<section class="card"><h2 class="card-title">Campaign results by client</h2><div class="tw"><table class="tbl"><thead><tr>${['Client', 'Campaigns', 'Active', 'Spend', 'Leads', 'Cost per lead'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${Object.values(by).map((t) => `<tr><td><b>${esc(t.name)}</b></td><td>${t.n}</td><td>${t.active}</td><td>${money(t.spend)}</td><td>${t.leads}</td><td>${t.leads ? money(t.spend / t.leads) : '-'}</td></tr>`).join('')}</tbody></table></div></section>`);
    }, () => {});
    if (P.key === 'leads' && !embed && !/^CLIENT_/.test(user.role)) KSetup.leads(main).catch(api.showError);
    if (P.key === 'calendar') main.insertAdjacentHTML('afterbegin', `<div class="k-tabs">${COLORS.map(([, l, c]) => `<span style="background:${c};color:#fff;padding:3px 10px;border-radius:99px;font-size:12px">${l}</span>`).join('')}</div>`);
    if (key === 'composer') main.insertAdjacentHTML('afterbegin', `<nav class="k-tabs">${[['composer', 'Composer'], ['creatives', 'Creatives'], ['media', 'Media Library']].map(([k, l]) => `<a class="${k === P.key ? 'on' : ''}" href="${k}.html${location.search}">${l}</a>`).join('')}</nav>`);
    if (K.viewOnly) main.insertAdjacentHTML('afterbegin', `<div class="k-banner info" style="margin:0">Viewing ${esc(ag.name)} (read only)</div>`);
    /* plan khatam: sab ruk jata hai, billing khula rehta hai */
    if (paused && !K.viewOnly && !['billing', 'platform-invoices'].includes(key)) document.body.append(KUI.el(`<div class="k360" role="alertdialog" style="justify-content:center;align-items:center;gap:14px;text-align:center"><h2>Your plan has expired</h2><p>Your work is paused and saved. Recharge to continue from where you stopped.</p>${user.role === 'AGENCY_ADMIN' ? '<a class="btn primary" href="billing.html">Recharge now</a>' : '<p>Ask your agency admin to recharge.</p>'}<a href="index.html">Sign in with another account</a></div>`));
  });
  setInterval(() => { if (K.expired() !== paused) location.reload(); }, 30000); /* raat 12 baje apne aap pause */
})();
