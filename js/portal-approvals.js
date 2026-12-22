/* GET /api/portal/approvals (paged: status=PENDING|HISTORY) | GET /{id} | POST /{id}/decision | POST /api/portal/approvals/approve-month */
(function () {
  if (!KunashApi.guard('CLIENT_ADMIN', 'CLIENT_VIEWER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, admin = KunashApi.can('CLIENT_ADMIN'), PL = KComposer.PL; let tab = 'PENDING', t;
  const SC = { PENDING: ['Waiting for you', 'in_approval'], APPROVED: ['Approved', 'approved'], REJECTED: ['Changes requested', 'failed'] };
  const decide = async (r, decision, h) => {
    if (decision === 'APPROVE') { try { await KunashApi.post(`/api/portal/approvals/${r.id}/decision`, { decision }); KModal.toast({ type: 'success', message: 'Approved. Thank you!' }); KModal.confetti(); h && h.close(true); t.reload(); stats(); } catch (e) { KunashApi.showError(e); } return; }
    KModal.form({ title: 'Request changes', subtitle: 'Tell the team what to adjust', icon: 'pen', submitLabel: 'Send', successMessage: 'Your note was sent', fields: [{ name: 'comment', label: 'What should change?', type: 'textarea', required: true }], onSubmit: async (v) => { await KunashApi.post(`/api/portal/approvals/${r.id}/decision`, { decision, comment: v.comment }); h && h.close(true); t.reload(); stats(); } }); };
  async function open(r) {
    let d; try { d = await KunashApi.get('/api/portal/approvals/' + r.id); } catch (e) { return KunashApi.showError(e); }
    const tz = d.timeZone, ps = [...new Set((d.channels || []).map((c) => c.platform))]; let cur = ps[0] || 'FACEBOOK', url = ''; const b = document.createElement('div'); b.className = 'grid'; b.style.gap = '14px';
    b.innerHTML = `<div class="row wrap" style="gap:8px">${KUI.chip(SC[d.status]?.[0] || d.status, SC[d.status]?.[1] || 'draft')}<span class="muted">${esc(KUI.dateTime(d.scheduledAt, tz))}</span></div><div class="k-chips" id="t"></div><div id="v" style="background:var(--brand-50);padding:16px;border-radius:18px"></div>${(d.comments || []).length ? `<div><h4 class="card-title" style="margin-bottom:6px">Comments</h4>${d.comments.map((c) => `<div class="listrow"><div class="grow"><b>${esc(c.user)}</b><br>${esc(c.text)}</div></div>`).join('')}</div>` : ''}`;
    b.insertAdjacentHTML('beforeend', PUI.history(d.history));
    const draw = () => { b.querySelector('#t').innerHTML = ps.map((x) => `<button type="button" data-p="${x}" aria-pressed="${x === cur}">${PL[x][2]}</button>`).join(''); b.querySelector('#v').innerHTML = KComposer.previewHtml(cur, { name: (d.channels.find((c) => c.platform === cur) || {}).name, caption: d.caption, mediaUrl: url, time: KUI.dateTime(d.scheduledAt, tz) }); }; draw();
    b.querySelector('#t').onclick = (e) => { const x = e.target.closest('[data-p]'); if (x) { cur = x.dataset.p; draw(); } }; if (d.media?.[0]) KunashApi.blobUrl(d.media[0].path).then((u) => { url = u; draw(); }).catch(() => {});
    const h = KModal.open({ variant: 'drawer', size: 'lg', title: 'Review content', subtitle: d.title || '', icon: 'approve', body: b, footer: admin && d.status === 'PENDING' ? [{ label: 'Close' }, { label: 'Request changes', onClick: () => decide(d, 'CHANGES', h) }, { label: 'Approve', kind: 'primary', onClick: () => decide(d, 'APPROVE', h) }] : [{ label: 'Close' }] });
  }
  const stats = () => PanelUI.summary('/api/portal/approvals', (l) => { const n = (s) => l.filter((r) => r.status === s).length; return [['Waiting for you', n('PENDING'), 'clipboard'], ['Approved', n('APPROVED'), 'approve'], ['Changes requested', n('REJECTED'), 'pen']]; });
  function draw() {
    stats();
    $('list').innerHTML = ''; t = KTable.create({ el: '#list', urlKey: 'pa', searchPlaceholder: 'Search...', onRowClick: open, emptyState: { title: tab === 'PENDING' ? 'Nothing waiting for you' : 'No history yet', message: tab === 'PENDING' ? 'You are all caught up.' : 'Past decisions will be listed here.' },
      fetch: (p, s) => KunashApi.getPage('/api/portal/approvals', { ...p, status: tab }, s),
      columns: [{ key: 'item', label: 'Content', render: (r) => { const w = KUI.el('<div class="cell2"><div></div><div><b></b><small></small></div></div>'); const th = KMedia.thumb(r.mediaPath, { cls: 'ratio' }); th.style.cssText = 'width:48px;height:48px;border-radius:12px;flex:none'; w.firstChild.replaceWith(th); w.querySelector('b').textContent = (r.caption || r.title || 'Untitled').slice(0, 52); w.querySelector('small').textContent = (r.channels || []).map((c) => PL[c.platform]?.[2]).join(', '); return w; } },
        { key: 'scheduledAt', label: 'Scheduled', render: (r) => (r.scheduledAt ? esc(KUI.dateTime(r.scheduledAt, r.timeZone)) : '-') }, { key: 'status', label: 'Status', render: (r) => KUI.chip(SC[r.status]?.[0] || r.status, SC[r.status]?.[1] || 'draft') }, { key: 'decidedAt', label: tab === 'PENDING' ? 'Requested' : 'Decided', render: (r) => esc(KUI.dateTime(tab === 'PENDING' ? r.requestedAt : r.decidedAt)) },
        { key: 'act', label: 'Action', align: 'right', render: (r) => PUI.acts([['eye', 'View', () => open(r)], admin && r.status === 'PENDING' && ['approve', 'Approve', () => decide(r, 'APPROVE')], admin && r.status === 'PENDING' && ['pen', 'Request changes', () => decide(r, 'CHANGES')]]) }], });
    $('all').classList.toggle('hidden', !(admin && tab === 'PENDING'));
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; $('tabs').querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', x === b)); draw(); };
  $('all').onclick = async () => { if (!(await KModal.confirm({ title: 'Approve the whole month?', message: 'Everything waiting for you will be approved in one go.', confirmLabel: 'Approve all' }))) return; try { await KunashApi.post('/api/portal/approvals/approve-month'); KModal.toast({ type: 'success', message: 'All approved. Thank you!' }); KModal.confetti(); t.reload(); stats(); } catch (e) { KunashApi.showError(e); } };
  draw();
})();