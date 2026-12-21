/* component/media-picker.js : KMedia.thumb(path) and KMedia.pick({ multiple, max, clientId, onSelect(items) })
   GET /api/media (paged: page,size=24,q,type,clientId) -> { content:[{ id,name,path,thumbPath,type:'IMAGE'|'VIDEO',size }] } */
(function () {
  const esc = KUI.esc, io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); e.target._load && e.target._load(); } }), { rootMargin: '200px' }) : null;
  const KMedia = {
    /* lazy thumbnail with skeleton and a placeholder icon when it cannot load */
    thumb(path, { video = false, cls = 'ratio' } = {}) {
      const d = document.createElement('div'); d.className = `thumb skel ${cls}`; d.innerHTML = KIcon(video ? 'megaphone' : 'image', 28).replace('class="ic ', 'style="opacity:.0" class="ic ');
      d._load = () => { if (!path) { d.classList.remove('skel'); d.innerHTML = KIcon('image', 28); return; } KunashApi.blobUrl(path).then((u) => { d.classList.remove('skel'); d.innerHTML = `<img alt="" src="${u}">`; }).catch(() => { d.classList.remove('skel'); d.innerHTML = KIcon('image', 28); }); };
      io ? io.observe(d) : d._load(); return d;
    },
    size: (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'),
    pick({ multiple = true, max = 10, clientId, onSelect } = {}) {
      const sel = new Map(); const st = { page: 1, size: 24, q: '', type: '' };
      const b = document.createElement('div'); b.innerHTML = `<div class="row wrap" style="gap:10px;margin-bottom:14px"><div class="searchbox grow" style="position:relative;min-width:180px"><span style="position:absolute;left:12px;top:12px;color:var(--ink-400)">${KIcon('search', 16)}</span><input class="input" style="padding-left:38px" placeholder="Search media..." aria-label="Search media"></div><select class="select" style="width:140px" aria-label="Type"><option value="">All types</option><option value="IMAGE">Images</option><option value="VIDEO">Videos</option></select></div><div class="cards-grid" id="mg" aria-live="polite"></div><div id="mp"></div>`;
      const grid = b.querySelector('#mg'), pg = b.querySelector('#mp'), inp = b.querySelector('input'), ty = b.querySelector('select');
      const h = KModal.open({ variant: 'drawer', size: 'lg', title: 'Media library', subtitle: multiple ? `Choose up to ${max} files` : 'Choose a file', icon: 'image', body: b, footer: [{ label: 'Cancel' }, { label: 'Use selected', kind: 'primary', onClick: (m) => { if (!sel.size) return KModal.toast({ type: 'info', message: 'Pick at least one file.' }); onSelect && onSelect([...sel.values()]); m.close(true); } }] });
      const upd = () => { h.el.querySelector('.btn.primary').textContent = sel.size ? `Use selected (${sel.size})` : 'Use selected'; };
      async function load() {
        grid.innerHTML = Array.from({ length: 8 }, () => '<div class="skel ratio" style="border-radius:18px"></div>').join('');
        try { const r = await KunashApi.getPage('/api/media', { ...st, ...(clientId ? { clientId } : {}) }), l = r.content || [];
          grid.innerHTML = ''; if (!l.length) { grid.innerHTML = '<div class="k-state" style="grid-column:1/-1"><h3>No media yet</h3><p>Upload files in the Media Library first.</p></div>'; pg.innerHTML = ''; return; }
          l.forEach((m) => { const c = document.createElement('button'); c.type = 'button'; c.className = 'gcard'; c.style.cssText = 'text-align:left;padding:0;cursor:pointer'; c.setAttribute('aria-pressed', sel.has(m.id)); c.appendChild(KMedia.thumb(m.thumbPath || m.path, { video: m.type === 'VIDEO' }));
            const bd = document.createElement('div'); bd.className = 'body'; bd.innerHTML = `<b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.name)}</b><small class="caption">${KMedia.size(m.size || 0)}</small>`; c.appendChild(bd); if (sel.has(m.id)) c.style.outline = '2px solid var(--brand-500)';
            c.onclick = () => { if (sel.has(m.id)) { sel.delete(m.id); c.style.outline = ''; } else { if (!multiple) { sel.clear(); grid.querySelectorAll('.gcard').forEach((x) => (x.style.outline = '')); } if (sel.size >= max) return KModal.toast({ type: 'info', message: `You can pick up to ${max} files.` }); sel.set(m.id, m); c.style.outline = '2px solid var(--brand-500)'; } c.setAttribute('aria-pressed', sel.has(m.id)); upd(); }; grid.appendChild(c); });
          KPager.render(pg, r, ({ page }) => { st.page = page; load(); }, { key: 'picker' }); }
        catch (e) { grid.innerHTML = `<div class="k-state" style="grid-column:1/-1"><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; b.querySelector('#rt').onclick = load; }
      }
      inp.oninput = KUI.debounce(() => { st.q = inp.value.trim(); st.page = 1; load(); }, 400); ty.onchange = () => { st.type = ty.value; st.page = 1; load(); }; load(); return h;
    }
  };
  window.KMedia = KMedia;
})();
