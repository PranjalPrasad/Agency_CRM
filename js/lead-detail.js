/* GET /api/leads/{id} | PATCH /api/leads/{id}/stage | GET/POST /api/leads/{id}/followups | PATCH /followups/{fid} | GET /activity | GET/POST /notes | PUT /api/leads/{id}/owner */
(function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, id = new URLSearchParams(location.search).get('id'), canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE'), S = KLeadForm.STAGES, base = '/api/leads/' + encodeURIComponent(id || '');
  if (!id) { $('page').innerHTML = '<div class="card k-state"><h3>No lead selected</h3><a class="btn primary" href="leads.html">Back to leads</a></div>'; return; }
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : '-'), TYPES = [['CALL', 'Call'], ['EMAIL', 'Email']]; let l;
  const err = (el, e, retry) => { el.innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" data-r>Retry</button></div>`; el.querySelector('[data-r]').onclick = retry; };

  function head() {
    $('head').innerHTML = `<div class="row between wrap" style="gap:16px"><div class="row" style="gap:16px"><span class="ava" style="width:64px;height:64px;font-size:22px">${esc(KUI.initials(l.name))}</span><div><h2 style="font-size:20px;font-weight:700">${esc(l.name)} ${KLeadForm.stageChip(l.stage)}</h2><p class="muted">${esc([l.designation, l.company].filter(Boolean).join(' at ') || 'No company')}</p></div></div>
      <div class="row wrap">${canEdit ? `<button class="btn" id="eb">${KIcon('edit', 16)}Edit</button><button class="btn" id="ob">${KIcon('user', 16)}Reassign owner</button><button class="btn primary" id="fb">${KIcon('calendar', 16)}Add follow-up</button>` : ''}</div></div>`;
    document.title = `${l.name} | Leads`; if (canEdit) { $('eb').onclick = () => KLeadForm.open(l, load); $('ob').onclick = owner; $('fb').onclick = addFu; }
    $('pr').innerHTML = `<h3 class="card-title" style="margin-bottom:8px">Profile</h3><div class="kv" style="grid-template-columns:1fr">${[['Email', l.email], ['Phone', l.phone ? `${KLeadForm.flag(l)} ${l.phone}` : ''], ['Country', l.country], ['Industry', l.industry], ['Company size', l.companySize], ['Website', l.website], ['Client', l.clientName], ['Campaign', l.campaignName], ['Owner', l.ownerName], ['Received', day(l.receivedAt)]].map(([k, v]) => `<div><span>${k}</span><b style="text-align:right;overflow-wrap:anywhere">${esc(v || '-')}</b></div>`).join('')}<div><span>Source</span><b>${KLeadForm.source(l.source)}</b></div></div>`;
    $('stg').innerHTML = S.map(([k, lb], n) => { const cur = l.stage === k, done = S.findIndex((x) => x[0] === l.stage) > n && k !== 'LOST'; return `<button data-s="${k}" class="${cur ? 'cur' : done ? 'done' : ''}" ${cur ? 'aria-current="step"' : ''} ${k === 'WON' ? 'title="Client\'s own sales outcome"' : ''} ${canEdit ? '' : 'disabled'}>${lb}</button>`; }).join('');
  }
  $('stg').onclick = async (e) => { const b = e.target.closest('[data-s]'); if (!b || b.dataset.s === l.stage) return; try { await KunashApi.patch(base + '/stage', { stage: b.dataset.s }); KModal.toast({ type: 'success', message: 'Stage updated' }); load(); } catch (x) { KunashApi.showError(x); } };
  async function owner() { const users = await KLookup.users(); KModal.form({ title: 'Reassign owner', subtitle: l.name, icon: 'user', submitLabel: 'Reassign', successMessage: 'Owner changed', fields: [{ name: 'ownerId', label: 'New owner', type: 'select', required: true, options: users, value: l.ownerId }], onSubmit: async (v) => { await KunashApi.put(base + '/owner', v); load(); } }); }
  function addFu() { KModal.form({ title: 'Add follow-up', subtitle: 'Never lose track of a lead', icon: 'calendar', submitLabel: 'Add follow-up', successMessage: 'Follow-up added', fields: [{ name: 'dueAt', label: 'Date and time', type: 'datetime', required: true }, { name: 'type', label: 'Type', type: 'select', required: true, options: TYPES.map(([v, n]) => ({ value: v, label: n })), value: 'CALL' }, { name: 'note', label: 'Note', type: 'textarea' }], onSubmit: async (v) => { await KunashApi.post(base + '/followups', { ...v, dueAt: new Date(v.dueAt).toISOString() }); followups(); } }); }
  async function followups() { const el = $('fu'); el.innerHTML = '<div class="skel" style="height:90px"></div>';
    try { const list = (await KunashApi.get(base + '/followups')) || []; el.innerHTML = `<div class="row between" style="margin-bottom:6px"><h3 class="card-title">Follow-ups</h3>${canEdit ? '<button class="btn sm" id="af">Add follow-up</button>' : ''}</div>` + (list.length ? list.map((f) => `<div class="listrow"><span class="chip chip-brand">${esc((TYPES.find((x) => x[0] === f.type) || [, f.type])[1])}</span><div class="grow"><b style="${f.done ? 'text-decoration:line-through;color:var(--ink-400)' : ''}">${esc(day(f.dueAt))}</b><br><small class="caption">${esc(f.note || '')}</small></div>${f.done ? KUI.chip('Done', 'ok') : (canEdit ? `<button class="btn sm" data-d="${esc(f.id)}">Mark done</button>` : '')}</div>`).join('') : '<div class="k-state"><h3>No follow-ups planned</h3><p>Add one so this lead gets a timely reply.</p></div>');
      const b = $('af'); if (b) b.onclick = addFu; el.onclick = async (e) => { const d = e.target.closest('[data-d]'); if (!d) return; try { await KunashApi.patch(`${base}/followups/${d.dataset.d}`, { done: true }); followups(); activity(); } catch (x) { KunashApi.showError(x); } }; }
    catch (e) { err(el, e, followups); } }
  async function notes() { const el = $('nt'); el.innerHTML = '<div class="skel" style="height:90px"></div>';
    try { const list = (await KunashApi.get(base + '/notes')) || []; el.innerHTML = `<h3 class="card-title" style="margin-bottom:8px">Notes</h3>${canEdit ? `<div class="row" style="margin-bottom:10px"><input class="input" id="ni" placeholder="Add a note..." aria-label="Note"><button class="btn primary" id="ns">Save</button></div>` : ''}` + (list.length ? list.map((n) => `<div class="listrow"><div class="grow"><b>${esc(n.user)}</b> <small class="caption">${esc(day(n.createdAt))}</small><br>${esc(n.text)}</div></div>`).join('') : '<p class="muted">No notes yet.</p>');
      const b = $('ns'); if (b) b.onclick = async () => { const i = $('ni'); if (!i.value.trim()) return; try { await KunashApi.post(base + '/notes', { text: i.value.trim() }); notes(); activity(); } catch (x) { KunashApi.showError(x); } }; }
    catch (e) { err(el, e, notes); } }
  async function activity() { const el = $('ac'); el.innerHTML = '<div class="skel" style="height:90px"></div>';
    try { const list = (await KunashApi.get(base + '/activity')) || []; el.innerHTML = '<h3 class="card-title" style="margin-bottom:8px">Activity</h3>' + (list.length ? list.slice(0, 15).map((a) => `<div class="listrow"><span class="ri" style="width:30px;height:30px;border-radius:10px;background:var(--brand-100);color:var(--brand-600);display:grid;place-items:center;flex:none">${KIcon('clipboard', 14)}</span><div class="grow">${esc(a.text)}<br><small class="caption">${esc(a.by || '')} · ${esc(day(a.at))}</small></div></div>`).join('') : '<p class="muted">No activity yet.</p>'); }
    catch (e) { err(el, e, activity); } }
  async function load() { try { l = await KunashApi.get(base); head(); followups(); notes(); activity(); } catch (e) { $('head').innerHTML = `<div class="k-state"><h3>We could not load this lead</h3><p>${esc(e.message)}</p><button class="btn primary" id="rl">Retry</button></div>`; $('rl').onclick = load; } }
  load();
})();

/* Meta form ke sawaal-jawab: jitne bhi hon, apne aap dikhte hain */
(async () => {
  const id = new URLSearchParams(location.search).get('id');
  try {
    const rows = await KunashApi.get('/api/leads/' + Number(id) + '/answers');
    if (!Array.isArray(rows) || !rows.length) return;
    const card = KUI.el(`<section class="card"><h2 class="card-title">Form answers</h2>${rows.map((r) => `<p><span style="opacity:.7">${KUI.esc(String(r.question).replace(/_/g, ' '))}</span><br><b>${KUI.esc(String(r.answer).replace(/_/g, ' '))}</b></p>`).join('')}</section>`);
    document.getElementById('head').after(card);
  } catch (e) { /* answers na hon toh baaki page chalta rahe */ }
})();
