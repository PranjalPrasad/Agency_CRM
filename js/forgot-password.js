(async function () {
  await KAuth.init(); const $ = (id) => document.getElementById(id), f = $('f'), go = $('go'), errBox = $('formerr');
  f.onsubmit = async (e) => {
    e.preventDefault(); KAuth.clear(f); errBox.classList.add('hidden');
    if (KAuth.bad($('email'), /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($('email').value) ? '' : 'Enter a valid email address.')) return;
    KAuth.busy(go, true, 'Sending');
    try { await KunashApi.post('/api/auth/forgot-password', { email: $('email').value.trim() });
      $('card').innerHTML = `<div class="au-state"><span class="k-tile">✉️</span><h1 class="au-h">Check your email</h1><p class="muted">If an account exists for <b>${KUI.esc($('email').value)}</b>, a reset link is on its way. It works for 1 hour.</p><a class="btn w" href="index.html">Back to sign in</a></div>`; }
    catch (err) { KAuth.banner(errBox, err.message); KAuth.busy(go, false, 'Send reset link'); }
  };
})();
