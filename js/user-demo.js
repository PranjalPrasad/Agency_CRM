/* Users DEMO data (sirf jab window.DEMO = true). Browser localStorage mein save hota hai. */
(function () {
  if (!window.DEMO) return;
  const api = window.KunashApi, orig = { get: api.get, post: api.post, put: api.put, getPage: api.getPage };
  const KEY = 'demo.users.v1', LIMIT = 25;
  let list, loading;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} };
  const clientMap = async () => (await (window.KAccess?.raw || orig).get('/api/clients', { page: 0, size: 100000 })).content.map((c) => ({ id: c.id, name: c.name }));
  const fail = (message, field) => { const e = new Error(message); if (field) e.fields = { [field]: message }; throw e; };

  /* login banane ke liye: agency ke users KAccess db mein */
  const addLogin = (u) => { const K = window.KAccess, d = K.db(), mail = u.email.toLowerCase();
    if (d.agencies.some((a) => a.users.some((x) => x.email === mail))) return;
    d.agencies.find((a) => a.id === K.tid)?.users.push({ name: u.name, email: mail, role: u.role, clientId: u.clientId, pass: 'Demo@123' }); K.put(d); };

  async function seed() {
    const clients = await clientMap();
    const mine = window.KAccess?.agency();
    if (mine?.blank) { /* nayi agency: sirf uske apne log, doosri agency ka demo data nahi */
      list = mine.users.map((u, i) => ({ id: i + 1, name: u.name, email: u.email, role: u.role, status: 'ACTIVE', clients: clients.filter((c) => c.id === u.clientId), projectIds: [], lastLoginAt: null }));
      return save();
    }
    const names = ['Priya Kulkarni', 'Rohan Patil', 'Sneha Joshi', 'Amit Deshmukh', 'Kiran Pawar', 'Neha Shinde', 'Sagar More', 'Pooja Nair', 'Aditya Rao', 'Farah Khan', 'Manish Gupta', 'Ritu Sharma', 'Omkar Jadhav', 'Divya Iyer'];
    list = names.map((name, i) => {
      const status = i === 12 || i === 8 ? 'INVITED' : i === 13 ? 'INACTIVE' : 'ACTIVE';
      return { id: i + 1, name, email: name.toLowerCase().replace(' ', '.') + '@kunash.demo', role: i === 0 ? 'AGENCY_ADMIN' : ['EXECUTIVE', 'DESIGNER'][i % 2], status,
        clients: status === 'ACTIVE' && i ? [clients[i % clients.length]] : [], projectIds: [], lastLoginAt: status === 'INVITED' ? null : new Date(Date.now() - i * 864e5).toISOString() };
    });
    save();
  }
  function ready() {
    if (!loading) loading = (async () => { try { list = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!list) await seed(); })();
    return loading;
  }
  const find = (id) => list.find((u) => String(u.id) === String(id)) || fail('User not found');
  const used = () => list.filter((u) => u.status !== 'INACTIVE').length;
  const lastAdmin = (u) => u.role === 'AGENCY_ADMIN' && u.status === 'ACTIVE' && list.filter((x) => x.role === 'AGENCY_ADMIN' && x.status === 'ACTIVE').length === 1;
  const picked = async (ids) => (await clientMap()).filter((c) => (ids || []).map(String).includes(String(c.id)));

  api.get = async (path, params) => {
    if (path !== '/api/users/seats' && path !== '/api/users/options') return orig.get(path, params);
    await ready();
    return path.endsWith('seats') ? { used: used(), limit: LIMIT } : list.filter((u) => u.status === 'ACTIVE').map((u) => ({ id: u.id, name: u.name }));
  };
  api.getPage = async (path, p = {}, signal) => {
    if (path !== '/api/users') return orig.getPage(path, p, signal);
    await ready();
    const { page = 1, size = 10, sort = 'name,asc', q = '', role, status, clientId, userId, login } = p, [key, dir] = sort.split(',');
    const rows = list.filter((u) => (!q || `${u.name} ${u.email} ${u.role.replace('_', ' ')} ${u.clients.map((c) => c.name).join(' ')}`.toLowerCase().includes(q.toLowerCase())) && (!userId || String(u.id) === String(userId))
      && (!login || (login === 'never' ? !u.lastLoginAt : u.lastLoginAt && Date.now() - new Date(u.lastLoginAt) <= Number(login) * 864e5)) && (!role || u.role === role) && (!status || u.status === status) && (!clientId || u.clients.some((c) => String(c.id) === String(clientId))))
      .sort((a, b) => (dir === 'asc' ? 1 : -1) * String(a[key] || '').localeCompare(String(b[key] || '')));
    return { content: rows.slice((page - 1) * size, page * size), number: page - 1, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
  };
  api.post = async (path, body) => {
    if (!path.startsWith('/api/users/')) return orig.post(path, body);
    await ready();
    if (path === '/api/users/invite') {
      if (list.some((u) => u.email.toLowerCase() === body.email.trim().toLowerCase())) fail('Is email ka user pehle se hai.', 'email');
      if (used() >= LIMIT) fail('Seat limit poori ho gayi hai.');
      list.push({ id: list.reduce((m, u) => Math.max(m, u.id), 0) + 1, name: body.name.trim(), email: body.email.trim(), role: body.role, status: 'INVITED', clients: await picked(body.clientIds), projectIds: body.projectIds || [], lastLoginAt: null });
      addLogin({ name: body.name.trim(), email: body.email.trim(), role: body.role, clientId: Number(body.clientIds?.[0]) || undefined });
    } else {
      const [, , , id, act] = path.split('/'), u = find(id);
      if (act === 'deactivate') { if (lastAdmin(u)) fail('Aakhri active admin ko deactivate nahi kar sakte.'); u.status = 'INACTIVE'; u.clients = []; }
      if (act === 'transfer-clients') {
        const to = find(body.targetUserId), moving = u.clients.filter((c) => body.clientIds.map(String).includes(String(c.id)));
        to.clients = [...to.clients, ...moving.filter((c) => !to.clients.some((x) => x.id === c.id))];
        u.clients = u.clients.filter((c) => !moving.includes(c));
      }
    }
    save(); return {};
  };
  api.put = async (path, body) => {
    if (!path.startsWith('/api/users/')) return orig.put(path, body);
    await ready(); const u = find(path.split('/')[3]);
    if (lastAdmin(u) && body.role !== 'AGENCY_ADMIN') fail('Aakhri admin ka role nahi badal sakte.', 'role');
    Object.assign(u, { name: body.name.trim(), role: body.role, clients: await picked(body.clientIds), projectIds: body.projectIds || [] });
    save(); return {};
  };
})();