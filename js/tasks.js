/* API: GET /api/tasks | POST /api/tasks | PUT /api/tasks/{id} | PATCH /api/tasks/{id}/status */
(async function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER');
  const STATUS = [['TODO', 'To do'], ['IN_PROGRESS', 'In progress'], ['DONE', 'Completed']], SL = Object.fromEntries(STATUS), SC = { TODO: 'draft', IN_PROGRESS: 'info', DONE: 'ok' };
  const PRIO = { LOW: 'draft', MEDIUM: 'info', HIGH: 'warn', URGENT: 'err' };
  const title = (s) => String(s || '').charAt(0) + String(s || '').slice(1).toLowerCase();
  const day = (d) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d)) : 'No date');
  const today = () => KUI.ymd(new Date()), plus = (n) => KUI.ymd(new Date(Date.now() + n * 864e5));
  const due = (t) => String(t.dueDate || '').slice(0, 10);
  const late = (t) => due(t) && due(t) < today() && t.status !== 'DONE';

  const url = new URLSearchParams(location.search);
  const st = { view: url.get('view') || 'board', q: '', assigneeId: '', clientId: '', priority: '', status: '', due: '', sort: 'dueDate', dir: 1, page: 1, size: 10 };
  const shown = { TODO: 6, IN_PROGRESS: 6, DONE: 6 };
  let all = [], users = [], clients = [], month = new Date(), dragId = null; month.setDate(1);

  const DUE = { overdue: late, today: (t) => due(t) === today(), week: (t) => due(t) >= today() && due(t) <= plus(7), none: (t) => !due(t) };
  const filtered = () => all.filter((t) => (!st.q || `${t.title} ${t.clientName} ${t.assigneeName}`.toLowerCase().includes(st.q.toLowerCase()))
    && ['assigneeId', 'clientId', 'priority', 'status'].every((k) => !st[k] || String(t[k]) === st[k]) && (!st.due || DUE[st.due](t)));

  function kpis() {
    $('kpis').innerHTML = [['Total tasks', counts[0], 'clipboard'], ['To do', counts[1], 'tasks'], ['In progress', counts[2], 'edit'], ['Completed', counts[3], 'approve'], ['Overdue', counts[4], 'alert']]
      .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
  }

  const params = () => ({ q: st.q, assigneeId: st.assigneeId, clientId: st.clientId, priority: st.priority, status: st.status, due: st.due });
  const get = (p) => KunashApi.getPage('/api/tasks', { ...params(), ...p });
  let lanes = {}, info = {}, counts = [], seq = 0;
  async function fetchView() {
    const mine = ++seq;
    if (st.view === 'list') { info = await get({ page: st.page, size: st.size, sort: `${st.sort},${st.dir > 0 ? 'asc' : 'desc'}` }); if (mine === seq) all = info.content; }
    else if (st.view === 'calendar') { const y = month.getFullYear(), m = month.getMonth(), r = await get({ page: 1, size: 200, dueFrom: KUI.ymd(new Date(y, m, -6)), dueTo: KUI.ymd(new Date(y, m + 1, 14)) }); if (mine === seq) all = r.content; }
    else { const res = await Promise.all(STATUS.map(([k]) => (st.status && st.status !== k ? { content: [], totalElements: 0 } : get({ status: k, page: 1, size: shown[k], sort: 'dueDate,asc' })))); if (mine === seq) { STATUS.forEach(([k], i) => (lanes[k] = res[i].totalElements)); all = res.flatMap((r) => r.content); } }
    return mine === seq;
  }
  async function load() {
    $('view').innerHTML = '<div class="skel" style="height:240px"></div>';
    try {
      const n = (p) => KunashApi.getPage('/api/tasks', { page: 1, size: 1, ...p }).then((r) => r.totalElements);
      counts = await Promise.all([n({}), n({ status: 'TODO' }), n({ status: 'IN_PROGRESS' }), n({ status: 'DONE' }), n({ due: 'overdue' })]);
      kpis(); await draw(); }
    catch (e) { $('view').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
  }

  function form(t, preset = {}) {
    if (!canEdit) return;
    KModal.form({ variant: 'drawer', title: t ? 'Edit task' : 'New task', subtitle: 'Assign work and set a deadline', icon: 'tasks', submitLabel: t ? 'Save task' : 'Add task', successMessage: t ? 'Task updated' : 'Task added', fields: [
      { name: 'title', label: 'Title', required: true, value: t?.title, full: true }, { name: 'description', label: 'Description', type: 'textarea', value: t?.description },
      { name: 'clientId', label: 'Client', type: 'select', options: clients, value: t?.clientId }, { name: 'assigneeId', label: 'Assignee', type: 'select', options: users, value: t?.assigneeId },
      { name: 'priority', label: 'Priority', type: 'select', required: true, options: Object.keys(PRIO).map((v) => ({ value: v, label: title(v) })), value: t?.priority || 'MEDIUM' },
      { name: 'status', label: 'Status', type: 'select', required: true, options: STATUS.map(([value, label]) => ({ value, label })), value: t?.status || preset.status || 'TODO' },
      { name: 'dueDate', label: 'Due date', type: 'date', value: due(t || preset) }],
      onSubmit: async (v) => { await KunashApi[t ? 'put' : 'post'](t ? '/api/tasks/' + t.id : '/api/tasks', v); load(); } });
  }

  async function move(id, status) {
    const t = all.find((x) => String(x.id) === String(id));
    if (!t || t.status === status) return;
    try { await KunashApi.patch(`/api/tasks/${t.id}/status`, { status }); KModal.toast({ type: 'success', message: `Moved to ${SL[status]}` }); load(); }
    catch (e) { KunashApi.showError(e); }
  }

  const person = (t) => `<span class="who"><i>${esc(KUI.initials(t.assigneeName || '?'))}</i><span>${esc(t.assigneeName || 'Unassigned')}</span></span>`;
  const prio = (t) => KUI.chip(title(t.priority), PRIO[t.priority] || 'draft');

  /* ---------- board ---------- */
  const card = (t) => `<article class="tcard p-${esc(t.priority)}" draggable="${canEdit}" data-id="${esc(t.id)}" tabindex="0">
    <div class="tc-top">${prio(t)}${canEdit && t.status !== 'DONE' ? '<button type="button" class="tick" data-done title="Mark completed" aria-label="Mark completed">✓</button>' : ''}</div>
    <b>${esc(t.title)}</b><small class="client">${esc(t.clientName || 'No client')}</small>
    <div class="tc-foot">${person(t)}<span class="due ${late(t) ? 'late' : ''}">${KIcon('calendar', 12)} ${esc(day(t.dueDate))}</span></div></article>`;

  function board(rows) {
    $('view').innerHTML = '<div class="board">' + STATUS.filter(([k]) => !st.status || st.status === k).map(([k, label]) => {
      const list = rows.filter((t) => t.status === k);
      return `<div class="lane" data-s="${k}"><h3><i></i>${label}<em>${lanes[k] || 0}</em></h3>${list.map(card).join('') || '<p class="empty">No tasks here</p>'}
        ${lanes[k] > list.length ? `<button type="button" class="btn sm" data-more="${k}">Show more (${lanes[k] - list.length})</button>` : ''}
        ${canEdit ? `<button type="button" class="addrow" data-new="${k}">+ Add task</button>` : ''}</div>`;
    }).join('') + '</div>';
  }

  /* ---------- list ---------- */
  function list(rows) {
    const th = (label, key) => `<th>${key ? `<button type="button" data-sort="${key}">${label}${st.sort === key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</button>` : label}</th>`;
    $('view').innerHTML = rows.length ? `<div class="tw"><table class="tbl"><thead><tr>${th('Task', 'title')}${th('Client')}${th('Assignee')}${th('Priority', 'priority')}${th('Status')}${th('Due date', 'dueDate')}${canEdit ? th('Actions') : ''}</tr></thead><tbody>${rows.slice((st.page - 1) * st.size, st.page * st.size).map((t) => `<tr data-id="${esc(t.id)}">
      <td><b>${esc(t.title)}</b></td><td>${esc(t.clientName || '-')}</td><td>${person(t)}</td><td>${prio(t)}</td><td>${KUI.chip(SL[t.status] || t.status, SC[t.status] || 'draft')}</td><td class="${late(t) ? 'late' : ''}">${esc(day(t.dueDate))}</td>
      ${canEdit ? `<td><div class="ib"><button type="button" data-edit title="Edit" aria-label="Edit">${KIcon('edit', 15)}</button>${t.status !== 'DONE' ? '<button type="button" data-done title="Mark completed" aria-label="Mark completed">✓</button>' : ''}</div></td>` : ''}</tr>`).join('')}</tbody></table></div><div id="pg"></div>`
      : '<div class="k-state"><h3>No tasks found</h3><p>Change the filters or add a task.</p></div>';
    if (rows.length) KPager.render($('pg'), info, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; draw(); });
  }

  /* ---------- calendar ---------- */
  function calendar(rows) {
    const y = month.getFullYear(), m = month.getMonth(), lead = new Date(y, m, 1).getDay(), by = {};
    rows.forEach((t) => (by[due(t)] ||= []).push(t));
    $('view').innerHTML = `<div class="dh"><h2 class="card-title">${month.toLocaleString('en-IN', { month: 'long', year: 'numeric' })}</h2><div class="acts"><button class="btn" data-m="-1" aria-label="Previous month">${KIcon('left', 14)}</button><button class="btn" data-m="0">Today</button><button class="btn" data-m="1" aria-label="Next month">${KIcon('right', 14)}</button></div></div>
      <div class="k-scroll"><div class="cal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="wd">${d}</div>`).join('')}${Array.from({ length: 42 }, (_, i) => {
        const d = new Date(y, m, 1 - lead + i), k = KUI.ymd(d), items = by[k] || [];
        return `<div class="${d.getMonth() !== m ? 'out' : ''} ${k === today() ? 'today' : ''}"><span class="d">${d.getDate()}</span>${items.slice(0, 3).map((t) => `<button type="button" class="tp p-${esc(t.priority)}" data-id="${esc(t.id)}">${esc(t.title)}</button>`).join('')}${items.length > 3 ? `<small>+${items.length - 3} more</small>` : ''}</div>`;
      }).join('')}</div></div>`;
  }

  async function draw() {
    $('views').innerHTML = [['board', 'Board'], ['list', 'List'], ['calendar', 'Calendar']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${st.view === v}">${l}</button>`).join('');
    try { if (!(await fetchView())) return; } catch (e) { return KunashApi.showError(e); }
    ({ board, list, calendar }[st.view] || board)(all);
  }
  const reset = () => { st.page = 1; draw(); };

  $('view').onclick = (e) => {
    const x = (s) => e.target.closest(s);
    if (x('[data-more]')) { shown[x('[data-more]').dataset.more] += 10; return draw(); }
    if (x('[data-new]')) return form(null, { status: x('[data-new]').dataset.new });
    if (x('[data-m]')) { const n = Number(x('[data-m]').dataset.m); month = n ? new Date(month.getFullYear(), month.getMonth() + n, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); return draw(); }
    if (x('[data-sort]')) { const k = x('[data-sort]').dataset.sort; st.dir = st.sort === k ? -st.dir : 1; st.sort = k; return reset(); }
    const item = x('[data-id]'); if (!item) return;
    if (x('[data-done]')) return move(item.dataset.id, 'DONE');
    form(all.find((t) => String(t.id) === item.dataset.id));
  };
  $('view').onkeydown = (e) => { if (e.key === 'Enter' && e.target.classList.contains('tcard')) e.target.click(); };
  $('view').ondragstart = (e) => { const c = e.target.closest('.tcard'); if (c) { dragId = c.dataset.id; e.dataTransfer.setData('text/plain', dragId); c.classList.add('drag'); } };
  $('view').ondragend = (e) => { dragId = null; e.target.classList?.remove('drag'); document.querySelectorAll('.lane').forEach((l) => l.classList.remove('over')); };
  $('view').ondragover = (e) => { const l = e.target.closest('.lane'); if (l && dragId) { e.preventDefault(); document.querySelectorAll('.lane').forEach((x) => x.classList.toggle('over', x === l)); } };
  $('view').ondrop = (e) => { const l = e.target.closest('.lane'); if (l && dragId) { e.preventDefault(); move(dragId, l.dataset.s); } };

  const FIELDS = { fa: 'assigneeId', fc: 'clientId', fp: 'priority', fs: 'status', fd: 'due' };
  const options = (id, first, items) => { $(id).innerHTML = `<option value="">${first}</option>` + items.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); };
  Object.entries(FIELDS).forEach(([id, k]) => { $(id).onchange = (e) => { st[k] = e.target.value; reset(); }; });
  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); reset(); }, 400);
  $('clr').onclick = () => { Object.assign(st, { q: '', assigneeId: '', clientId: '', priority: '', status: '', due: '' }); ['q', ...Object.keys(FIELDS)].forEach((id) => { $(id).value = ''; }); reset(); };
  $('views').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { st.view = b.dataset.v; history.replaceState(null, '', '?view=' + st.view); draw(); } };
  $('add').onclick = () => form(); $('add').classList.toggle('hidden', !canEdit);
  $('exp').onclick = async () => {
    const rows = [];
    for (let p = 1, last = 1; p <= last; p++) { const r = await get({ page: p, size: 100 }); rows.push(...r.content); last = r.totalPages; }
    if (!rows.length) return KModal.toast({ type: 'error', message: 'No tasks to export' });
    const q = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const data = [['Task', 'Client', 'Assignee', 'Priority', 'Status', 'Due date'], ...rows.map((t) => [t.title, t.clientName, t.assigneeName, title(t.priority), SL[t.status], due(t)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + data.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'tasks.csv'; a.click(); URL.revokeObjectURL(a.href);
  };

  [users, clients] = await Promise.all([KLookup.users(), KLookup.clients()]);
  options('fa', 'All assignees', users.map((u) => [u.value, u.label]));
  options('fc', 'All clients', clients.map((c) => [c.value, c.label]));
  options('fp', 'All priorities', Object.keys(PRIO).map((v) => [v, title(v)]));
  options('fs', 'All statuses', STATUS);
  options('fd', 'Any due date', [['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Next 7 days'], ['none', 'No date']]);
  load();
})();