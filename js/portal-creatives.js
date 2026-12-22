/* GET /api/portal/creatives (paged) | POST /api/portal/creatives/{id}/decision { decision:'APPROVE'|'CHANGES', comment }  (CLIENT_ADMIN only) */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN'), AS = { DRAFT: 'draft', PENDING: 'in_approval', APPROVED: 'approved', CHANGES: 'failed' }, AL = { DRAFT: 'Draft', PENDING: 'Waiting for you', APPROVED: 'Approved', CHANGES: 'Changes asked' }; let page = 1;
  const decide = async (c, decision) => {
    if (decision === 'APPROVE') { try { await KunashApi.post(`/api/portal/creatives/${c.id}/decision`, { decision }); KModal.toast({ type: 'success', message: 'Approved. Thank you!' }); KModal.confetti(); load(); } catch (e) { KunashApi.showError(e); } return; }
    KModal.form({ title: 'Request changes', subtitle: c.title, icon: 'pen', submitLabel: 'Send', successMessage: 'Your note was sent', fields: [{ name: 'comment', label: 'What should change?', type: 'textarea', required: true }], onSubmit: async (v) => { await KunashApi.post(`/api/portal/creatives/${c.id}/decision`, { decision, comment: v.comment }); load(); } }); };
  function preview(c) { const b = document.createElement('div'); b.innerHTML = '<div class="thumb skel" style="min-height:360px;border-radius:18px"></div>'; const big = b.firstChild; KunashApi.blobUrl(c.path).then((u) => { big.classList.remove('skel'); big.innerHTML = `<img src="${u}" alt="${esc(c.title)}" style="object-fit:contain">`; }).catch(() => { big.classList.remove('skel'); big.innerHTML = KIcon('image', 40); }); KModal.open({ title: c.title, icon: 'palette', size: 'lg', body: b, footer: [{ label: 'Close' }] }); b.insertAdjacentHTML('beforeend', PUI.history(c.history)); }
  async function load() {
    PanelUI.summary('/api/portal/creatives', (l) => { const n = (s) => l.filter((r) => r.approvalStatus === s).length; return [['Total creatives', l.length, 'palette'], ['Waiting for you', n('PENDING'), 'clipboard'], ['Approved', n('APPROVED'), 'approve'], ['Changes asked', n('CHANGES'), 'pen']]; });
    const g = $('grid'); g.innerHTML = Array.from({ length: 8 }, () => '<div class="skel ratio43" style="border-radius:18px"></div>').join('');
    try { const r = await KunashApi.getPage('/api/portal/creatives', { page, size: 8 }), l = r.content || []; g.innerHTML = '';
      if (!l.length) { g.innerHTML = '<div class="k-state" style="grid-column:1/-1"><h3>No creatives yet</h3><p>New designs from your team will appear here for review.</p></div>'; $('pg').innerHTML = ''; return; }
      l.forEach((c) => { const a = document.createElement('article'); a.className = 'gcard'; const t = KMedia.thumb(c.thumbPath || c.path, { cls: 'ratio43' }); t.style.cursor = 'pointer'; t.onclick = () => preview(c); a.appendChild(t);
        const b = document.createElement('div'); b.className = 'body'; b.innerHTML = `<b>${esc(c.title)}</b><div class="row between">${KUI.chip(AL[c.approvalStatus] || 'Draft', AS[c.approvalStatus] || 'draft')}<small class="caption">${c.dueDate ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(c.dueDate)) : ''}</small></div>${admin && c.approvalStatus === 'PENDING' ? '<div class="row"><button class="btn sm primary grow" data-a="APPROVE">Approve</button><button class="btn sm grow" data-a="CHANGES">Request changes</button></div>' : ''}`; a.appendChild(b); b.appendChild(PUI.acts([['eye', 'View and history', () => preview(c)]]));
        b.onclick = (e) => { const x = e.target.closest('[data-a]'); if (x) decide(c, x.dataset.a); }; g.appendChild(a); });
      KPager.render($('pg'), r, ({ page: p }) => { page = p; load(); }, { key: 'pcreatives' }); }
    catch (e) { g.innerHTML = `<div class="k-state" style="grid-column:1/-1"><h3>We could not load creatives</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
  }
  load();
})();