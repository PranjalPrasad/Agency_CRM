/* Tasks DEMO data (sirf jab window.DEMO = true). Browser localStorage mein save hota hai. */
(function () {
  if (!window.DEMO) return;
  const api = window.KunashApi, orig = { get: api.get, post: api.post, put: api.put, patch: api.patch, getPage: api.getPage };
  const KEY = 'demo.tasks.v1';
  let list, loading;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} };
  const lookups = () => Promise.all([(window.KAccess?.raw || orig).get('/api/clients', { page: 0, size: 100000 }).then((r) => r.content), api.get('/api/users/options')]);
  const named = async (t) => { const [clients, users] = await lookups(); return { ...t, clientName: clients.find((c) => String(c.id) === String(t.clientId))?.name || '', assigneeName: users.find((u) => String(u.id) === String(t.assigneeId))?.name || '' }; };

  async function seed() {
    const [clients, users] = await lookups();
    const titles = ['Design festive carousel', 'Write ad copy', 'Monthly SEO report', 'Edit product reel', 'Set up Meta campaign', 'Client review call', 'Keyword research', 'Landing page banner'];
    list = Array.from({ length: 28 }, (_, i) => {
      const c = clients[i % clients.length], u = users[i % Math.min(users.length, 6)];
      return { id: i + 1, title: titles[i % 8], description: '', clientId: c.id, clientName: c.name, assigneeId: u.id, assigneeName: u.name, priority: ['MEDIUM', 'HIGH', 'LOW', 'URGENT', 'MEDIUM'][i % 5],
        status: ['TODO', 'IN_PROGRESS', 'DONE'][(i + Math.floor(i / 7)) % 3], dueDate: KUI.ymd(new Date(Date.now() + ((i * 3) % 23 - 8) * 864e5)) };
    });
    save();
  }
  function ready() {
    if (!loading) loading = (async () => { try { list = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!list) await seed(); })();
    return loading;
  }
  const find = (path) => { const t = list.find((x) => String(x.id) === path.split('/')[3]); if (!t) throw new Error('Task not found'); return t; };

  api.getPage = async (path, p = {}, signal) => {
    if (path !== '/api/tasks') return orig.getPage(path, p, signal);
    await ready();
    const d = (t) => String(t.dueDate || '').slice(0, 10), now = KUI.ymd(new Date()), week = KUI.ymd(new Date(Date.now() + 7 * 864e5));
    const DUE = { overdue: (t) => d(t) && d(t) < now && t.status !== 'DONE', today: (t) => d(t) === now, week: (t) => d(t) >= now && d(t) <= week, none: (t) => !d(t) };
    const q = String(p.q || '').toLowerCase(), rank = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], [k, dir] = String(p.sort || 'dueDate,asc').split(',');
    const val = (t) => (k === 'priority' ? rank.indexOf(t.priority) : k === 'dueDate' ? d(t) || '9' : String(t.title).toLowerCase());
    const l = list.filter((t) => (!q || `${t.title} ${t.clientName} ${t.assigneeName}`.toLowerCase().includes(q)) && ['assigneeId', 'clientId', 'priority', 'status'].every((x) => !p[x] || String(t[x]) === String(p[x]))
      && (!p.due || DUE[p.due](t)) && (!p.dueFrom || d(t) >= p.dueFrom) && (!p.dueTo || (d(t) && d(t) <= p.dueTo))).sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * (dir === 'desc' ? -1 : 1));
    const size = p.size || 10, page = p.page || 1;
    return { content: l.slice((page - 1) * size, page * size).map((t) => ({ ...t })), number: page - 1, size, totalElements: l.length, totalPages: Math.max(1, Math.ceil(l.length / size)) };
  };
  api.post = async (path, body) => {
    if (path !== '/api/tasks') return orig.post(path, body);
    await ready(); list.unshift(await named({ ...body, id: list.reduce((m, t) => Math.max(m, t.id), 0) + 1 })); save(); return {};
  };
  api.put = async (path, body) => {
    if (!path.startsWith('/api/tasks/')) return orig.put(path, body);
    await ready(); const t = find(path); Object.assign(t, await named({ ...t, ...body })); save(); return {};
  };
  api.patch = async (path, body) => {
    if (!path.startsWith('/api/tasks/')) return orig.patch(path, body);
    await ready(); find(path).status = body.status; save(); return {};
  };
})();