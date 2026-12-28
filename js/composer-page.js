/* Posts register. API: GET /api/posts/manage | /api/posts/summary | /api/posts/history | /api/posts/{id} ; POST /api/posts/{id}/duplicate ; DELETE /api/posts/{id} */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canDel = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE');
  const TONE = { DRAFT: 'draft', IN_APPROVAL: 'in_approval', APPROVED: 'approved', SCHEDULED: 'scheduled', PUBLISHED: 'published', FAILED: 'failed' };
  const nice = (s) => String(s || '').replace('_', ' ').toLowerCase();
  const when = (d) => (d ? KUI.dateTime(d, KunashApi.agency().timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone) : '-');
  const st = { page: 1, size: 10, q: '', status: '', clientId: '' }; let seq = 0;
  const ICON = { edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', del: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6' };
  const btn = (a, label) => `<button type="button" data-a="${a}" title="${label}" aria-label="${label}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[a]}"/></svg></button>`;
  const empty = (t) => `<div class="k-state"><h3>${esc(t)}</h3></div>`;
  const table = (head, body) => `<table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;

  async function load() {
    const my = ++seq;
    try {
      const [r, s] = await Promise.all([KunashApi.getPage('/api/posts/manage', st), KunashApi.get('/api/posts/summary')]);
      if (my !== seq) return;
      if (!r.content.length && st.page > 1) { st.page--; return load(); }
      $('kpis').innerHTML = [['Total posts', s.total, 'megaphone'], ['Drafts', s.draft, 'clipboard'], /* APPROVAL-SKIP ['In approval', s.approval, 'approve'],  */['Scheduled', s.scheduled, 'calendar'], ['Published', s.published, 'approve']].map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
      $('tw').innerHTML = r.content.length ? table(['Post', 'Client', 'Channels', 'Status', 'Scheduled for', 'Created by', 'Last updated', 'Actions'], r.content.map((p) => `<tr data-id="${esc(p.id)}"><td><b>${esc((p.title || p.caption || 'Untitled').slice(0, 48))}</b><small>${esc((p.caption || '').slice(0, 56))}</small></td><td>${esc(p.clientName || '-')}</td>
        <td>${esc((p.channels || []).map((c) => nice(c.platform)).join(', ') || p.platform?.toLowerCase() || '-')}</td><td>${KUI.chip(nice(p.status), TONE[p.status] || 'draft')}</td><td>${p.noDate ? '-' : esc(when(p.scheduledAt))}</td><td>${esc(p.createdBy || '-')}</td><td>${esc(when(p.updatedAt))}</td>
        <td><div class="ib">${p.status === 'PUBLISHED' ? '' : btn('edit', 'Edit')}${btn('copy', 'Duplicate')}${canDel ? btn('del', 'Delete') : ''}</div></td></tr>`).join('')) : empty('No posts found');
      KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; load(); });
    } catch (e) { $('tw').innerHTML = empty(e.message); }
  }

  function history() {
    const b = document.createElement('div'); b.innerHTML = '<div class="tw"></div><div style="margin-top:12px"></div>';
    const [tw, pg] = b.children; let page = 1, size = 10;
    const draw = async () => {
      try { const r = await KunashApi.getPage('/api/posts/history', { page, size });
        tw.innerHTML = r.content.length ? table(['When', 'Who', 'Action', 'Client', 'Details'], r.content.map((h) => `<tr><td>${esc(when(h.at))}</td><td>${esc(h.who)}</td><td>${esc(h.action)}</td><td>${esc(h.client || '-')}</td><td style="white-space:normal;min-width:180px">${esc(h.detail || '-')}</td></tr>`).join('')) : empty('No history yet');
        KPager.render(pg, { ...r, number: r.page }, (p) => { page = p.size !== size ? 1 : p.page; size = p.size; draw(); });
      } catch (e) { tw.innerHTML = empty(e.message); }
    };
    KModal.open({ variant: 'drawer', size: 'lg', title: 'Post history', subtitle: 'Who did what, and when', icon: 'clipboard', body: b, footer: [{ label: 'Close' }] }); draw();
  }

  const compose = (o = {}) => KComposer.open({ ...o, onDone: load });
  $('tw').onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; const id = e.target.closest('tr').dataset.id;
    try {
      if (a === 'edit') return compose({ post: await KunashApi.get('/api/posts/' + id) });
      if (a === 'copy') await KunashApi.post(`/api/posts/${id}/duplicate`);
      else { if (!(await KModal.confirm({ title: 'Delete this post?', message: 'The deletion is recorded in history.', tone: 'danger', confirmLabel: 'Delete' }))) return; await KunashApi.del('/api/posts/' + id); }
      load();
    } catch (err) { KunashApi.showError(err); }
  };
  $('add').onclick = () => compose(); $('hist').onclick = history;
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; load(); }, 400);
  $('fs').onchange = () => { st.status = $('fs').value; st.page = 1; load(); };
  $('fc').onchange = () => { st.clientId = $('fc').value; st.page = 1; load(); };
  KLookup.clients().then((l) => $('fc').insertAdjacentHTML('beforeend', l.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('')));
  load();
  const u = new URLSearchParams(location.search);
  if (u.get('clientId') || u.get('date')) compose({ clientId: u.get('clientId') || '', date: u.get('date') || '', time: u.get('time') || '' });
})();