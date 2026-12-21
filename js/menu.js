/* js/menu.js : KMenu.show(buttonEl, [{label, icon, danger, onClick}]) small floating action menu */
window.KPop = { show(btn, items) {
  document.querySelectorAll('.k-rowmenu').forEach((m) => m.remove()); const m = document.createElement('div'); m.className = 'k-pop k-rowmenu'; m.setAttribute('role', 'menu'); const b = btn.getBoundingClientRect();
  m.style.cssText = `position:fixed;top:${Math.min(b.bottom + 4, innerHeight - 260)}px;right:${Math.max(8, innerWidth - b.right)}px;min-width:190px`;
  items.filter((a) => a && a.show !== false).forEach((a) => { const i = document.createElement('button'); i.className = 'item'; i.setAttribute('role', 'menuitem'); i.innerHTML = KIcon(a.icon || 'circle', 16) + KUI.esc(a.label); if (a.danger) i.style.color = 'var(--fail-fg)'; i.onclick = () => { m.remove(); a.onClick(); }; m.appendChild(i); });
  document.body.appendChild(m); const off = () => { m.remove(); document.removeEventListener('click', off); }; setTimeout(() => document.addEventListener('click', off), 0); } };
