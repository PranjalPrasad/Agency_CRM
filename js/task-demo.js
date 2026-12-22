/* Tasks DEMO data (sirf jab window.DEMO = true). Browser localStorage mein save hota hai. */
(function () {
  if (!window.DEMO) return;
  const api = window.KunashApi, orig = { get: api.get, post: api.post, put: api.put, patch: api.patch, getPage: api.getPage };
  const KEY = 'demo.tasks.v1';
  let list, loading;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} };
  const lookups = () => Promise.all([orig.get('/api/clients', { page: 0, size: 100000 }).then((r) => r.content), api.get('/api/users/options')]);
  const named = async (t) => { const [clients, users] = await lookups(); return { ...t, clientName: clients.find((c) => String(c.id) === String(t.clientId))?.name || '', assigneeName: users.find((u) => String(u.id) === String(t.assigneeId))?.name || '' }; };

  async function seed() {
    const [clients, users] = await lookups();
    const titles = ['Design festive carousel', 'Write ad copy', 'Monthly SEO report', 'Edit product reel', 'Set up Meta campaign', 'Client review call', 'Keyword research', 'Landing page banner'];
    list = Array.from({ length: 28 }, (_, i) => {
      const c = clients[i % 8], u = users[i % Math.min(users.length, 6)];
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
    return { content: list.map((t) => ({ ...t })), number: 0, size: list.length, totalElements: list.length, totalPages: 1 };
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