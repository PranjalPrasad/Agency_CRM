/* Public page, no login. GET /api/public/approval/{token} | POST .../decision {postId,decision:'APPROVE'|'CHANGES'|'EDIT',comment,suggestedCaption} | POST .../approve-month */
(async function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, token = new URLSearchParams(location.search).get('token'), base = '/api/public/approval/' + encodeURIComponent(token || '');
  const PL = KComposer.PL, SC = { PENDING: ['Waiting for you', 'in_approval'], APPROVED: ['Approved', 'approved'], CHANGES: ['Changes requested', 'failed'] }; let data;
  const state = (icon, t, m) => { $('body').innerHTML = `<div class="card k-state" style="margin-top:24px"><div class="k-tile" style="width:64px;height:64px;font-size:28px">${icon}</div><h3>${t}</h3><p>${m}</p></div>`; };
  if (!token) return state('⚠️', 'This link is incomplete', 'Please open the approval link from your email again.');
  const media = (m) => (m.url ? Promise.resolve(m.url) : KunashApi.blobUrl(m.path));
  function head() {
    const a = data.agency || {}; KunashApi.agency = () => ({ id: a.id, name: a.name, logoPath: a.logoPath }); if (a.colors) KUI.applyBrand(a.colors); document.title = `${data.month || 'Content'} approval | ${a.name || ''}`;
    $('hd').innerHTML = `<div class="row" style="gap:14px"><span id="lg" class="k-badge" style="width:52px;height:52px;border-radius:16px;font-size:20px">${esc(KUI.initials(a.name))}</span><div><h1 class="page-title">${esc(a.name || '')}</h1><p class="muted">Content for ${esc(data.client?.name || '')} · ${esc(data.month || '')}</p></div></div>${KUI.chip(data.status === 'APPROVED' ? 'All approved' : 'Please review', data.status === 'APPROVED' ? 'approved' : 'in_approval')}`;
    if (a.logoPath) KunashApi.blobUrl(a.logoPath).then((u) => { const l = $('lg'); if (l) l.outerHTML = `<img src="${u}" alt="" style="width:52px;height:52px;border-radius:16px;object-fit:cover">`; }).catch(() => {});
    const s = document.createElement('script'); s.src = 'component/chatbot.js'; document.body.appendChild(s);
  }
  function card(p) {
    const tz = data.client?.timeZone || p.timeZone, plats = [...new Set((p.channels || []).map((c) => c.platform))], el = document.createElement('article'); el.className = 'card'; el.dataset.id = p.id; let cur = plats[0] || 'FACEBOOK', url = '';
    const done = p.decision === 'APPROVE' || data.status === 'APPROVED', st = done ? 'APPROVED' : p.decision === 'CHANGES' || p.decision === 'EDIT' ? 'CHANGES' : 'PENDING';
    el.innerHTML = `<div class="row between wrap" style="margin-bottom:10px"><b>${esc(KUI.dateTime(p.scheduledAt, tz))} <span class="muted">${esc(KTime.label(tz))}</span></b>${KUI.chip(SC[st][0], SC[st][1])}</div><div class="k-chips" data-t></div><div data-pv style="margin:12px 0;background:var(--brand-50);padding:16px;border-radius:18px"></div>
      ${!done ? `<div class="row wrap" style="gap:10px"><button class="btn primary" data-a="APPROVE">${KIcon('check', 16)}Approve</button><button class="btn" data-a="CHANGES">Request changes</button><button class="btn" data-a="EDIT">Suggest caption edit</button></div>` : ''}`;
    const draw = () => { el.querySelector('[data-t]').innerHTML = plats.map((x) => `<button type="button" data-p="${x}" aria-pressed="${x === cur}">${PL[x][2]}</button>`).join(''); el.querySelector('[data-pv]').innerHTML = KComposer.previewHtml(cur, { name: (p.channels.find((c) => c.platform === cur) || {}).name || data.client?.name, caption: p.caption, mediaUrl: url, time: KUI.dateTime(p.scheduledAt, tz) }); };
    draw(); if (p.media?.[0]) media(p.media[0]).then((u) => { url = u; draw(); }).catch(() => {});
    el.onclick = (e) => { const x = e.target.closest('[data-p]'); if (x) { cur = x.dataset.p; draw(); } const a = e.target.closest('[data-a]'); if (a) act(p, a.dataset.a); }; return el;
  }
  async function send(p, body) { await KunashApi.post(base + '/decision', { postId: p.id, ...body }); p.decision = body.decision; KModal.toast({ type: 'success', message: body.decision === 'APPROVE' ? 'Approved. Thank you!' : 'Your note was sent to the team.' }); if (body.decision === 'APPROVE') KModal.confetti(); render(); }
  function act(p, a) {
    if (a === 'APPROVE') return send(p, { decision: 'APPROVE' }).catch(KunashApi.showError);
    KModal.form({ title: a === 'CHANGES' ? 'Request changes' : 'Suggest a caption edit', subtitle: 'Tell the team what you would like', icon: a === 'CHANGES' ? 'pen' : 'edit', submitLabel: 'Send', fields: a === 'CHANGES' ? [{ name: 'comment', label: 'What should change?', type: 'textarea', required: true }] : [{ name: 'suggestedCaption', label: 'Your version of the caption', type: 'textarea', required: true, value: p.caption }, { name: 'comment', label: 'Note (optional)', type: 'textarea' }], onSubmit: (v) => send(p, { decision: a, ...v }) });
  }
  function render() {
    const pending = data.posts.filter((p) => p.decision !== 'APPROVE').length, all = data.status === 'APPROVED';
    $('body').innerHTML = `<div id="cards" class="stackv" style="margin-top:20px"></div>`; data.posts.forEach((p) => $('cards').appendChild(card(p)));
    $('body').insertAdjacentHTML('beforeend', all ? '<div class="card k-state" style="margin-top:20px"><h3>This month is approved</h3><p>Thank you! Your team has been notified.</p></div>' : `<div style="position:fixed;left:0;right:0;bottom:0;padding:14px 16px;background:var(--glass);backdrop-filter:blur(14px);border-top:1px solid var(--line);display:flex;justify-content:center"><button class="btn primary" id="all" style="height:48px;padding:0 28px;font-size:14px">Approve whole month (${data.posts.length} posts)</button></div>`);
    const b = $('all'); if (b) b.onclick = async () => { if (!(await KModal.confirm({ title: 'Approve the whole month?', message: `All ${data.posts.length} posts will be approved${pending < data.posts.length ? ' (including ones you already approved)' : ''}.`, confirmLabel: 'Approve all' }))) return; try { await KunashApi.post(base + '/approve-month'); data.status = 'APPROVED'; data.posts.forEach((p) => (p.decision = 'APPROVE')); render(); head(); thanks(); } catch (e) { KunashApi.showError(e); } };
  }
  function thanks() {
    const nums = (data.agency?.whatsappNumbers || []).filter((n) => n.number), body = document.createElement('div'); body.className = 'k-success'; KModal.confetti();
    body.innerHTML = `<div class="tick">${KIcon('check', 30)}</div><h3>Thank you!</h3><p class="muted" style="margin-top:6px">The team has been told. They will schedule everything now.</p>${nums.length > 1 ? `<div class="field" style="margin-top:14px;text-align:left"><label for="wn">Who would you like to message?</label><select class="select" id="wn">${nums.map((n, i) => `<option value="${i}">${esc(n.label || n.number)}</option>`).join('')}</select></div>` : ''}`;
    KModal.open({ title: 'All approved', icon: 'check', size: 'sm', body, footer: [{ label: 'Close' }, ...(nums.length ? [{ label: 'Tell us on WhatsApp', kind: 'primary', onClick: () => { const n = nums[Number(body.querySelector('#wn')?.value || 0)], msg = `Hi ${data.agency.name}, I have approved the ${data.month} content for ${data.client.name}.`; window.open(`https://wa.me/${String(n.number).replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener'); } }] : [])] });
  }
  try { data = await KunashApi.get(base); head(); render(); }
  catch (e) { if (e.status === 410 || e.code === 'TOKEN_EXPIRED') state('⌛', 'This link has expired', 'Please ask your account manager to send you a new approval link.'); else if (e.code === 'ALREADY_APPROVED') state('✅', 'Already approved', 'This month was already approved. Thank you!'); else state('⚠️', 'We could not open this link', esc(e.message)); }
})();
