/* component/access.js : agencies (tenants), packages, roles, plan expiry, logs.
   HAR page par js/api.js se PEHLE load hota hai. DEMO ONLY: real security backend par bhi lagani hogi. */
(function () {
  const LS = window.localStorage, KEY = 'kp.platform.v1', DAY = 864e5;
  const MODULES = { dashboard: 'Dashboard', clients: 'Clients', calendar: 'Content Calendar', composer: 'Composer', /* APPROVAL-SKIP approvals: 'Approvals',  */campaigns: 'Campaigns', leads: 'Leads', analytics: 'Analytics', reports: 'Reports', invoices: 'Invoices', payments: 'Payments', users: 'Users', tasks: 'Tasks', 'team-progress': 'Team Progress', 'roles-permissions': 'Roles & Permissions', integrations: 'Integrations', 'agency-profile': 'Brand Studio', billing: 'Billing & Plan', 'platform-invoices': 'Platform Invoices' };
  const starter = ['dashboard', 'clients', 'calendar', 'composer', /* APPROVAL-SKIP 'approvals', */ 'leads', 'reports', 'users', 'tasks', 'roles-permissions', 'agency-profile'];
  const PLANS = { 1: { name: 'Starter', modules: starter }, 2: { name: 'Growth', modules: [...starter, 'campaigns', 'analytics', 'invoices', 'payments', 'integrations', 'team-progress'] }, 3: { name: 'Scale', modules: Object.keys(MODULES) } };
  const ACTIONS = ['view', 'create', 'edit', 'delete'];
  const give = (acts, mods) => Object.fromEntries(mods.map((m) => [m, Object.fromEntries(acts.map((a) => [a, true]))]));
  const clientView = give(['view'], ['dashboard', 'clients', 'calendar', 'composer', /* APPROVAL-SKIP 'approvals', */ 'campaigns', 'leads', 'analytics', 'reports', 'invoices', 'payments']);
  const DEFAULTS = {
    EXECUTIVE: give(['view', 'create', 'edit'], ['dashboard', 'clients', 'calendar', 'composer', /* APPROVAL-SKIP 'approvals', */ 'campaigns', 'leads', 'analytics', 'reports', 'users', 'tasks', 'team-progress', 'agency-profile']),
    DESIGNER: give(['view', 'create', 'edit'], ['dashboard', 'calendar', 'composer', 'tasks']),
    CLIENT_ADMIN: { ...clientView /* APPROVAL-SKIP , approvals: { view: true, approve: true } */ },
    CLIENT_VIEWER: give(['view'], ['dashboard', 'calendar', 'campaigns', 'reports'])
  };
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return ymd(d); };
  const endOf = (s) => new Date(s + 'T23:59:59.999'); /* raat 12 baje tak chalta hai */
  const user = (name, email, role, clientId) => ({ name, email, role, clientId });
  const team = (d, owner) => [user(owner, `admin@${d}.demo`, 'AGENCY_ADMIN'), user('Rohan Patil', `exec@${d}.demo`, 'EXECUTIVE'), user('Sneha Joshi', `designer@${d}.demo`, 'DESIGNER'), user('Client Owner', `client@${d}.demo`, 'CLIENT_ADMIN', 1)];
  const seed = () => ({ log: [], agencies: [
    { id: 'hq', name: 'Kunash', planId: 3, expiresAt: null, users: [user('Platform Owner', 'super@kunash.demo', 'SUPER_ADMIN')] },
    { id: 'a1', name: 'Pixel Agency', planId: 2, expiresAt: plus(30), clients: ['Urban Threads', 'Cafe Mocha', 'Skyline Homes', 'Bright Smile', 'FitZone', 'Farm Basket'], users: team('pixel', 'Amit Deshmukh') },
    { id: 'a2', name: 'BrightAds', planId: 1, expiresAt: plus(30), clients: ['Metro Motors', 'Spice Villa', 'Lake View Estates', 'CarePlus Clinic', 'Iron House Gym', 'Nature Basket'], users: team('brightads', 'Neha Shah') }
  ] });
  const db = () => { try { const d = JSON.parse(LS.getItem(KEY)); if (d) return d; } catch (e) {} const d = seed(); LS.setItem(KEY, JSON.stringify(d)); return d; };
  const put = (d) => LS.setItem(KEY, JSON.stringify(d));
  let session = null; try { session = JSON.parse(LS.getItem('kunash.session')); } catch (e) {}
  /* 360 overlay ka context iframe ke naam mein rehta hai, page badalne par bhi bana rehta hai */
  let ctx = {}; try { if (window.name.startsWith('k360:')) ctx = JSON.parse(window.name.slice(5)); } catch (e) {}
  const me = session?.user || {}, isSuper = me.role === 'SUPER_ADMIN';
  /* a real Super Admin is on the platform itself ('hq') unless the overlay is viewing an agency */
  const tid = (isSuper && (ctx.agency || (session.token !== 'demo' && 'hq'))) || session?.agency?.id || 'hq';
  /* real login (token 'demo' nahi) ko demo list se logout mat karo */
  if (session && session.token === 'demo' && !db().agencies.some((a) => a.id === tid)) { LS.removeItem('kunash.session'); if (!window.PAGE?.public) location.replace('index.html'); }

  /* agency A ka data agency B ko na dikhe: har agency ki alag storage */
  const proto = Storage.prototype, scoped = (st, k) => (st === LS && tid !== 'hq' && /^(demo\.|kunash\.(?!session|theme|nav|pagesize|branding))/.test(k) ? `t.${tid}.${k}` : k);
  ['getItem', 'setItem', 'removeItem'].forEach((f) => { const o = proto[f]; proto[f] = function (k, ...r) { return o.call(this, scoped(this, String(k)), ...r); }; });

  const K = window.KAccess = {
    MODULES, PLANS, ACTIONS, DEFAULTS, plus, endOf, db, put, tid, ctx,
    viewOnly: isSuper && tid !== 'hq',
    clientId: ctx.clientId || (/^CLIENT_/.test(me.role) ? me.clientId : null),
    agency: (id = tid) => db().agencies.find((a) => a.id === id),
    update(id, patch) {
      const d = db(), a = d.agencies.find((x) => x.id === id);
      if (('planId' in patch && patch.planId !== a.planId) || ('expiresAt' in patch && patch.expiresAt !== a.expiresAt)) /* plan history */
        a.history = [{ at: new Date().toISOString(), plan: PLANS[patch.planId || a.planId]?.name, till: patch.expiresAt || a.expiresAt }, ...(a.history || [])];
      Object.assign(a, patch); put(d);
    },
    modules: (a) => [...new Set([...(a?.modules || PLANS[a?.planId || 3].modules), 'billing', 'platform-invoices'])],
    expired: (a = K.agency()) => !!a && a.id !== 'hq' && (a.status === 'SUSPENDED' || (!!a.expiresAt && Date.now() > endOf(a.expiresAt))),
    perms: (a, role) => a?.roles?.[role] || DEFAULTS[role] || {},
    can(mod, act = 'view') {
      const a = K.agency();
      if (mod === 'agencies') return (isSuper && tid === 'hq') || (me.role === 'AGENCY_ADMIN' && act === 'view');
      if (K.viewOnly) return act === 'view';
      if (isSuper) return true;
      if ((mod === 'billing' || mod === 'platform-invoices') && me.role !== 'AGENCY_ADMIN') return false;
      if (!K.modules(a).includes(mod)) return false;
      return me.role === 'AGENCY_ADMIN' || !!K.perms(a, me.role)[mod]?.[act];
    },
    log(action, detail = '', agencyId = tid) { const d = db(); d.log = [{ at: new Date().toISOString(), agencyId, who: me.name || detail, role: me.role || '', action, detail }, ...d.log].slice(0, 1000); put(d); },
    login(email) { for (const a of db().agencies) { const u = a.users.find((x) => x.email === String(email).toLowerCase()); if (u) { K.log('Signed in', u.name, a.id); const { pass, ...safe } = u; return { user: { id: 1, ...safe }, agency: { id: a.id, name: a.name, status: 'ACTIVE' } }; } } },
    /* recharge: validity aage badhti hai; pause hua tha to "resume" mark hota hai */
    renew(id, days, planId) {
      const a = K.agency(id), was = a.expiresAt && Date.now() > endOf(a.expiresAt);
      K.update(id, { expiresAt: plus(days, !was && a.expiresAt ? new Date(a.expiresAt + 'T12:00') : new Date()), planId: planId || a.planId, ...(was ? { resume: { from: endOf(a.expiresAt).getTime(), to: Date.now() } } : {}) });
      K.log('Recharge', `${PLANS[planId || a.planId].name}, ${days} days`, id);
    }
  };
})();