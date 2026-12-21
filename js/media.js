/* GET /api/media (paged: q,type,clientId,tag,minSize,maxSize) | POST /api/media (multipart data + files) | PUT /api/media/{id} | DELETE /api/media/{id} | GET /api/media/tags?clientId= */
(async function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE', 'DESIGNER'), MB = 1048576;
  const clients = await KLookup.clients().catch(() => []);
  const options = clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
  $('cl').insertAdjacentHTML('beforeend', options);
  const st = { page: 1, size: 20, q: '', type: '', clientId: '', tag: '', size_: '' }; let selMode = false, seq = 0; const sel = new Map();
  const ICON = { edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', del: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6' };
  const btn = (a, label) => `<button type="button" data-a="${a}" title="${label}" aria-label="${label}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[a]}"/></svg></button>`;
  const SZ = { small: { maxSize: MB }, mid: { minSize: MB, maxSize: 5 * MB }, large: { minSize: 5 * MB } };

  async function kpis() {
    const count = (type) => KunashApi.getPage('/api/media', { page: 1, size: 1, type }).then((r) => r.totalElements ?? '-').catch(() => '-');
    const [total, images, videos, u] = await Promise.all([count(''), count('IMAGE'), count('VIDEO'), KunashApi.get('/api/agency/usage').catch(() => null)]);
    const s = u && u.storageGb, used = s ? `${s.used} GB` : '-', free = !s ? '-' : s.limit == null ? 'Unlimited' : `${Math.max(0, +(s.limit - s.used).toFixed(2))} GB`;
    $('kpis').innerHTML = [['Total files', total, 'folder'], ['Images', images, 'image'], ['Videos', videos, 'megaphone'], ['Storage used', used, 'upload'], ['Storage left', free, 'layers']]
      .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${esc(String(v))}</b></div></div>`).join('');
  }
  async function tags() { try { const t = (await KunashApi.get('/api/media/tags', { clientId: st.clientId })) || []; $('tg').innerHTML = t.length ? `<button type="button" data-t="" aria-pressed="${!st.tag}">All</button>` + t.map((x) => `<button type="button" data-t="${esc(x)}" aria-pressed="${st.tag === x}">#${esc(x)}</button>`).join('') : ''; } catch (e) { $('tg').innerHTML = ''; } }

  const mark = () => { $('bd').textContent = `Delete selected (${sel.size})`; $('bd').disabled = !sel.size; };
  function card(m) {
    const c = document.createElement('div'); c.className = 'gcard'; c.appendChild(KMedia.thumb(m.thumbPath || m.path, { video: m.type === 'VIDEO' }));
    const b = document.createElement('div'); b.className = 'body';
    b.innerHTML = `<b title="${esc(m.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.name)}</b><div class="row between"><small class="caption">${KMedia.size(m.size || 0)} · ${esc(m.clientName || 'No client')}</small>${selMode || !canEdit ? '' : `<div class="ib">${btn('edit', 'Rename')}${btn('del', 'Delete')}</div>`}</div>`; c.appendChild(b);
    if (selMode) {
      const paint = () => { c.style.outline = sel.has(m.id) ? '2px solid var(--brand-500)' : ''; c.setAttribute('aria-pressed', sel.has(m.id)); };
      const toggle = () => { sel.has(m.id) ? sel.delete(m.id) : sel.set(m.id, m); paint(); mark(); };
      c.setAttribute('role', 'button'); c.tabIndex = 0; c.style.cursor = 'pointer'; c.onclick = toggle;
      c.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }; paint();
    } else b.onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'edit') rename(m); if (a === 'del') del([m]); };
    return c;
  }
  async function load() {
    const my = ++seq, g = $('mg'); g.innerHTML = Array.from({ length: 8 }, () => '<div class="skel ratio" style="border-radius:18px"></div>').join('');
    try {
      const r = await KunashApi.getPage('/api/media', { page: st.page, size: st.size, q: st.q, type: st.type, clientId: st.clientId, tag: st.tag, ...(SZ[st.size_] || {}) });
      if (my !== seq) return;
      const l = r.content || [];
      if (!l.length && st.page > 1) { st.page--; return load(); }
      g.innerHTML = '';
      if (!l.length) g.innerHTML = `<div class="k-state" style="grid-column:1/-1"><h3>${st.q || st.type || st.clientId || st.tag || st.size_ ? 'No files match' : 'Your library is empty'}</h3></div>`;
      l.forEach((m) => g.appendChild(card(m)));
      KPager.render($('pg'), { ...r, number: r.page ?? r.number }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; load(); });
    } catch (e) {
      if (my !== seq) return;
      g.innerHTML = `<div class="k-state" style="grid-column:1/-1"><h3>We could not load media</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('pg').innerHTML = ''; $('rt').onclick = load;
    }
  }
  const rename = (m) => KModal.form({ title: 'Rename file', subtitle: m.name, icon: 'edit', submitLabel: 'Save', successMessage: 'Saved', fields: [{ name: 'name', label: 'File name', required: true, value: m.name }, { name: 'tags', label: 'Tags', type: 'tags', value: m.tags || [] }], onSubmit: async (v) => { await KunashApi.put('/api/media/' + m.id, v); load(); tags(); } });
  async function del(list) { if (!(await KModal.confirm({ title: `Delete ${list.length} file${list.length > 1 ? 's' : ''}?`, message: 'Posts that already use these files keep their copy. This cannot be undone.', tone: 'danger', confirmLabel: 'Delete' }))) return;
    try { await Promise.all(list.map((m) => KunashApi.del('/api/media/' + m.id))); KModal.toast({ type: 'success', message: 'Deleted' }); sel.clear(); mark(); load(); kpis(); tags(); } catch (e) { KunashApi.showError(e); } }

  /* ----- upload popup: one request per file so each shows its own progress ----- */
  function add(files, list, clientId) {
    [...files].forEach(async (f) => {
      const img = /^image\//.test(f.type), vid = /^video\//.test(f.type); const row = document.createElement('div'); row.style.cssText = 'padding:10px 12px;border:1px solid var(--line);border-radius:10px';
      row.innerHTML = `<div class="row between"><span style="min-width:0;overflow-wrap:anywhere">${esc(f.name)}</span><small class="caption" data-s>Waiting</small></div><div class="k-prog"><i></i></div>`; list.appendChild(row); const s = row.querySelector('[data-s]'), bar = row.querySelector('i');
      const fail = (m) => { s.textContent = m; s.style.color = 'var(--fail-fg)'; if (!row.isConnected) KModal.toast({ type: 'error', message: `${f.name}: ${m}` }); };
      if (!img && !vid) return fail('Not an image or video'); if (img && f.size > 5 * MB) return fail('Images must be 5 MB or smaller'); if (vid && f.size > 100 * MB) return fail('Videos must be 100 MB or smaller');
      s.textContent = 'Uploading...';
      try { await KunashApi.upload('POST', '/api/media', { clientId: clientId || null }, { files: [f] }, (p) => { bar.style.width = Math.round(p * 100) + '%'; }); bar.style.width = '100%'; s.textContent = 'Done'; s.style.color = 'var(--ok-fg)'; load(); kpis(); tags(); }
      catch (e) { fail(e.message); }
    });
  }
  function upload() {
    const b = document.createElement('div'); b.style.cssText = 'display:grid;gap:14px';
    b.innerHTML = `<div class="field"><label for="uc">Client</label><select class="select" id="uc"><option value="">No client</option>${options}</select></div>
      <div class="drop"><p><b>Drag and drop files here</b></p><p class="muted">Images up to 5 MB. Videos up to 100 MB.</p><div class="row" style="justify-content:center;margin-top:10px"><label class="btn primary" for="mf">Choose files</label><input id="mf" class="sr-only" type="file" multiple accept="image/*,video/*"></div></div><div style="display:grid;gap:8px"></div>`;
    const uc = b.querySelector('#uc'), dz = b.querySelector('.drop'), mf = b.querySelector('#mf'), list = b.lastElementChild; uc.value = st.clientId;
    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); })); ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', (e) => add(e.dataTransfer.files, list, uc.value)); mf.onchange = () => { add(mf.files, list, uc.value); mf.value = ''; };
    KModal.open({ variant: 'drawer', size: 'md', title: 'Upload files', subtitle: 'Add images and videos to the library', icon: 'upload', body: b, footer: [{ label: 'Close' }] });
  }
  $('add').onclick = upload; if (!canEdit) { $('add').classList.add('hidden'); $('sel').classList.add('hidden'); }

  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); st.page = 1; load(); }, 400);
  $('cl').onchange = () => { st.clientId = $('cl').value; st.tag = ''; st.page = 1; load(); tags(); }; $('ty').onchange = () => { st.type = $('ty').value; st.page = 1; load(); }; $('sz').onchange = () => { st.size_ = $('sz').value; st.page = 1; load(); };
  $('tg').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { st.tag = b.dataset.t; st.page = 1; load(); tags(); } };
  $('sel').onclick = () => { selMode = !selMode; sel.clear(); $('sel').textContent = selMode ? 'Done' : 'Select'; $('bd').classList.toggle('hidden', !selMode || !canEdit); mark(); load(); };
  $('bd').onclick = () => del([...sel.values()]);
  kpis(); tags(); load();
})();