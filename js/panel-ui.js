/* Shared helpers: PUI (buttons, popups) and PanelUI (KPI cards, approvals). Used by Client Portal + Super Admin pages. */
window.PUI = {
  acts(list) { const w = document.createElement('div'); w.className = 'p-acts';
    list.filter(Boolean).forEach(([icon, label, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = KIcon(icon, 15); b.onclick = (e) => { e.stopPropagation(); fn(); }; w.appendChild(b); }); return w; },
  view(title, rows, footer) { const b = document.createElement('div'); b.innerHTML = '<div class="kv" style="grid-template-columns:1fr">' + rows.map(([k, v]) => `<div><span>${k}</span><b>${KUI.esc(v ?? '-')}</b></div>`).join('') + '</div>';
    return KModal.open({ title, icon: 'info', body: b, footer: [{ label: 'Close' }, ...(footer || [])] }); },
  ask(type, subject) { KModal.form({ title: 'Message your team', icon: 'pen', submitLabel: 'Send', successMessage: 'Message sent', fields: [{ name: 'subject', label: 'Subject', required: true, value: subject }, { name: 'message', label: 'Message', type: 'textarea', required: true }], onSubmit: async (v) => { await KunashApi.post('/api/portal/requests', { type, ...v }); } }); },
  history(list) { return (list || []).length ? '<h4 class="card-title">Status history</h4>' + list.map((h) => `<div class="listrow"><div class="grow"><b>${KUI.esc(h.status)}</b> by ${KUI.esc(h.by || '-')}<br><small class="muted">${KUI.esc(KUI.dateTime(h.at))} ${KUI.esc(h.note || '')}</small></div></div>`).join('') : '<p class="muted">No status changes yet.</p>'; }
};

window.PanelUI = {
  STATUS: { PENDING: ['Waiting for you', 'in_approval'], APPROVED: ['Approved', 'approved'], REJECTED: ['Changes requested', 'failed'], CHANGES: ['Changes requested', 'failed'], CHANGES_REQUESTED: ['Changes requested', 'failed'] },
  chip(s) { return KUI.chip(...(this.STATUS[s] || [s || 'Draft', 'draft'])); },
  skeleton(n = 4) { return '<div class="card skel" style="min-height:76px"></div>'.repeat(n); },
  /* total of a field, kept separate for each currency */
  money(list, get) { const t = {}; (list || []).forEach((r) => { const c = r.currency || 'INR'; t[c] = (t[c] || 0) + (Number(get(r)) || 0); }); return Object.entries(t).map(([c, v]) => KUI.money(v, c)).join(' + ') || KUI.money(0, 'INR'); },
  kpis(list) { document.getElementById('kpis').innerHTML = list.map(([label, value, icon]) => `<div class="card kcard"><span class="k-tile">${KIcon(icon, 18)}</span><div><small>${KUI.esc(label)}</small><b>${KUI.esc(value)}</b></div></div>`).join(''); },
  async summary(path, build) { const el = document.getElementById('kpis'); if (!el) return; if (!el.children.length) el.innerHTML = this.skeleton(4);
    try { const r = await KunashApi.getPage(path, { page: 1, size: 100 }); this.kpis(build(r.content || [])); } catch (e) { el.innerHTML = '<p class="muted">Summary could not be loaded.</p>'; } },
  channels(x) { return (x.channels || []).map((c) => c.platform.charAt(0) + c.platform.slice(1).toLowerCase()).join(', '); },
  /* image when there is one, otherwise the caption on a tinted tile */
  media(x) { const path = x.media?.[0]?.path || x.mediaPath || x.thumbPath || x.path; if (path) return KMedia.thumb(path, { cls: 'ratio43' });
    const d = document.createElement('div'); d.className = 'pp-text ratio43'; d.textContent = x.caption || x.title || 'No preview'; return d; },
  /* APPROVE is sent at once; CHANGES asks for a comment first. url = .../{id}/decision */
  async decide(url, decision, done) {
    if (decision === 'APPROVE') { try { await KunashApi.post(url, { decision }); KModal.toast({ type: 'success', message: 'Approved. Thank you!' }); KModal.confetti(); done && done(); } catch (e) { KunashApi.showError(e); } return; }
    KModal.form({ title: 'Request changes', icon: 'pen', submitLabel: 'Send', successMessage: 'Your note was sent', fields: [{ name: 'comment', label: 'What should change?', type: 'textarea', required: true }], onSubmit: async (v) => { await KunashApi.post(url, { decision, comment: v.comment }); done && done(); } });
  },
  /* drawer with the post preview for one approval */
  async review(id, done) {
    let d; try { d = await KunashApi.get('/api/portal/approvals/' + id); } catch (e) { return KunashApi.showError(e); }
    const esc = KUI.esc, ch = d.channels?.[0] || { platform: 'FACEBOOK' }, b = document.createElement('div');
    const draw = (url) => { b.innerHTML = `<p>${this.chip(d.status)} <span class="muted">${esc(KUI.dateTime(d.scheduledAt, d.timeZone))}</span></p>${KComposer.previewHtml(ch.platform, { name: ch.name, caption: d.caption, mediaUrl: url, time: KUI.dateTime(d.scheduledAt, d.timeZone) })}${(d.comments || []).map((c) => `<p><b>${esc(c.user)}:</b> ${esc(c.text)}</p>`).join('')}${PUI.history(d.history)}`; };
    draw(''); const path = d.media?.[0]?.path || d.mediaPath; if (path) KunashApi.blobUrl(path).then(draw).catch(() => {});
    const act = (decision) => this.decide(`/api/portal/approvals/${d.id}/decision`, decision, () => { h.close(true); done && done(); });
    const h = KModal.open({ variant: 'drawer', size: 'lg', title: 'Review content', subtitle: d.title || '', icon: 'approve', body: b, footer: KunashApi.can('CLIENT_ADMIN') && d.status === 'PENDING' ? [{ label: 'Close' }, { label: 'Request changes', onClick: () => act('CHANGES') }, { label: 'Approve', kind: 'primary', onClick: () => act('APPROVE') }] : [{ label: 'Close' }] });
  }
};