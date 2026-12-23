/* js/panel-demo.js : DEMO MODE ka data Super Admin + Client Portal ke liye. api.js ke BAAD load hota hai.
   Backend lagane par window.DEMO = false (api.js) se yeh apne aap band ho jata hai. */
(function () {
  if (!window.DEMO) return;
  // photo load na ho (offline) to broken icon ki jagah placeholder
  document.addEventListener('error', (e) => { const i = e.target; if (i.tagName === 'IMG' && i.src.includes('loremflickr.com')) i.src = thumb('Creative preview', '#FFE3CC'); }, true);
  const next = window.fetch.bind(window), DAY = 864e5, at = (d) => new Date(Date.now() + d * DAY).toISOString();
  const pick = (a, i) => a[i % a.length], rows = (n, f) => Array.from({ length: n }, (_, i) => ({ id: i + 1, ...f(i) }));
  const KEY = 'demo.panels.v4';
  const thumb = (t, h) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="${h}"/><text x="200" y="158" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#7A3300">${t}</text></svg>`);
  const AG = ['Kunash Media', 'Pixel Agency', 'BrightAds', 'Social Sutra', 'AdCraft', 'Growthly', 'Digital Dhaba', 'Lotus Creatives', 'Orbit Marketing', 'Pune Pixels', 'Rangoli Media', 'Bluewave Digital', 'Marigold Studio', 'Northstar Social', 'Chai & Clicks', 'Vertex Ads', 'Sahyadri Digital Marketing Solutions Private Limited', 'Peacock Ideas', 'Banyan Media', 'Kite Communications', 'Mosaic Brands', 'Saffron Reach', 'Deccan Buzz', 'Indigo Funnel', 'Tulip Agency', 'Monsoon Labs', 'Copper Leaf', 'Zest Promotions'];
  const TITLES = ['Year-end sale teaser', 'Christmas offer reel', 'Client success story', 'New collection launch', 'Weekend store visit', 'Festive greetings', 'Winter kurta collection', 'Behind the scenes'];

  function seed() {
    const PLAN = [['Starter', 2999], ['Growth', 7999], ['Scale', 17999]];
    const agencies = rows(AG.length, (i) => { const [plan, price] = pick(PLAN, i), status = pick(['ACTIVE', 'ACTIVE', 'TRIAL', 'PAST_DUE', 'ACTIVE', 'SUSPENDED'], i);
      return { name: AG[i], subdomain: AG[i].toLowerCase().replace(/\s/g, ''), plan, planId: (i % 3) + 1, status, mrr: ['TRIAL', 'SUSPENDED'].includes(status) ? 0 : price, currency: 'INR', country: 'India', timeZone: 'Asia/Kolkata', adminEmail: `admin@${AG[i].toLowerCase().replace(/\s/g, '')}.demo`, overdueAmount: status === 'PAST_DUE' ? price : 0, createdAt: at(-9 * (i + 1)),
        usage: { clients: { used: 3 + i * 2, limit: [5, 15, 40][i % 3] }, users: { used: 2 + i, limit: [3, 10, null][i % 3] }, accounts: { used: 8 + i * 5, limit: [15, 50, null][i % 3] } } }; });
    const plans = [['Starter', 2999, 5, 3, 15, 5], ['Growth', 7999, 15, 10, 50, 50], ['Scale', 17999, 40, null, null, 200]].map(([name, price, c, u, a, s], i) => ({ id: i + 1, tier: i + 1, name, prices: { INR: price, USD: Math.round(price / 85) }, extraClientRates: { INR: 499 - i * 50 }, includedClients: c, maxUsers: u, maxAccounts: a, maxStorageGb: s, whiteLabel: ['NONE', 'BASIC', 'FULL'][i], bulkImport: i > 0, whatsapp: i > 1, status: 'ACTIVE', isPublic: true, popular: i === 1, trialDays: 14, yearlyDiscount: 17, maxPosts: [100, 500, null][i], aiCredits: [100, 500, 2000][i], description: ['For freelancers and small teams', 'For growing agencies', 'For large agencies'][i], approvals: true, leadCrm: true, invoicing: i > 0, analytics: true, apiAccess: i > 1, prioritySupport: i > 1 }));
    const invoices = rows(18, (i) => { const a = agencies[i % 6]; return { number: 'KN-2026-' + String(100 + 18 - i), agencyId: a.id, name: a.name, subdomain: a.subdomain, plan: a.plan, amount: [2999, 7999, 17999][(a.planId - 1)], currency: 'INR', status: i === 3 ? 'OVERDUE' : i % 7 === 1 ? 'UNPAID' : 'PAID', issuedAt: at(-i * 9), dueAt: at(-i * 9 + 7) }; });
    const EV = [['LOGIN', 'Signed in', 'INFO'], ['PLAN_CHANGED', 'Plan was changed', 'WARNING', [{ field: 'Plan', from: 'Starter', to: 'Growth' }]], ['INVOICE_PAID', 'Invoice marked paid', 'INFO', [{ field: 'Status', from: 'UNPAID', to: 'PAID' }]], ['USER_ADDED', 'New user invited', 'INFO'], ['LOGIN', 'Wrong password', 'WARNING'], ['AGENCY_SUSPENDED', 'Agency was suspended', 'CRITICAL', [{ field: 'Status', from: 'ACTIVE', to: 'SUSPENDED' }]], ['SETTINGS_CHANGED', 'Security setting changed', 'CRITICAL', [{ field: 'Require MFA', from: 'Off', to: 'On' }]]];
    const audit = rows(40, (i) => { const [action, summary, severity, changes] = EV[i % 7], user = pick(['Platform Owner', 'Priya Kulkarni', 'Rohan Patil'], i); return { id: 'EV-' + (5040 - i), createdAt: at(-i * 0.4), agency: pick(AG, i), user, role: user === 'Platform Owner' ? 'Super admin' : 'Agency admin', action, summary, severity, changes, result: i % 7 === 4 ? 'FAILED' : 'SUCCESS', ip: '103.21.44.' + (10 + (i % 9)), device: pick(['Chrome on Windows', 'Safari on iPhone', 'Edge on Windows'], i), flagged: false }; });
    const quota = [['FACEBOOK', 'Facebook', 6200, 10000], ['INSTAGRAM', 'Instagram', 8450, 10000], ['LINKEDIN', 'LinkedIn', 1900, 5000], ['GOOGLE', 'Google', 3100, 8000]].map(([key, name, used, limit]) => ({ key, name, used, limit, callsToday: Math.round(used / 6), warnPercent: 80, criticalPercent: 95, errorsToday: Math.round(used / 400), accounts: Math.round(limit / 400), resetAt: new Date(Date.now() + 6 * 3600000).toISOString(), history: [0.6, 0.7, 0.66, 0.8, 0.9, 0.85, 1].map((f, i) => ({ label: new Date(Date.now() - (6 - i) * 86400000).toLocaleDateString('en-IN', { weekday: 'short' }), value: Math.round((used / limit) * 100 * f) })) }));
    const F = (name, label, type, value, extra) => ({ name, label, type, value, ...extra }), on = F('enabled', 'Enabled', 'toggle', false), key = (name, label) => F(name, label, 'password', '', { isSet: false });
    const S = (key, group, title, icon, description, fields, integration) => ({ key, group, title, icon, description, fields, integration });
    const settings = [
      S('general', 'Business', 'General and branding', 'settings', 'Name, contacts and regional defaults', [F('platformName', 'Platform name', 'text', 'Kunash'), F('supportEmail', 'Support email', 'email', 'support@kunash.demo'), F('currency', 'Default currency', 'text', 'INR'), F('timeZone', 'Default time zone', 'text', 'Asia/Kolkata'), F('brandColor', 'Brand colour', 'text', '#E8630A')]),
      S('billing', 'Business', 'Billing and tax', 'wallet', 'Invoice, tax and overdue rules', [F('gst', 'GST (%)', 'number', 18, { min: 0, max: 50 }), F('gstin', 'GSTIN', 'text', '', { optional: true }), F('prefix', 'Invoice prefix', 'text', 'KN'), F('dueDays', 'Payment due (days)', 'number', 7, { min: 0, max: 90 }), F('graceDays', 'Suspend after overdue (days)', 'number', 15, { min: 1, max: 90 })]),
      S('signup', 'Business', 'Sign-ups and trials', 'user', 'Rules for new agencies', [F('open', 'Allow new sign-ups', 'toggle', true, { danger: true }), F('trialDays', 'Trial days', 'number', 14, { min: 0, max: 90 }), F('verifyEmail', 'Require email verification', 'toggle', true)]),
      S('payments', 'Integrations', 'Payment gateway', 'wallet', 'Collect subscription payments', [on, F('provider', 'Provider', 'select', 'razorpay', { options: [{ value: 'razorpay', label: 'Razorpay' }, { value: 'stripe', label: 'Stripe' }] }), F('keyId', 'Key ID', 'text', ''), key('secret', 'Secret key'), key('webhook', 'Webhook secret')], true),
      S('email', 'Integrations', 'Email delivery', 'share', 'Invites, invoices and alerts', [on, F('host', 'SMTP host', 'text', ''), F('port', 'SMTP port', 'number', 587, { min: 1, max: 65535 }), F('user', 'SMTP user', 'text', ''), key('password', 'SMTP password'), F('from', 'From address', 'email', '')], true),
      S('whatsapp', 'Integrations', 'WhatsApp Business', 'share', 'Client messages and reminders', [on, F('phoneId', 'Phone number ID', 'text', ''), F('wabaId', 'Business account ID', 'text', ''), key('token', 'Access token')], true),
      S('meta', 'Integrations', 'Meta (Facebook and Instagram)', 'share', 'Publishing, lead forms and ads', [on, F('appId', 'App ID', 'text', ''), key('appSecret', 'App secret')], true),
      S('google', 'Integrations', 'Google', 'share', 'Ads, Analytics and Business Profile', [on, F('clientId', 'Client ID', 'text', ''), key('clientSecret', 'Client secret'), key('devToken', 'Ads developer token')], true),
      S('linkedin', 'Integrations', 'LinkedIn', 'share', 'Company pages and lead forms', [on, F('clientId', 'Client ID', 'text', ''), key('clientSecret', 'Client secret')], true),
      S('ai', 'Integrations', 'AI assistant', 'rocket', 'Captions and content ideas', [on, F('model', 'Model name', 'text', ''), key('apiKey', 'API key')], true),
      S('security', 'Security and data', 'Security', 'shield', 'Sign-in and access rules', [F('mfa', 'Require MFA for admins', 'toggle', false, { danger: true }), F('sessionHours', 'Session length (hours)', 'number', 12, { min: 1, max: 720 }), F('minPassword', 'Minimum password length', 'number', 10, { min: 8, max: 64 }), F('maxAttempts', 'Failed sign-ins before lock', 'number', 5, { min: 3, max: 20 })]),
      S('legal', 'Security and data', 'Privacy and legal', 'clipboard', 'Policies and data retention', [F('privacyUrl', 'Privacy policy link', 'url', '', { optional: true }), F('termsUrl', 'Terms link', 'url', '', { optional: true }), F('retentionDays', 'Keep deleted data (days)', 'number', 30, { min: 0, max: 365 }), F('auditDays', 'Keep audit log (days)', 'number', 365, { min: 30, max: 3650 })]),
      S('maintenance', 'Security and data', 'Maintenance', 'alert', 'Planned downtime notice', [F('maintenance', 'Maintenance mode', 'toggle', false, { danger: true }), F('message', 'Message shown to users', 'textarea', 'We are upgrading the platform. Please try again shortly.')])];
    const campaigns = rows(6, (i) => ({ name: pick(TITLES, i) + ' ads', objective: pick(['LEAD_GENERATION', 'AWARENESS', 'TRAFFIC'], i), status: pick(['ACTIVE', 'ACTIVE', 'PAUSED', 'ACTIVE', 'COMPLETED', 'DRAFT'], i), spend: i === 5 ? 0 : 4000 + i * 3500, currency: 'INR', clicks: i === 5 ? 0 : 286 + i * 240, results: i === 5 ? 0 : 13 + i * 11, resultLabel: 'leads', startDate: at(-40 + i * 4), endDate: at(10 + i * 6) }));
    const leads = rows(18, (i) => ({ name: pick(['Neha Shah', 'Vikas More', 'Farhan Ali', 'Meera Iyer', 'Kunal Jain', 'Asha Pawar'], i), company: pick(['Orbit Infra', 'Lotus Foods', 'BlueWave Tech'], i), phone: '+9198765432' + String(10 + i), email: `lead${i + 1}@example.com`, source: pick(['META_FORM', 'LINKEDIN_FORM', 'MANUAL'], i), stage: pick(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'], i), receivedAt: at(-i) }));
    const payments = rows(8, (i) => { const amount = 15000 + i * 1800, status = pick(['SENT', 'PAID', 'PAID', 'OVERDUE', 'PAID', 'PARTIAL', 'PAID', 'PAID'], i); return { number: 'INV-2026-' + (108 - i), issueDate: at(-i * 15 - 2), dueDate: at(-i * 15 + 5), amount, paidAmount: status === 'PAID' ? amount : status === 'PARTIAL' ? amount / 2 : 0, currency: 'INR', status }; });
    const creatives = rows(8, (i) => ({ title: TITLES[i], approvalStatus: pick(['APPROVED', 'PENDING', 'PENDING', 'DRAFT', 'APPROVED', 'CHANGES', 'PENDING', 'APPROVED'], i), dueDate: at(i), path: thumb(TITLES[i], pick(['#FFE3CC', '#FFD9B3', '#F1E4D8', '#FFEBD6'], i)) }));
    const approvals = rows(10, (i) => { const status = i < 6 ? 'PENDING' : i === 8 ? 'REJECTED' : 'APPROVED'; return { title: TITLES[i % 8], caption: TITLES[i % 8] + '. Book or order today.', status, channels: [{ platform: pick(['FACEBOOK', 'INSTAGRAM', 'LINKEDIN'], i), name: 'Sharma Garments' }], scheduledAt: at(i < 6 ? i + 2 : -i), requestedAt: at(-2), decidedAt: status === 'PENDING' ? null : at(-i), timeZone: 'Asia/Kolkata', comments: [], media: [] }; });
    const pic = (i) => `https://loremflickr.com/800/600/fashion,shop?lock=${i}`;
    creatives.forEach((c) => { c.path = c.thumbPath = pic(c.id); c.history = [{ status: c.approvalStatus, at: at(-c.id), by: 'Agency' }]; });
    approvals.forEach((r) => { r.mediaPath = pic(r.id); r.media = [{ path: pic(r.id) }]; r.history = [{ status: 'PENDING', at: at(-2), by: 'Agency' }]; });
    return { agencies, plans, invoices, audit, quota, settings, campaigns, leads, payments, creatives, approvals };
  }
  let D; try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} D = D && D.creatives && D.approvals && D.payments && D.campaigns && D.leads ? D : seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };

  /* search, filter, sort, pagination */
  function page(list, q) {
    const term = (q.get('q') || '').toLowerCase(), from = q.get('from'), to = q.get('to');
    let l = list.filter((r) => (!term || JSON.stringify(r).toLowerCase().includes(term))
      && ['approvalStatus', 'status', 'stage', 'plan', 'country', 'action', 'agency', 'user', 'severity', 'result', 'flagged'].every((k) => !q.get(k) || (k === 'status' ? String(r[k] ?? '').toLowerCase() === q.get(k).toLowerCase() : String(r[k] ?? '').toLowerCase().includes(q.get(k).toLowerCase())))
      && (!from || String(r.createdAt || r.issuedAt || r.receivedAt).slice(0, 10) >= from) && (!to || String(r.createdAt || r.issuedAt || r.receivedAt).slice(0, 10) <= to));
    const [k, dir] = (q.get('sort') || '').split(',');
    if (k) l = [...l].sort((a, b) => (typeof a[k] === 'number' ? a[k] - b[k] : String(a[k] ?? '').localeCompare(String(b[k] ?? ''))) * (dir === 'desc' ? -1 : 1));
    const n = +q.get('page') || 0, s = +q.get('size') || 10;
    return { content: l.slice(n * s, n * s + s), totalElements: l.length, totalPages: Math.max(1, Math.ceil(l.length / s)), number: n, size: s };
  }
  const file = (text, type) => new Response(new Blob([text], { type }), { status: 200 });
  const csv = (list) => { const k = Object.keys(list[0] || {}).filter((x) => typeof list[0][x] !== 'object'); return file([k.join(','), ...list.map((r) => k.map((x) => `"${String(r[x] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n'), 'text/csv'); };

  function admin(p, q, m, body) {
    const A = D.agencies; let x;
    if (p === 'agencies/summary') return { total: A.length, active: A.filter((a) => a.status === 'ACTIVE').length, trial: A.filter((a) => a.status === 'TRIAL').length, pastDue: A.filter((a) => a.status === 'PAST_DUE').length, mrr: A.reduce((t, a) => t + a.mrr, 0), currency: 'INR' };
    if (p === 'agencies') { if (m !== 'POST') return page(A, q); const pl = D.plans.find((y) => String(y.id) === String(body.planId)) || D.plans[0]; A.unshift({ ...body, id: Math.max(0, ...A.map((a) => a.id)) + 1, plan: pl.name, planId: pl.id, status: 'TRIAL', mrr: 0, createdAt: at(0), usage: {} }); return {}; }
    if ((x = p.match(/^agencies\/(\d+)(?:\/([a-z-]+))?$/))) {
      const a = A.find((y) => y.id === +x[1]), act = x[2]; if (!a) return null;
      if (!act) return a;
      if (act === 'suspend' || act === 'activate') { a.status = act === 'suspend' ? 'SUSPENDED' : 'ACTIVE'; return {}; }
      if (act === 'plan-override') { const pl = D.plans.find((y) => String(y.id) === String(body.planId)); if (pl) { a.plan = pl.name; a.planId = pl.id; a.mrr = body.price || pl.prices.INR; } return {}; }
      if (act === 'impersonate') return { token: 'demo', user: { id: 1, name: a.name + ' admin', email: a.adminEmail, role: 'AGENCY_ADMIN' }, agency: { id: a.id, name: a.name, status: a.status }, flags: {} };
      if (act === 'usage') { const u = a.usage || {}; return { activeClients: u.clients, staffUsers: u.users, socialAccounts: u.accounts, postsThisMonth: { used: 40 + a.id * 9, limit: 200 }, storageGb: { used: a.id * 2, limit: 50 } }; }
      if (act === 'invoices') return page(D.invoices.filter((i) => i.agencyId === a.id), q);
      if (act === 'users') return page(rows(4, (i) => ({ name: pick(['Priya Kulkarni', 'Rohan Patil', 'Sneha Joshi', 'Amit Deshmukh'], i), email: `user${i + 1}@${a.subdomain}.demo`, role: i ? 'EXECUTIVE' : 'AGENCY_ADMIN', status: 'ACTIVE', lastLoginAt: at(-i) })), q);
      if (act === 'audit') return page(D.audit.filter((r) => r.agency === a.name), q);
    }
    if (p === 'plans') { if (m === 'POST') { D.plans.push({ ...body, id: Math.max(0, ...D.plans.map((y) => y.id)) + 1 }); return {}; } return D.plans; }
    if ((x = p.match(/^plans\/(\d+)$/))) { if (m === 'DELETE') { D.plans = D.plans.filter((y) => y.id !== +x[1]); return {}; } Object.assign(D.plans.find((y) => y.id === +x[1]) || {}, body); return {}; }
    if (p === 'quota') return { platforms: D.quota };
    if (p === 'quota/threshold') { const y = D.quota.find((z) => z.key === body.platform); if (y) Object.assign(y, { warnPercent: body.percent, criticalPercent: body.criticalPercent, alertEmail: body.alertEmail, autoPause: body.autoPause }); return {}; }
    if (p === 'quota/agency') { const k = body.platform + ':' + body.agencyId, o = ((D.qset ||= {})[k] ||= {}); if ('dailyCap' in body) o.cap = body.dailyCap; if ('paused' in body) o.paused = body.paused; return {}; }
    if (p === 'quota/notify') return {};
    if (p === 'quota/consumers') { const y = D.quota.find((z) => z.key === q.get('platform')) || D.quota[0]; return page(A.slice(0, 6).map((a, i) => { const share = [34, 22, 17, 12, 9, 6][i % 6]; return { id: a.id, name: a.name, subdomain: a.subdomain, plan: a.plan, calls: Math.round((y.callsToday * share) / 100), sharePercent: share, cap: null, paused: false, ...(D.qset || {})[y.key + ':' + a.id] }; }), q); }
    if (p === 'revenue') { const mrr = A.reduce((t, a) => t + a.mrr, 0), amt = (i) => Math.round(mrr * (0.45 + i * 0.05)), label = (i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); return d.toLocaleDateString('en-IN', { month: 'short' }); };
      const monthly = rows(12, (i) => ({ month: label(i), amount: amt(i) })), movement = rows(12, (i) => { const churn = Math.round(mrr * 0.02), contraction = Math.round(mrr * 0.01), expansion = Math.round(mrr * 0.02); return { month: label(i), new: amt(i) - amt(i - 1) + churn + contraction - expansion, expansion, contraction, churn }; });
      return { currency: 'INR', mrr, arr: mrr * 12, monthly, movement, byPlan: D.plans.map((pl) => ({ plan: pl.name, amount: A.filter((a) => a.planId === pl.id).reduce((t, a) => t + a.mrr, 0) })) }; }
    if (p === 'revenue/invoices' && m === 'POST') { const a = A.find((y) => String(y.id) === String(body.agencyId)); D.invoices.unshift({ ...body, number: 'KN-2026-' + (101 + D.invoices.length + 18), agencyId: a.id, name: a.name, subdomain: a.subdomain, plan: a.plan, status: 'UNPAID', issuedAt: new Date().toISOString() }); return {}; }
    if ((x = p.match(/^revenue\/invoices\/([^/]+)\/(payment|remind|void|refund)$/))) { const v = D.invoices.find((y) => y.number === decodeURIComponent(x[1])); if (v && x[2] !== 'remind') Object.assign(v, body, { status: { payment: 'PAID', void: 'VOID', refund: 'REFUNDED' }[x[2]] }); return {}; }
    if (p === 'revenue/invoices') return page(D.invoices, q);
    if (p === 'revenue/invoices/export') return csv(D.invoices);
    if ((x = p.match(/^audit\/([^/]+)\/review$/))) { const r = D.audit.find((y) => y.id === decodeURIComponent(x[1])); r && Object.assign(r, { flagged: body.flagged, note: body.note }); return {}; }
    if (p === 'audit') return page(D.audit, q);
    if (p === 'audit/export') return csv(D.audit);
    if (p === 'settings') return { sections: D.settings };
    if (p === 'settings/history') return { items: D.setlog || [] };
    if (p.match(/^settings\/(.+)\/test$/)) return { ok: true, message: 'Demo mode: no real connection was tested.' };
    if ((x = p.match(/^settings\/([^/]+)$/))) { const s = D.settings.find((y) => y.key === x[1]), changed = []; s && s.fields.forEach((f) => { if (!(f.name in body)) return; const v = body[f.name]; if (f.type === 'password') { if (v) { f.isSet = true; changed.push(f.label); } } else if (f.value !== v) { f.value = v; changed.push(f.label); } }); if (changed.length) (D.setlog ||= []).unshift({ key: x[1], fields: 'Changed: ' + changed.join(', '), user: 'Super admin', at: new Date().toISOString() }); return {}; }
  }

  async function portal(p, q, m, body, url) {
    let x;
    if (p === 'overview') { const open = D.payments.filter((r) => r.status !== 'PAID').reduce((t, r) => t + r.amount - r.paidAmount, 0), up = D.approvals.filter((r) => new Date(r.scheduledAt) > Date.now()), c = D.campaigns[0];
      return { client: { name: 'Sharma Garments' }, accounts: [['Sharma Garments Page', 'FACEBOOK', 'CONNECTED'], ['Sharma Garments', 'INSTAGRAM', 'EXPIRING'], ['Sharma Garments Company', 'LINKEDIN', 'CONNECTED']].map(([name, platform, status]) => ({ name, platform, status })), scheduled: { count: up.length, next: up.slice(0, 4) }, pendingApprovals: D.approvals.filter((r) => r.status === 'PENDING').length, latestCampaign: { ...c, leads: c.results }, outstanding: open ? [{ currency: 'INR', amount: open }] : [] }; }
    if (p === 'calendar') { const all = await (await next(url)).json(); return (Array.isArray(all) ? all : all.content || []).filter((r) => r.clientId === 1); }
    if (p === 'campaigns') return page(D.campaigns, q);
    if (p === 'leads') return page(D.leads, q);
    if (p === 'payments') return page(D.payments, q);
    if ((x = p.match(/^payments\/(\d+)\/pdf$/))) { const r = D.payments.find((y) => y.id === +x[1]); return file(`Demo invoice ${r.number} : INR ${r.amount}`, 'application/pdf'); }
    if (p === 'creatives') return page(D.creatives.filter((r) => r.approvalStatus !== 'DRAFT'), q);
    if ((x = p.match(/^creatives\/(\d+)\/decision$/))) { const r = D.creatives.find((y) => y.id === +x[1]); r.approvalStatus = body.decision === 'APPROVE' ? 'APPROVED' : 'CHANGES'; (r.history ||= []).push({ status: r.approvalStatus, at: at(0), by: 'Client', note: body.comment }); return {}; }
    if (p === 'approvals') { const s = q.get('status'), l = D.approvals.filter((r) => (s === 'HISTORY' ? r.status !== 'PENDING' : s ? r.status === s : true)), n = new URLSearchParams(q); n.delete('status'); return page(l, n); }
    if (p === 'approvals/approve-month') { D.approvals.forEach((r) => { if (r.status === 'PENDING') { r.status = 'APPROVED'; r.decidedAt = at(0); } }); return {}; }
    if ((x = p.match(/^approvals\/(\d+)(\/decision)?$/))) { const r = D.approvals.find((y) => y.id === +x[1]); if (x[2]) { r.status = body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'; r.decidedAt = at(0); (r.history ||= []).push({ status: r.status, at: at(0), by: 'Client', note: body.comment }); if (body.comment) r.comments.push({ user: 'Client', text: body.comment }); return {}; } return r; }
  }

  window.fetch = async (input, opt = {}) => {
    const url = new URL(input, location.href), hit = url.pathname.match(/\/api\/(admin|portal)\/(.+)$/);
    if (!hit) return next(input, opt);
    let body = {}; try { body = JSON.parse(opt.body) || {}; } catch (e) {}
    const method = opt.method || 'GET';
    const r = hit[1] === 'admin' ? admin(hit[2], url.searchParams, method, body) : await portal(hit[2], url.searchParams, method, body, url);
    if (r === undefined) return next(input, opt);
    if (r instanceof Response) return r;
    if (method !== 'GET') save();
    return new Response(JSON.stringify(r), { status: r === null ? 404 : 200, headers: { 'Content-Type': 'application/json' } });
  };
})();