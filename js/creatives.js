/* GET /api/creatives | /api/creatives/summary | /api/creatives/history | /api/creatives/{id} ; POST {id}/status | {id}/comments ; DELETE {id} */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, lead = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const ST = { DRAFT: ['Draft', 'draft'], PENDING: ['In approval', 'in_approval'], APPROVED: ['Approved', 'approved'], CHANGES: ['Changes asked', 'failed'] };
  const chip = (s) => KUI.chip(...(ST[s] || ST.DRAFT));
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(d)) : '-');
  const due = (c) => (c.approvalStatus !== 'APPROVED' && c.dueDate && new Date(c.dueDate) < new Date(new Date().toDateString()) ? `<span style="color:var(--fail-fg)">${day(c.dueDate)} (overdue)</span>` : day(c.dueDate));
  const ICON = { view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', del: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6' };
  const btn = (a, t) => `<button type="button" data-a="${a}" title="${t}" aria-label="${t}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[a]}"/></svg></button>`;
  const actions = (c) => `<div class="ib">${btn('view', 'View')}${btn('edit', 'Edit')}${c.approvalStatus === 'APPROVED' || c.approvalStatus === 'PENDING' ? '' : btn('send', 'Send for approval')}${lead ? btn('del', 'Delete') : ''}</div>`;
  const st = { view: 'list', page: 1, size: 10, q: '', status: '', creativeType: '', clientId: '', designerId: '' }; let rows = [], seq = 0;
  const empty = (t) => `<div class="k-state"><h3>${esc(t)}</h3></div>`;
  const table = (head, body) => `<table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  const img = (root) => root.querySelectorAll('[data-src]').forEach((i) => { i.onerror = () => { i.onerror = null; i.src = 'https://picsum.photos/seed/' + encodeURIComponent(i.alt) + '/960/720'; }; KunashApi.blobUrl(i.dataset.src).then((u) => (i.src = u)).catch(() => {}); });
  const pic = (c, cls) => `<img class="${cls}" data-src="${esc(c.thumbPath || c.path || '')}" alt="${esc(c.title)}">`;

  async function load() {
    const my = ++seq, { view, ...q } = st;
    try {
      const [r, s] = await Promise.all([KunashApi.getPage('/api/creatives', q), KunashApi.get('/api/creatives/summary')]);
      if (my !== seq) return;
      if (!r.content.length && st.page > 1) { st.page--; return load(); }
      rows = r.content;
      $('kpis').innerHTML = [['Total creatives', s.total, 'palette'], ['Drafts', s.draft, 'clipboard'], ['In approval', s.pending, 'approve'], ['Approved', s.approved, 'approve'], ['Changes asked', s.changes, 'alert']].map(([l, n, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${n}</b></div></div>`).join('');
      $('tw').className = view === 'list' ? 'tw' : 'cgrid';
      $('tw').innerHTML = !rows.length ? empty('No creatives found') : view === 'list'
        ? table(['Creative', 'Client', 'Type', 'Platforms', 'Designer', 'Priority', 'Due', 'Version', 'Status', 'Actions'], rows.map((c) => `<tr data-id="${c.id}"><td><div class="cname">${pic(c, 'cth')}<b>${esc(c.title)}</b></div></td><td>${esc(c.clientName || '-')}</td><td>${esc(c.creativeType || 'Image')}</td><td>${esc([].concat(c.platforms || []).join(', ') || '-')}</td><td>${esc(c.designerName || 'Unassigned')}</td><td>${esc(c.priority || '-')}</td><td>${due(c)}</td><td>v${c.version || 1}</td><td>${chip(c.approvalStatus)}</td><td>${actions(c)}</td></tr>`).join(''))
        : rows.map((c) => `<article class="ccard" data-id="${c.id}">${pic(c, 'cimg')}<div><b>${esc(c.title)}</b><small>${esc(c.clientName || '')}, ${due(c)}</small><div class="row between">${chip(c.approvalStatus)}${actions(c)}</div></div></article>`).join('');
      img($('tw'));
      KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; load(); });
    } catch (e) { $('tw').innerHTML = empty(e.message); }
  }

  async function view(id) {
    const c = await KunashApi.get('/api/creatives/' + id), b = document.createElement('div');
    const info = [['Client', c.clientName], ['Type', c.creativeType], ['Size', c.size], ['Platforms', [].concat(c.platforms || []).join(', ')], ['Objective', c.objective], ['Designer', c.designerName], ['Headline', c.headline], ['Ad copy', c.adCopy], ['Call to action', c.cta], ['Landing page', c.landingUrl], ['Tags', [].concat(c.tags || []).join(', ')], ['Design brief', c.brief], ['Internal notes', c.notes], ['File', c.fileName]];
    b.innerHTML = `${c.videoUrl ? `<video class="cbig" controls playsinline src="${esc(c.videoUrl)}"></video>` : pic(c, 'cbig')}<div class="row" style="margin:12px 0">${chip(c.approvalStatus)}<span class="muted">Version ${c.version || 1}</span></div>${info.filter((x) => x[1]).map(([k, val]) => `<div class="cinfo"><span>${k}</span><b>${esc(val)}</b></div>`).join('')}
      <h3 class="card-title" style="margin-top:16px">Comments</h3><div id="cm">${(c.comments || []).map((m) => `<div class="cinfo"><span>${esc(m.user)}</span><b>${esc(m.text)}</b></div>`).join('') || '<p class="muted">No comments yet.</p>'}</div><textarea class="textarea" id="ci" rows="2" placeholder="Add a comment or change request" aria-label="Comment"></textarea>`;
    const act = (status) => async (m) => { const text = b.querySelector('#ci').value.trim(); if (status === 'CHANGES' && !text) return KModal.toast({ type: 'info', message: 'Write what needs to change first.' }); try { if (text) await KunashApi.post(`/api/creatives/${id}/comments`, { text }); if (status) await KunashApi.post(`/api/creatives/${id}/status`, { status }); m.close(true); load(); } catch (e) { KunashApi.showError(e); } };
    KModal.open({ variant: 'drawer', title: c.title, subtitle: c.clientName || '', icon: 'palette', body: b, footer: [{ label: 'Save comment', onClick: act('') }, ...(lead && c.approvalStatus === 'PENDING' ? [{ label: 'Ask changes', onClick: act('CHANGES') }, { label: 'Approve', kind: 'primary', onClick: act('APPROVED') }] : [])] });
    img(b);
  }

  function history() {
    const b = document.createElement('div'); b.innerHTML = '<div class="tw"></div><div style="margin-top:12px"></div>';
    const [tw, pg] = b.children; let page = 1, size = 10;
    const draw = async () => { const r = await KunashApi.getPage('/api/creatives/history', { page, size });
      tw.innerHTML = r.content.length ? table(['When', 'Who', 'Action', 'Client', 'Creative'], r.content.map((h) => `<tr><td>${esc(KUI.dateTime(h.at))}</td><td>${esc(h.who)}</td><td>${esc(h.action)}</td><td>${esc(h.client || '-')}</td><td>${esc(h.detail || '-')}</td></tr>`).join('')) : empty('No history yet');
      KPager.render(pg, { ...r, number: r.page }, (p) => { page = p.size !== size ? 1 : p.page; size = p.size; draw().catch(KunashApi.showError); }); };
    KModal.open({ variant: 'drawer', size: 'lg', title: 'Creative history', subtitle: 'Who did what, and when', icon: 'clipboard', body: b, footer: [{ label: 'Close' }] }); draw().catch(KunashApi.showError);
  }

  $('tw').onclick = async (e) => {
    const box = e.target.closest('[data-id]'); if (!box) return; const id = box.dataset.id, a = e.target.closest('[data-a]')?.dataset.a || 'view';
    try {
      if (a === 'view') return view(id);
      if (a === 'edit') return KCreativeForm.open(load, await KunashApi.get('/api/creatives/' + id));
      if (a === 'send') await KunashApi.post(`/api/creatives/${id}/status`, { status: 'PENDING' });
      else { if (!(await KModal.confirm({ title: 'Delete this creative?', message: 'The deletion is recorded in history.', tone: 'danger', confirmLabel: 'Delete' }))) return; await KunashApi.del('/api/creatives/' + id); }
      load();
    } catch (err) { KunashApi.showError(err); }
  };
  $('add').onclick = () => KCreativeForm.open(load); $('hist').onclick = history;
  document.querySelector('.seg').onclick = (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (!v) return; st.view = v; document.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === v)); load(); };
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; load(); }, 400);
  document.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { st[s.dataset.f] = s.value; st.page = 1; load(); }));
  const [users, clients] = await Promise.all([KLookup.users(), KLookup.clients()]);
  [['clientId', clients], ['designerId', users]].forEach(([k, l]) => document.querySelector(`[data-f=${k}]`).insertAdjacentHTML('beforeend', l.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')));
  load();
})();