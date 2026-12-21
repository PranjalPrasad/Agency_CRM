/* KEmoji.mount(el, onPick): categories, search, skin tones, recently used */
(function () {
  const KEY = 'k-emoji-recent', TONES = ['✋', '✋🏻', '✋🏼', '✋🏽', '✋🏾', '✋🏿'];
  const recent = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  window.KEmoji = { mount(el, onPick) {
    const cats = window.KEMOJI_DATA; let tab = recent().length ? -1 : 0, tone = 0;
    el.innerHTML = `<div class="ep-top"><input class="input" type="search" placeholder="Search emoji" aria-label="Search emoji"><select class="select" aria-label="Skin tone">${TONES.map((t, i) => `<option value="${i}">${t}</option>`).join('')}</select></div>
      <div class="ep-tabs"><button type="button" data-t="-1" title="Recently used">🕘</button>${cats.map((c, i) => `<button type="button" data-t="${i}" title="${c.name}">${c.icon}</button>`).join('')}</div><div class="ep-grid"></div>`;
    const q = el.querySelector('input'), grid = el.querySelector('.ep-grid');
    function draw() {
      const s = q.value.trim().toLowerCase();
      const list = s ? cats.flatMap((c) => c.list).filter((e) => e[1].includes(s)) : tab < 0 ? recent().map((e) => [e, e, []]) : cats[tab].list;
      el.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', !s && +b.dataset.t === tab));
      grid.innerHTML = list.map((e) => { const ch = (tone && e[2][tone - 1]) || e[0]; return `<button type="button" data-e="${ch}" title="${e[1].split(' ').slice(0, 4).join(' ')}">${ch}</button>`; }).join('') || '<span class="count">No emoji found.</span>';
      grid.scrollTop = 0;
    }
    q.oninput = (ev) => { ev.stopPropagation(); draw(); };
    el.querySelector('select').onchange = (ev) => { tone = +ev.target.value; draw(); };
    el.onclick = (ev) => {
      const t = ev.target.closest('[data-t]'), b = ev.target.closest('[data-e]');
      if (t) { tab = +t.dataset.t; q.value = ''; draw(); }
      if (b) { try { localStorage.setItem(KEY, JSON.stringify([b.dataset.e, ...recent().filter((x) => x !== b.dataset.e)].slice(0, 40))); } catch (e) {} onPick(b.dataset.e); }
    };
    draw();
  } };
})();