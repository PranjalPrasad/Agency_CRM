(async function () {
  await KAuth.init(); const $ = (id) => document.getElementById(id), f = $('f'), go = $('go'), errBox = $('formerr'), token = KAuth.qs('token');
  KAuth.pwToggle($('pwt'), $('pw')); KAuth.meter($('pw'), $('meter'));
  const state = (icon, t, m, a) => { $('card').innerHTML = `<div class="au-state"><span class="k-tile">${icon}</span><h1 class="au-h">${t}</h1><p class="muted">${m}</p>${a}</div>`; };
  if (!token) return state('⚠️', 'This link is incomplete', 'Request a new reset link and try again.', '<a class="btn primary w" href="forgot-password.html">Request new link</a>');
  f.onsubmit = async (e) => {
    e.preventDefault(); KAuth.clear(f); errBox.classList.add('hidden');
    let bad = KAuth.bad($('pw'), KAuth.strength($('pw').value) >= 3 && $('pw').value.length >= 8 ? '' : 'Use 8+ characters with upper and lower case letters and a number.');
    bad = KAuth.bad($('pw2'), $('pw2').value === $('pw').value ? '' : 'Passwords do not match.') || bad; if (bad) return; KAuth.busy(go, true, 'Saving');
    try { await KunashApi.post('/api/auth/reset-password', { token, password: $('pw').value }); state('✅', 'Password updated', 'You can now sign in with your new password.', '<a class="btn primary w" href="index.html">Sign in</a>'); }
    catch (err) { if (err.status === 410 || err.code === 'TOKEN_EXPIRED') state('⌛', 'This link has expired', 'Request a new reset link to continue.', '<a class="btn primary w" href="forgot-password.html">Request new link</a>'); else { KAuth.banner(errBox, err.message); KAuth.busy(go, false, 'Save new password'); } }
  };
})();
