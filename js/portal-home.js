/* Client home. GET /api/portal/overview, /approvals?status=PENDING, /campaigns, /payments */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/portal';
  const PAY = { SENT: ['Due', 'warn'], OVERDUE: ['Overdue', 'err'], PARTIAL: ['Part paid', 'info'] };
  const AC = { CONNECTED: ['Connected', 'ok'], EXPIRING: ['Expiring', 'warn'], NEEDS_RECONNECT: ['Needs attention', 'err'] };
  const num = (n) => new Intl.NumberFormat('en-IN').format(n || 0), leads = (c) => Number(c.leads ?? c.results ?? 0);
  const row = (title, sub, end = '') => `<div class="pp-row"><div><b>${esc(title)}</b><small class="muted">${esc(sub)}</small></div>${end}</div>`;
  const fill = (id, res, list, draw, none) => { $(id).innerHTML = res.status === 'rejected' ? '<p class="muted">Could not load this. Please refresh the page.</p>' : list.map(draw).join('') || `<p class="muted">${none}</p>`; };

  async function load() {
    const list = (p, q) => KunashApi.getPage(API + p, { page: 1, size: 100, ...q });
    const [o, ap, ca, pa] = await Promise.allSettled([KunashApi.get(API + '/overview'), list('/approvals', { status: 'PENDING' }), list('/campaigns'), list('/payments')]);
    const ov = o.value || {}, pend = ap.value?.content || [], camps = ca.value?.content || [], due = (pa.value?.content || []).filter((i) => PAY[i.status]);
    const got = camps.reduce((t, c) => t + leads(c), 0), clicks = camps.reduce((t, c) => t + (c.clicks || 0), 0), spend = camps.reduce((t, c) => t + (c.spend || 0), 0);
    const waiting = ap.value?.totalElements ?? pend.length;
    $('hello').textContent = `Hello, ${ov.client?.name || 'there'}`;
    $('sub').textContent = waiting ? `${waiting} post${waiting > 1 ? 's need' : ' needs'} your approval. ${ov.scheduled?.count || 0} are scheduled.` : 'You are all caught up.';
    PanelUI.kpis([['Leads', num(got), 'target'], ['Ad spend', PanelUI.money(camps, (c) => c.spend), 'wallet'], ['Cost per lead', got ? KUI.money(spend / got, camps[0]?.currency || 'INR') : '-', 'chart'], ['Clicks', num(clicks), 'trend']]);

    const box = $('approve'); box.className = 'pp-grid'; box.innerHTML = pend.length ? '' : `<p class="muted">${ap.status === 'rejected' ? 'Could not load approvals.' : 'Nothing is waiting for you.'}</p>`;
    pend.slice(0, 3).forEach((r) => { const a = document.createElement('article'); a.className = 'pp-item'; const m = PanelUI.media(r); m.onclick = () => PanelUI.review(r.id, load);
      a.appendChild(m); a.insertAdjacentHTML('beforeend', `<div class="pp-body"><b>${esc(r.title || r.caption)}</b><small class="muted">${esc(PanelUI.channels(r))}, ${esc(KUI.dateTime(r.scheduledAt, r.timeZone))}</small><div class="pp-btns"><button type="button" class="btn sm primary">Review</button></div></div>`);
      a.querySelector('button').onclick = m.onclick; box.appendChild(a); });

    const top = camps.filter(leads).slice(0, 5);
    $('perf').innerHTML = top.length ? KChart.bars(top.map((c) => ({ label: c.name, value: leads(c) })), { format: num }) : '<p class="muted">Leads will appear once campaigns start.</p>';
    fill('camp', ca, camps.slice(0, 5), (c) => row(c.name, `${KUI.money(c.spend || 0, c.currency || 'INR')} spent, ${num(leads(c))} leads`, KUI.chip(c.status || '-', c.status === 'ACTIVE' ? 'ok' : 'draft')), 'No campaigns yet.');
    fill('up', o, (ov.scheduled?.next || []).slice(0, 4), (p) => row(p.title || p.caption || 'Post', `${KUI.dateTime(p.scheduledAt, p.timeZone)} ${PanelUI.channels(p)}`), 'Nothing scheduled yet.');
    fill('bills', pa, due.slice(0, 4), (v) => row(v.number, KUI.money(v.amount - (v.paidAmount || 0), v.currency || 'INR'), KUI.chip(...PAY[v.status])), 'All invoices are paid.');
    fill('accounts', o, ov.accounts || [], (a) => row(a.name, a.platform, KUI.chip(...(AC[a.status] || [a.status, 'draft']))), 'No accounts connected yet.');
  }
  $('ask').onclick = () => PUI.ask('Other', '');
  $('kpis').innerHTML = PanelUI.skeleton(4);
  load();
})();