/* js/lookups.js : cached option lists + a searchable combobox. Used by many pages. */
(function () {
  const esc = KUI.esc, cache = {};
  const get = (key, path, map) => (cache[key] ||= KunashApi.get(path).then((l) => (l || []).map(map)).catch(() => { delete cache[key]; return []; }));
  const KLookup = {
    users: () => get('u', '/api/users/options', (u) => ({ value: u.id, label: u.name })),
    clients: async () => { if (!window.DEMO) await KunashApi.get('/api/leads/own-client').catch(() => {}); return get('c', '/api/clients/options', (c) => ({ value: c.id, label: c.name })); },
    projects: () => get('p', '/api/projects/options', (p) => ({ value: p.id, label: p.name })),
    reset: () => Object.keys(cache).forEach((k) => delete cache[k]),
    /* combo(el, { fetch:(q)=>Promise<[{value,label}]>, onSelect(item|null), placeholder, value:{value,label} }) */
    combo(el, o) {
      el.classList.add('combo'); el.innerHTML = `<input class="input" role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" placeholder="${esc(o.placeholder || 'Search...')}"><ul class="combo-list hidden" role="listbox"></ul>`;
      const inp = el.querySelector('input'), ul = el.querySelector('ul'); let items = [], idx = -1;
      if (o.value) inp.value = o.value.label;
      const draw = () => { ul.innerHTML = items.length ? items.map((i, n) => `<li role="option" data-n="${n}" class="${n === idx ? 'sel' : ''}">${esc(i.label)}</li>`).join('') : '<li class="empty">No matches</li>'; };
      const open = () => { ul.classList.remove('hidden'); inp.setAttribute('aria-expanded', 'true'); }, close = () => { ul.classList.add('hidden'); inp.setAttribute('aria-expanded', 'false'); };
      const run = async () => { ul.innerHTML = '<li class="empty">Searching...</li>'; open(); try { items = await o.fetch(inp.value.trim()); } catch (e) { items = []; } idx = -1; draw(); };
      const pick = (i) => { inp.value = i.label; close(); o.onSelect && o.onSelect(i); };
      inp.oninput = KUI.debounce(() => { if (!inp.value.trim()) o.onSelect && o.onSelect(null); run(); }, 300); inp.onfocus = run;
      inp.onkeydown = (e) => { if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); pick(items[idx]); } else if (e.key === 'Escape') close(); };
      ul.onmousedown = (e) => { const li = e.target.closest('[data-n]'); if (li) pick(items[li.dataset.n]); };
      document.addEventListener('click', (e) => { if (!el.contains(e.target)) close(); });
      return { clear() { inp.value = ''; }, set(i) { inp.value = i ? i.label : ''; } };
    }
  };
  window.KLookup = KLookup;
})();
