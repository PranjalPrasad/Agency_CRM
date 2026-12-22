/* component/sidebar.js : renders #sidebar-root. Menu is ONE config array below. */
(function () {
  const A = ['AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER'], ADMIN = ['AGENCY_ADMIN'], SA = ['SUPER_ADMIN'], PO = ['CLIENT_ADMIN', 'CLIENT_VIEWER'];
  const MENU = [
    ['Main Menu', 'dashboard', 'Dashboard', 'dashboard.html', 'dashboard', A],
    ['Main Menu', 'users', 'Clients', 'clients.html', 'clients', A],
    ['Main Menu', 'share', 'Social Accounts', 'social-accounts.html', 'social-accounts', A],
    ['Main Menu', 'globe', 'Facebook + Instagram', 'fb-ig-manager.html', 'fb-ig-manager', A],
    ['Main Menu', 'calendar', 'Content Calendar', 'calendar.html', 'calendar', A],
    ['Main Menu', 'pen', 'Composer', 'composer.html', 'composer', A],
    ['Main Menu', 'palette', 'Creatives', 'creatives.html', 'creatives', A],
    ['Main Menu', 'image', 'Media Library', 'media.html', 'media', A],
    ['Main Menu', 'approve', 'Approvals', 'approvals.html', 'approvals', A],
    ['Marketing', 'megaphone', 'Campaigns', 'campaigns.html', 'campaigns', A],
    ['Marketing', 'target', 'Leads', 'leads.html', 'leads', A],
    ['Marketing', 'chart', 'Analytics', 'analytics.html', 'analytics', A],
    ['Marketing', 'file', 'Reports', 'reports.html', 'reports', A],
    ['Finance', 'receipt', 'Invoices', 'invoices.html', 'invoices', A],
    ['Finance', 'wallet', 'Payments', 'payments.html', 'payments', A],
    ['Team', 'user', 'Users', 'users.html', 'users', A],
    ['Team', 'tasks', 'Tasks', 'tasks.html', 'tasks', A],
    ['Team', 'trend', 'Team Progress', 'team-progress.html', 'team-progress', A],
    ['Team', 'shield', 'Roles & Permissions', 'roles-permissions.html', 'roles-permissions', ADMIN],
    ['Others', 'plug', 'Integrations', 'integrations.html', 'integrations', A],
    ['Others', 'palette', 'Branding', 'branding-settings.html', 'branding-settings', ADMIN],
    ['Others', 'building', 'Agency Profile', 'agency-profile.html', 'agency-profile', A],
    ['Others', 'card', 'Billing & Plan', 'billing.html', 'billing', ADMIN],
    ['Others', 'receipt', 'Platform Invoices', 'platform-invoices.html', 'platform-invoices', ADMIN],
    ['Super Admin', 'building', 'Agencies', 'sa-agencies.html', 'sa-agencies', SA],
    ['Super Admin', 'layers', 'Plans', 'sa-plans.html', 'sa-plans', SA],
    ['Super Admin', 'gauge', 'Quota Usage', 'sa-quota.html', 'sa-quota', SA],
    ['Super Admin', 'trend', 'Revenue', 'sa-revenue.html', 'sa-revenue', SA],
    ['Super Admin', 'settings', 'Platform Settings', 'sa-settings.html', 'sa-settings', SA],
    ['Super Admin', 'clipboard', 'Audit Log', 'sa-audit.html', 'sa-audit', SA],
    ['Menu', 'home', 'Home', 'portal-home.html', 'portal-home', PO],
    ['Menu', 'calendar', 'Calendar', 'portal-calendar.html', 'portal-calendar', PO],
    ['Menu', 'palette', 'Creatives', 'portal-creatives.html', 'portal-creatives', PO],
    ['Menu', 'approve', 'Approvals', 'portal-approvals.html', 'portal-approvals', PO],
    ['Menu', 'target', 'Leads', 'portal-leads.html', 'portal-leads', PO],
    ['Menu', 'megaphone', 'Campaigns', 'portal-campaigns.html', 'portal-campaigns', PO],
    ['Menu', 'wallet', 'Payments', 'portal-payments.html', 'portal-payments', PO]
  ].map(([group, icon, label, href, key, roles]) => ({ group, icon, label, href, key, roles }));

  const user = KunashApi.user(), agency = KunashApi.agency(), active = (window.PAGE || {}).key;
  KUI.applyBrand(agency.colors);
  /* each agency gets its own favicon and logo */
  if (agency.faviconUrl) { const l = document.querySelector('link[rel="icon"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'icon' })); l.href = agency.faviconUrl; }
  if (agency.logoPath && !agency.logoUrl) KunashApi.blobUrl(agency.logoPath).then((u) => { const i = document.querySelector('.k-logo'); if (i) i.src = u; }).catch(() => {});
  const items = MENU.filter((m) => m.roles.includes(user.role));
  window.KMenu = items; // reused by the global search overlay

  const groups = [...new Set(items.map((i) => i.group))];
  const root = document.getElementById('sidebar-root');
  const esc = KUI.esc;
  root.innerHTML = `
    <aside class="k-sidebar" aria-label="Main navigation">
      <div class="k-brand"><img class="k-logo" src="${esc(agency.logoUrl || 'assets/logo.png')}" alt="${esc(agency.name)}"><button type="button" class="k-toggle" id="k-toggle" aria-label="Collapse or expand sidebar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/></svg></button></div>
      <nav class="k-nav">${groups.map((g) => `
        <div class="k-group" data-g="${esc(g)}">
          <button class="k-group-btn" aria-expanded="true">${esc(g)}${KIcon('down', 14)}</button>
          <div class="k-items">${items.filter((i) => i.group === g).map((i) =>
            `<a class="k-link ${i.key === active ? 'active' : ''}" href="${i.href}" ${i.key === active ? 'aria-current="page"' : ''}>${KIcon(i.icon)}<span>${esc(i.label)}</span></a>`).join('')}</div>
        </div>`).join('')}</nav>
      <div class="k-foot">&copy; ${new Date().getFullYear()} ${esc(agency.name)}</div>
    </aside>`;
  if (!document.querySelector('.k-scrim')) { const s = document.createElement('div'); s.className = 'k-scrim'; s.onclick = () => document.body.classList.remove('nav-open'); document.body.appendChild(s); }

  const setMini = (m) => { document.body.classList.toggle('nav-mini', m); $t.setAttribute('aria-expanded', String(!m)); $t.firstElementChild.style.transform = m ? 'rotate(180deg)' : ''; };
  const $t = document.getElementById('k-toggle'), pref = localStorage.getItem('kunash.nav.mini');
  setMini(pref === null ? window.innerWidth <= 1024 : pref === '1');
  $t.onclick = () => { if (window.innerWidth <= 640) return document.body.classList.remove('nav-open'); const m = !document.body.classList.contains('nav-mini'); setMini(m); localStorage.setItem('kunash.nav.mini', m ? '1' : '0'); };
  root.querySelectorAll('.k-link').forEach((a) => (a.title = a.textContent.trim()));

  const saved = JSON.parse(localStorage.getItem('kunash.nav.closed') || '[]');
  root.querySelectorAll('.k-group').forEach((g) => {
    const name = g.dataset.g, btn = g.querySelector('.k-group-btn');
    if (saved.includes(name) && !g.querySelector('.active')) { g.classList.add('closed'); btn.setAttribute('aria-expanded', 'false'); }
    btn.onclick = () => {
      const closed = g.classList.toggle('closed'); btn.setAttribute('aria-expanded', String(!closed));
      const set = new Set(JSON.parse(localStorage.getItem('kunash.nav.closed') || '[]')); closed ? set.add(name) : set.delete(name);
      localStorage.setItem('kunash.nav.closed', JSON.stringify([...set]));
    };
  });
})();