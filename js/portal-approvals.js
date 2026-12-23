/* GET /api/portal/approvals?status=PENDING|HISTORY | GET /{id} | POST /{id}/decision | POST /approve-month */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN'), API = '/api/portal/approvals';
  let tab = 'PENDING', page = 1, size = 12, q = '', seq = 0;
  const state = (title, text) => `<div class="k-state"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;

  async function load() {
    PanelUI.summary(API, (l) => { const n = (s) => l.filter((r) => r.status === s).length; return [['Total posts', l.length, 'calendar'], ['Waiting for you', n('PENDING'), 'clipboard'], ['Approved', n('APPROVED'), 'approve'], ['Changes requested', n('REJECTED'), 'pen']]; });
    $('tabs').innerHTML = [['PENDING', 'Pending'], ['HISTORY', 'History']].map(([k, n]) => `<button type="button" data-t="${k}" aria-selected="${k === tab}">${n}</button>`).join('');
    const g = $('grid'), mine = ++seq;
    try {
      const r0 = await KunashApi.getPage(API, { page, size, status: tab, q }), l = r0.content || [];
      if (mine !== seq) return;
      if (!l.length && page > 1) { page--; return load(); }
      KPager.render($('pg'), r0, (p) => { page = p.size !== size ? 1 : p.page; size = p.size; load(); }, { key: 'papprovals' });
      $('all').classList.toggle('hidden', !(admin && tab === 'PENDING' && l.length));
      g.innerHTML = l.length ? '' : tab === 'PENDING' ? state('Nothing waiting for you', 'You are all caught up.') : state('No history yet', 'Past decisions will be listed here.');
      l.forEach((r) => {
        const a = document.createElement('article'); a.className = 'pp-item'; const m = PanelUI.media(r); m.onclick = () => PanelUI.review(r.id, load); a.appendChild(m);
        a.insertAdjacentHTML('beforeend', `<div class="pp-body"><div class="row between wrap">${PanelUI.chip(r.status)}<small class="muted">${esc(PanelUI.channels(r))}</small></div><b>${esc(r.caption || r.title || 'Untitled')}</b><small class="muted">Scheduled ${esc(KUI.dateTime(r.scheduledAt, r.timeZone))}</small><div class="pp-btns"><button type="button" class="btn sm" data-a="VIEW">Preview</button>${admin && r.status === 'PENDING' ? '<button type="button" class="btn sm" data-a="CHANGES">Request changes</button><button type="button" class="btn sm primary" data-a="APPROVE">Approve</button>' : ''}</div></div>`);
        a.querySelectorAll('[data-a]').forEach((x) => (x.onclick = () => (x.dataset.a === 'VIEW' ? PanelUI.review(r.id, load) : PanelUI.decide(`${API}/${r.id}/decision`, x.dataset.a, load))));
        g.appendChild(a);
      });
    } catch (e) { g.innerHTML = state('We could not load approvals', e.message); }
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; page = 1; load(); } };
  $('q').oninput = KUI.debounce(() => { q = $('q').value.trim(); page = 1; load(); }, 400);
  $('all').onclick = async () => { if (!(await KModal.confirm({ title: 'Approve the whole month?', message: 'Everything waiting for you will be approved in one go.', confirmLabel: 'Approve all' }))) return; try { await KunashApi.post(API + '/approve-month'); KModal.toast({ type: 'success', message: 'All approved. Thank you!' }); KModal.confetti(); load(); } catch (e) { KunashApi.showError(e); } };
  $('kpis').innerHTML = PanelUI.skeleton(4);
  load();
})();