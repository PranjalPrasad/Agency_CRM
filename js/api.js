/* false = real backend. true = offline demo with dummy data. */
window.DEMO = true;
(function () {
  if (!window.DEMO) { /* real backend: no fake answers, and a saved demo login is not valid here */
    try { if (JSON.parse(localStorage.getItem('kunash.session'))?.token === 'demo') { localStorage.removeItem('kunash.session'); if (!window.PAGE?.public) location.replace('index.html'); } } catch (e) {}
    return;
  }
  const real = window.fetch.bind(window), DAY = 864e5, now = Date.now();
  const at = (d, h = 11) => { const x = new Date(now + d * DAY); x.setHours(h, 0, 0, 0); return x.toISOString(); };
  const day = (d) => at(d).slice(0, 10), pick = (a, i) => a[i % a.length], tz = 'Asia/Kolkata';
  const TEN = window.KAccess?.agency() || { id: 'hq' };
  const CL = TEN.clients || ['Sharma Garments', 'Pune Bites Cafe', 'Zenith Realty', 'Nova Dental', 'Apex Fitness', 'GreenLeaf Organics'];
  const PP = ['Priya Kulkarni', 'Rohan Patil', 'Sneha Joshi', 'Amit Deshmukh'];
  const CAP = ['Year-end sale teaser', 'Christmas offer reel', 'Client success story', 'New menu launch', 'Site visit this weekend', 'Festive greetings', 'Fitness challenge', 'Behind the scenes'];
  const PF = ['FACEBOOK', 'INSTAGRAM', 'LINKEDIN'], ST = ['SCHEDULED', 'SCHEDULED', 'APPROVED', 'IN_APPROVAL', 'DRAFT', 'PUBLISHED', 'FAILED'];
  const rows = (n, f) => Array.from({ length: n }, (_, i) => ({ id: i + 1, clientId: (i % 6) + 1, clientName: pick(CL, i), name: pick(CL, i), currency: 'INR', createdAt: at(-i * 3), ...f(i) }));
  const posts = rows(70, (i) => { const off = (i % 45) - 18, st = off < 0 ? (i % 9 === 0 ? 'FAILED' : 'PUBLISHED') : pick(ST.slice(0, 5), i);
    return { caption: pick(CAP, i), title: pick(CAP, i), scheduledAt: at(off, 9 + (i % 8)), timeZone: tz, status: st, platform: pick(PF, i), channels: [{ platform: pick(PF, i) }], media: [], timeline: [{ status: st, by: pick(PP, i), at: at(off - 2) }], error: { message: 'Token expired', attempts: 2 } }; });
  const D = {
    clients: rows(6, (i) => ({ industry: pick(['Retail', 'Food', 'Real estate', 'Healthcare', 'Fitness', 'FMCG'], i), country: 'IN', status: i === 4 ? 'PAUSED' : 'ACTIVE', manager: { name: pick(PP, i) }, connectedAccounts: 1 + (i % 3), startDate: day(-200), endDate: day(160), delayDays: i === 2 ? 4 : 0 })),
    campaigns: rows(8, (i) => ({ name: pick(CAP, i) + ' ads', objective: 'LEADS', status: i % 4 === 3 ? 'PAUSED' : 'ACTIVE', budget: 20000 + i * 5000, budgetType: 'TOTAL', spend: 7000 + i * 2600, impressions: 40000 + i * 9000, clicks: 900 + i * 110, leads: 30 + i * 4, results: 30 + i * 4, resultLabel: 'Leads', startDate: day(-20), endDate: day(20) })),
    creatives: rows(9, (i) => ({ title: pick(CAP, i), approvalStatus: pick(['DRAFT', 'WAITING', 'APPROVED', 'CHANGES_REQUESTED'], i), designerName: pick(PP, i), dueDate: day(i), path: '/api/img/' + i, thumbPath: '/api/img/' + i })),
    media: rows(12, (i) => ({ name: 'creative-' + (i + 1) + '.png', type: 'IMAGE', size: 240000 + i * 9000, tags: ['festive'], path: '/api/img/' + i, thumbPath: '/api/img/' + i })),
    leads: rows(24, (i) => ({ name: pick(['Neha Shah', 'Vikas More', 'Farhan Ali', 'Meera Iyer', 'Kunal Jain'], i), company: pick(['Orbit Infra', 'Lotus Foods', 'BlueWave Tech'], i), designation: 'Manager', email: 'lead' + i + '@example.com', phone: '+9198765432' + (10 + i), country: 'IN', source: pick(['META_FORM', 'LINKEDIN_FORM', 'MANUAL'], i), stage: pick(['New', 'Contacted', 'Qualified', 'Won', 'Lost'], i), ownerName: pick(PP, i), receivedAt: at(-i), nextFollowUpAt: at((i % 7) - 2) })),
    tasks: rows(14, (i) => ({ title: 'Design: ' + pick(CAP, i), assigneeName: pick(PP, i), priority: pick(['HIGH', 'MEDIUM', 'LOW'], i), status: pick(['TODO', 'IN_PROGRESS', 'DONE'], i), dueDate: day((i % 10) - 3) })),
    invoices: rows(10, (i) => ({ number: 'INV-2026-' + (101 + i), type: 'TAX', amount: 18000 + i * 2500, tax: 3240, outstanding: i % 3 ? 0 : 18000, status: pick(['SENT', 'PAID', 'PAID', 'OVERDUE'], i), issueDate: day(-30 + i), dueDate: day(i - 5) })),
    payments: rows(10, (i) => ({ amount: 15000 + i * 1800, method: pick(['UPI', 'BANK_TRANSFER', 'CARD'], i), reference: 'TXN' + (88210 + i), date: day(-i * 2), exchangeRate: 1 })),
    users: rows(5, (i) => ({ name: pick([...PP, 'Kiran Pawar'], i), email: 'user' + i + '@kunash.demo', role: pick(['AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER'], i), status: 'ACTIVE', clients: [{ id: 1, name: CL[i] }], lastLoginAt: at(-i) })),
    'social-accounts': rows(8, (i) => ({ name: pick(CL, i), platform: pick(PF, i), status: pick(['CONNECTED', 'CONNECTED', 'EXPIRING', 'NEEDS_RECONNECT'], i), connectedBy: pick(PP, i), lastSyncAt: at(0, 8) })),
    approvals: rows(9, (i) => ({ title: pick(CAP, i), caption: pick(CAP, i), type: 'POST', channels: posts[i].channels, status: pick(['PENDING', 'APPROVED', 'CHANGES_REQUESTED'], i), scheduledAt: at(i + 1), timeZone: tz, requestedAt: at(-i), overdue: i === 3, comments: [], history: [], media: [] })),
    reports: rows(6, (i) => ({ from: day(-60), to: day(-30), schedule: { frequency: 'MONTHLY', recipients: [] }, status: 'READY' })),
    team: rows(4, (i) => ({ userId: i + 1, name: PP[i], role: 'EXECUTIVE', tasksDone: 8 + i, tasksTotal: 14, postsCreated: 12 + i * 3, approvalsChased: 4 + i })),
    agencies: rows(6, (i) => ({ name: pick(['Kunash Media', 'Pixel Agency', 'BrightAds', 'Social Sutra', 'AdCraft', 'Growthly'], i), plan: pick(['Starter', 'Growth', 'Scale'], i), status: pick(['ACTIVE', 'ACTIVE', 'TRIAL', 'PAST_DUE'], i), mrr: pick([2999, 7999, 17999], i), overdueAmount: i === 3 ? 7999 : 0, usage: { clients: 4 + i } }))
  };
  /* ---- demo clients: browser mein save (localStorage), isliye manual + Excel dono jud te hain ---- */
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const MORE = ['Orbit Infra', 'Lotus Foods', 'BlueWave Tech', 'Urban Nest', 'Spice Route', 'MediCare Plus', 'Skyline Motors', 'Bloom Boutique', 'EduSpark', 'Trail Tours', 'PixelCraft', 'Royal Sweets'];
  D.clients = load('demo.clients', D.clients.concat((TEN.id === 'hq' ? MORE : []).map((n, i) => ({ ...D.clients[i % 6], id: i + 7, name: n, clientName: n, createdAt: at(-20 - i) }))));
  D.clients = D.clients.map((c) => { if (c.stats || c.id > 18) return c; const i = c.id; return { contactName: pick(['Rakesh Sharma', 'Neha Shah', 'Vikas More', 'Meera Iyer', 'Kunal Jain'], i), phone: '+91 98765 ' + (43200 + i), plan: pick(['Starter', 'Growth', 'Scale'], i), channels: ['meta', 'google', 'wa', 'li', 'ig'].filter((_, n) => (i + n) % 3), stats: { campaigns: 1 + (i % 4), spend: 35000 + i * 9000, leads: 20 + i * 7, products: 2 + (i % 5), lo: 499, hi: 2999 + i * 500, offers: i % 3, maxd: 20, chg: i % 4 === 0 ? 2 : 0, out: i % 5 === 0 ? 1 : 0 }, ...c }; });
  if (TEN.blank) Object.keys(D).forEach((k) => (D[k] = k === 'clients' ? load('demo.clients', []) : []));
  if (TEN.blank) posts.length = 0;
  let history = load('demo.clients.history', []);
  const log = (action, detail, c) => { let who = 'Demo user'; try { who = JSON.parse(localStorage.getItem('kunash.session')).user.name; } catch (e) {} history = [{ at: new Date().toISOString(), who, action, detail, clientId: c?.id, client: c?.name }, ...history].slice(0, 2000); keep('demo.clients.history', history); };
  const nextId = () => D.clients.reduce((m, c) => Math.max(m, c.id), 0) + 1;
  const shape = (v) => { const u = D.users.find((x) => String(x.id) === String(v.managerId)); return { ...v, clientName: v.name, ...(u ? { manager: { name: u.name } } : {}) }; };
  const dup = (n, id) => D.clients.some((c) => c.id !== id && c.name.toLowerCase() === String(n).trim().toLowerCase());
  const add = (v) => { const c = { currency: 'INR', status: 'ACTIVE', connectedAccounts: 0, ...shape(v), id: nextId(), createdAt: new Date().toISOString() }; D.clients.unshift(c); return c; };
  const LABEL = { name: 'Name', industry: 'Industry', contactName: 'Contact', plan: 'Package', businessType: 'Business type', country: 'Country', currency: 'Currency', timeZone: 'Time zone', phone: 'Phone', email: 'Email', taxId: 'Tax ID', gstin: 'GSTIN', state: 'State', city: 'City', packageLink: 'Package link', startDate: 'Start date', endDate: 'End date', status: 'Status', manager: 'Manager' };
  const val = (c, k) => { const v = k === 'manager' ? c.manager?.name : c[k]; return /Date$/.test(k) ? String(v || '').slice(0, 10) : String(v || ''); };
  const diff = (a, b) => Object.keys(LABEL).filter((k) => !(k === 'timeZone' && !a[k]) && val(a, k).replace(/\s/g, '') !== val(b, k).replace(/\s/g, '')).map((k) => `${LABEL[k]}: ${val(a, k) || 'empty'} → ${val(b, k) || 'empty'}`).join('; ');
  function clientsApi(p, q, method, body) {
    const id = +p.split('/')[1] || 0, mine = window.KAccess?.clientId;
    if (mine && id && id !== +mine) return [403, { message: 'You do not have permission to see this client.' }];
    if (p === 'clients/summary') { const all = D.clients.filter((c) => !mine || c.id === +mine), n = (f) => all.filter(f).length; return { total: all.length, active: n((c) => c.status === 'ACTIVE'), paused: n((c) => c.status === 'PAUSED'), delayed: n((c) => c.delayDays > 0), newThisMonth: n((c) => String(c.createdAt).slice(0, 7) === new Date().toISOString().slice(0, 7)) }; }
    if (p === 'clients/history') { const cid = +q.get('clientId'); return page(cid ? history.filter((h) => h.clientId === cid) : history, new URLSearchParams({ page: q.get('page') || 0, size: q.get('size') || 10 })); }
    if (p.endsWith('/notes')) { const c = D.clients.find((x) => x.id === id); log(body.type, body.text, c); return {}; }
    if (p === 'clients/bulk-delete') { const gone = D.clients.filter((c) => body.ids.includes(c.id)); D.clients = D.clients.filter((c) => !body.ids.includes(c.id)); gone.forEach((c) => log('Deleted', 'Client removed', c)); }
    else if (p === 'clients/import') { let added = 0, skipped = 0; body.rows.forEach((r) => { if (dup(r.name)) return skipped++; log('Imported', 'Added from ' + body.file, add(r)); added++; }); keep('demo.clients', D.clients); return { added, skipped }; }
    else if (method === 'POST' || method === 'PUT') { if (dup(body.name, id)) return [409, { message: 'A client with this name already exists.', fields: { name: 'This name already exists.' } }]; if (id) { const c = D.clients.find((x) => x.id === id), old = { ...c }; Object.assign(c, shape(body)); log('Edited', diff(old, c) || 'Saved without changes', c); } else log('Added', 'Added manually', add(body)); }
    else if (method === 'GET' && id) return D.clients.find((c) => c.id === id);
    else if (method === 'GET') { let l = D.clients.filter((c) => (!q.get('clientId') || String(c.id) === q.get('clientId')) && ['status', 'industry', 'country'].every((k) => !q.get(k) || c[k] === q.get(k)) && (!q.get('manager') || c.manager?.name === q.get('manager')));
      const [key, dir] = (q.get('sort') || '').split(','); if (key) l = l.slice().sort((a, b) => String(a[key]?.name ?? a[key] ?? '').localeCompare(String(b[key]?.name ?? b[key] ?? '')) * (dir === 'desc' ? -1 : 1));
      const f = new URLSearchParams({ page: q.get('page') || 0, size: q.get('size') || 10, q: q.get('q') || '' }); return page(l, f); }
    keep('demo.clients', D.clients); return {};
  }
  /* ---- demo social accounts: saved in the browser, so connect, delete, bulk delete, import, filters and pagination all work ---- */
  const SOC_STATUS = ['CONNECTED', 'CONNECTED', 'CONNECTED', 'EXPIRING', 'NEEDS_RECONNECT'];
  const socLabel = (c, p) => c + (p === 'LINKEDIN' ? ' Company Page' : p === 'INSTAGRAM' ? ' (Instagram)' : ' Page');
  const socHandle = (c) => '@' + c.toLowerCase().replace(/[^a-z0-9]+/g, '');
  let soc = load('demo.social', null) || Array.from({ length: TEN.blank ? 0 : 28 }, (_, i) => {
    const g = Math.floor(i / 3), c = pick(CL, g), platform = pick(PF, i), status = pick(SOC_STATUS, i * 2 + 1), by = i % PP.length;
    return { id: i + 1, clientId: (g % 6) + 1, clientName: c, name: socLabel(c, platform), handle: socHandle(c), platform, status, connectedBy: PP[by], connectedById: by + 1,
      createdAt: at(-60 + i * 2), expiresAt: status === 'NEEDS_RECONNECT' ? at(-3) : at(status === 'EXPIRING' ? 4 : 30 + i), lastSyncAt: at(0, 6 + (i % 5)) };
  });
  const socSave = () => { keep('demo.social', soc); D['social-accounts'] = soc.filter(platOk); }; D['social-accounts'] = soc;
  /* band platform ka data totals mein bhi na gine */
  const platOk = (r) => { const off = ['INSTAGRAM', 'FACEBOOK', 'LINKEDIN'], mine = JSON.parse(localStorage.getItem('demo.platforms') || '{}')[r.clientId] || window.KAccess?.agency()?.platforms; return !mine || !off.includes(r.platform) || mine.includes(r.platform); };
  D['social-accounts'] = soc.filter(platOk);
  for (let i = posts.length - 1; i >= 0; i--) if (!platOk(posts[i])) posts.splice(i, 1);
  const socNext = () => soc.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const socAdd = (c, platform, extra = {}) => { soc.unshift({ id: socNext(), clientId: c.id, clientName: c.name, name: socLabel(c.name, platform), handle: socHandle(c.name), platform, status: 'CONNECTED', connectedBy: PP[0], connectedById: 1, createdAt: at(0), expiresAt: at(60), lastSyncAt: at(0), ...extra }); };
  const socScope = (q) => { const term = (q.get('q') || '').toLowerCase(); return soc.filter(platOk).filter((r) => (!q.get('clientId') || String(r.clientId) === q.get('clientId')) && (!q.get('platform') || r.platform === q.get('platform')) && (!q.get('status') || r.status === q.get('status')) && (!q.get('connectedById') || String(r.connectedById) === q.get('connectedById')) && (!term || [r.name, r.clientName, r.connectedBy, r.handle].join(' ').toLowerCase().includes(term))); };
  function socialApi(p, q, method, body) {
    let m;
    if (p === 'social-accounts' && method === 'GET') {
      let l = socScope(q); const [key, dir] = (q.get('sort') || '').split(',');
      if (key) l = l.slice().sort((a, b) => String(a[key] ?? '').localeCompare(String(b[key] ?? '')) * (dir === 'desc' ? -1 : 1));
      const s = Math.min(100, +q.get('size') || 10), n = +q.get('page') || 0;
      return { content: l.slice(n * s, n * s + s), page: n, size: s, totalElements: l.length, totalPages: Math.ceil(l.length / s), last: (n + 1) * s >= l.length };
    }
    if (p === 'social-accounts/summary') { const l = socScope(q), c = (s) => l.filter((r) => r.status === s).length; return { total: l.length, connected: c('CONNECTED'), expiring: c('EXPIRING'), needsReconnect: c('NEEDS_RECONNECT') }; }
    if (p === 'social-accounts/bulk-delete') { soc = soc.filter((r) => !(body.ids || []).includes(r.id)); socSave(); return {}; }
    if (p === 'social-accounts/import') {
      let added = 0, skipped = 0;
      (body.rows || []).forEach((r) => { const c = D.clients.find((x) => x.name.toLowerCase() === String(r.client).toLowerCase()), pf = String(r.platform).toUpperCase();
        if (!c || soc.some((x) => x.clientId === c.id && x.platform === pf && x.name.toLowerCase() === String(r.name).toLowerCase())) return skipped++;
        socAdd(c, pf, { name: r.name, handle: r.externalId || socHandle(c.name), status: 'NEEDS_RECONNECT', expiresAt: null, lastSyncAt: null }); added++; });
      socSave(); return { added, skipped };
    }
    if ((m = p.match(/^social-accounts\/connect\/(meta|linkedin)$/)) && method === 'POST') {
      const old = body.accountId != null && soc.find((r) => r.id === body.accountId);
      if (old) Object.assign(old, { status: 'CONNECTED', expiresAt: at(60), lastSyncAt: at(0) });
      else { const c = D.clients.find((x) => x.id === +body.clientId) || { id: +body.clientId, name: +body.clientId === 999999 ? (window.KAccess?.agency()?.name || 'Kunash') : 'Client' }; (m[1] === 'meta' ? ['FACEBOOK', 'INSTAGRAM'] : ['LINKEDIN']).forEach((pf) => socAdd(c, pf)); }
      socSave(); return {};
    }
    if ((m = p.match(/^social-accounts\/(\d+)\/quota$/))) return { used: (+m[1] * 7) % 40, limit: 100 };
    if ((m = p.match(/^social-accounts\/(\d+)$/)) && method === 'DELETE') { soc = soc.filter((r) => r.id !== +m[1]); socSave(); return {}; }
  }
  const money = (a) => [{ currency: 'INR', amount: a }], stat = (v) => ({ value: v, previous: Math.round(v * 0.86), change: 16 });
  const agency = { id: TEN.id, name: TEN.name || 'Kunash', status: 'ACTIVE', currency: 'INR', timeZone: tz, country: 'IN' };
  /* ---- demo agency profile: browser mein save ---- */
  const local = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  Object.assign(agency, local('kunash.agency.1'), local('demo.agency'));
  const brandKey = () => 'kunash.branding.' + (KunashApi.agency().id || 'demo');
  function getAgency() {
    const b = local(brandKey());
    return { ...agency, ...(b.name ? { name: b.name } : {}), ...(b.logoUrl ? { logoUrl: b.logoUrl } : {}) };
  }
  async function saveAgency(body, form) {
    const { id, status, removeLogo, ...data } = body, logo = form && form.get('logo');
    if (!String(data.name || '').trim()) return [400, { message: 'Agency name is required.', fields: { name: 'Agency name is required.' } }];
    if (logo) {
      data.logoUrl = await shrink(logo);
      if (!data.logoUrl) return [400, { message: 'This image could not be read.', fields: { logo: 'This image could not be read. Choose another one.' } }];
    }
    if (removeLogo) Object.assign(data, { logoUrl: '', logoPath: null });
    const next = { ...getAgency(), ...data }, brand = local(brandKey());
    try {
      localStorage.setItem('demo.agency', JSON.stringify(next));
      if (brand.name) localStorage.setItem(brandKey(), JSON.stringify({ ...brand, name: next.name, logoUrl: next.logoUrl || '' }));
    } catch (e) { return [507, { message: 'Browser storage is full. Nothing was saved.' }]; }
    Object.assign(agency, next);
    return next;
  }
  const USERS = { 'admin@kunash.demo': ['AGENCY_ADMIN', 'Priya Kulkarni'], 'super@kunash.demo': ['SUPER_ADMIN', 'Platform Owner'], 'client@kunash.demo': ['CLIENT_ADMIN', 'Rakesh Sharma'] };
  const page = (l, q) => { const s = +q.get('size') || 10, p = +q.get('page') || 0, term = (q.get('q') || '').toLowerCase();
    const f = l.filter((r) => (!term || JSON.stringify(r).toLowerCase().includes(term)) && ['status', 'clientId', 'stage', 'platform'].every((k) => !q.get(k) || r[k] === undefined || String(r[k]) === q.get(k)));
    return { content: f.slice(p * s, p * s + s), page: p, size: s, totalElements: f.length, totalPages: Math.ceil(f.length / s), last: (p + 1) * s >= f.length }; };
  /* ---- demo posts: changes browser mein save hote hain (localStorage) ---- */
  const store = load('demo.posts', { saved: {}, deleted: [] });
  const apply = (x) => { const i = posts.findIndex((y) => y.id === x.id); i < 0 ? posts.unshift(x) : (posts[i] = x); };
  Object.values(store.saved).forEach(apply); store.deleted.forEach((id) => { const i = posts.findIndex((y) => y.id === id); if (i >= 0) posts.splice(i, 1); });
  const save = (x) => { x.updatedAt = new Date().toISOString(); apply(x); store.saved[x.id] = x; keep('demo.posts', store); };
  const note = (verb, x) => log('Post ' + verb, x.title || String(x.caption || '').slice(0, 80), { id: x.clientId, name: x.clientName });
  const me = () => { try { return JSON.parse(localStorage.getItem('kunash.session')).user.name; } catch (e) { return 'Demo user'; } };
  const newId = () => Math.max(0, ...posts.map((x) => +x.id), ...store.deleted) + 1;
  function postsApi(p, q, method, body) {
    const [, a, act] = p.split('/'), x = posts.find((y) => String(y.id) === a);
    if (method === 'GET') {
      if (a === 'manage') return page([...posts].sort((m, n) => String(n.updatedAt || '').localeCompare(String(m.updatedAt || ''))), q);
      if (a === 'history') return page(history.filter((h) => /^Post /.test(h.action)), q);
      if (a === 'summary') { const n = (s) => posts.filter((y) => y.status === s).length; return { total: posts.length, draft: n('DRAFT'), approval: n('IN_APPROVAL'), scheduled: n('SCHEDULED'), published: n('PUBLISHED') }; }
      return x;
    }
    if (method === 'DELETE' && x) { posts.splice(posts.indexOf(x), 1); delete store.saved[x.id]; store.deleted.push(x.id); keep('demo.posts', store); note('deleted', x); return {}; }
    if (act === 'duplicate' && x) { const c = { ...x, id: newId(), status: 'DRAFT', createdBy: me(), createdAt: new Date().toISOString() }; save(c); note('duplicated', c); return c; }
    if (act === 'reschedule' && x) { save({ ...x, scheduledAt: body.scheduledAt, noDate: false }); note('rescheduled', x); return {}; }
    if (act === 'publish' && x) { save({ ...x, status: 'PUBLISHED', publishedAt: new Date().toISOString() }); note('posted', x); return {}; }
    if (act === 'retry' && x) { save({ ...x, status: 'SCHEDULED' }); note('retried', x); return {}; }
    const old = x || { id: newId(), createdBy: me(), createdAt: new Date().toISOString() }, clientId = +(body.clientId || old.clientId);
    const channels = (body.accountIds || []).map((id) => D['social-accounts'].find((s) => String(s.id) === String(id))).filter(Boolean).map((s) => ({ platform: s.platform, name: s.name, result: s.status === 'NEEDS_RECONNECT' ? 'FAILED' : 'PUBLISHED' }));
    const status = body.action === 'APPROVAL' ? 'IN_APPROVAL' : body.action === 'SCHEDULE' ? (body.publishNow ? (channels.length && channels.every((c) => c.result === 'FAILED') ? 'FAILED' : 'PUBLISHED') : 'SCHEDULED') : 'DRAFT';
    const item = { ...old, ...body, id: old.id, clientId, clientName: D.clients.find((c) => c.id === clientId)?.name, channels, platform: channels[0]?.platform, status, noDate: !body.scheduledAt && !body.publishNow, scheduledAt: body.scheduledAt || new Date().toISOString(), mediaCount: (body.media || []).length, media: [] };
    delete item.action; save(item); note(x ? 'updated' : 'created', item); return item;
  }
  /* ---- demo photos aur videos (internet chahiye). Apni files lagani hon to yahan URL badal dein ---- */
  const photo = (kw, n) => `https://loremflickr.com/960/720/${kw}?lock=${n}`, VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
  /* title, client no., type, photo keyword, platforms, status, objective, headline, caption */
  const SEED = TEN.blank ? [] : [
    ['Year-end saree sale', 1, 'Image', 'saree', 'Facebook,Instagram', 'APPROVED', 'Sales', 'Flat 30% off till 31 December', 'Festive sarees at year-end prices. Visit the store this week.'],
    ['Winter kurta collection', 1, 'Carousel', 'fashion,clothing', 'Instagram', 'PENDING', 'Engagement', 'New winter arrivals', 'Soft fabrics and warm colours for the season.'],
    ['Christmas dessert menu', 2, 'Image', 'dessert,cake', 'Instagram', 'PENDING', 'Awareness', 'Plum cake is here', 'Our Christmas menu is live. Reserve your table.'],
    ['Cafe ambience reel', 2, 'Reel', 'cafe,coffee', 'Instagram,Facebook', 'DRAFT', 'Engagement', 'Your evening corner', 'Coffee, music and good company.'],
    ['Weekend site visit', 3, 'Banner', 'apartment,building', 'Facebook,Google Ads', 'APPROVED', 'Lead generation', '2 and 3 BHK homes', 'Book a free site visit this weekend.'],
    ['Sample flat walkthrough', 3, 'Video', 'livingroom,interior', 'LinkedIn,Facebook', 'CHANGES', 'Lead generation', 'Step inside', 'Take a tour of the sample flat.'],
    ['Smile check-up camp', 4, 'Image', 'dentist', 'Facebook', 'APPROVED', 'Lead generation', 'Free dental check-up', 'Book your slot for Saturday.'],
    ['Teeth whitening offer', 4, 'Story', 'smile,portrait', 'Instagram', 'DRAFT', 'Sales', 'Brighter in one visit', 'Limited slots this month.'],
    ['New year fitness challenge', 5, 'Image', 'gym,fitness', 'Instagram,Facebook', 'PENDING', 'Lead generation', '30-day challenge', 'Start January strong. Register now.'],
    ['Trainer success story', 5, 'Video', 'workout', 'Instagram,LinkedIn', 'APPROVED', 'Engagement', 'Real people, real results', 'Meet our member of the month.'],
    ['Organic vegetable basket', 6, 'Image', 'vegetables,market', 'Facebook,Instagram', 'APPROVED', 'Sales', 'Farm fresh, every Tuesday', 'Order your weekly basket.'],
    ['Cold-pressed oils', 6, 'Carousel', 'olive,oil,bottle', 'LinkedIn,Instagram', 'CHANGES', 'Traffic', 'Pure and unrefined', 'Know what goes into your kitchen.']];
  D.creatives.splice(0, D.creatives.length, ...SEED.map(([title, c, creativeType, kw, pf, approvalStatus, objective, headline, adCopy], i) => {
    const url = photo(kw, i + 1), isVideo = creativeType === 'Video' || creativeType === 'Reel', designer = D.users[i % D.users.length];
    return { id: i + 1, clientId: c, clientName: CL[c - 1], title, creativeType, approvalStatus, objective, headline, adCopy, platforms: pf.split(','), size: isVideo || creativeType === 'Story' ? '1080x1920 (story or reel)' : '1080x1080 (square)', priority: pick(['High', 'Medium', 'Low'], i), designerId: designer.id, designerName: designer.name, dueDate: day(i - 2), cta: pick(['Shop now', 'Book now', 'Sign up', 'Learn more'], i), tags: kw.split(','), version: 1 + (i % 3), createdAt: at(-i), path: url, thumbPath: url, videoUrl: isVideo ? VIDEO : '', fileName: isVideo ? 'sample.mp4' : 'photo-' + (i + 1) + '.jpg' };
  }));
  D.media.splice(0, D.media.length, ...D.creatives.map((c) => ({ id: c.id, clientId: c.clientId, clientName: c.clientName, name: c.title + '.jpg', type: 'IMAGE', size: 240000 + c.id * 9000, tags: c.tags, createdAt: c.createdAt, path: c.path, thumbPath: c.thumbPath })));

  /* ---- demo creatives: browser mein save (localStorage) ---- */
  const cs = load('demo.creatives', { saved: {}, deleted: [] }), cl = D.creatives;
  const put = (x) => { const i = cl.findIndex((y) => y.id === x.id); i < 0 ? cl.unshift(x) : (cl[i] = x); };
  Object.values(cs.saved).forEach(put); cs.deleted.forEach((id) => { const i = cl.findIndex((y) => y.id === id); if (i >= 0) cl.splice(i, 1); });
  const norm = (s) => ({ WAITING: 'PENDING', CHANGES_REQUESTED: 'CHANGES' }[s] || s || 'DRAFT'); cl.forEach((x) => (x.approvalStatus = norm(x.approvalStatus)));
  function creativesApi(p, q, method, body) {
    const [, a, act] = p.split('/'), x = cl.find((y) => String(y.id) === a);
    const note = (verb, c) => log('Creative ' + verb, c.title, { id: c.clientId, name: c.clientName });
    const save = (c) => { put(c); cs.saved[c.id] = c; keep('demo.creatives', cs); };
    if (method === 'GET') {
      if (a === 'history') return page(history.filter((h) => /^Creative /.test(h.action)), q);
      if (a === 'summary') { const n = (s) => cl.filter((y) => y.approvalStatus === s).length; return { total: cl.length, draft: n('DRAFT'), pending: n('PENDING'), approved: n('APPROVED'), changes: n('CHANGES') }; }
      if (a) return x;
      return page(cl.filter((y) => ['creativeType', 'designerId'].every((k) => !q.get(k) || String(y[k] || (k === 'creativeType' ? 'Image' : '')) === q.get(k))).map((y) => ({ ...y, status: y.approvalStatus })), q);
    }
    if (method === 'DELETE' && x) { cl.splice(cl.indexOf(x), 1); delete cs.saved[x.id]; cs.deleted.push(x.id); keep('demo.creatives', cs); note('deleted', x); return {}; }
    if (x && act === 'status') { save({ ...x, approvalStatus: body.status }); note({ PENDING: 'sent for approval', APPROVED: 'approved', CHANGES: 'changes asked' }[body.status], x); return {}; }
    if (x && act === 'comments') { let user = 'Demo user'; try { user = JSON.parse(localStorage.getItem('kunash.session')).user.name; } catch (e) {} save({ ...x, comments: [...(x.comments || []), { user, text: body.text }] }); note('commented', x); return {}; }
    const old = x || { id: Math.max(0, ...cl.map((y) => +y.id), ...cs.deleted) + 1, approvalStatus: 'DRAFT', version: 1, path: '/api/img/1' };
    const { preview, ...data } = body, c = { ...old, ...data, id: old.id, clientId: +data.clientId };
    c.clientName = D.clients.find((y) => y.id === c.clientId)?.name; c.designerName = D.users.find((y) => String(y.id) === String(c.designerId))?.name;
    if (preview) c.path = c.thumbPath = preview;
    if (x && data.fileName) { c.version = (old.version || 1) + 1; c.approvalStatus = 'DRAFT'; }
    save(c); note(x ? 'updated' : 'created', c); return c;
  }
  /* ---- demo media library: images + videos, filters, upload, rename, delete (localStorage mein save) ---- */
  const MEDIA_SEED = [['Diwali-offer-banner', 1, 'IMAGE', 'festival,lights', 1.8, 'festive'], ['Store-front-photo', 1, 'IMAGE', 'boutique', 6.4, 'store'], ['Saree-drape-reel', 1, 'VIDEO', 'saree', 14.2, 'reel'],
    ['Cappuccino-closeup', 2, 'IMAGE', 'cappuccino', 0.6, 'food'], ['Chef-special-reel', 2, 'VIDEO', 'chef', 22.5, 'reel'], ['Tower-elevation', 3, 'IMAGE', 'architecture', 7.2, 'property'],
    ['Drone-site-view', 3, 'VIDEO', 'construction', 48, 'property'], ['Clinic-reception', 4, 'IMAGE', 'clinic', 2.4, 'clinic'], ['Workout-highlights', 5, 'VIDEO', 'gym', 31, 'reel'],
    ['Protein-shake-post', 5, 'IMAGE', 'smoothie', 0.4, 'food'], ['Farm-visit-video', 6, 'VIDEO', 'farm', 18.7, 'reel'], ['Fruit-basket', 6, 'IMAGE', 'fruit', 1.3, 'organic']];
  const seedMedia = TEN.blank ? [] : D.media.map((m, i) => ({ ...m, tags: [pick(['festive', 'offer', 'new'], i)] })).concat(MEDIA_SEED.map(([n, c, type, kw, mb, tag], i) => {
    const url = photo(kw, 40 + i);
    return { id: 101 + i, clientId: c, clientName: CL[c - 1], name: n + (type === 'VIDEO' ? '.mp4' : '.jpg'), type, size: Math.round(mb * 1048576), tags: [tag], createdAt: at(-i - 1), path: url, thumbPath: url };
  }));
  /* demo pictures code se banti hain (SVG), internet nahi chahiye */
  const TINT = [['#F5832A', '#C2500A'], ['#5B8DEF', '#2F5BC4'], ['#2BB8AC', '#14766F'], ['#E5586B', '#9F2A45'], ['#8E6CE0', '#54369E'], ['#4CAF6D', '#1E7A45']];
  const art = (m, i) => { const [a, b] = TINT[i % TINT.length], title = m.name.replace(/\.\w+$/, '').replace(/-/g, ' ').slice(0, 26).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const play = m.type === 'VIDEO' ? '<circle cx="200" cy="170" r="46" fill="#fff" opacity=".92"/><path d="M186 146l38 24-38 24z" fill="' + b + '"/>' : '<circle cx="285" cy="110" r="34" fill="#fff" opacity=".85"/><path d="M0 300l125-135 80 85 60-60 135 120v90H0z" fill="#fff" opacity=".35"/>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/>${play}<text x="200" y="360" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle" fill="#fff">${title}</text></svg>`); };
  /* asli photos (Lorem Picsum, internet chahiye). Load na ho to SVG demo picture dikhegi */
  const FALLBACK = {};
  seedMedia.forEach((m, i) => { const url = `https://picsum.photos/seed/kunash${m.id}/600/600`; FALLBACK[url] = art(m, i); m.path = m.thumbPath = url; });
  document.addEventListener('error', (e) => { const next = e.target.tagName === 'IMG' && FALLBACK[e.target.getAttribute('src')]; if (next) e.target.src = next; }, true);
  let media = load('demo.media.v3', null) || seedMedia;
  const mediaSave = () => keep('demo.media.v3', media);
  /* upload ki hui photo ka chhota thumbnail banta hai, taaki browser mein save ho sake */
  const shrink = async (f) => { try { const img = await createImageBitmap(f), k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k) || 1; c.height = Math.round(img.height * k) || 1; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.8); } catch (e) { return ''; } };
  async function mediaApi(p, q, method, body, form) {
    const id = +p.split('/')[1] || 0;
    if (p === 'media/tags') return [...new Set(media.filter((m) => !q.get('clientId') || String(m.clientId) === q.get('clientId')).flatMap((m) => m.tags || []))];
    if (method === 'GET') {
      const term = (q.get('q') || '').toLowerCase(), min = +q.get('minSize') || 0, max = +q.get('maxSize') || Infinity, s = +q.get('size') || 24, n = +q.get('page') || 0;
      const l = media.filter((m) => (!term || [m.name, m.clientName, ...(m.tags || [])].join(' ').toLowerCase().includes(term)) && (!q.get('type') || m.type === q.get('type')) && (!q.get('clientId') || String(m.clientId) === q.get('clientId')) && (!q.get('tag') || (m.tags || []).includes(q.get('tag'))) && m.size >= min && m.size <= max);
      return { content: l.slice(n * s, n * s + s), page: n, size: s, totalElements: l.length, totalPages: Math.ceil(l.length / s) };
    }
    if (method === 'POST' && form) {
      for (const f of form.getAll('files')) {
        const c = D.clients.find((x) => x.id === +body.clientId), type = f.type.startsWith('video/') ? 'VIDEO' : 'IMAGE';
        const path = (type === 'IMAGE' && await shrink(f)) || art({ name: f.name, type }, media.length);
        media.unshift({ id: Math.max(0, ...media.map((m) => m.id)) + 1, clientId: c?.id, clientName: c?.name, name: f.name, type, size: f.size, tags: [], createdAt: at(0), path, thumbPath: path });
      }
    } else if (method === 'PUT') { const m = media.find((x) => x.id === id); if (m) Object.assign(m, { name: body.name, tags: body.tags || [] }); }
    else if (method === 'DELETE') media = media.filter((m) => m.id !== id);
    mediaSave(); return {};
  }
  const agencyUsage = () => {
    const month = new Date().toISOString().slice(0, 7);
    return {
      activeClients: { used: D.clients.filter((c) => c.status === 'ACTIVE').length, limit: 15 },
      staffUsers: { used: D.users.filter((u) => u.status === 'ACTIVE').length, limit: 10 },
      socialAccounts: { used: soc.length, limit: 50 },
      postsThisMonth: { used: posts.filter((x) => !x.noDate && x.status !== 'DRAFT' && String(x.scheduledAt).slice(0, 7) === month).length, limit: 200 },
      storageGb: { used: +(1.2 + media.reduce((t, m) => t + m.size, 0) / 1073741824).toFixed(2), limit: 5 }
    };
  };
  /* ---- demo approvals (localStorage mein save) ---- */
  const AP = [['Year-end saree sale', 1, 'PENDING', 2], ['Christmas dessert menu', 2, 'PENDING', 1], ['Weekend site visit', 3, 'PENDING', -1], ['Smile check-up camp', 4, 'PENDING', 5], ['New year fitness challenge', 5, 'PENDING', 6], ['Organic vegetable basket', 6, 'CHANGES_REQUESTED', 4],
    ['Winter kurta collection', 1, 'APPROVED', 3], ['Cafe ambience reel', 2, 'APPROVED', 7], ['Sample flat walkthrough', 3, 'CHANGES_REQUESTED', 8], ['Teeth whitening offer', 4, 'REJECTED', 9], ['Trainer success story', 5, 'APPROVED', -4], ['Cold-pressed oils', 6, 'PENDING', 10]];
  /* 48 items, taaki pagination dikhe */
  const ALL = [0, 1, 2, 3].flatMap((w) => AP.map(([t, c, s, d], i) => [w ? `${t} (week ${w + 1})` : t, c, w && i % 3 === 0 ? 'PENDING' : s, d + w * 7]));
  let apps = load('demo.approvals.v2', null) || (TEN.blank ? [] : ALL).map(([title, c, status, d], i) => ({ id: i + 1, clientId: c, clientName: CL[c - 1], title, type: 'POST', status, caption: title + '. Book or order today.', originalCaption: title + '. Book or order today.', channels: [{ platform: 'INSTAGRAM' }, { platform: 'FACEBOOK' }], scheduledAt: at(d), timeZone: tz, requestedAt: at(-2), comments: [], media: [{ path: `https://picsum.photos/seed/ap${i}/600/600` }],
    history: [{ action: 'Sent for approval', by: PP[i % 4], at: at(-2) }].concat(status === 'PENDING' ? [] : [{ action: { APPROVED: 'Approved', REJECTED: 'Rejected', CHANGES_REQUESTED: 'Changes requested' }[status], by: 'Rakesh Sharma', at: at(-1), note: status === 'APPROVED' ? '' : 'Please update the offer details.' }]) }));
  AP.forEach(([name], i) => { FALLBACK[`https://picsum.photos/seed/ap${i}/600/600`] = art({ name, type: 'IMAGE' }, i); });
  const late = (a) => ({ ...a, overdue: a.status === 'PENDING' && new Date(a.scheduledAt) < new Date() });
  const appsSync = () => { keep('demo.approvals.v2', apps); D.approvals = apps; }; D.approvals = apps;
  function approvalsApi(p, q, method, body) {
    const [, a, act] = p.split('/'), x = apps.find((y) => String(y.id) === a), who = me(), now = new Date().toISOString();
    const hist = (o, action, note) => o.history.push({ action, note, by: who, at: now });
    if (method === 'GET') {
      if (a === 'summary') { const n = (s) => apps.filter((y) => y.status === s).length; return { pending: n('PENDING'), overdue: apps.filter((y) => late(y).overdue).length, changes: n('CHANGES_REQUESTED'), approvedThisMonth: n('APPROVED'), rejected: n('REJECTED') }; }
      if (a === 'history') return page(apps.flatMap((y) => y.history.map((h) => ({ ...h, title: y.title, client: y.clientName }))).sort((m, n) => n.at.localeCompare(m.at)), q);
      if (act === 'link') return { url: new URL('calendar.html?id=' + a, location.href).href };
      return x ? late(x) : page(apps.map(late), q);
    }
    if (a === 'remind') apps.filter((y) => y.status === 'PENDING' && (!body.ids?.length || body.ids.includes(y.id))).forEach((y) => { y.lastReminderAt = now; y.reminders = (y.reminders || 0) + 1; hist(y, 'Reminder sent'); });
    else if (a === 'send-month') { const cid = +body.clientId; apps.unshift({ id: Math.max(0, ...apps.map((y) => y.id)) + 1, clientId: cid, clientName: D.clients.find((c) => c.id === cid)?.name, title: 'Month plan ' + body.month, type: 'POST', status: 'PENDING', caption: 'All posts planned for ' + body.month, channels: [{ platform: 'INSTAGRAM' }], scheduledAt: body.month + '-28T05:30:00Z', timeZone: tz, requestedAt: now, comments: [], media: [], history: [{ action: 'Sent for approval', by: who, at: now }] }); }
    else if (x && act === 'decision') { if (x.status !== 'PENDING') return [409, { message: 'This item is already decided.' }]; x.status = { APPROVE: 'APPROVED', CHANGES: 'CHANGES_REQUESTED', REJECT: 'REJECTED' }[body.decision]; hist(x, { APPROVE: 'Approved', CHANGES: 'Changes requested', REJECT: 'Rejected' }[body.decision], body.reason); }
    else if (x && act === 'resubmit') { x.originalCaption = x.caption; x.caption = body.caption; x.status = 'PENDING'; hist(x, 'Resubmitted'); }
    else if (x && act === 'withdraw') { x.status = 'WITHDRAWN'; hist(x, 'Withdrawn'); }
    else if (x && act === 'comments') x.comments.push({ user: who, text: body.text, createdAt: now });
    appsSync(); return {};
  }
  /* ---- demo campaigns (localStorage mein save) ---- */
  const CO = ['LEAD_GENERATION', 'AWARENESS', 'TRAFFIC', 'ENGAGEMENT', 'SALES'], CN = ['Year-end sale', 'Christmas offer', 'New year launch', 'Weekend footfall', 'Brand awareness', 'Festive leads'];
  let camps = load('demo.campaigns', null) || Array.from({ length: TEN.blank ? 0 : 36 }, (_, i) => { const c = i % 6, status = pick(['ACTIVE', 'ACTIVE', 'PAUSED', 'ACTIVE', 'COMPLETED', 'DRAFT'], i + Math.floor(i / 6)), budget = 20000 + (i % 9) * 5000, spend = status === 'DRAFT' ? 0 : Math.round(budget * (0.2 + (i % 7) / 10));
    return { id: i + 1, clientId: c + 1, clientName: CL[c], name: `${pick(CN, i + Math.floor(i / 6))} - ${CL[c].split(' ')[0]}`, objective: CO[i % 5], status, budget, budgetType: 'LIFETIME', currency: 'INR', spend, impressions: spend * 6, clicks: Math.round(spend / 14), leads: Math.round(spend / 320), results: Math.round(spend / 320), startDate: day(-30 + i), endDate: day(10 + i) }; });
  let campLog = load('demo.campaigns.log', []);
  const campSync = () => { keep('demo.campaigns', camps); keep('demo.campaigns.log', campLog); D.campaigns = camps; }; D.campaigns = camps;
  function campaignsApi(p, q, method, body) {
    if (p === 'ad-accounts') return [{ id: 'act1', name: 'Meta Ads account', currency: 'INR' }];
    const [, a, act] = p.split('/'), x = camps.find((y) => String(y.id) === a);
    const note = (action, c) => campLog.unshift({ action, name: c.name, by: me(), at: new Date().toISOString() });
    const named = (v) => ({ ...v, clientId: +v.clientId, clientName: D.clients.find((c) => c.id === +v.clientId)?.name });
    if (method === 'GET') {
      if (a === 'history') return page(campLog, q);
      if (a === 'stats') { const camps0 = camps; { const camps = camps0.filter((c) => !q.get('clientId') || String(c.clientId) === q.get('clientId')); const sum = (k) => camps.reduce((t, c) => t + (c[k] || 0), 0); const statusCounts = camps.reduce((o, c) => ({ ...o, [c.status]: (o[c.status] || 0) + 1 }), { ALL: camps.length });
        return { statusCounts, top: [...camps].sort((m, n) => n.leads - m.leads).slice(0, 5).map((c) => ({ name: c.name, leads: c.leads })), daily: Array.from({ length: 14 }, (_, i) => ({ date: day(i - 13), leads: Math.round((sum('leads') / 90) * (0.7 + ((i * 3) % 7) / 10)) })), active: camps.filter((c) => c.status === 'ACTIVE').length, impressions: sum('impressions'), clicks: sum('clicks'), leads: sum('leads'), byCurrency: [{ currency: 'INR', spend: sum('spend') }] }; } }
      if (act === 'insights') return { currency: x.currency, leadsCount: x.leads, leadForms: x.leads ? [{ name: 'Enquiry form' }] : [], daily: Array.from({ length: 14 }, (_, i) => ({ date: day(i - 13), spend: Math.round((x.spend / 14) * (0.6 + (i % 5) / 5)), clicks: Math.round((x.clicks / 14) * (0.6 + (i % 4) / 4)), leads: Math.round((x.leads / 14) * (0.5 + (i % 3) / 2)) })) };
      return page(camps.filter((c) => !q.get('objective') || c.objective === q.get('objective')), q);
    }
    if (method === 'POST' && !a) { const c = { ...named(body), id: Math.max(0, ...camps.map((y) => y.id)) + 1, status: 'DRAFT', spend: 0, impressions: 0, clicks: 0, leads: 0, results: 0 }; camps.unshift(c); note('Created', c); }
    else if (x && method === 'PUT') { Object.assign(x, { name: body.name, budget: +body.budget, endDate: body.endDate || null }); note('Edited', x); }
    else if (x && (act === 'pause' || act === 'resume')) { x.status = act === 'pause' ? 'PAUSED' : 'ACTIVE'; note(act === 'pause' ? 'Paused' : 'Resumed', x); }
    campSync(); return {};
  }
  /* recharge ke baad: ruka hua kaam wahi se (pause jitna time aage) */
  const R = TEN.resume;
  if (R) { const gap = R.to - R.from, move = (v) => new Date(new Date(v).getTime() + gap);
    posts.filter((x) => x.status === 'SCHEDULED' && new Date(x.scheduledAt) > R.from).forEach((x) => save({ ...x, scheduledAt: move(x.scheduledAt).toISOString() }));
    camps.filter((c) => c.status === 'ACTIVE' && c.endDate).forEach((c) => (c.endDate = move(c.endDate).toISOString().slice(0, 10))); campSync();
    KAccess.update(TEN.id, { resume: null }); KAccess.log('Work resumed', `Paused ${Math.ceil(gap / DAY)} day(s)`, TEN.id);
  }
  /* time aane par scheduled post "Posted" ho jati hai; plan expired ho to ruki rehti hai */
  if (!window.KAccess?.expired()) posts.filter((x) => x.status === 'SCHEDULED' && new Date(x.scheduledAt) <= new Date()).forEach((x) => save({ ...x, status: 'PUBLISHED' }));
  function route(path, q, method, body) {
    const p = path.replace('/api/', '');
    if (p === 'auth/login') { const row = window.KAccess?.db().agencies.flatMap((a) => a.users).find((x) => x.email === String(body.email).toLowerCase()), u = row && body.password === (row.pass || 'Demo@123') && KAccess.login(body.email); if (!u) return [401, { message: 'Email or password is not correct.' }]; return { token: 'demo', ...u }; }
    if (/^clients(\/(\d+(\/notes)?|summary|history|import|bulk-delete))?$/.test(p)) return clientsApi(p, q, method, body);
    if (/^social-accounts(\/|$)/.test(p)) { const r = socialApi(p, q, method, body); if (r !== undefined) return r; }
    if (p === 'posts/search') return posts.filter((x) => String(x.title || x.caption || '').toLowerCase().includes((q.get('q') || '').toLowerCase())).slice(0, 10);
    if (/^creatives(\/|$)/.test(p)) return creativesApi(p, q, method, body);
    if (/^posts(\/|$)/.test(p) && !(method === 'GET' && /^posts(\/(days|hashtag-suggestions))?$/.test(p))) return postsApi(p, q, method, body);
    if (method !== 'GET') {
      const m = p.match(/^posts\/(\d+)/), cid = +(body.clientId || (m && posts[m[1] - 1]?.clientId)), c = D.clients.find((x) => x.id === cid);
      if (c) { const area = p.split('/')[0].replace(/s$/, ''), act = method === 'DELETE' ? 'deleted' : p.split('/')[2] || (method === 'POST' ? 'created' : 'updated'); log(area[0].toUpperCase() + area.slice(1) + ' ' + act, body.title || body.name || String(body.caption || '').slice(0, 80) || (m && posts[m[1] - 1]?.caption) || '', c); }
      return {};
    }
    if (p === 'agency/me' || p === 'public/agency-by-host') return getAgency();
    if (/options$/.test(p)) return (p.startsWith('users') ? D.users : p.startsWith('clients') ? D.clients : D.campaigns).map((r) => ({ id: r.id, name: r.name }));
    if (p === 'dashboard/summary' && q.get('clientId')) { const mine = posts.filter((x) => String(x.clientId) === q.get('clientId')); return { activeClients: 1, postsThisWeek: mine.filter((x) => x.scheduledAt >= at(0, 0) && x.scheduledAt < at(7)).length, pendingApprovals: apps.filter((x) => x.status === 'PENDING' && String(x.clientId) === q.get('clientId')).length, leadsThisMonth: D.leads.filter((x) => String(x.clientId) === q.get('clientId')).length, publishedThisMonth: mine.filter((x) => x.status === 'PUBLISHED').length, upcomingPosts: mine.filter((x) => x.scheduledAt > at(0, 0)).slice(0, 6) }; }
    if (p === 'dashboard/summary') return { weeklyLeads: [12, 19, 15, 24, 18, 27, 11].map((v, i) => ({ date: day(i - 6), value: v })), postStatus: [['Scheduled', 18], ['In approval', 7], ['Published', 32], ['Draft', 9]].map(([label, value]) => ({ label, value })), publishedThisMonth: 32, activeClients: 5, postsThisWeek: 18, pendingApprovals: 4, leadsThisMonth: 126, upcomingPosts: posts.filter((x) => x.scheduledAt > at(0, 0)).slice(0, 6), recentActivity: PP.map((u, i) => ({ user: u, text: 'updated ' + CAP[i], at: at(-i) })), campaignSpend: { byCurrency: [{ currency: 'INR', spend: 128000, budget: 200000 }] } };
    if (p === 'posts') return posts.filter((x) => (!q.get('clientId') || String(x.clientId) === q.get('clientId')) && (!q.get('channel') || x.platform === q.get('channel') || (x.channels || []).some((c) => c.platform === q.get('channel'))) && (!q.get('status') || x.status === q.get('status')));
    if (p === 'posts/days') return posts.map((x) => x.scheduledAt.slice(0, 10));
    if (p === 'calendar/side') return { bestMonth: { label: 'November', posts: 64 }, activeCampaigns: 6, reminders: [{ kind: 'APPROVAL', message: '4 posts are waiting for approval', href: 'calendar.html' }, { kind: 'TOKEN', message: 'Instagram token expires in 3 days', href: 'social-accounts.html' }, { kind: 'FAILED', message: '1 post failed to publish' }] };
    if (p === 'clients/summary') return { total: 6, active: 5, paused: 1, delayed: 1 };
    if (p === 'invoices/summary') return { outstanding: money(72000), overdue: money(36000), paidThisMonth: money(154000) };
    if (p === 'approvals/summary') return { pending: 4, overdue: 1, approvedThisMonth: 22 };
    if (p === 'analytics/organic') { const s = Array.from({ length: 30 }, (_, i) => ({ date: day(i - 29), value: 4200 + i * 35, reach: 1500 + (i % 7) * 260, impressions: 2600 + (i % 5) * 390 })); return { summary: { audience: stat(5215), engagements: stat(1840), postsSent: stat(46), mentions: stat(31) }, audienceGrowth: s, reach: s }; }
    if (p === 'analytics/top-posts') return page(posts.slice(0, 10).map((x, i) => ({ ...x, publishedAt: at(-i), reach: 5000 - i * 300, engagements: 420 - i * 25, engagementRate: 8 - i * 0.4 })), q);
    if (p === 'portal/overview') return { client: { name: CL[0] }, accounts: D['social-accounts'].slice(0, 3), scheduled: { count: 6, next: posts.slice(20, 23) }, pendingApprovals: 2, latestCampaign: D.campaigns[0], outstanding: money(18000) };
    if (p === 'portal/calendar') return posts;
    const key = p === 'team/progress' ? 'team' : p === 'admin/agencies' ? 'agencies' : p.replace('portal/', '');
    if (D[key]) return page(D[key], q);
    const m = p.match(/^([a-z-]+)\/(\d+)$/); if (m) { const l = m[1] === 'posts' ? posts : D[m[1]]; if (l) return l[m[2] - 1]; }
    return page([], q);
  }
  window.fetch = async (input, opt = {}) => {
    const url = new URL(input, location.href), i = url.pathname.indexOf('/api/');
    if (i < 0) return real(input, opt);
    if (url.pathname.includes('/api/img/')) return new Response(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#FFE3CC"/><text x="200" y="158" font-family="sans-serif" font-size="26" text-anchor="middle" fill="#C2500A">Demo creative</text></svg>'], { type: 'image/svg+xml' }));
    let body = {}; try { body = JSON.parse(opt.body instanceof FormData ? await opt.body.get('data').text() : opt.body); } catch (e) {}
    const p = url.pathname.slice(i).replace('/api/', ''), method = opt.method || 'GET';
    let r = p === 'agency/me' && method === 'PUT' ? await saveAgency(body, opt.body instanceof FormData ? opt.body : null) : /^media(\/|$)/.test(p) ? await mediaApi(p, url.searchParams, method, body, opt.body instanceof FormData ? opt.body : null) : p === 'agency/usage' ? agencyUsage() : /^(campaigns(\/|$)|ad-accounts$)/.test(p) ? campaignsApi(p, url.searchParams, method, body) : /^approvals(\/|$)/.test(p) ? approvalsApi(p, url.searchParams, method, body) : route(url.pathname.slice(i), url.searchParams, method, body), status = 200; if (Array.isArray(r) && typeof r[0] === 'number' && r[0] >= 400) { status = r[0]; r = r[1]; }
    return new Response(JSON.stringify(r), { status, headers: { 'Content-Type': 'application/json' } });
  };
})();
/* js/api.js : MINIMAL KunashApi so the shared components run.
   Replace the body with your real auth/session code later. Keep the same method names. */
