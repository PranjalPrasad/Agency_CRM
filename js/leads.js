/* Leads page: same layout as Clients. Every action opens in an overlay. */
(async function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE'), S = KLeadForm.STAGES;
  // agency ka apna record list banne se pehle ban jaye
  if (!window.DEMO) await KunashApi.get('/api/leads/own-client').catch(() => {});
  const [users, clients] = await Promise.all([KLookup.users(), KLookup.clients()]);
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d)) : '-');
  const st = { page: 1, size: 10, sort: 'receivedAt,desc' }, f = {}; let view = 'table', rows = [];
  const tone = { Hot: 'err', Warm: 'warn', Cold: 'info' };
  const opt = (all, list) => `<option value="">${all}</option>` + list.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
  const pairs = (a) => a.map(([value, label]) => ({ value, label }));
  const filters = { stage: ['All stages', pairs(S)], clientId: ['All clients', clients], source: ['All sources', pairs(KLeadForm.SOURCES)], ownerId: ['All owners', users], rating: ['Any interest', pairs([['Hot', 'Hot'], ['Warm', 'Warm'], ['Cold', 'Cold']])], show: ['All leads', pairs([['due', 'Follow-up due'], ['unassigned', 'Unassigned'], ['top', 'Top scored']])] };
  document.querySelectorAll('[data-f]').forEach((s) => { const [all, list] = filters[s.dataset.f]; s.setAttribute('aria-label', all); s.innerHTML = opt(all, list); s.onchange = () => { f[s.dataset.f] = s.value; st.page = 1; draw(); }; });

  async function stats() {
    const items = [['Total leads', '', 'users'], ['New', 'NEW', 'calendar'], ['Contacted', 'CONTACTED', 'clipboard'], ['Qualified', 'QUALIFIED', 'approve'], ['Won', 'WON', 'target']];
    const n = await Promise.all(items.map(([, stage]) => KunashApi.getPage('/api/leads', { view: window.leadView, clientId: window.leadClient, size: 1, stage }).then((r) => r.totalElements).catch(() => '-')));
    $('kpis').innerHTML = items.map(([label, , icon], i) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(icon, 18)}</span><div><small>${label}</small><br><b>${n[i]}</b></div></div>`).join('');
  }
  const COLS = [['name', 'Lead'], ['phone', 'Contact'], ['clientName', 'Client'], ['source', 'Source'], ['stage', 'Stage'], ['rating', 'Interest'], ['score', 'Score'], ['ownerName', 'Owner'], ['receivedAt', 'Received']];
  const cell = (l, k) => ({
    name: () => `<div class="cell2">${KUI.avatar(l.name)}<div><b>${esc(l.name)}</b><small>${esc(l.company || 'No company')}</small></div></div>`,
    phone: () => `${esc(l.phone || '-')}<small>${esc(l.email || '')}</small>`,
    source: () => KLeadForm.source(l.source), stage: () => KLeadForm.stageChip(l.stage),
    rating: () => KUI.chip(l.rating || 'Warm', tone[l.rating] || 'warn'), score: () => `<b>${l.score ?? '-'}</b>`,
    receivedAt: () => day(l.receivedAt) }[k]?.() ?? esc(l[k] || '-'));

  async function table() {
    const r = await KunashApi.getPage('/api/leads', { view: window.leadView, ...st, ...f });
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const head = COLS.map(([k, l]) => `<th><button data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
    $('tw').innerHTML = rows.length ? `<table class="tbl"><thead><tr>${head}<th>Actions</th></tr></thead><tbody>${rows.map((l) => `<tr data-id="${l.id}">${COLS.map(([k]) => `<td>${cell(l, k)}</td>`).join('')}<td><div class="ib"><button data-a="view" title="View" aria-label="View">${KIcon('eye', 15)}</button>${canEdit ? `<button data-a="edit" title="Edit" aria-label="Edit">${KIcon('edit', 15)}</button>` : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="k-state"><h3>No leads found</h3><p>Change the filters or add a lead.</p></div>';
    KPager.render($('pg'), { ...r, number: r.number }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; draw(); });
  }
  const more = {};
  async function board() {
    const res = await Promise.all(S.map(([k]) => (f.stage && f.stage !== k ? { content: [], totalElements: 0 } : KunashApi.getPage('/api/leads', { view: window.leadView, ...f, stage: k, sort: st.sort, page: 1, size: more[k] || 10 }))));
    rows = res.flatMap((r) => r.content); const total = Object.fromEntries(S.map(([k], i) => [k, res[i].totalElements]));
    $('bv').innerHTML = `<div class="lboard">${S.filter(([k]) => !f.stage || k === f.stage).map(([k, label]) => { const col = rows.filter((l) => l.stage === k); return `<div class="lcol" data-s="${k}"><h3><span>${label}</span><span>${total[k]}</span></h3>${col.map((l) => `<article class="lcard" draggable="${canEdit}" data-id="${l.id}" tabindex="0"><b>${esc(l.name)}</b><small class="caption">${esc(l.clientName || '')}</small><div class="meta">${KUI.chip(l.rating || 'Warm', tone[l.rating] || 'warn')}<span>${esc(l.ownerName || 'Unassigned')}</span></div></article>`).join('') || '<p class="muted">No leads</p>'}${total[k] > col.length ? `<button type="button" class="btn sm" data-more="${k}">Show more (${total[k] - col.length})</button>` : ''}</div>`; }).join('')}</div>`;
  }
  const draw = () => (view === 'table' ? table() : board()).catch((e) => KunashApi.showError(e));
  const refresh = (window.leadsRefresh = () => { stats(); draw(); });

  document.querySelector('.seg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; document.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('tw').classList.toggle('hidden', view !== 'table'); $('pg').classList.toggle('hidden', view !== 'table'); $('bv').classList.toggle('hidden', view !== 'board'); draw(); };
  $('tw').onclick = (e) => {
    const s = e.target.closest('[data-s]'); if (s) { st.sort = s.dataset.s + (st.sort === s.dataset.s + ',asc' ? ',desc' : ',asc'); return draw(); }
    const tr = e.target.closest('tr[data-id]'); if (!tr) return;
    if (e.target.closest('[data-a="edit"]')) KLeadForm.open(rows.find((l) => String(l.id) === tr.dataset.id), refresh); else KLeadView.open(tr.dataset.id);
  };
  const card = (e) => e.target.closest('.lcard'); let drag;
  $('bv').onclick = (e) => { const m = e.target.closest('[data-more]'); if (m) { more[m.dataset.more] = (more[m.dataset.more] || 10) + 10; return draw(); } if (card(e)) KLeadView.open(card(e).dataset.id); };
  $('bv').onkeydown = (e) => { if (e.key === 'Enter' && card(e)) KLeadView.open(card(e).dataset.id); };
  $('bv').ondragstart = (e) => { drag = card(e)?.dataset.id; };
  $('bv').ondragover = (e) => { if (e.target.closest('.lcol')) e.preventDefault(); };
  $('bv').ondrop = async (e) => { const c = e.target.closest('.lcol'); if (!c || !drag) return; e.preventDefault(); try { await KunashApi.patch(`/api/leads/${drag}/stage`, { stage: c.dataset.s }); refresh(); } catch (x) { KunashApi.showError(x); } drag = null; };
  $('q').oninput = KUI.debounce(() => { f.q = $('q').value.trim(); st.page = 1; draw(); }, 300);
  $('clr').onclick = () => { Object.keys(f).forEach((k) => delete f[k]); $('q').value = ''; document.querySelectorAll('[data-f]').forEach((s) => (s.value = '')); st.page = 1; draw(); };
  $('add').onclick = () => KLeadForm.open(null, refresh);
  $('imp').onclick = () => {
    KLeadImport.open(clients, refresh);
    // jis tab par ho, wahi business pehle se chuna hua
    const chosen = window.leadClient; if (!chosen) return;
    setTimeout(() => {
      const radio = document.querySelector('[name=whose][value=agency]');
      if (radio && chosen === window.ownLeadClient) return radio.click();
      const s = [...document.querySelectorAll('#modal-root select')].find((x) => [...x.options].some((o) => o.value === chosen));
      if (s) { s.value = chosen; s.dispatchEvent(new Event('change')); }
    }, 500);
  };
  $('hist').onclick = async () => {
    const list = window.KLeadStore ? await KLeadStore.imports() : [], b = document.createElement('div');
    b.innerHTML = list.length ? `<div class="tw"><table class="tbl"><thead><tr><th>File</th><th>By</th><th>Date</th><th>Rows</th><th>Added</th><th>Skipped</th></tr></thead><tbody>${list.map((x) => `<tr><td>${esc(x.file)}</td><td>${esc(x.by)}</td><td>${day(x.at)}</td><td>${x.total}</td><td>${x.created}</td><td>${x.skipped}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No sheets imported yet.</p>';
    KModal.open({ title: 'Import history', icon: 'clipboard', size: 'lg', body: b });
  };
  if (!canEdit) ['imp', 'add'].forEach((i) => $(i).classList.add('hidden'));
  refresh();
  const wanted = new URLSearchParams(location.search).get('id'); if (wanted) KLeadView.open(wanted);
})();
/* Tabs: All leads / Agency leads (apni) / Client leads */
(async () => {
  let me;
  try {
    me = window.DEMO ? { clientId: null, canManage: false } : await KunashApi.get('/api/leads/own-client');
  } catch (e) { return; } // client login ko ye tabs nahi dikhte
  let tries = 0;
  const wait = setInterval(() => {
    const select = document.querySelector('[data-f="clientId"]');
    if (!select || select.options.length < 1) { if (++tries > 50) clearInterval(wait); return; }
    clearInterval(wait);
    const agency = (window.KAccess?.agency?.()?.name || 'Agency').trim();
    // demo mein agency ke naam wala client apna maana jata hai
    const match = [...select.options].find((o) => o.value && o.text.toLowerCase().includes(agency.split(/\s+/)[0].toLowerCase()));
    const own = window.ownLeadClient = String(me.clientId || (window.DEMO ? '900000' : match?.value || 'agency-own'));
    if (window.DEMO) localStorage.setItem('kunash.ownClient', own);
    if (![...select.options].some((o) => o.value === own)) select.add(new Option(agency, own));
    const tab = (k, label) => `<button type="button" class="btn" data-view="${k}" aria-pressed="false">${label}</button>`;
    const bar = KUI.el(`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><div role="group" aria-label="Whose leads" style="display:flex;gap:8px;flex-wrap:wrap">${tab('ALL', 'All leads')}${tab('OWN', 'Agency leads')}${tab('CLIENTS', 'Client leads')}</div>${me.canManage ? '<button type="button" class="btn" data-sheet style="margin-left:auto">Google Sheet setup</button>' : ''}</div>`);
    const mark = (view) => bar.querySelectorAll('[data-view]').forEach((b) => { const on = b.dataset.view === view; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', on); });
    let byTab = false;
    select.addEventListener('change', () => {
      window.leadClient = select.value;
      if (!byTab) { window.leadView = ''; mark(select.value === own ? 'OWN' : select.value ? '' : 'ALL'); window.leadsRefresh(); }
    });
    document.getElementById('clr')?.addEventListener('click', () => { window.leadView = window.leadClient = ''; mark('ALL'); window.leadsRefresh(); });
    const show = (view) => {
      window.leadView = view === 'CLIENTS' ? 'CLIENTS' : '';
      byTab = true;
      select.value = view === 'OWN' ? own : '';
      select.dispatchEvent(new Event('change'));
      byTab = false;
      window.leadsRefresh();
      mark(view);
    };
    const newKey = async () => {
      if (!(await KModal.confirm({ title: 'Create a new key?', message: 'Sheets using the old key will stop sending leads.', confirmLabel: 'Create key' }))) return;
      try {
        const r = await KunashApi.post('/api/leads/sheet-key', {});
        KModal.open({ title: 'Copy the key now', body: KUI.el(`<label class="field">CRM_KEY (shown only once)<input class="input" readonly value="${KUI.esc(r.key)}"></label>`), footer: [{ label: 'Close' }] });
      } catch (e) { KunashApi.showError(e); }
    };
    bar.onclick = (e) => {
      const view = e.target.closest('[data-view]')?.dataset.view;
      if (view) return show(view);
      if (!e.target.closest('[data-sheet]')) return;
      const rows = [...select.options].filter((o) => o.value).map((o) => `<tr><td>${KUI.esc(o.text)}</td><td>${KUI.esc(o.value)}</td></tr>`).join('');
      KModal.open({ title: 'Google Sheet setup', body: KUI.el(`<div><p>Put the CLIENT_ID of the business in its sheet.</p><div style="max-height:240px;overflow:auto"><table class="tbl"><thead><tr><th>Business</th><th>CLIENT_ID</th></tr></thead><tbody>${rows}</tbody></table></div></div>`), footer: [{ label: 'Close' }, { label: 'Create key', kind: 'primary', onClick: (m) => { m.close(true); newKey(); } }] });
    };
    mark('ALL');
    document.getElementById('tw').before(bar);
  }, 200);
})();
