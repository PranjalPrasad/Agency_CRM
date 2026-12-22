/* Client home. GET /api/portal/overview, /approvals?status=PENDING, /approvals/{id}, /campaigns, /payments
   POST /api/portal/approvals/{id}/decision {decision,comment} | POST /api/portal/requests {type,subject,message} */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN'), API = '/api/portal';
  const AC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs attention', 'err'] };
  const PAY = { SENT: ['Due', 'warn'], OVERDUE: ['Overdue', 'err'], PARTIAL: ['Part paid', 'info'] };
  const num = (n) => new Intl.NumberFormat('en-IN').format(n ?? 0), empty = (t) => `<p class="muted">${t}</p>`;
  const nice = (s) => { const t = String(s || '').replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const when = (p) => (p.scheduledAt ? KUI.dateTime(p.scheduledAt, p.timeZone) : 'Not scheduled');
  const names = (p) => (p.channels || []).map((c) => nice(c.platform)).join(', ') || nice(p.platform) || '-';
  const leads = (c) => c.leads ?? (/lead/i.test(c.resultLabel || '') ? c.results : 0) ?? 0;
  const balance = (i) => i.amount - (i.paidAmount || 0);
  const btn = (a, i, l, icon) => `<button type="button" data-a="${a}" data-i="${i}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;
  const line = (title, sub, extra) => `<div class="ph-row"><div><b>${esc(title)}</b><small class="muted">${esc(sub)}</small></div><div class="ph-end">${extra}</div></div>`;
  let D = { approvals: [], campaigns: [], due: [], posts: [], accounts: [] };

  const info = (title, subtitle, rows, footer) => {
    const b = document.createElement('div');
    b.innerHTML = `<div class="kv ph-kv">${rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v ?? '-')}</b></div>`).join('')}</div>`;
    KModal.open({ title, subtitle, icon: 'info', body: b, footer: footer || [{ label: 'Close' }] });
  };

  function ask(preset = {}) {
    KModal.form({ title: 'Message your team', subtitle: 'Ask a question or request work', icon: 'pen', submitLabel: 'Send message', successMessage: 'Message sent to your team', fields: [
      { name: 'type', label: 'Type', type: 'select', required: true, value: preset.type, options: ['New content', 'Campaign', 'Report', 'Billing', 'Account connection', 'Other'] },
      { name: 'subject', label: 'Subject', required: true, value: preset.subject },
      { name: 'message', label: 'Message', type: 'textarea', required: true }],
      onSubmit: async (v) => { await KunashApi.post(API + '/requests', v); } });
  }

  const decide = async (id, decision, comment) => { await KunashApi.post(`${API}/approvals/${id}/decision`, { decision, comment }); load(); };
  function changes(r, parent) {
    KModal.form({ title: 'Request changes', subtitle: r.title || 'Tell the team what to adjust', icon: 'pen', submitLabel: 'Send', fields: [{ name: 'comment', label: 'What should change?', type: 'textarea', required: true }],
      onSubmit: async (v) => { await decide(r.id, 'CHANGES', v.comment); parent && parent.close(true); KModal.toast({ type: 'success', message: 'Your note was sent' }); } });
  }
  async function review(r) {
    let d; try { d = await KunashApi.get(`${API}/approvals/${r.id}`); } catch (e) { return KunashApi.showError(e); }
    const b = document.createElement('div');
    b.innerHTML = `<img class="ph-media hidden" alt="Post creative"><p class="ph-cap">${esc(d.caption || d.title || 'No caption')}</p><p class="muted">${esc(names(d))}, ${esc(when(d))}</p>`;
    const path = d.media?.[0]?.path || d.mediaPath;
    if (path) KunashApi.blobUrl(path).then((u) => { const i = b.querySelector('img'); i.src = u; i.classList.remove('hidden'); }).catch(() => {});
    const h = KModal.open({ title: 'Review content', subtitle: d.title || '', icon: 'approve', body: b, footer: admin ? [{ label: 'Close' }, { label: 'Request changes', onClick: () => changes(d, h) },
      { label: 'Approve', kind: 'primary', onClick: async () => { try { await decide(d.id, 'APPROVE'); h.close(true); KModal.toast({ type: 'success', message: 'Approved. Thank you!' }); } catch (e) { KunashApi.showError(e); } } }] : [{ label: 'Close' }] });
  }

  const actions = {
    review: (i) => review(D.approvals[i]),
    change: (i) => changes(D.approvals[i]),
    post: (i) => { const p = D.posts[i]; info('Scheduled post', when(p), [['Caption', p.caption], ['Channels', names(p)], ['Status', nice(p.status) || 'Scheduled']]); },
    campaign: (i) => { const c = D.campaigns[i]; info(c.name, nice(c.objective), [['Status', nice(c.status)], ['Spend', KUI.money(c.spend, c.currency)], ['Clicks', num(c.clicks)], ['Leads', num(leads(c))], ['Cost per lead', leads(c) ? KUI.money(c.spend / leads(c), c.currency) : '-'], ['Start', day(c.startDate)], ['End', day(c.endDate)]]); },
    invoice: (i) => { const v = D.due[i]; info(v.number, 'Invoice', [['Amount', KUI.money(v.amount, v.currency)], ['Paid', KUI.money(v.paidAmount || 0, v.currency)], ['Balance', KUI.money(balance(v), v.currency)], ['Due date', day(v.dueDate)], ['Status', PAY[v.status][0]]],
      [{ label: 'Close' }, { label: 'Ask about this invoice', onClick: (m) => { m.close(true); ask({ type: 'Billing', subject: 'Question about ' + v.number }); } }, { label: 'Download PDF', kind: 'primary', onClick: async () => { try { await KunashApi.download(`${API}/payments/${v.id}/pdf`, {}, v.number + '.pdf'); } catch (e) { KunashApi.showError(e); } } }]); },
    account: (i) => { const a = D.accounts[i]; info(a.name, nice(a.platform), [['Status', (AC[a.status] || [a.status])[0]]], [{ label: 'Close' }, { label: 'Ask for help', kind: 'primary', onClick: (m) => { m.close(true); ask({ type: 'Account connection', subject: `Help with ${a.name}` }); } }]); }
  };

  const PG = {};
  function paged(id, list, row, fallback) { const n = Math.max(1, Math.ceil(list.length / 4)), p = PG[id] = Math.min(PG[id] || 0, n - 1);
    $(id).innerHTML = list.slice(p * 4, p * 4 + 4).map((x, i) => row(x, p * 4 + i)).join('') || fallback;
    if (n > 1) { const w = PUI.acts([['back', 'Previous', () => { PG[id] = Math.max(0, p - 1); paged(id, list, row, fallback); }], ['arrow', 'Next', () => { PG[id] = p + 1; paged(id, list, row, fallback); }]]); w.children[0].textContent = '‹'; w.children[1].textContent = '›'; w.insertAdjacentHTML('afterbegin', `<small class="muted">${p + 1} / ${n}</small>`); $(id).appendChild(w); } }

  async function load() {
    const list = (path, q) => KunashApi.getPage(API + path, { page: 1, size: 100, ...q });
    const [o, ap, ca, pa] = await Promise.allSettled([KunashApi.get(API + '/overview'), list('/approvals', { status: 'PENDING' }), list('/campaigns'), list('/payments')]);
    const ov = o.value || {};
    D = { approvals: ap.value?.content || [], campaigns: ca.value?.content || [], due: (pa.value?.content || []).filter((i) => PAY[i.status]), posts: ov.scheduled?.next || [], accounts: ov.accounts || [] };
    const failed = (r, msg) => (r.status === 'rejected' ? `<p class="muted">We could not load this. ${esc(r.reason?.message || '')} <button type="button" class="btn sm" data-a="retry">Retry</button></p>` : empty(msg));
    const waiting = ap.value?.totalElements ?? D.approvals.length, cur = D.campaigns[0]?.currency || 'INR', same = D.campaigns.filter((c) => (c.currency || 'INR') === cur);
    const spend = same.reduce((t, c) => t + (c.spend || 0), 0), got = same.reduce((t, c) => t + leads(c), 0), clicks = same.reduce((t, c) => t + (c.clicks || 0), 0);
    $('hello').textContent = `Hello, ${ov.client?.name || 'there'}`;
    $('sub').textContent = waiting ? `${waiting} item${waiting > 1 ? 's are' : ' is'} waiting for your approval.` : 'You are all caught up.';
    const kc = (label, value, icon, href) => `<a class="card kcard" href="${href}" style="display:flex"><span class="k-tile">${KIcon(icon, 18)}</span><div><small>${label}</small><b>${esc(value)}</b></div></a>`;
    const show = (r, v) => (r.status === 'rejected' ? '-' : v);
    $('kpis').innerHTML = kc('Waiting for you', show(ap, waiting), 'approve', 'portal-approvals.html') + kc('Scheduled posts', show(o, ov.scheduled?.count ?? 0), 'calendar', 'portal-calendar.html')
      + kc('Leads from campaigns', show(ca, num(got)), 'users', 'portal-leads.html') + kc('Ad spend', show(ca, KUI.money(spend, cur)), 'trend', 'portal-campaigns.html')
      + kc('Cost per lead', show(ca, got ? KUI.money(spend / got, cur) : '-'), 'chart', 'portal-campaigns.html') + kc('Balance due', show(pa, PanelUI.money(D.due, balance)), 'wallet', 'portal-payments.html');
    paged('approve', D.approvals, (r, i) => line(r.title || r.caption || 'Content', `${names(r)}, ${when(r)}`, `<div class="ib">${btn('review', i, admin ? 'Review and approve' : 'View', 'eye')}${admin ? btn('change', i, 'Request changes', 'edit') : ''}</div>`), failed(ap, 'Nothing is waiting for you.'));
    paged('up', D.posts, (p, i) => line(p.caption || 'Post', when(p), `<div class="ib">${btn('post', i, 'View post', 'eye')}</div>`), failed(o, 'Nothing scheduled yet.'));
    paged('camp', D.campaigns, (c, i) => line(c.name, `${KUI.money(c.spend, c.currency)} spent, ${num(leads(c))} leads`, `${KUI.chip(nice(c.status), c.status === 'ACTIVE' ? 'ok' : 'draft')}<div class="ib">${btn('campaign', i, 'View results', 'eye')}</div>`), failed(ca, 'No campaign results yet.'));
    $('perf').innerHTML = got ? `<p class="muted">${num(clicks)} clicks brought ${num(got)} leads.</p>` + KChart.bars(same.filter((c) => leads(c)).slice(0, 5).map((c) => ({ label: c.name, value: leads(c) })), { format: num }) : failed(ca, 'Leads will appear once campaigns start.');
    paged('bills', D.due, (v, i) => line(v.number, `${KUI.money(balance(v), v.currency)} due ${day(v.dueDate)}`, `${KUI.chip(...PAY[v.status])}<div class="ib">${btn('invoice', i, 'View invoice', 'eye')}</div>`), failed(pa, 'All invoices are paid.'));
    paged('accounts', D.accounts, (a, i) => line(a.name, nice(a.platform), `${KUI.chip(...(AC[a.status] || [nice(a.status), 'draft']))}<div class="ib">${btn('account', i, 'View account', 'eye')}</div>`), failed(o, 'No accounts connected yet.'));
  }

  $('page').onclick = (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'retry') return load(); actions[b.dataset.a](Number(b.dataset.i)); };
  $('ask').onclick = () => ask();
  $('kpis').innerHTML = PanelUI.skeleton(6);
  load();
})();