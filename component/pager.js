/* component/pager.js : KPager.render(containerEl, pageResponse, onChange, {key})
   pageResponse = { content, number (0-based), size, totalElements, totalPages }
   onChange({ page (1-based), size }) */
(function () {
  const SIZES = [10, 20, 50, 100];
  function savedSize(key, def) { try { return Number(localStorage.getItem('kunash.pagesize.' + key)) || def; } catch (e) { return def; } }
  function render(el, res, onChange, opts = {}) {
    const total = res.totalElements ?? 0, size = res.size || 10, cur = (res.number ?? 0) + 1, pages = Math.max(res.totalPages || Math.ceil(total / size) || 1, 1);
    const from = total ? (cur - 1) * size + 1 : 0, to = Math.min(cur * size, total);
    let nums = [];
    if (pages <= 5) nums = Array.from({ length: pages }, (_, i) => i + 1);
    else { let s = Math.max(1, Math.min(cur - 2, pages - 4)); nums = Array.from({ length: 5 }, (_, i) => s + i); }
    const btn = (label, page, { dis, icon, current } = {}) => `<button type="button" data-p="${page}" ${dis ? 'disabled' : ''} ${current ? 'aria-current="page"' : ''} aria-label="${icon ? label : 'Page ' + label}">${icon ? KIcon(icon, 16) : label}</button>`;
    el.className = 'k-pager'; el.setAttribute('role', 'navigation'); el.setAttribute('aria-label', 'Pagination');
    el.innerHTML = `<div class="muted" aria-live="polite">Showing ${from}-${to} of ${total}</div>
      <div class="pages">${btn('First page', 1, { dis: cur === 1, icon: 'first' })}${btn('Previous page', cur - 1, { dis: cur === 1, icon: 'left' })}
        ${nums[0] > 1 ? '<span class="muted">…</span>' : ''}${nums.map((n) => btn(n, n, { current: n === cur })).join('')}${nums[nums.length - 1] < pages ? '<span class="muted">…</span>' : ''}
        ${btn('Next page', cur + 1, { dis: cur === pages, icon: 'right' })}${btn('Last page', pages, { dis: cur === pages, icon: 'last' })}</div>
      <label class="muted row" style="gap:8px">Rows <select aria-label="Rows per page">${SIZES.map((s) => `<option ${s === size ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`;
    el.querySelector('.pages').onclick = (e) => { const b = e.target.closest('button[data-p]'); if (b && !b.disabled) onChange({ page: Number(b.dataset.p), size }); };
    el.querySelector('select').onchange = (e) => { const s = Number(e.target.value); if (opts.key) try { localStorage.setItem('kunash.pagesize.' + opts.key, s); } catch (x) {} onChange({ page: 1, size: s }); };
  }
  window.KPager = { render, savedSize };
})();