(function () {
  /* local run: frontend (5510 etc.) and backend (8120) are on different ports. Live server: same domain, or set window.KUNASH_API_BASE */
  const BASE = window.KUNASH_API_BASE || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !['8120', '8080'].includes(location.port) ? `http://${location.hostname}:8120` : '');
  const S = () => { try { const s = JSON.parse(localStorage.getItem('kunash.session')) || null; if (s && s.expiresAt && Date.now() > s.expiresAt) { localStorage.removeItem('kunash.session'); return null; } return s; } catch (e) { return null; } };
  const blobCache = new Map();

  /* access token is short lived: on 401 get a new one with the refresh token, once */
  let renewing = null;
  const stored = () => { try { return JSON.parse(localStorage.getItem('kunash.session')); } catch (e) { return null; } };
  function renew(oldToken) {
    if (renewing) return renewing;
    renewing = (async () => {
      const s = stored();
      if (!s) return false;
      if (s.token !== oldToken) return true; // another tab already renewed it
      if (!s.refreshToken) return false;
      const res = await fetch(new URL(BASE + '/api/auth/refresh', location.origin), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
      if (!res.ok) { const now = stored(); return !!now && now.token !== oldToken; }
      const r = unwrap(await res.json());
      localStorage.setItem('kunash.session', JSON.stringify({ ...s, token: r.accessToken, refreshToken: r.refreshToken }));
      return true;
    })().catch(() => false).finally(() => { renewing = null; });
    return renewing;
  }

  async function request(method, path, options = {}, retried = false) {
    const { params, body, form, signal } = options;
    const url = new URL(BASE + path, location.origin);
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, v); });
    const headers = {}; const s = S();
    if (s && s.token) headers.Authorization = 'Bearer ' + s.token;
    if (body && !form) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal });
    if (res.status === 401 && !window.PAGE?.public && !path.includes('auth/login')) {
      if (!retried && s && s.token && await renew(s.token)) return request(method, path, options, true);
      location.href = 'index.html'; return;
    }
    if (!res.ok) { let m = res.statusText, b = {}; try { b = await res.json(); m = b.message || m; } catch (e) {} if (res.status === 403 && (!b.code || b.code === 'FORBIDDEN')) m = 'You do not have permission to do this.'; const err = new Error(m); err.status = res.status; err.code = b.code; err.fields = b.fields; throw err; }
    return res.status === 204 ? null : unwrap(await res.json());
  }
  /* backend wraps every answer as {status, data, message}; screens want only data (demo answers are not wrapped) */
  const unwrap = (b) => (b && typeof b === 'object' && 'status' in b && 'data' in b && (b.status === 'SUCCESS' || b.status === 'ERROR') ? b.data : b);

  window.KunashApi = {
    get: (p, params) => request('GET', p, { params }),
    post: (p, body) => request('POST', p, { body }),
    put: (p, body) => request('PUT', p, { body }),
    patch: (p, body) => request('PATCH', p, { body }),
    del: (p) => request('DELETE', p),
    /* page is 1-based here; backend gets 0-based "page" (Spring style). Change in ONE place if needed. */
    getPage(path, { page = 1, size = 10, sort, q, ...filters } = {}, signal) {
      return request('GET', path, { params: { page: page - 1, size, sort, q, ...filters }, signal });
    },
    /* FormData: JSON under part "data" as Blob, files under their own part name. onProgress(0..1) optional */
    upload(method, path, data, files = {}, onProgress) {
      const fd = new FormData();
      fd.append('data', new Blob([JSON.stringify(data || {})], { type: 'application/json' }));
      Object.entries(files).forEach(([k, v]) => [].concat(v).filter(Boolean).forEach((f) => fd.append(k, f)));
      if (!onProgress || window.DEMO) return request(method, path, { form: fd });
      return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest(); x.open(method, BASE + path); const s = S(); if (s && s.token) x.setRequestHeader('Authorization', 'Bearer ' + s.token);
        x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
        x.onload = () => { let b = null; try { b = JSON.parse(x.responseText); } catch (e) {} if (x.status >= 200 && x.status < 300) resolve(unwrap(b)); else { const err = new Error((b && b.message) || x.statusText); err.status = x.status; err.code = b && b.code; err.fields = b && b.fields; reject(err); } };
        x.onerror = () => reject(new Error('Network error. Please try again.')); x.send(fd);
      });
    },
    async blobUrl(path) {
      if (!path) return '';
      if (/^(https?|data|blob):/.test(path)) return path;
      if (blobCache.has(path)) return blobCache.get(path);
      const s = S(); const res = await fetch(BASE + path, { headers: s && s.token ? { Authorization: 'Bearer ' + s.token } : {} });
      if (!res.ok) throw new Error('image');
      const u = URL.createObjectURL(await res.blob()); blobCache.set(path, u); return u;
    },
    session: S,
    user() { const s = S(); return (s && s.user) || { name: 'Dev User', email: 'dev@example.com', role: 'AGENCY_ADMIN', id: 'dev' }; },
    agency() { const s = S(); return (s && s.agency) || { id: 'dev', name: 'Demo Agency', logoPath: null, status: 'ACTIVE' }; },
    can(...roles) { return roles.flat().includes(this.user().role); },
    flag(name) { const s = S(); return !(s && s.flags && s.flags[name] === false); },
    /* page guard: returns false (and shows a friendly card) when the role is not allowed */
    guard(...roles) { if (this.can(...roles)) return true; const p = document.getElementById('page'); if (p) p.innerHTML = '<div class="card k-state"><h3>You do not have access to this page</h3><p>Ask your agency admin if you need it.</p><a class="btn primary" href="javascript:history.back()">Go back</a></div>'; return false; },
    async download(path, params, filename) {
      const url = new URL(BASE + path, location.origin); Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, v); });
      const s = S(); const res = await fetch(url, { headers: s && s.token ? { Authorization: 'Bearer ' + s.token } : {} }); if (!res.ok) throw new Error('Download failed');
      const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
    },
    showError(err) { const m = (err && err.message) || 'Something went wrong. Please try again.'; window.KModal ? KModal.toast({ type: 'error', message: m }) : alert(m); }
  };
})();
/* DEMO only: data for Billing & Plan, Plans/Subscriptions and Platform Invoices. Saved in this browser (KAccess db). */
(function () {
  if (!window.DEMO || !window.KAccess) return;
  const next = window.fetch, K = window.KAccess, DAY = 864e5;
  const seedPlans = () => Object.entries(K.PLANS).map(([id, p]) => ({ id: +id, name: p.name, status: 'ACTIVE', prices: { INR: [4999, 9999, 19999][id - 1] || 4999 }, yearlyDiscount: 0, modules: p.modules }));
  const data = () => { const d = K.db(); d.plans = d.plans || seedPlans(); d.payments = d.payments || []; return d; };
  const slug = (id) => 'kunash.branding.' + id;
  const price = (d, a) => {
    const p = d.plans.find((x) => x.id === +a.planId) || d.plans[0], yearly = a.cycle === 'YEARLY';
    const base = yearly ? Math.round(p.prices.INR * 12 * (1 - (p.yearlyDiscount || 0) / 100)) : p.prices.INR;
    const discount = Math.min(base, a.discountType === 'PERCENT' ? Math.round(base * (a.discountValue || 0) / 100) : +(a.discountValue || 0));
    return { p, base, discount, total: base - discount, tax: 0, days: yearly ? 365 : 30 };
  };
  const till = (a, days) => K.plus(days, a.expiresAt && !K.expired(a) ? new Date(a.expiresAt + 'T12:00') : new Date());

  function handle(path, method, body, form) {
    const d = data(), me = d.agencies.find((a) => a.id === K.tid) || d.agencies[0];
    const save = () => K.put(d), others = d.agencies.filter((a) => a.id !== 'hq');
    let m;
    if (path.startsWith('admin/') && window.KunashApi.user().role !== 'SUPER_ADMIN') return [403, { message: 'Only Super Admin can do this.' }];
    if (path === 'agency/subscription' && method === 'GET') {
      const p = me.planId ? price(d, me).p : null;
      return { planId: me.planId, planName: p?.name, cycle: me.cycle || 'MONTHLY', expired: K.expired(me), lastDay: me.expiresAt, daysLeft: me.expiresAt ? Math.max(0, Math.ceil((K.endOf(me.expiresAt) - Date.now()) / DAY)) : null };
    }
    if (path === 'agency/subscription/payments') return d.payments.filter((x) => x.agencyId === me.id);
    if (path === 'agency/subscription/preview') { const q = price(d, me); return { base: q.base, discount: q.discount, total: q.total, tax: q.tax, validTill: till(me, q.days) }; }
    if (path === 'agency/subscription/demo-pay') {
      const q = price(d, me);
      d.payments.unshift({ orderId: 'demo_' + Date.now(), agencyId: me.id, agencyName: me.name, planName: q.p.name, createdAt: new Date().toISOString(), amount: q.base, total: q.total, discount: q.discount, tax: q.tax, method: 'demo', status: body.status, failureReason: body.status === 'FAILED' ? 'Demo failure' : '' });
      if (body.status === 'PAID') me.expiresAt = till(me, q.days);
      save(); return {};
    }
    if (path === 'agency/billing-details') { if (method === 'PUT') { me.gst = body; save(); } return me.gst || {}; }
    if (path === 'agency/platform-invoices') {
      const all = d.payments.filter((x) => x.agencyId === me.id && x.status === 'PAID').map((x, i) => ({ id: x.orderId, number: 'PI-' + (1000 + i), description: x.planName + ' plan', issuedAt: x.createdAt, dueAt: x.createdAt, periodStart: x.createdAt, periodEnd: me.expiresAt, amount: x.total - x.tax, tax: x.tax, status: 'PAID' }));
      return { content: all, page: 0, size: 100, totalElements: all.length, totalPages: 1, last: true };
    }
    if (path === 'admin/plans' && method === 'GET') return d.plans;
    if (path === 'admin/plans' && method === 'POST') { d.plans.push({ ...body, id: Math.max(0, ...d.plans.map((p) => p.id)) + 1 }); save(); return {}; }
    if ((m = path.match(/^admin\/plans\/(\d+)$/))) {
      const p = d.plans.find((x) => x.id === +m[1]); Object.assign(p, body);
      others.filter((a) => +a.planId === p.id).forEach((a) => { a.modules = [...new Set([...p.modules, ...(a.extra || [])])]; });
      save(); return {};
    }
    if (path === 'admin/subscriptions') return others.map((a) => {
      const pays = d.payments.filter((x) => x.agencyId === a.id);
      return { agencyId: a.id, agencyName: a.name, status: a.status || 'ACTIVE', planId: a.planId, planName: d.plans.find((p) => p.id === +a.planId)?.name, cycle: a.cycle || 'MONTHLY', discountType: a.discountType, discountValue: a.discountValue || 0, extraModules: (a.extra || []).join(', '),
        validTill: a.expiresAt ? new Date(new Date(a.expiresAt + 'T12:00').getTime() + DAY).toISOString() : null, expired: K.expired(a) && a.status !== 'SUSPENDED' ? 1 : 0, lastPaymentStatus: pays[0]?.status, paidCount: pays.filter((x) => x.status === 'PAID').length };
    });
    if (path === 'admin/subscription-payments') return d.payments.map((x) => ({ ...x, amount: x.total }));
    if (path === 'admin/agencies' && method === 'POST') {
      const email = body.admin.email.toLowerCase();
      if (d.agencies.some((a) => a.users.some((u) => u.email === email))) return [409, { message: 'This email is already used.' }];
      d.agencies.push({ id: 'a' + Date.now(), name: body.agency.name, subdomain: body.agency.subdomain, planId: 1, expiresAt: K.plus(14), blank: true, clients: [], users: [{ name: body.admin.name, email, role: 'AGENCY_ADMIN', pass: body.admin.password }] });
      save(); return {};
    }
    if ((m = path.match(/^admin\/agencies\/([^/]+)\/(subscription|branding|domain|suspend|activate)$/))) {
      const a = others.find((x) => x.id === m[1]); if (!a) return [404, { message: 'Agency not found.' }];
      if (m[2] === 'subscription') {
        const p = d.plans.find((x) => x.id === body.planId) || d.plans[0];
        Object.assign(a, { planId: p.id, cycle: body.cycle, discountType: body.discountType, discountValue: body.discountValue, extra: body.extraModules || [], modules: [...new Set([...p.modules, ...(body.extraModules || [])])] });
        if (body.validTill) a.expiresAt = body.validTill;
      } else if (m[2] === 'domain') { if (method === 'PUT') a.domain = body.domain; else return { domain: a.domain || '' }; }
      else if (m[2] === 'branding') {
        const old = JSON.parse(localStorage.getItem(slug(a.id)) || '{}');
        if (method === 'GET') return old;
        const primary = body.primary || old.primary;
        return Promise.all(['logo', 'favicon'].map((k) => { const f = form?.get(k); return f && f.size ? new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); }) : null; })).then(([logo, icon]) => {
          localStorage.setItem(slug(a.id), JSON.stringify({ ...old, name: body.name || old.name, primary, colors: body.primary ? window.KUI?.tints(primary) : old.colors, ...(logo ? { logoUrl: logo } : {}), ...(icon ? { faviconUrl: icon } : {}) }));
          return {};
        });
      } else a.status = m[2] === 'suspend' ? 'SUSPENDED' : 'ACTIVE';
      save(); return {};
    }
    return undefined;
  }

  window.fetch = async (input, opt = {}) => {
    const url = new URL(input, location.href), i = url.pathname.indexOf('/api/');
    if (i < 0) return next(input, opt);
    const form = opt.body instanceof FormData ? opt.body : null;
    let body = {}; try { body = JSON.parse(form ? await form.get('data').text() : opt.body); } catch (e) {}
    const r = await handle(url.pathname.slice(i + 5), opt.method || 'GET', body, form);
    const path = url.pathname.slice(i + 5), OWN = 999999;
    if (path === 'leads/own-client') return new Response(JSON.stringify({ clientId: OWN }), { headers: { 'Content-Type': 'application/json' } });
    if (r === undefined) {
      const res = await next(input, opt);
      if (path === 'clients/options') { /* agency ke apne social accounts ke liye */
        const mine = { id: OWN, name: K.agency()?.name || 'Kunash' };
        return new Response(JSON.stringify([mine, ...(await res.json())]), { headers: { 'Content-Type': 'application/json' } });
      }
      if (path === 'clients' && opt.method === 'POST' && body.email && res.ok) { /* client ko portal login */
        const made = await res.clone().json(), d = K.db(), mail = body.email.toLowerCase();
        const all = await (await next('/api/clients/options')).json();
        const id = made.id || all.find((c) => c.name === body.name)?.id;
        if (id && !d.agencies.some((a) => a.users.some((u) => u.email === mail))) {
          d.agencies.find((a) => a.id === K.tid)?.users.push({ name: body.name, email: mail, role: 'CLIENT_ADMIN', clientId: id, pass: 'Demo@123' }); K.put(d);
          window.KModal?.toast({ type: 'success', message: `Client login: ${mail} / Demo@123` });
        }
      }
      return res;
    }
    const failed = Array.isArray(r) && typeof r[0] === 'number';
    return new Response(JSON.stringify(failed ? r[1] : r), { status: failed ? r[0] : 200, headers: { 'Content-Type': 'application/json' } });
  };

  /* Super Admin ke Agency Control page se Plans & Payments */
  document.addEventListener('DOMContentLoaded', () => {
    if (!/agencies\.html$/.test(location.pathname) || window.KunashApi.user().role !== 'SUPER_ADMIN') return;
    document.querySelector('main')?.insertAdjacentHTML('afterbegin', '<p style="margin-bottom:10px"><a class="btn primary" href="subscriptions.html">Plans, agency subscriptions &amp; payments</a></p>');
  });
})();
