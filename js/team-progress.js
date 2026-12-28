/* GET /api/team/progress?from&to&page&size&sort&q -> paged [{ userId,name,role,tasksDone,tasksTotal,postsCreated,approvalsChased }] */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, iso = KUI.ymd, API = '/api/team/progress';
  const ago = (d) => iso(new Date(Date.now() - d * 864e5));
  const range = { from: ago(30), to: iso(new Date()) };
  const st = { page: 1, size: 10, sort: 'tasksDone,desc', q: '' };
  let seq = 0, tseq = 0, timer;

  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const role = (r) => esc(String(r || '').replace(/_/g, ' ').toLowerCase());
  const sum = (list, k) => list.reduce((n, u) => n + (Number(u[k]) || 0), 0);
  const empty = (title, msg) => `<div class="k-state"><h3>${title}</h3><p>${msg}</p></div>`;
  const status = (p) => (p >= 75 ? ['On track', 'chip-ok'] : p >= 50 ? ['At risk', 'chip-warn'] : ['Behind', 'chip-err']);

  async function overview() {
    const my = ++seq;
    $('kpis').innerHTML = '<div class="card skel" style="height:112px"></div>'.repeat(4);
    $('race').innerHTML = $('mix').innerHTML = '<div class="skel" style="height:260px"></div>';
    let list;
    try { list = (await KunashApi.getPage(API, { ...range, size: 100, sort: 'tasksDone,desc' })).content || []; }
    catch (e) {
      if (my !== seq) return;
      $('kpis').innerHTML = $('mix').innerHTML = '';
      $('race').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" id="retry">Retry</button></div>`;
      $('retry').onclick = overview; return;
    }
    if (my !== seq) return;
    const done = sum(list, 'tasksDone'), total = sum(list, 'tasksTotal'), rate = pct(done, total);

    $('kpis').innerHTML = [
      ['Tasks completed', done, 'tasks'], ['Completion rate', rate + '%', 'trend'],
      ['Posts created', sum(list, 'postsCreated'), 'pen']/* APPROVAL-SKIP , ['Approvals chased', sum(list, 'approvalsChased'), 'approve'] */
    ].map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');

    const top = [...list].sort((a, b) => pct(b.tasksDone, b.tasksTotal) - pct(a.tasksDone, a.tasksTotal) || b.tasksDone - a.tasksDone).slice(0, 6);
    $('race').innerHTML = top.length ? top.map((u, i) => {
      const p = pct(u.tasksDone, u.tasksTotal);
      return `<div class="lane${i ? '' : ' first'}"><span class="rank">${i + 1}</span><div class="who"><b>${esc(u.name)}</b><small>${role(u.role)}</small></div>
        <div class="road" role="img" aria-label="${p}% complete"><i style="width:${p}%"></i><span class="runner" style="left:${p}%">${KUI.avatar(u.name)}</span></div><span class="pct">${p}%</span></div>`;
    }).join('') : empty('No activity in this range', 'Try a longer date range.');

    const open = Math.max(0, total - done);
    $('mix').innerHTML = total ? `<div class="donut" style="background:conic-gradient(var(--brand-500) ${rate}%,var(--line) 0)"><span><b>${rate}%</b><small>completed</small></span></div>
      <div class="leg"><i style="background:var(--brand-500)"></i>Completed<b>${done}</b></div>
      <div class="leg"><i style="background:var(--line)"></i>Pending<b>${open}</b></div>
      <div class="leg"><i style="background:var(--ink-400)"></i>Team members<b>${list.length}</b></div>`
      : empty('No tasks yet', 'Assigned tasks will show here.');
  }

  const COLS = [['name', 'Member'], ['tasksDone', 'Tasks done'], ['', 'Completion'], ['postsCreated', 'Posts'], /* APPROVAL-SKIP ['approvalsChased', 'Approvals chased'],  */['', 'Status']];
  async function table() {
    const my = ++tseq; let r;
    try { r = await KunashApi.getPage(API, { ...st, ...range }); }
    catch (e) { if (my === tseq) { $('tw').innerHTML = empty('Could not load the team', esc(e.message)); $('pg').innerHTML = ''; } return; }
    if (my !== tseq) return;
    const rows = r.content || [];
    const head = COLS.map(([k, l]) => (k ? `<th><button data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>` : `<th>${l}</th>`)).join('');
    $('tw').innerHTML = rows.length ? `<table class="tbl"><thead><tr>${head}</tr></thead><tbody>${rows.map((u) => {
      const p = pct(u.tasksDone, u.tasksTotal), [label, cls] = status(p);
      return `<tr><td><div class="cell2">${KUI.avatar(u.name)}<div><b>${esc(u.name)}</b><small>${role(u.role)}</small></div></div></td>
        <td>${u.tasksDone} / ${u.tasksTotal}</td><td><div class="prog"><span><i style="width:${p}%"></i></span><b>${p}%</b></div></td>
        <td>${u.postsCreated}</td>${/* APPROVAL-SKIP `<td>${u.approvalsChased}</td>` */ ''}<td><span class="chip ${cls}">${label}</span></td></tr>`;
    }).join('')}</tbody></table>` : empty('No team members found', 'Change the search or date range.');
    KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
  }

  const refresh = () => { st.page = 1; overview(); table(); };
  const sync = () => { $('from').value = range.from; $('to').value = range.to; };
  const press = (btn) => $('seg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === btn));

  $('seg').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    press(b); range.from = ago(Number(b.dataset.d)); range.to = iso(new Date()); sync(); refresh();
  };
  ['from', 'to'].forEach((k) => ($(k).onchange = () => {
    range[k] = $(k).value; press(null);
    if (!range.from || !range.to) return;
    if (range.from > range.to) return KModal.toast({ type: 'error', message: 'The start date must be before the end date.' });
    refresh();
  }));
  $('q').oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = $('q').value.trim(); st.page = 1; table(); }, 300); };
  $('tw').onclick = (e) => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    st.sort = b.dataset.s + (st.sort === b.dataset.s + ',desc' ? ',asc' : ',desc'); st.page = 1; table();
  };
  sync(); refresh();
})();