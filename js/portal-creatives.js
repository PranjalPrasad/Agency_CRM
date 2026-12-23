/* GET /api/portal/creatives | POST /api/portal/creatives/{id}/decision { decision:'APPROVE'|'CHANGES', comment } */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN');
  const TABS = [['ALL', 'All'], ['PENDING', 'Waiting for you'], ['APPROVED', 'Approved'], ['CHANGES', 'Changes requested']];
  let tab = 'ALL';
  const state = (title, text) => `<div class="k-state"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;

  function preview(c) {
    const b = document.createElement('div'); b.appendChild(PanelUI.media(c)); b.insertAdjacentHTML('beforeend', PUI.history(c.history));
    KModal.open({ title: c.title, icon: 'palette', size: 'lg', body: b, footer: [{ label: 'Close' }] });
  }
  let page = 1, size = 12, counts = {}, l = [];
  function draw() {
    $('tabs').innerHTML = TABS.map(([k, n]) => `<button type="button" data-t="${k}" aria-selected="${k === tab}">${n} (${counts[k] ?? 0})</button>`).join('');
    const g = $('grid'); g.innerHTML = l.length ? '' : state('No creatives here', 'Designs from your team will appear here.');
    l.forEach((c) => {
      const a = document.createElement('article'); a.className = 'pp-item'; const m = PanelUI.media(c); m.onclick = () => preview(c); a.appendChild(m);
      a.insertAdjacentHTML('beforeend', `<div class="pp-body"><b>${esc(c.title)}</b><div class="row between wrap">${PanelUI.chip(c.approvalStatus)}<small class="muted">${c.dueDate ? 'Due ' + esc(new Date(c.dueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })) : ''}</small></div><div class="pp-btns"><button type="button" class="btn sm" data-a="VIEW">View</button>${admin && c.approvalStatus === 'PENDING' ? '<button type="button" class="btn sm" data-a="CHANGES">Request changes</button><button type="button" class="btn sm primary" data-a="APPROVE">Approve</button>' : ''}</div></div>`);
      a.querySelectorAll('[data-a]').forEach((x) => (x.onclick = () => (x.dataset.a === 'VIEW' ? preview(c) : PanelUI.decide(`/api/portal/creatives/${c.id}/decision`, x.dataset.a, load))));
      g.appendChild(a);
    });
  }
  let seq = 0;
  async function load() {
    const mine = ++seq, get = (p) => KunashApi.getPage('/api/portal/creatives', p), status = (k) => (k === 'ALL' ? '' : k);
    try {
      const [r, ...c] = await Promise.all([get({ page, size, q: $('q').value.trim(), approvalStatus: status(tab) }), ...TABS.map(([k]) => get({ page: 1, size: 1, approvalStatus: status(k) }))]);
      if (mine !== seq) return;
      TABS.forEach(([k], i) => (counts[k] = c[i].totalElements));
      l = r.content || [];
      if (!l.length && page > 1) { page--; return load(); }
      PanelUI.kpis([['Total creatives', counts.ALL, 'palette'], ['Waiting for you', counts.PENDING, 'clipboard'], ['Approved', counts.APPROVED, 'approve'], ['Changes requested', counts.CHANGES, 'pen']]);
      draw();
      KPager.render($('pg'), r, (p) => { page = p.size !== size ? 1 : p.page; size = p.size; load(); }, { key: 'pcreatives' });
    } catch (e) { $('grid').innerHTML = state('We could not load creatives', e.message); }
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; page = 1; load(); } };
  $('q').oninput = KUI.debounce(() => { page = 1; load(); }, 400);
  $('kpis').innerHTML = PanelUI.skeleton(4);
  load();
})();