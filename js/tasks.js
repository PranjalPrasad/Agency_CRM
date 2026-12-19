(async function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER');
  const STATUS = [['TODO', 'To do'], ['IN_PROGRESS', 'In progress'], ['DONE', 'Done']], PRIO = { LOW: 'draft', MEDIUM: 'info', HIGH: 'warn', URGENT: 'err' };
  const day = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : 'No date');
  const [users, clients] = await Promise.all([KLookup.users(), KLookup.clients()]);
  let view = new URLSearchParams(location.search).get('view') || 'board', table, month = new Date(); month.setDate(1);

  function taskForm(t, preset = {}) {
    KModal.form({ variant: 'drawer', title: t ? 'Edit task' : 'New task', subtitle: 'Keep work moving', icon: 'tasks', submitLabel: t ? 'Save task' : 'Add task', successMessage: t ? 'Task updated' : 'Task added', fields: [
      { name: 'title', label: 'Title', required: true, value: t?.title, full: true }, { name: 'description', label: 'Description', type: 'textarea', value: t?.description },
      { name: 'clientId', label: 'Client', type: 'select', options: clients, value: t?.clientId }, { name: 'assigneeId', label: 'Assignee', type: 'select', options: users, value: t?.assigneeId },
      { name: 'priority', label: 'Priority', type: 'select', required: true, options: Object.keys(PRIO), value: t?.priority || 'MEDIUM' }, { name: 'status', label: 'Status', type: 'select', required: true, options: STATUS.map(([v, l]) => ({ value: v, label: l })), value: t?.status || preset.status || 'TODO' },
      { name: 'dueDate', label: 'Due date', type: 'date', value: (t?.dueDate || preset.dueDate || '').slice(0, 10) }],
      onSubmit: async (v) => { await KunashApi[t ? 'put' : 'post'](t ? '/api/tasks/' + t.id : '/api/tasks', v); draw(); } });
  }
  const card = (t) => `<article class="tcard" draggable="${canEdit}" data-id="${esc(t.id)}" tabindex="0"><div class="row between"><b>${esc(t.title)}</b>${KUI.chip(String(t.priority || '').toLowerCase(), PRIO[t.priority] || 'draft')}</div>
    <div class="caption">${esc(t.clientName || 'No client')}</div><div class="meta"><span>${KIcon('calendar', 12)} ${day(t.dueDate)}</span><span class="cell2" style="gap:6px">${KUI.avatar(t.assigneeName || '?')}</span></div></article>`;
  const edit = (t) => canEdit && taskForm(t);

  async function board() {
    const el = $('view'); el.innerHTML = '<div class="board">' + STATUS.map(([k, l]) => `<div class="col" data-s="${k}"><h3>${l}<span class="caption" id="n-${k}">...</span></h3><div class="cards" id="c-${k}"><div class="skel" style="height:80px"></div></div></div>`).join('') + '</div>';
    const pages = {};
    const loadCol = async (k, page) => { const box = $('c-' + k);
      try { const r = await KunashApi.getPage('/api/tasks', { page, size: 10, status: k, sort: 'dueDate,asc' }); pages[k] = r; if (page === 1) box.innerHTML = ''; box.querySelector('.more')?.remove();
        box.insertAdjacentHTML('beforeend', (r.content || []).map(card).join('')); $('n-' + k).textContent = r.totalElements;
        if (!r.content.length && page === 1) box.innerHTML = '<p class="muted" style="padding:12px;text-align:center">Nothing here</p>';
        if (r.number + 1 < r.totalPages) { const b = document.createElement('button'); b.className = 'btn sm more'; b.textContent = 'Load more'; b.onclick = () => loadCol(k, page + 1); box.appendChild(b); } }
      catch (e) { box.innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn sm primary">Retry</button></div>`; box.querySelector('button').onclick = () => loadCol(k, 1); } };
    STATUS.forEach(([k]) => loadCol(k, 1));
    const cache = () => Object.values(pages).flatMap((p) => p.content || []);
    el.onclick = (e) => { const c = e.target.closest('.tcard'); if (c) edit(cache().find((t) => String(t.id) === c.dataset.id)); };
    el.onkeydown = (e) => { if (e.key === 'Enter' && e.target.classList.contains('tcard')) e.target.click(); };
    let dragId; el.ondragstart = (e) => { const c = e.target.closest('.tcard'); if (c) { dragId = c.dataset.id; c.classList.add('drag'); } }; el.ondragend = (e) => e.target.classList?.remove('drag');
    el.ondragover = (e) => { const c = e.target.closest('.col'); if (c && dragId) { e.preventDefault(); el.querySelectorAll('.col').forEach((x) => x.classList.toggle('over', x === c)); } };
    el.ondrop = async (e) => { const c = e.target.closest('.col'); el.querySelectorAll('.col').forEach((x) => x.classList.remove('over')); if (!c || !dragId) return; e.preventDefault();
      try { await KunashApi.patch(`/api/tasks/${dragId}/status`, { status: c.dataset.s }); KModal.toast({ type: 'success', message: 'Task moved' }); } catch (err) { KunashApi.showError(err); } dragId = null; board(); };
  }
  function list() {
    $('view').innerHTML = '<section class="card"><div id="tl"></div></section>';
    table = KTable.create({ el: '#tl', searchPlaceholder: 'Search tasks...', addLabel: 'New task', defaultSort: 'dueDate,asc', onAdd: canEdit ? () => taskForm() : null, onRowClick: edit, emptyState: { title: 'No tasks yet', message: 'Add a task to get your team moving.' },
      fetch: (p, s) => KunashApi.getPage('/api/tasks', p, s), filters: { title: 'Filter tasks', icon: 'filter', fields: [{ name: 'status', label: 'Status', type: 'select', options: STATUS.map(([v, l]) => ({ value: v, label: l })) }, { name: 'priority', label: 'Priority', type: 'select', options: Object.keys(PRIO) }, { name: 'assigneeId', label: 'Assignee', type: 'select', options: users }, { name: 'clientId', label: 'Client', type: 'select', options: clients }] },
      columns: [{ key: 'title', label: 'Task', sortable: true, render: (r) => `<b>${esc(r.title)}</b>` }, { key: 'client', label: 'Client', render: (r) => esc(r.clientName || '-') }, { key: 'assignee', label: 'Assignee', render: (r) => `<div class="cell2">${KUI.avatar(r.assigneeName || '?')}<span>${esc(r.assigneeName || 'Unassigned')}</span></div>` },
        { key: 'priority', label: 'Priority', sortable: true, render: (r) => KUI.chip(String(r.priority).toLowerCase(), PRIO[r.priority] || 'draft') }, { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).replace('_', ' ').toLowerCase(), r.status === 'DONE' ? 'ok' : r.status === 'IN_PROGRESS' ? 'info' : 'draft') }, { key: 'dueDate', label: 'Due', sortable: true, render: (r) => day(r.dueDate) }] });
  }
  async function calendar() {
    const el = $('view'), y = month.getFullYear(), m = month.getMonth(), first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), end = new Date(start.getTime() + 41 * 864e5), iso = (d) => d.toISOString().slice(0, 10);
    el.innerHTML = `<section class="card"><div class="row between" style="margin-bottom:14px"><h2 class="card-title">${month.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</h2><div class="row"><button class="btn sm" id="pm" aria-label="Previous month">${KIcon('left', 14)}</button><button class="btn sm" id="tm">Today</button><button class="btn sm" id="nm" aria-label="Next month">${KIcon('right', 14)}</button></div></div><div class="k-scroll"><div class="cal" id="cg"></div></div></section>`;
    $('pm').onclick = () => { month = new Date(y, m - 1, 1); calendar(); }; $('nm').onclick = () => { month = new Date(y, m + 1, 1); calendar(); }; $('tm').onclick = () => { month = new Date(); month.setDate(1); calendar(); };
    const g = $('cg'); g.innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="dh">${d}</div>`).join('') + '<div style="grid-column:1/-1"><div class="skel" style="height:200px"></div></div>';
    try { const r = await KunashApi.getPage('/api/tasks', { size: 200, from: iso(start), to: iso(end) }), by = {}; (r.content || []).forEach((t) => (by[String(t.dueDate).slice(0, 10)] ||= []).push(t)); const all = r.content || [];
      g.innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="dh">${d}</div>`).join('') + Array.from({ length: 42 }, (_, i) => { const d = new Date(start.getTime() + i * 864e5), k = iso(d); return `<div class="${d.getMonth() !== m ? 'out' : ''} ${k === iso(new Date()) ? 'today' : ''}"><span class="d">${d.getDate()}</span>${(by[k] || []).slice(0, 3).map((t) => `<button class="tp" data-id="${esc(t.id)}">${esc(t.title)}</button>`).join('')}${(by[k] || []).length > 3 ? `<span class="caption">+${by[k].length - 3} more</span>` : ''}</div>`; }).join('');
      g.onclick = (e) => { const b = e.target.closest('.tp'); if (b) edit(all.find((t) => String(t.id) === b.dataset.id)); };
    } catch (e) { g.innerHTML = `<div style="grid-column:1/-1" class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = calendar; }
  }
  function draw() { document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === view)); ({ board, list, calendar }[view] || board)(); }
  document.querySelector('.seg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; history.replaceState(null, '', '?view=' + view); draw(); };
  $('add').onclick = () => taskForm(); if (!canEdit) $('add').classList.add('hidden');
  draw();
})();
