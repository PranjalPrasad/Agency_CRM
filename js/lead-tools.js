/* js/lead-tools.js : calendar, lost report, auto-assign, export, sheet link, rules, activity log, attachments, delete */
(function () {
  const S = window.KLeadStore, K = window.KunashApi;
  if (!S) return;
  const esc = KUI.esc, $ = (s, r = document) => r.querySelector(s), id = new URLSearchParams(location.search).get('id');
  const fail = (e) => K.showError(e), toast = (m) => KModal.toast({ type: 'success', message: m });
  const day = (d) => (d ? String(d).slice(0, 10) : ''), today = new Date().toLocaleDateString('en-CA');
  const open = (l) => !['WON', 'LOST'].includes(l.stage), link = (l) => `<a href="#" data-lead="${l.id}">${esc(l.name)}</a>`;
  const wa = (l, text) => { const d = String(l.phone || '').replace(/\D/g, ''); return `https://wa.me/${d.length === 10 ? '91' + d : d}${text ? '?text=' + encodeURIComponent(text) : ''}`; };
  const current = async () => (await K.getPage('/api/leads', { ...S.lastFilter, stage: '', page: 1, size: 100000 })).content;
  function box(title, html) {
    const b = document.createElement('div'); b.className = 'lbody'; b.innerHTML = html;
    const h = KModal.open({ title, icon: 'target', size: 'lg', body: b });
    b.close = () => h.close(true); return b;
  }
  const list = (rows) => rows.map((r) => `<div class="listrow">${r}</div>`).join('') || '<p class="muted">Nothing to show.</p>';

  const tools = {
    async cal() {
      const d = box('Follow-up calendar', ''), key = (x) => new Date(x).toLocaleDateString('en-CA'), hm = (x) => new Date(x).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      let m = new Date(new Date().getFullYear(), new Date().getMonth(), 1), sel = today;
      async function paint() {
        const L = (await S.all()).filter((l) => open(l) && l.nextFollowUpAt).sort((a, b) => new Date(a.nextFollowUpAt) - new Date(b.nextFollowUpAt)), by = {};
        L.forEach((l) => (by[key(l.nextFollowUpAt)] ||= []).push(l));
        const late = L.filter((l) => key(l.nextFollowUpAt) < today), shown = sel === 'late' ? late : by[sel] || [];
        const Y = m.getFullYear(), M = m.getMonth(), pre = (m.getDay() + 6) % 7, n = new Date(Y, M + 1, 0).getDate();
        const cells = Array.from({ length: Math.ceil((pre + n) / 7) * 7 }, (_, i) => {
          const date = new Date(Y, M, i - pre + 1), k = key(date), ev = by[k] || [];
          return `<button class="cday${date.getMonth() !== M ? ' out' : ''}${k === today ? ' now' : ''}${k === sel ? ' on' : ''}" data-day="${k}" aria-label="${date.toDateString()}, ${ev.length} follow-ups"><i>${date.getDate()}</i>${ev.slice(0, 2).map((l) => `<span class="cev${k < today ? ' late' : ''}">${esc(l.name.split(' ')[0])}</span>`).join('')}${ev.length > 2 ? `<small>+${ev.length - 2} more</small>` : ''}</button>`;
        }).join('');
        const title = sel === 'late' ? 'Overdue follow-ups' : new Date(sel + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
        d.innerHTML = `<div class="row between wrap"><h4 class="cmonth">${m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h4><div class="acts">${late.length ? `<button class="btn sm danger" data-day="late">${late.length} overdue</button>` : ''}<button class="btn sm" data-go="-1" aria-label="Previous month">‹</button><button class="btn sm" data-go="0">Today</button><button class="btn sm" data-go="1" aria-label="Next month">›</button></div></div>
          <div class="cgrid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<b>${x}</b>`).join('')}${cells}</div>
          <h4>${title} (${shown.length})</h4>${shown.map((l) => `<a href="#" class="cagenda" data-lead="${l.id}"><time>${sel === 'late' ? day(l.nextFollowUpAt) : hm(l.nextFollowUpAt)}</time><span><b>${esc(l.name)}</b><small>${esc(l.clientName || '')}, ${esc(l.ownerName || 'Unassigned')}</small></span>${KLeadForm.stageChip(l.stage)}</a>`).join('') || '<p class="muted">No follow-ups here. Pick another date.</p>'}`;
      }
      d.addEventListener('click', (e) => {
        const x = e.target.closest('[data-day]'), g = e.target.closest('[data-go]');
        if (x) { sel = x.dataset.day; if (sel !== 'late') m = new Date(+sel.slice(0, 4), sel.slice(5, 7) - 1, 1); }
        else if (g) { const s = +g.dataset.go; m = s ? new Date(m.getFullYear(), m.getMonth() + s, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); if (!s) sel = today; }
        else return;
        paint().catch(fail);
      });
      await paint();
    },
    async lost() {
      const L = (await S.all()).filter((l) => l.stage === 'LOST');
      const by = (title, key) => { const m = {}; L.forEach((l) => { const k = l[key] || 'Not recorded'; m[k] = (m[k] || 0) + 1; }); return `<h4>${title}</h4>${list(Object.entries(m).map(([k, n]) => `<div class="grow">${esc(k)}</div><b>${n}</b>`))}`; };
      box(`Lost report (${L.length})`, by('By reason', 'lostReason') + by('By owner', 'ownerName') + by('By client', 'clientName'));
    },
    async rr() {
      const users = await KLookup.users(), c = await S.config();
      const d = box('Auto-assign new leads', list(users.map((u) => `<label class="row"><input type="checkbox" value="${esc(u.value)}" ${c.team.includes(String(u.value)) ? 'checked' : ''}>${esc(u.label)}</label>`)) + '<p class="muted">Ticked members get new leads in turn. Untick everyone to turn it off.</p><button class="btn primary" data-s>Save</button>');
      $('[data-s]', d).onclick = async () => { try { await S.setConfig({ team: [...d.querySelectorAll('input:checked')].map((i) => i.value) }); d.close(); toast('Auto-assign saved'); } catch (e) { fail(e); } };
    },
    async rules() {
      const c = await S.config();
      const d = box('Pipeline rules', `<label class="field">Unanswered attempts before Lost (0 = no limit)<input class="input" type="number" min="0" value="${c.max}"></label><label class="field">Next follow-up after no answer (days)<input class="input" type="number" min="0" value="${c.days}"></label><button class="btn primary" data-s>Save</button>`);
      $('[data-s]', d).onclick = async () => { const [a, b] = d.querySelectorAll('input'); try { await S.setConfig({ max: +a.value, days: +b.value }); d.close(); toast('Rules saved'); } catch (e) { fail(e); } };
    },
    async csv() {
      const q = (v) => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"', L = await current();
      const keys = ['name', 'phone', 'email', 'company', 'clientName', 'campaignName', 'source', 'stage', 'rating', 'score', 'ownerName', 'receivedAt', 'nextFollowUpAt', 'lostReason', 'notes'];
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [keys, ...L.map((l) => keys.map((k) => l[k]))].map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'leads.csv'; a.click();
    },
    async gsheet() {
      const clients = await KLookup.clients();
      KModal.form({ title: 'Import Google Sheet', subtitle: 'Publish the sheet to web as CSV, or share it by link', icon: 'upload', submitLabel: 'Import', successMessage: 'Sheet imported', fields: [{ name: 'clientId', label: 'Client', type: 'select', required: true, options: clients }, { name: 'url', label: 'Sheet link', type: 'url', required: true }],
        onSubmit: async (v) => {
          const m = v.url.match(/spreadsheets\/d\/([\w-]{20,})/), g = v.url.match(/gid=(\d+)/);
          const res = await fetch(m ? `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${g ? '&gid=' + g[1] : ''}` : v.url);
          const text = await res.text(); if (!res.ok || /^\s*</.test(text)) throw new Error('Could not read the sheet. Check that it is shared by link.');
          S.importClient = v.clientId;
          const p = await K.upload('POST', '/api/import/LEADS/preview', {}, { file: new File([text], 'Google Sheet.csv') });
          const r = await K.post('/api/import/LEADS/commit', { importId: p.importId }); toast(`${r.created} added, ${r.skipped} skipped`); window.leadsRefresh();
        } });
    },
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b) tools[b.dataset.tool]().catch(fail); });

  /* ----- lead details in an overlay ----- */
  const when = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '-');
  async function view(leadId) {
    const b = document.createElement('div'); b.className = 'lbody';
    const h = KModal.open({ variant: 'drawer', size: 'lg', title: 'Lead details', icon: 'target', body: b });
    async function paint() {
      const l = (await S.all()).find((x) => String(x.id) === String(leadId)); if (!l) return h.close(true);
      b.innerHTML = `<div class="row between wrap"><div class="cell2">${KUI.avatar(l.name)}<div><b>${esc(l.name)}</b><br><small class="caption">${esc(l.company || 'No company')}</small></div></div><div>${KLeadForm.stageChip(l.stage)} ${KUI.chip(l.rating, 'warn')} ${KUI.chip('Score ' + l.score, 'info')}</div></div>
        <div class="stg">${KLeadForm.STAGES.map(([k, n]) => `<button data-st="${k}" class="${l.stage === k ? 'cur' : ''}">${n}</button>`).join('')}</div>
        <div class="kv2">${[['Phone', l.phone], ['Email', l.email], ['Client', l.clientName], ['Owner', l.ownerName], ['Campaign', l.campaignName], ['Received', when(l.receivedAt)], ['Next follow-up', when(l.nextFollowUpAt)], ['Lost reason', l.lostReason]].map(([k, v]) => `<div><small>${k}</small>${esc(v || '-')}</div>`).join('')}</div>
        ${l.notes ? `<div><h4>Form answers and notes</h4><p style="white-space:pre-line">${esc(l.notes)}</p></div>` : ''}
        <div class="acts"><button class="btn" data-d="edit">Edit</button><button class="btn" data-d="fu">Follow-up</button><button class="btn" data-d="note">Add note</button><button class="btn" data-d="att">Attachment</button><a class="btn" href="tel:${esc(l.phone || '')}">Call</a><button class="btn" data-d="inv">Invoice</button><button class="btn danger" data-d="del">Delete</button></div>
        <h4>Log activity</h4><div class="bar"><select class="select" data-at><option>Call</option><option>Email</option><option>Meeting</option></select><select class="select" data-ao><option>Connected</option><option>No answer</option><option>Interested</option><option>Not interested</option><option>Call back later</option></select><input class="input" data-an placeholder="Note (optional)"><button class="btn primary" data-d="log">Log</button></div>
        ${(l.attach || []).map((a) => `<a target="_blank" rel="noopener" href="${esc(a.link)}">${esc(a.name)}</a>`).join(' ')}
        <h4>History</h4>${list(l.history.map((x) => `<div class="grow">${esc(x.text)}<br><small class="caption">${esc(x.by)}, ${when(x.at)}</small></div>`))}`;
    }
    const done = async () => { await paint(); window.leadsRefresh?.(); };
    const ask = (title, fields, save) => KModal.form({ title, icon: 'target', submitLabel: 'Save', successMessage: 'Saved', fields, onSubmit: async (v) => { await save(v); await done(); } });
    b.onclick = async (e) => {
      const s = e.target.closest('[data-st]'), d = e.target.closest('[data-d]')?.dataset.d, base = '/api/leads/' + leadId;
      try {
        if (s) { await K.patch(base + '/stage', { stage: s.dataset.st }); return done(); }
        if (d === 'edit') KLeadForm.open(await K.get(base), done);
        if (d === 'fu') ask('Add follow-up', [{ name: 'dueAt', label: 'Date and time', type: 'datetime', required: true }, { name: 'note', label: 'Note', type: 'textarea' }], (v) => K.post(base + '/followups', v));
        if (d === 'note') ask('Add note', [{ name: 'text', label: 'Note', type: 'textarea', required: true }], (v) => K.post(base + '/notes', v));
        if (d === 'att') ask('Add attachment', [{ name: 'name', label: 'Name', required: true }, { name: 'link', label: 'Link', type: 'url', required: true }], (v) => { if (!/^https?:\/\//i.test(v.link)) throw new Error('Link must start with http:// or https://'); return S.update(leadId, (x) => (x.attach ||= []).push(v), 'Attachment added: ' + v.name); });
        if (d === 'inv') KInvoiceForm.open(null, () => {});
        if (d === 'log') { await S.activity(leadId, $('[data-at]', b).value, $('[data-ao]', b).value, $('[data-an]', b).value.trim()); return done(); }
        if (d === 'del' && await KModal.confirm({ title: 'Delete this lead?', message: 'A copy is kept in the deleted records.', tone: 'danger', confirmLabel: 'Delete' })) { await S.remove(leadId); h.close(true); window.leadsRefresh?.(); }
      } catch (x) { fail(x); }
    };
    await paint();
  }
  window.KLeadView = { open: (i) => view(i).catch(fail) };
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-lead]'); if (a) { e.preventDefault(); window.KLeadView.open(a.dataset.lead); } });
})();
/* Real backend ka lead view: details, assign, stage, follow-up aur poori history */
(() => {
  const demoView = window.KLeadView.open;
  const day = (d, time) => (d ? new Date(d).toLocaleString('en-IN', time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : '-');
  async function open(id) {
    const api = KunashApi, esc = KUI.esc, base = '/api/leads/' + Number(id);
    const [d, config, answers, team] = await Promise.all([api.get(base), api.get('/api/leads/pipeline-config'),
      api.get(base + '/answers').catch(() => []),
      api.getPage('/api/users', { size: 100 }).then((r) => r.content).catch(() => api.get('/api/users/options')).catch(() => [])]);
    const l = d.lead, staff = team.filter((u) => !String(u.role || '').startsWith('CLIENT') && !['DISABLED', 'ARCHIVED'].includes(u.status));
    const pick = (list, chosen, label) => list.map((o) => `<option value="${Number(o.id)}"${o.id === chosen ? ' selected' : ''}>${esc(label(o))}</option>`).join('');
    const info = [['Business', l.clientName], ['Phone', l.phone], ['Email', l.email], ['City', l.city], ['Source', l.sourceLabel], ['Campaign', l.campaignName], ['Received', day(l.receivedAt, true)], ['Next follow-up', day(l.nextFollowUpDate) + (l.followUpOverdue ? ' (overdue)' : '')], ['Score', l.score], ['Contacts / attempts', `${l.contactCount || 0} / ${l.attempts || 0}`], ['Notes', l.notes], ['Lost reason', l.lostReason]];
    const grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px';
    const card = (title, inner) => `<section class="card" style="margin-bottom:12px"><h3 class="card-title">${title}</h3>${inner}</section>`;
    const body = KUI.el(`<div class="lv">
      <header class="lv-head"><span class="lv-av">${esc((l.name || '?').trim().charAt(0).toUpperCase())}</span><div><h3>${esc(l.name || l.phone || 'Lead')}</h3><p><span>${esc(l.stageName || 'New')}</span><span>${esc(l.sourceLabel || 'Manual')}</span><span>Score ${Number(l.score) || 0}</span></p></div><nav>${l.phone ? `<a class="btn primary" href="tel:${esc(l.phone)}">Call</a>` : ''}${l.email ? `<a class="btn" href="mailto:${esc(l.email)}">Email</a>` : ''}</nav></header>
      ${card('Lead details', `<div style="${grid}">${info.filter(([, v]) => v || v === 0).map(([k, v]) => `<div><small>${k}</small><br><b style="overflow-wrap:anywhere">${esc(String(v))}</b></div>`).join('')}</div>`)}
      ${card('Assigned to and stage', `<div style="${grid}"><label class="field">Team member<select class="select" data-owner><option value="">Unassigned</option>${pick(staff, l.ownerUserId, (u) => u.name + (u.roleLabel || u.role ? ` (${u.roleLabel || u.role})` : ''))}</select></label><label class="field">Stage<select class="select" data-stage>${pick(config.stages || [], l.stageId, (s) => s.name)}</select></label><label class="field">Lost reason (only for lost)<input class="input" data-lost maxlength="200"></label></div><button type="button" class="btn primary" style="margin-top:12px" data-save>Save</button>`)}
      ${card('Add follow-up', `<div style="${grid}"><label class="field">Type<select class="select" data-type><option value="CALL">Call</option><option value="MEETING">Meeting</option><option value="EMAIL">Email</option><option value="NOTE">Note</option></select></label><label class="field">Result<select class="select" data-outcome><option value="">No result</option><option value="CONNECTED">Connected</option><option value="NO_ANSWER">No answer</option><option value="NOT_REACHABLE">Not reachable</option><option value="INTERESTED">Interested</option><option value="NOT_INTERESTED">Not interested</option><option value="CALL_BACK_LATER">Call back later</option></select></label><label class="field">Next follow-up<input class="input" type="date" data-next min="${new Date().toLocaleDateString('en-CA')}"></label></div><label class="field">Remark<textarea class="input" rows="2" maxlength="500" data-note></textarea></label><button type="button" class="btn primary" style="margin-top:12px" data-add>Add follow-up</button>`)}
      ${card('Follow-up history', (d.activities || []).map((a) => `<div style="border-left:3px solid var(--brand-500);padding:2px 0 2px 12px;margin-bottom:10px"><b>${esc(a.typeLabel || a.type)}${a.outcomeLabel ? ' · ' + esc(a.outcomeLabel) : ''}</b><br>${esc(a.note || '')}<br><small>${day(a.createdAt, true)} · ${esc(a.createdByName || 'System')}${a.nextFollowUpDate ? ' · next: ' + day(a.nextFollowUpDate) : ''}</small></div>`).join('') || '<p>No follow-ups yet.</p>')}
      ${answers.length ? card('Form answers', answers.map((a) => `<p><small>${esc(String(a.question).replace(/_/g, ' '))}</small><br><b>${esc(String(a.answer).replace(/_/g, ' '))}</b></p>`).join('')) : ''}
    </div>`);
    // left: kaam (follow-up, history); right: assign aur details
    const cards = [...body.querySelectorAll(':scope > section')], cols = KUI.el('<div class="lv-cols"><div></div><div></div></div>');
    cards.forEach((c, i) => cols.children[i === 2 || i === 3 ? 0 : 1].append(c));
    body.append(cols);
    const modal = KModal.open({ title: l.name || l.phone || 'Lead', icon: 'user', size: 'lg', body, footer: [{ label: 'Close' }] });
    const v = (k) => body.querySelector(`[data-${k}]`).value;
    let busy = false;
    const run = async (work) => {
      if (busy) return; busy = true;
      try { await work(); (modal?.close || (() => {})).call(modal, true); window.leadsRefresh?.(); await open(id); }
      catch (e) { api.showError(e); } finally { busy = false; }
    };
    body.querySelector('[data-save]').onclick = () => run(async () => {
      if (v('owner') !== String(l.ownerUserId || '')) await api.patch(base + '/owner', { ownerUserId: v('owner') ? Number(v('owner')) : null });
      if (v('stage') !== String(l.stageId)) await api.patch(base + '/status', { stageId: Number(v('stage')), lostReason: v('lost') || null });
    });
    body.querySelector('[data-add]').onclick = () => run(() => api.post(base + '/activities', { type: v('type'), outcome: v('outcome') || null, note: v('note'), nextFollowUpDate: v('next') || null }));
  }
  window.KLeadView.open = (id) => (window.DEMO ? demoView(id) : open(id).catch((e) => KunashApi.showError(e)));
})();

/* lead view ka look (demo drawer aur real overlay dono) */
document.head.insertAdjacentHTML('beforeend', `<style>
#modal-root [role=dialog]:has(.lv){max-width:min(1040px,96vw);width:96vw}
.lv-head{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:16px;border-radius:14px;background:var(--brand-50);margin-bottom:14px}
.lv-head h3{font-size:20px;font-weight:700;margin:0}.lv-head p{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 0}
.lv-head p span{font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;border:1px solid var(--brand-100);background:var(--card-solid)}
.lv-head nav{margin-left:auto;display:flex;gap:8px}
.lv-av,.lbody .avatar{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-size:20px;font-weight:700;color:#fff;background:linear-gradient(135deg,var(--brand-500),var(--brand-600))}
.lv-cols{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:14px;align-items:start}
@media (max-width:760px){.lv-cols{grid-template-columns:1fr}}
.lv .card,.lbody .kv2{border:1px solid var(--brand-100);border-radius:14px;box-shadow:none;padding:14px}
.lv .card-title,.lbody h4{font-size:12px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;margin:0 0 10px}
.lv small,.lbody .caption{opacity:.65}
.lbody .stg{display:flex;gap:4px;flex-wrap:wrap}.lbody .stg button{flex:1;border-radius:999px;padding:8px;border:1px solid var(--brand-100)}
.lbody .stg button.cur{background:var(--brand-500);color:#fff;font-weight:700}
.lbody .acts{display:flex;gap:8px;flex-wrap:wrap}
</style>`);
