/* Real backend: expiry popup, block screen, and hiding modules that are not in the plan. */
(function () {
  if (window.DEMO) return;
  const api = KunashApi, role = api.user().role;
  if (role === 'SUPER_ADMIN') return;
  const admin = role === 'AGENCY_ADMIN', onBilling = /(billing|platform-invoices)\.html$/.test(location.pathname);
  const PAGES = { composer: ['composer', 'creatives', 'media'] };
  const ALL = ['clients', 'composer', 'calendar', 'campaigns', 'leads', 'analytics', 'reports', 'invoices', 'payments', 'users', 'tasks', 'team-progress', 'integrations'];
  const box = (html) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:1100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px';
    el.innerHTML = `<div class="card" style="background:var(--card-solid);max-width:420px;text-align:center">${html}</div>`;
    document.body.append(el); return el;
  };

  function hideModules(modules) {
    if (!modules || !modules.length) return;
    const css = ALL.filter((m) => !modules.includes(m)).flatMap((m) => PAGES[m] || [m]).map((p) => `a[href^="${p}.html"]`).join(',');
    if (css) document.head.append(Object.assign(document.createElement('style'), { textContent: css + '{display:none!important}' }));
  }

  api.get('/api/agency/subscription/status').then((s) => {
    hideModules(s.modules);
    if (onBilling) return; /* billing is never covered */
    const pay = admin ? '<a class="btn primary" href="billing.html?renew=1">Renew subscription</a>' : '<p>Ask your agency admin to renew.</p>';
    const last = s.lastDay ? new Date(s.lastDay).toLocaleDateString('en-IN', { dateStyle: 'long' }) : '';
    if (s.expired) return void box(`<h2>Your plan has expired</h2><p>It ended on ${last}. Your work is saved.</p>${pay}<p><a href="index.html">Sign in with another account</a></p>`);
    if (!s.daysLeft || s.daysLeft > 7) return;
    const seen = 'plan-pop.' + new Date().toDateString();
    if (sessionStorage.getItem(seen)) return;
    sessionStorage.setItem(seen, 1);
    const el = box(`<h2>Your plan expires on ${last}</h2><p>${s.daysLeft === 1 ? 'Last day: access stops at midnight.' : s.daysLeft + ' days left.'}</p>${pay} <button type="button" class="btn" data-x>Later</button>`);
    el.onclick = (e) => { if (e.target.closest('[data-x]')) el.remove(); };
  }, () => {});
})();
