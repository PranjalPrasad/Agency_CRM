/* GET /api/approvals (paged: status,q,clientId) | GET /summary | GET /{id} | GET /{id}/link | POST /{id}/decision {decision: APPROVE|CHANGES|REJECT, reason} | /{id}/resubmit {caption} | /{id}/comments | /{id}/withdraw | /remind {ids} | /send-month */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canDecide = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE'), PL = KComposer.PL;
  const SC = { PENDING: ['Pending', 'in_approval'], CHANGES_REQUESTED: ['Changes requested', 'scheduled'], APPROVED: ['Approved', 'approved'], REJECTED: ['Rejected', 'failed'], WITHDRAWN: ['Withdrawn', 'draft'] };
  const chip = (r) => KUI.chip(SC[r.status]?.[0] || r.status, SC[r.status]?.[1] || 'draft') + (r.overdue ? ' ' + KUI.chip('Overdue', 'failed') : '');
  const when = (d, tz) => (d ? KUI.dateTime(d, tz) : '-');
  const st = { page: 1, size: 10, q: '', status: new URLSearchParams(location.search).get('tab') ?? 'PENDING', clientId: '' }; let seq = 0;
  $('fs').value = st.status;
  const toast = (message, title) => KModal.toast({ type: 'success', title, message });
  const empty = (t) => `<div class="k-state"><h3>${esc(t)}</h3></div>`;

  /* word-level diff for edited captions */
  function diff(a, b) { const x = (a || '').split(/(\s+)/), y = (b || '').split(/(\s+)/), n = x.length, m = y.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, out = ''; while (i < n && j < m) { if (x[i] === y[j]) { out += esc(x[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) { out += `<del style="background:var(--fail-bg);color:var(--fail-fg)">${esc(x[i++])}</del>`; } else { out += `<ins style="background:var(--ok-bg);color:var(--ok-fg);text-decoration:none">${esc(y[j++])}</ins>`; } }
    while (i < n) out += `<del style="background:var(--fail-bg);color:var(--fail-fg)">${esc(x[i++])}</del>`; while (j < m) out += `<ins style="background:var(--ok-bg);color:var(--ok-fg);text-decoration:none">${esc(y[j++])}</ins>`; return out; }

  const ICON = { view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', ok: 'M20 6 9 17l-5-5', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0' };
  const btn = (a, label, off) => `<button type="button" data-a="${a}" title="${label}" aria-label="${label}" ${off ? 'disabled style="opacity:.35;cursor:default"' : ''}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[a]}"/></svg></button>`;
  const picked = new Set(); let rows = [];
  const bar = () => { $('sel').classList.toggle('hidden', !picked.size); $('selN').textContent = `${picked.size} selected`; $('bap').classList.toggle('hidden', !canDecide); };
  const day = (d, tz) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz }).format(new Date(d)) : '-');
  const time = (d, tz) => (d ? new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(d)) : '');

  async function load() {
    const my = ++seq;
    try {
      const [r, s] = await Promise.all([KunashApi.getPage('/api/approvals', st), KunashApi.get('/api/approvals/summary')]);
      if (my !== seq) return;
      rows = r.content || [];
      if (!rows.length && st.page > 1) { st.page--; return load(); }
      picked.clear(); bar();
      $('kpis').innerHTML = [['Pending', s.pending, 'clipboard'], ['Overdue', s.overdue, 'alert'], ['Changes requested', s.changes ?? 0, 'megaphone'], ['Approved this month', s.approvedThisMonth, 'approve'], ['Rejected', s.rejected ?? 0, 'calendar']]
        .map(([n, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${n}</small><br><b>${v}</b></div></div>`).join('');
      $('tw').innerHTML = rows.length ? `<table class="tbl"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all pending on this page"></th>${['Content', 'Client', 'Channels', 'Scheduled', 'Status', 'Actions'].map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((a) => { const p = a.status === 'PENDING'; return `<tr data-id="${esc(a.id)}"><td><input type="checkbox" class="pick" aria-label="Select ${esc(a.title)}" ${p ? '' : 'disabled'}></td>
        <td><b>${esc(a.title || 'Untitled')}</b><small>${a.type === 'CREATIVE' ? 'Creative' : 'Post'}</small></td><td>${esc(a.clientName || '-')}</td>
        <td><div class="chs">${(a.channels || []).map((c) => `<span class="on" title="${esc(PL[c.platform]?.[2] || c.platform)}">${PL[c.platform]?.[0] || '?'}</span>`).join('')}</div></td>
        <td>${day(a.scheduledAt, a.timeZone)}<small>${time(a.scheduledAt, a.timeZone)}</small></td><td>${chip(a)}${a.status === 'PENDING' && a.lastReminderAt ? `<small>Reminded ${a.reminders > 1 ? a.reminders + ' times, last ' : ''}${day(a.lastReminderAt)}</small>` : ''}</td>
        <td><div class="ib">${btn('view', 'View')}${canDecide ? btn('ok', 'Manual approve', !p) + btn('edit', 'Request changes', !p) : ''}${btn('bell', 'Send reminder', !p)}<button type="button" class="btn sm" data-a="wa" ${p ? '' : 'disabled'}>WhatsApp</button></div></td></tr>`; }).join('')}</tbody></table>` : empty('No approvals found');
      KPager.render($('pg'), { ...r, number: r.page ?? r.number }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; load(); });
    } catch (e) { $('tw').innerHTML = empty(e.message); }
  }
  async function whatsapp(id) {
    const w = window.open('', '_blank'); /* click ke saath hi, warna popup block hota hai */
    try {
      const a = await KunashApi.get('/api/approvals/' + id), [c, l] = await Promise.all([KunashApi.get('/api/clients/' + a.clientId), KunashApi.get(`/api/approvals/${id}/link`)]);
      let n = String(c.phone || '').replace(/\D/g, ''); if (n.length === 10) n = '91' + n;
      if (!n) throw new Error('Add a phone number for this client first.');
      const url = `https://wa.me/${n}?text=${encodeURIComponent(`Hello ${c.name}, please review and approve "${a.title}": ${l.url}`)}`;
      if (w) w.location.href = url; else location.href = url;
    } catch (e) { w?.close(); KunashApi.showError(e); }
  }
  const decideOne = (id, decision, reason) => KunashApi.post(`/api/approvals/${id}/decision`, { decision, reason });
  async function approve(ids) {
    if (!(await KModal.confirm({ title: `Approve ${ids.length} item${ids.length > 1 ? 's' : ''}?`, message: 'Approved content can be scheduled for publishing.', confirmLabel: 'Approve' }))) return;
    try { await Promise.all(ids.map((id) => decideOne(id, 'APPROVE', ''))); toast('Approved'); load(); } catch (e) { KunashApi.showError(e); load(); }
  }
  const changes = (id) => KModal.form({ title: 'Request changes', icon: 'edit', submitLabel: 'Request changes', fields: [{ name: 'reason', label: 'What should change?', type: 'textarea', required: true }], onSubmit: async (v) => { await decideOne(id, 'CHANGES', v.reason); toast('Changes requested'); load(); } });
  async function history() {
    const b = document.createElement('div'); b.innerHTML = '<p class="muted">Loading...</p>';
    KModal.open({ variant: 'drawer', size: 'lg', title: 'Approval history', subtitle: 'Who did what, and when', icon: 'clipboard', body: b, footer: [{ label: 'Close' }] });
    try { const r = await KunashApi.getPage('/api/approvals/history', { page: 1, size: 30 }); b.innerHTML = r.content.length ? `<ol class="tline">${r.content.map((x) => `<li><b>${esc(x.action)}</b> <span class="muted">${esc(x.client)} · ${esc(x.title)}</span>${x.note ? `<p>${esc(x.note)}</p>` : ''}<small style="display:block">${esc(x.by)}, ${esc(when(x.at))}</small></li>`).join('')}</ol>` : '<p class="muted">No history yet.</p>'; }
    catch (e) { b.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  async function exportCsv() {
    try {
      const r = await KunashApi.getPage('/api/approvals', { ...st, page: 1, size: 1000 });
      const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const csv = [['Content', 'Client', 'Status', 'Scheduled'], ...r.content.map((a) => [a.title, a.clientName, SC[a.status]?.[0] || a.status, when(a.scheduledAt, a.timeZone)])].map((x) => x.map(cell).join(',')).join('\r\n');
      const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); l.download = 'approvals.csv'; document.body.appendChild(l); l.click(); l.remove();
    } catch (e) { KunashApi.showError(e); }
  }

  async function openItem(id) {
    let d; try { d = await KunashApi.get('/api/approvals/' + id); } catch (e) { return KunashApi.showError(e); }
    const tz = d.timeZone, plats = (d.channels || []).map((c) => c.platform); let cur = plats[0] || 'FACEBOOK', mediaUrl = '', hd;
    const b = document.createElement('div'); b.style.cssText = 'display:grid;gap:16px';
    const head = (t) => `<h4 class="card-title" style="margin-bottom:6px">${t}</h4>`;
    b.innerHTML = `<div class="row wrap">${chip(d)}</div>
      <div class="k-chips" id="tabs">${['Preview', 'Comments', 'History'].map((n, i) => `<button type="button" data-t="${n}" aria-pressed="${!i}">${n}</button>`).join('')}</div>
      <div class="kv2">${[['Client', d.clientName], ['Requested by', d.history?.[0]?.by], ['Requested on', when(d.requestedAt, tz)], ['Scheduled for', when(d.scheduledAt, tz)]].map(([k, v]) => `<div><small>${k}</small><b>${esc(v || '-')}</b></div>`).join('')}</div>
      <div data-pane="Preview"><div class="k-chips" id="pt"></div><div id="pv" style="margin-top:10px;background:var(--brand-50);padding:14px;border-radius:12px"></div></div>
      ${d.originalCaption && d.originalCaption !== d.caption ? `<div>${head('Caption changes')}<p>${diff(d.originalCaption, d.caption)}</p></div>` : ''}
      ${d.status === 'CHANGES_REQUESTED' ? `<div>${head('Edit and resubmit')}<textarea class="textarea" id="rc" aria-label="Caption">${esc(d.caption)}</textarea><button class="btn primary" id="rs" style="margin-top:8px">Resubmit for approval</button></div>` : ''}
      <div data-pane="Comments" class="hidden"><div id="cl"></div><div class="row" style="margin-top:8px"><input class="input" id="ci" placeholder="Write a comment" aria-label="Comment"><button class="btn" id="cs">Send</button></div></div>
      <div data-pane="History" class="hidden"><ol class="tline">${(d.history || []).map((x) => `<li><b>${esc(x.action)}</b>${x.note ? `<p>${esc(x.note)}</p>` : ''}<small>${esc(x.by || '')}, ${esc(when(x.at, tz))}</small></li>`).join('')}</ol></div>
      <div class="row wrap"><button class="btn sm" id="ln">Copy approval link</button>${d.status === 'PENDING' ? '<button class="btn sm" id="rm">Send reminder</button><button class="btn sm" id="wd">Withdraw request</button>' : ''}</div>`;
    const q = (s) => b.querySelector(s);
    q('#tabs').onclick = (e) => { const t = e.target.closest('[data-t]'); if (!t) return; q('#tabs').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === t)); b.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== t.dataset.t)); };
    const draw = () => { q('#pt').innerHTML = plats.map((p) => `<button type="button" data-p="${p}" aria-pressed="${p === cur}">${PL[p][2]}</button>`).join(''); q('#pv').innerHTML = KComposer.previewHtml(cur, { name: d.clientName, caption: d.caption, mediaUrl, time: when(d.scheduledAt, tz) }); };
    q('#pt').onclick = (e) => { const x = e.target.closest('[data-p]'); if (x) { cur = x.dataset.p; draw(); } }; draw();
    if (d.media?.[0]) KunashApi.blobUrl(d.media[0].path).then((u) => { mediaUrl = u; draw(); }).catch(() => {});
    const comments = (l) => { q('#cl').innerHTML = (l || []).map((x) => `<div class="listrow"><div><b>${esc(x.user)}</b> <small class="caption">${esc(when(x.createdAt, tz))}</small><br>${esc(x.text)}</div></div>`).join('') || '<p class="muted">No comments yet.</p>'; }; comments(d.comments);
    const act = async (path, body, msg) => { try { await KunashApi.post(`/api/approvals/${d.id}/${path}`, body); toast(msg); hd.close(true); load(); } catch (e) { KunashApi.showError(e); } };
    q('#cs').onclick = async () => { const text = q('#ci').value.trim(); if (!text) return; try { await KunashApi.post(`/api/approvals/${d.id}/comments`, { text }); q('#ci').value = ''; comments((await KunashApi.get('/api/approvals/' + d.id)).comments); } catch (e) { KunashApi.showError(e); } };
    if (q('#rs')) q('#rs').onclick = () => { const caption = q('#rc').value.trim(); if (caption) act('resubmit', { caption }, 'Sent for approval again'); };
    if (q('#wd')) q('#wd').onclick = async () => { if (await KModal.confirm({ title: 'Withdraw this request?', message: 'The client will no longer be able to approve it.', tone: 'danger', confirmLabel: 'Withdraw' })) act('withdraw', {}, 'Request withdrawn'); };
    if (q('#rm')) q('#rm').onclick = async () => { q('#rm').disabled = true; await remind([d.id]); hd.close(true); };
    q('#ln').onclick = async () => { try { const x = await KunashApi.get(`/api/approvals/${d.id}/link`); await navigator.clipboard.writeText(x.url); toast('Link copied'); } catch (e) { KunashApi.showError(e); } };
    const decide = (decision, label) => KModal.form({ title: label, subtitle: d.title, icon: 'approve', submitLabel: label, fields: [{ name: 'reason', label: decision === 'APPROVE' ? 'Note (optional)' : 'Reason', type: 'textarea', required: decision !== 'APPROVE' }], onSubmit: async (v) => { await KunashApi.post(`/api/approvals/${d.id}/decision`, { decision, reason: v.reason }); toast('Saved'); hd.close(true); load(); } });
    hd = KModal.open({ variant: 'drawer', size: 'lg', title: 'Review', subtitle: d.title, icon: 'approve', body: b, footer: d.status === 'PENDING' && canDecide ? [{ label: 'Request changes', onClick: () => decide('CHANGES', 'Request changes') }, { label: 'Reject', kind: 'danger', onClick: () => decide('REJECT', 'Reject') }, { label: 'Approve', kind: 'primary', onClick: () => decide('APPROVE', 'Approve') }] : [{ label: 'Close' }] });
  }

  /* ids = [] matlab saare pending */
  let reminding = false; /* double click se do reminder na jayein */
  const remind = async (ids) => {
    if (reminding || !ids.length) return;
    reminding = true; $('brm').disabled = true;
    const list = rows.filter((r) => ids.some((id) => String(id) === String(r.id)));
    const clients = [...new Set(list.map((r) => r.clientName).filter(Boolean))].join(', ');
    try {
      await KunashApi.post('/api/approvals/remind', { ids });
      const what = ids.length > 1 ? `${ids.length} items` : list[0] ? `“${list[0].title}”` : '1 item';
      toast(clients ? `${what} · ${clients}` : what, window.DEMO ? 'Reminder recorded (demo)' : 'Reminder sent');
      await load();
    } catch (e) { KunashApi.showError(e); }
    finally { reminding = false; $('brm').disabled = false; }
  };
  $('tw').onclick = (e) => {
    if (e.target.id === 'all') $('tw').querySelectorAll('.pick:not(:disabled)').forEach((c) => (c.checked = e.target.checked));
    if (e.target.matches('#all,.pick')) { picked.clear(); $('tw').querySelectorAll('.pick:checked').forEach((c) => picked.add(c.closest('tr').dataset.id)); return bar(); }
    const t = e.target.closest('[data-a]'); if (!t || t.disabled) return; const id = t.closest('tr').dataset.id;
    ({ view: () => openItem(id), ok: () => approve([id]), edit: () => changes(id), bell: () => remind([+id || id]), wa: () => whatsapp(id) })[t.dataset.a]();
  };
  $('bap').onclick = () => approve([...picked]); $('brm').onclick = () => remind([...picked].map((i) => +i || i));
  $('hist').onclick = history; $('exp').onclick = exportCsv;
  $('clr').onclick = () => { Object.assign(st, { page: 1, q: '', status: '', clientId: '' }); $('q').value = $('fs').value = $('fc').value = ''; load(); };
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; load(); }, 400);
  $('fs').onchange = () => { st.status = $('fs').value; st.page = 1; load(); };
  $('fc').onchange = () => { st.clientId = $('fc').value; st.page = 1; load(); };
  load();
  const clients = await KLookup.clients().catch(() => []);
  $('fc').insertAdjacentHTML('beforeend', clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join(''));
  $('month').onclick = () => KModal.form({ title: 'Send month for approval', subtitle: 'The client gets one link for the whole month', icon: 'calendar', submitLabel: 'Send for approval', fields: [{ name: 'clientId', label: 'Client', type: 'select', required: true, options: clients }, { name: 'month', label: 'Month', type: 'date', required: true, help: 'Pick any day in the month' }], onSubmit: async (v) => { await KunashApi.post('/api/approvals/send-month', { clientId: v.clientId, month: v.month.slice(0, 7) }); toast('Sent to the client'); load(); } });
  if (!canDecide) { $('month').classList.add('hidden'); }
})();