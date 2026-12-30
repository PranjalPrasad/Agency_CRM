/* js/lead-store.js : DEMO MODE lead storage + history. Load after api.js.
   window.DEMO = false hone par yeh kuch nahi karta, real backend hi chalega. */
(function () {
  const K = window.KunashApi;
  if (!window.DEMO || !K) return;
  // demo: agency khud bhi dropdown mein, taaki uski leads add/import ho sakein
  const rawGet = K.get;
  K.get = async (path, ...rest) => {
    const out = await rawGet(path, ...rest);
    if (path !== '/api/clients/options') return out;
    localStorage.setItem('kunash.ownClient', '900000');
    return [{ id: 900000, name: window.KAccess?.agency?.()?.name || 'Agency' }, ...out.filter((c) => String(c.id) !== '900000')];
  };
  const orig = { get: K.get, post: K.post, put: K.put, patch: K.patch, getPage: K.getPage, upload: K.upload, download: K.download };
  const KEY = 'kunash.leads.v1';
  const STAGE = { NEW: 'New', CONTACTED: 'Contacted', QUALIFIED: 'Qualified', PROPOSAL: 'Proposal', WON: 'Won', LOST: 'Lost' };
  const HEAD = 'full_name,phone_number,email,city,campaign_name,created_time,which_type_of_home_are_you_looking_for?,what_is_your_approximate_budget?,when_would_you_prefer_to_visit_the_site?';
  let db = null, pending = {};
  const now = () => new Date().toISOString();
  const who = () => { try { return JSON.parse(localStorage.getItem('kunash.session')).user.name; } catch (e) { return 'Demo user'; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { db = null; throw new Error('Browser storage is full. This change was not saved.'); } };
  let seeding = false;
  async function load() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db) {
      seeding = true;
      const [seed, clients] = await Promise.all([(window.KAccess?.raw || orig).getPage('/api/leads', { size: 100 }), orig.get('/api/clients/options')]).finally(() => (seeding = false));
      db = { imports: [], leads: (seed.content || []).map((l, i) => ({ ...l, stage: String(l.stage || 'NEW').toUpperCase(), clientId: clients[i % clients.length].id, clientName: clients[i % clients.length].name, history: [{ at: l.receivedAt, by: 'System', text: 'Lead received' }], noteList: [], followups: [] })) };
      save();
    }
    return db;
  }
  const log = (l, text) => l.history.unshift({ at: now(), by: who(), text });
  const phoneKey = (p) => String(p || '').replace(/\D/g, '').slice(-10);
  const dupOf = (list, v) => list.find((l) => String(l.clientId) === String(v.clientId) && ((phoneKey(v.phone) && phoneKey(l.phone) === phoneKey(v.phone)) || (v.email && String(l.email || '').toLowerCase() === v.email.toLowerCase())));
  async function names(v) {
    const [c, u] = await Promise.all([orig.get('/api/clients/options'), orig.get('/api/users/options')]);
    const out = { ...v };
    if ('clientId' in v) out.clientName = (c.find((x) => String(x.id) === String(v.clientId)) || {}).name || '';
    if ('ownerId' in v) out.ownerName = (u.find((x) => String(x.id) === String(v.ownerId)) || {}).name || '';
    return out;
  }
  async function create(v, text) {
    const l = { ...(await names(v)), id: Math.max(0, ...db.leads.map((x) => +x.id)) + 1, stage: v.stage || 'NEW', receivedAt: v.receivedAt || now(), history: [], noteList: [], followups: [] };
    const team = (db.cfg || {}).team || [];
    if (!l.ownerId && team.length) { db.turn = (db.turn || 0) + 1; l.ownerId = team[(db.turn - 1) % team.length]; l.ownerName = (await names({ ownerId: l.ownerId })).ownerName; }
    log(l, text); db.leads.push(l); return l;
  }

  /* ---------- file reading: Meta CSV (UTF-16, tab), CSV, Excel ---------- */
  const norm = (h) => String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  function parseCsv(text) {
    const first = text.split(/\r?\n/)[0], sep = ['\t', ',', ';'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i];
      if (q && c !== undefined) { if (c !== '"') cur += c; else if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else if (c === '"' && !cur) q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === undefined || c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); if (row.some((x) => x.trim())) rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    return rows;
  }
  async function readRows(file) {
    const buf = await file.arrayBuffer();
    let rows;
    if (/\.xlsx?$/i.test(file.name)) {
      if (!window.XLSX) throw new Error('Excel reader did not load. Check your internet or upload a CSV.');
      const wb = XLSX.read(buf, { type: 'array' });
      rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '', blankrows: false });
    } else {
      const u = new Uint8Array(buf), enc = u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : u[0] === 0xfe && u[1] === 0xff ? 'utf-16be' : 'utf-8';
      rows = parseCsv(new TextDecoder(enc).decode(buf).replace(/^\ufeff/, ''));
    }
    const head = (rows.shift() || []).map(norm);
    return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? '').trim()])));
  }
  /* Hot = wants to visit now and shared a budget. Cold = outside Pune or only later. */
  function rate(r, city) {
    const find = (re) => { const k = Object.keys(r).find((x) => re.test(x)); return k ? String(r[k]).replace(/_/g, ' ') : ''; };
    const budget = find(/budget/), visit = find(/visit|when/);
    const asap = /as soon|7 days|asap|immediately/i.test(visit), noBudget = !budget || /pricing/i.test(budget);
    if (city && !/pune|pimpri|chinchwad|punawale|rahatani|wakad|hinjewadi|baner|kalewadi|pcmc|thergaon|ravet|aundh|nigdi|akurdi|bhosari/i.test(city)) return 'Cold';
    if (asap) return noBudget ? 'Warm' : 'Hot';
    if (/15 days/i.test(visit)) return 'Warm';
    return /upcoming|month|later/i.test(visit) ? 'Cold' : 'Warm';
  }
  const due = (l) => !['WON', 'LOST'].includes(l.stage) && l.nextFollowUpAt && new Date(l.nextFollowUpAt).toLocaleDateString('en-CA') <= new Date().toLocaleDateString('en-CA');
  const scored = (l) => Object.assign(l, { rating: l.rating || 'Warm', score: Math.min(100, ({ NEW: 10, CONTACTED: 25, QUALIFIED: 50, PROPOSAL: 70, WON: 100, LOST: 0 }[l.stage] || 0) + ({ Hot: 25, Warm: 10 }[l.rating] || 0) + (l.connects || 0) * 5) });
  function setStage(l, stage, reason) {
    if (stage === 'LOST') { reason = reason || prompt('Why was this lead lost?'); if (!reason) throw new Error('Stage not changed. A lost reason is needed.'); l.lostReason = reason; }
    log(l, `Stage changed from ${STAGE[l.stage]} to ${STAGE[stage]}${stage === 'LOST' ? ': ' + reason : ''}`); l.stage = stage;
  }
  async function update(id, fn, text) { await load(); const l = db.leads.find((x) => String(x.id) === String(id)); if (!l) throw new Error('Lead not found'); fn(l); if (text) log(l, text); save(); return l; }
  const config = async () => ({ team: [], max: 5, days: 2, ...(await load()).cfg });
  async function activity(id, type, outcome, note) {
    const c = await config();
    return update(id, (l) => {
      log(l, [type, outcome, note].filter(Boolean).join(': '));
      if (outcome !== 'No answer') { l.tries = 0; l.connects = (l.connects || 0) + 1; if (outcome === 'Interested') l.rating = 'Hot'; if (outcome === 'Not interested') l.rating = 'Cold'; return; }
      l.tries = (l.tries || 0) + 1;
      if (c.max && l.tries >= c.max && !['WON', 'LOST'].includes(l.stage)) setStage(l, 'LOST', 'Attempt limit reached');
      else l.nextFollowUpAt = new Date(Date.now() + c.days * 864e5).toISOString();
    });
  }
  function toLead(r, clientId) {
    const used = new Set(), get = (...ks) => { for (const k of ks) if (r[k]) { used.add(k); return r[k]; } return ''; };
    const name = get('full_name', 'name', 'lead_name', 'customer_name');
    const phone = get('phone_number', 'phone', 'mobile', 'mobile_number', 'contact_number', 'whatsapp_number').replace(/^p:/, '');
    const email = get('email', 'email_id'), company = get('company', 'company_name'), country = get('country') || 'IN';
    const campaignName = get('campaign_name', 'campaign'), date = get('created_time', 'created', 'date'), note = get('notes', 'note');
    const dm = date.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/), d = dm ? new Date(+dm[3], dm[2] - 1, +dm[1]) : new Date(date);
    const meta = ['ad_id', 'form_id', 'form_name', 'platform'].some((k) => k in r);
    used.add('city'); used.add('location');
    const answers = Object.keys(r).filter((k) => r[k] && !used.has(k) && !/^(id|is_organic|platform|lead_status|(ad|adset|campaign|form)_(id|name))$/.test(k)).map((k) => `${k.replace(/_/g, ' ')}: ${r[k].replace(/_/g, ' ')}`);
    const city = get('city', 'location'), rating = rate(r, city);
    return { name, phone, email, company, country, campaignName, clientId, source: meta ? 'META_FORM' : 'SHEET_IMPORT', receivedAt: date && !isNaN(d) ? d.toISOString() : now(), notes: [note, ...answers].filter(Boolean).join('\n'), raw: r, city, rating, nextFollowUpAt: rating === 'Cold' ? '' : now() };
  }

  K.upload = async (method, path, data, files, onProgress) => {
    if (path !== '/api/import/LEADS/preview') return orig.upload(method, path, data, files, onProgress);
    await load();
    const clientId = window.KLeadStore.importClient;
    if (!clientId) throw new Error('Choose the client first.');
    const rows = await readRows(files.file), errors = [], good = [], sample = [], seen = [...db.leads];
    rows.forEach((r, i) => {
      const l = toLead(r, clientId), bad = !l.name ? 'Name is missing' : !phoneKey(l.phone) && !l.email ? 'Phone or email is missing' : '';
      if (bad) return errors.push({ row: i + 2, message: bad });
      const dup = !!dupOf(seen, l); seen.push(l); good.push(l);
      sample.push({ name: l.name, phone: l.phone, email: l.email, source: l.source === 'META_FORM' ? 'Meta' : 'Sheet', status: dup ? 'Duplicate' : 'New', city: l.city, rating: l.rating, details: l.notes.replace(/\n/g, ', ') });
    });
    const importId = 'imp-' + Date.now();
    pending[importId] = { good, errors, file: files.file.name, total: rows.length };
    return { importId, total: rows.length, valid: good.length, invalid: errors.length, errors, sample };
  };

  K.post = async (path, body) => {
    if (path === '/api/import/LEADS/commit') {
      await load();
      const p = pending[body.importId];
      if (!p) throw new Error('Upload the file again.');
      let created = 0, skipped = p.errors.length;
      for (const v of p.good) {
        const old = dupOf(db.leads, v);
        if (old) { skipped++; (old.imports ||= []).push({ file: p.file, at: now(), raw: v.raw }); log(old, `Same person found again in ${p.file}. Existing details kept.`); }
        else { await create(v, `Imported from ${p.file}`); created++; }
      }
      db.imports.unshift({ at: now(), by: who(), file: p.file, total: p.total, created, skipped, errors: p.errors });
      save(); delete pending[body.importId];
      return { created, skipped };
    }
    if (!/^\/api\/leads(\/|$)/.test(path)) return orig.post(path, body);
    await load();
    if (path === '/api/leads') {
      if (dupOf(db.leads, body)) throw new Error('A lead with this phone or email already exists for this client.');
      const l = await create(body, 'Lead added manually'); save(); return l;
    }
    const [, , , id, sub] = path.split('/'), l = db.leads.find((x) => String(x.id) === id);
    if (!l) throw new Error('Lead not found');
    if (sub === 'notes') { l.noteList.unshift({ user: who(), createdAt: now(), text: body.text }); log(l, 'Note added: ' + body.text); }
    if (sub === 'followups') { l.followups.push({ ...body, id: Date.now(), done: false }); l.nextFollowUpAt = body.dueAt; log(l, 'Follow-up scheduled'); }
    save(); return l;
  };
  K.put = async (path, body) => {
    if (!/^\/api\/leads\//.test(path)) return orig.put(path, body);
    await load();
    const [, , , id, sub] = path.split('/'), l = db.leads.find((x) => String(x.id) === id);
    if (!l) throw new Error('Lead not found');
    const v = await names(body), changed = Object.keys(body).filter((k) => String(body[k] ?? '') !== String(l[k] ?? ''));
    Object.assign(l, v);
    if (changed.length) log(l, sub === 'owner' ? `Owner changed to ${l.ownerName}` : 'Updated: ' + changed.join(', '));
    save(); return l;
  };
  K.patch = async (path, body) => {
    if (!/^\/api\/leads\//.test(path)) return orig.patch(path, body);
    await load();
    const [, , , id, sub, fid] = path.split('/'), l = db.leads.find((x) => String(x.id) === id);
    if (!l) throw new Error('Lead not found');
    if (sub === 'stage') setStage(l, body.stage);
    if (sub === 'followups') { const f = l.followups.find((x) => String(x.id) === fid); if (f) { f.done = true; l.nextFollowUpAt = (l.followups.find((x) => !x.done) || {}).dueAt || ''; log(l, 'Follow-up completed'); } }
    save(); return l;
  };
  K.get = async (path, params) => {
    if (!/^\/api\/leads\//.test(path)) return orig.get(path, params);
    await load();
    const [, , , id, sub] = path.split('/'), l = db.leads.find((x) => String(x.id) === id);
    if (!l) throw new Error('Lead not found');
    scored(l);
    return sub === 'notes' ? l.noteList : sub === 'followups' ? l.followups : sub === 'activity' ? l.history : l;
  };
  K.getPage = async (path, opt = {}, signal) => {
    if (path !== '/api/leads' || seeding) return orig.getPage(path, opt, signal);
    await load();
    db.leads.forEach(scored);
    if (!opt.stage) window.KLeadStore.lastFilter = opt;
    const { view, show, page = 1, size = 10, sort = 'receivedAt,desc', q, from, to, ...f } = opt, term = String(q || '').toLowerCase();
    const own = view === 'CLIENTS' ? localStorage.getItem('kunash.ownClient') : null;
    const list = db.leads.filter((l) => !own || String(l.clientId) !== own).filter((l) => (!show || (show === 'due' ? due(l) : show === 'unassigned' ? !l.ownerName : l.score >= 60)) && Object.entries(f).every(([k, v]) => !v || String(l[k === 'country' ? 'country' : k]) === String(v)) && (!from || l.receivedAt.slice(0, 10) >= from) && (!to || l.receivedAt.slice(0, 10) <= to) && (!term || [l.name, l.company, l.phone, l.email].join(' ').toLowerCase().includes(term)));
    const [key, dir] = sort.split(',');
    list.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || '')) * (dir === 'desc' ? -1 : 1));
    return { content: list.slice((page - 1) * size, page * size), totalElements: list.length, totalPages: Math.ceil(list.length / size), number: page - 1, size };
  };
  K.download = async (path, params, filename) => {
    if (path !== '/api/import/LEADS/template') return orig.download(path, params, filename);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([HEAD + '\n'], { type: 'text/csv' })); a.download = 'leads-template.csv'; a.click();
  };
  window.KLeadStore = { importClient: null, lastFilter: {}, update, config, activity,
    all: async () => (await load()).leads.map(scored),
    setConfig: async (v) => { await load(); db.cfg = { ...db.cfg, ...v }; save(); },
    remove: async (id) => { await load(); const i = db.leads.findIndex((x) => String(x.id) === String(id)); if (i < 0) return; (db.deleted ||= []).push({ ...db.leads[i], deletedAt: now(), deletedBy: who() }); db.leads.splice(i, 1); save(); }, imports: async () => (await load()).imports };
})();