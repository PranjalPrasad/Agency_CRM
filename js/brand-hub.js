/* Brand Studio tabs */
(function () {
  const nav = document.getElementById('hub'); if (!nav) return;
  if (!KunashApi.can('AGENCY_ADMIN')) nav.querySelectorAll('[data-h]:not([data-h=profile])').forEach((b) => b.remove());
  const show = () => { const t = nav.querySelector(`[data-h="${location.hash.slice(1)}"]`)?.dataset.h || 'profile';
    nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.h === t));
    document.querySelectorAll('[data-s]').forEach((s) => (s.style.display = s.dataset.s === t ? '' : 'none')); };
  nav.onclick = (e) => { const b = e.target.closest('[data-h]'); if (b) location.hash = b.dataset.h; };
  addEventListener('hashchange', show); show();
})();