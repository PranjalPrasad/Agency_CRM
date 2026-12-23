/* GET /api/portal/creatives | POST /api/portal/creatives/{id}/decision { decision:'APPROVE'|'CHANGES', comment } */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN');
  const TABS = [['ALL', 'All'], ['PENDING', 'Waiting for you'], ['APPROVED', 'Approved'], ['CHANGES', 'Changes requested']];
  let tab = 'ALL', all = [];
  const state = (title, text) => `<div class="k-state"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;

  function preview(c) {
    const b = document.createElement('div'); b.appendChild(PanelUI.media(c)); b.insertAdjacentHTML('beforeend', PUI.history(c.history));
    KModal.open({ title: c.title, icon: 'palette', size: 'lg', body: b, footer: [{ label: 'Close' }] });
  }
  function draw() {
    const q = $('q').value.trim().toLowerCase(), l = all.filter((c) => (tab === 'ALL' || c.approvalStatus === tab) && (c.title || '').toLowerCase().includes(q));
    $('tabs').innerHTML = TABS.map(([k, n]) => `<button type="button" data-t="${k}" aria-selected="${k === tab}">${n} (${k === 'ALL' ? all.length : all.filter((c) => c.approvalStatus === k).length})</button>`).join('');
    const g = $('grid'); g.innerHTML = l.length ? '' : state('No creatives here', 'Designs from your team will appear here.');
    l.forEach((c) => {
      const a = document.createElement('article'); a.className = 'pp-item'; const m = PanelUI.media(c); m.onclick = () => preview(c); a.appendChild(m);
      a.insertAdjacentHTML('beforeend', `<div class="pp-body"><b>${esc(c.title)}</b><div class="row between wrap">${PanelUI.chip(c.approvalStatus)}<small class="muted">${c.dueDate ? 'Due ' + esc(new Date(c.dueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })) : ''}</small></div><div class="pp-btns"><button type="button" class="btn sm" data-a="VIEW">View</button>${admin && c.approvalStatus === 'PENDING' ? '<button type="button" class="btn sm" data-a="CHANGES">Request changes</button><button type="button" class="btn sm primary" data-a="APPROVE">Approve</button>' : ''}</div></div>`);
      a.querySelectorAll('[data-a]').forEach((x) => (x.onclick = () => (x.dataset.a === 'VIEW' ? preview(c) : PanelUI.decide(`/api/portal/creatives/${c.id}/decision`, x.dataset.a, load))));
      g.appendChild(a);
    });
  }
  async function load() {
    try {
      const r = await KunashApi.getPage('/api/portal/creatives', { page: 1, size: 100 });
      all = (r.content || []).filter((c) => c.approvalStatus !== 'DRAFT'); /* client ko draft nahi dikhana */
      const n = (s) => all.filter((c) => c.approvalStatus === s).length;
      PanelUI.kpis([['Total creatives', all.length, 'palette'], ['Waiting for you', n('PENDING'), 'clipboard'], ['Approved', n('APPROVED'), 'approve'], ['Changes requested', n('CHANGES'), 'pen']]);
      draw();
    } catch (e) { $('grid').innerHTML = state('We could not load creatives', e.message); }
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; draw(); } };
  $('q').oninput = draw;
  $('kpis').innerHTML = PanelUI.skeleton(4);
  load();
})();