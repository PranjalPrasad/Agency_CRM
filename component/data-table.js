/* component/data-table.js : KTable.create({...})  ->  { reload(), setFilters(obj), getState() }
   columns:[{key,label,sortable,align,render(row)->html|Node, width}]
   fetch:(params)=>Promise<PageResponse>   e.g. (p)=>KunashApi.getPage('/api/clients', p)
   filters:{title,subtitle,icon,fields:[KModal.form fields]}   rowActions:[{label,icon,danger,show(row),onClick(row)}] */
(function () {
  const esc = KUI.esc;
  function create(o) {
    const el = typeof o.el === 'string' ? document.querySelector(o.el) : o.el, px = o.urlKey ? o.urlKey + '_' : '', id = o.urlKey || el.id || 'table';
    const url = new URLSearchParams(location.search), filterKeys = (o.filters?.fields || []).filter((f) => f.name).map((f) => f.name);
    const st = { page: Number(url.get(px + 'page')) || 1, size: Number(url.get(px + 'size')) || KPager.savedSize(id, 10), sort: url.get(px + 'sort') || o.defaultSort || '', q: url.get(px + 'q') || '', filters: {} };
    filterKeys.forEach((k) => { if (url.get(px + k)) st.filters[k] = url.get(px + k); });
    const sel = new Set(); let rows = [], ctrl, seq = 0;
    el.innerHTML = `<div class="k-toolbar"><div class="searchbox">${KIcon('search', 16)}<input class="input" type="search" placeholder="${esc(o.searchPlaceholder || 'Search...')}" aria-label="Search" value="${esc(st.q)}"></div><span class="sp"></span>
      ${o.filters ? `<button class="btn" data-a="filter">${KIcon('filter', 16)}Filters<span class="chip chip-brand hidden" data-fc></span></button>` : ''}
      ${o.onExport ? `<button class="btn" data-a="export">${KIcon('download', 16)}Export</button>` : ''}
      ${o.onAdd ? `<button class="btn primary" data-a="add">${KIcon('plus', 16)}${esc(o.addLabel || 'Add')}</button>` : ''}</div>
      <div class="k-bulk hidden"></div><div class="k-scroll"><table class="k-table"></table></div><div class="k-pager-slot"></div>`;
    const tbl = el.querySelector('table'), slot = el.querySelector('.k-pager-slot'), bulk = el.querySelector('.k-bulk'), q = el.querySelector('input[type=search]');
    const cols = o.columns, span = cols.length + (o.bulkActions ? 1 : 0) + (o.rowActions ? 1 : 0);

    const sync = () => { const p = new URLSearchParams(location.search); [px + 'page', px + 'size', px + 'sort', px + 'q', ...filterKeys.map((k) => px + k)].forEach((k) => p.delete(k));
      if (st.page > 1) p.set(px + 'page', st.page); if (st.size !== 10) p.set(px + 'size', st.size); if (st.sort) p.set(px + 'sort', st.sort); if (st.q) p.set(px + 'q', st.q);
      Object.entries(st.filters).forEach(([k, v]) => { if (v !== '' && v != null && !(Array.isArray(v) && !v.length)) p.set(px + k, v); });
      const s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); const n = Object.keys(st.filters).filter((k) => st.filters[k] && st.filters[k].length).length;
      const fc = el.querySelector('[data-fc]'); if (fc) { fc.textContent = n; fc.classList.toggle('hidden', !n); } };

    const head = () => `<thead><tr>${o.bulkActions ? `<th class="chk"><input type="checkbox" data-all aria-label="Select all rows"></th>` : ''}${cols.map((c) => {
      const on = st.sort.startsWith(c.key + ','), dir = on ? st.sort.split(',')[1] : '';
      return `<th style="${c.width ? 'width:' + c.width : ''}" class="${c.align === 'right' ? 'num' : ''}" ${c.sortable ? `aria-sort="${on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}"` : ''}>${c.sortable ? `<button data-sort="${c.key}">${esc(c.label)}${KIcon(on ? (dir === 'asc' ? 'up' : 'down') : 'sort', 14)}</button>` : esc(c.label)}</th>`; }).join('')}${o.rowActions ? '<th style="width:52px"><span class="sr-only">Actions</span></th>' : ''}</tr></thead>`;
    const skeleton = () => { tbl.innerHTML = head() + '<tbody>' + Array.from({ length: Math.min(st.size, 6) }, () => `<tr>${'<td><div class="skel" style="height:16px"></div></td>'.repeat(span)}</tr>`).join('') + '</tbody>'; slot.innerHTML = ''; };
    const state = (icon, title, msg, btn) => { tbl.innerHTML = head() + `<tbody><tr><td colspan="${span}"><div class="k-state"><div class="k-tile" style="width:64px;height:64px;border-radius:20px;background:var(--brand-100);box-shadow:none">${KIcon(icon, 28)}</div><h3>${esc(title)}</h3><p>${esc(msg)}</p>${btn || ''}</div></td></tr></tbody>`; slot.innerHTML = ''; };

    async function load() {
      const my = ++seq; ctrl && ctrl.abort(); ctrl = new AbortController(); sync(); skeleton(); sel.clear(); updBulk();
      try {
        const res = await o.fetch({ page: st.page, size: st.size, sort: st.sort, q: st.q, ...st.filters }, ctrl.signal); if (my !== seq) return;
        rows = res.content || [];
        if (!rows.length) { const e = o.emptyState || {}; const has = st.q || Object.keys(st.filters).length;
          state('search', has ? 'Nothing matches your search' : e.title || 'Nothing here yet', has ? 'Try a different search or clear the filters.' : e.message || 'Add your first record to get started.', !has && e.actionLabel ? `<button class="btn primary" data-a="empty">${KIcon('plus', 16)}${esc(e.actionLabel)}</button>` : ''); return; }
        tbl.innerHTML = head() + '<tbody>' + rows.map((r, i) => `<tr data-i="${i}" class="${o.onRowClick ? 'clickable' : ''}">${o.bulkActions ? `<td class="chk"><input type="checkbox" data-row="${i}" aria-label="Select row"></td>` : ''}${cols.map((c, ci) => `<td class="${c.align === 'right' ? 'num' : ''}" data-c="${ci}"></td>`).join('')}${o.rowActions ? `<td><button class="k-ibtn" style="width:34px;height:34px" data-menu="${i}" aria-label="Row actions" aria-haspopup="true">${KIcon('more', 16)}</button></td>` : ''}</tr>`).join('') + '</tbody>';
        tbl.querySelectorAll('tbody tr').forEach((tr) => { const r = rows[tr.dataset.i]; tr.querySelectorAll('td[data-c]').forEach((td) => { const c = cols[td.dataset.c]; const v = c.render ? c.render(r) : esc(r[c.key] ?? '-'); v instanceof Node ? td.appendChild(v) : (td.innerHTML = v); }); });
        o.onLoad && o.onLoad(rows, tbl); KPager.render(slot, res, ({ page, size }) => { st.page = page; st.size = size; load(); window.scrollTo({ top: el.offsetTop - 90, behavior: 'smooth' }); }, { key: id });
      } catch (e) { if (e.name === 'AbortError' || my !== seq) return; state('alert', 'We could not load this list', e.message || 'Please check your connection.', `<button class="btn primary" data-a="retry">Retry</button>`); }
    }
    function updBulk() { bulk.classList.toggle('hidden', !sel.size); if (!sel.size) return; bulk.innerHTML = `<span>${sel.size} selected</span>` + (o.bulkActions || []).map((b, i) => `<button class="btn sm" data-bulk="${i}">${esc(b.label)}</button>`).join(''); }
    function menu(btn, r) {
      document.querySelectorAll('.k-rowmenu').forEach((m) => m.remove());
      const m = document.createElement('div'); m.className = 'k-pop k-rowmenu'; m.setAttribute('role', 'menu'); const b = btn.getBoundingClientRect();
      m.style.cssText = `position:fixed;top:${Math.min(b.bottom + 4, innerHeight - 220)}px;right:${innerWidth - b.right}px;min-width:180px`;
      (o.rowActions || []).filter((a) => !a.show || a.show(r)).forEach((a) => { const i = document.createElement('button'); i.className = 'item'; i.setAttribute('role', 'menuitem'); i.innerHTML = KIcon(a.icon || 'circle', 16) + esc(a.label); if (a.danger) i.style.color = 'var(--fail-fg)'; i.onclick = () => { m.remove(); a.onClick(r, api); }; m.appendChild(i); });
      document.body.appendChild(m); const off = () => { m.remove(); document.removeEventListener('click', off); }; setTimeout(() => document.addEventListener('click', off), 0);
    }
    el.addEventListener('click', (e) => {
      const t = e.target, a = t.closest('[data-a]')?.dataset.a;
      if (a === 'retry') load(); else if (a === 'add') o.onAdd(api); else if (a === 'empty') o.emptyState.onAction?.(api); else if (a === 'export') o.onExport(st);
      else if (a === 'filter') KModal.form({ variant: 'drawer', title: o.filters.title || 'Filters', subtitle: o.filters.subtitle || 'Narrow down the list', icon: o.filters.icon || 'filter', submitLabel: 'Apply filters',
        fields: o.filters.fields.map((f) => ({ ...f, value: st.filters[f.name] ?? f.value })), onSubmit: async (v) => { st.filters = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x != null && x !== false && !(Array.isArray(x) && !x.length))); st.page = 1; load(); } });
      const s = t.closest('[data-sort]'); if (s) { const k = s.dataset.sort; st.sort = st.sort === k + ',asc' ? k + ',desc' : k + ',asc'; st.page = 1; load(); return; }
      const mb = t.closest('[data-menu]'); if (mb) { e.stopPropagation(); menu(mb, rows[mb.dataset.menu]); return; }
      const bk = t.closest('[data-bulk]'); if (bk) { o.bulkActions[bk.dataset.bulk].onClick([...sel].map((i) => rows[i]), api); return; }
      if (t.matches('[data-all]')) { tbl.querySelectorAll('[data-row]').forEach((c) => { c.checked = t.checked; t.checked ? sel.add(c.dataset.row) : sel.delete(c.dataset.row); }); updBulk(); return; }
      if (t.matches('[data-row]')) { t.checked ? sel.add(t.dataset.row) : sel.delete(t.dataset.row); updBulk(); return; }
      const tr = t.closest('tbody tr.clickable'); if (tr && !t.closest('a,button,input,select')) o.onRowClick(rows[tr.dataset.i], api);
    });
    q.oninput = KUI.debounce(() => { st.q = q.value.trim(); st.page = 1; load(); }, 400);
    const api = { reload: load, getState: () => ({ ...st }), setFilters(f) { st.filters = f; st.page = 1; load(); }, rows: () => rows };
    load(); return api;
  }
  window.KTable = { create };
})();
