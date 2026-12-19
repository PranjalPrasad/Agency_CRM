(async function () {
  await KAuth.init(); const box = document.getElementById('box'), token = KAuth.qs('token');
  const show = (icon, title, msg, extra = '') => { box.innerHTML = `<span class="k-tile">${icon}</span><h1 class="au-h">${title}</h1><p class="muted">${msg}</p>${extra}`; };
  show('⏳', 'Verifying your email', 'This only takes a moment.');
  const resend = () => {
    show('✉️', 'Get a new link', 'Enter your email and we will send a fresh verification link.', '<div class="field" style="width:100%"><input class="input" id="re" type="email" placeholder="you@company.com" aria-label="Email"><div class="err"></div></div><button class="btn primary w" id="rb">Send new link</button>');
    document.getElementById('rb').onclick = async (e) => { const i = document.getElementById('re'); if (KAuth.bad(i, /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value) ? '' : 'Enter a valid email address.')) return;
      e.target.disabled = true; try { await KunashApi.post('/api/auth/resend-verification', { email: i.value.trim() }); show('✅', 'Link sent', 'Check your inbox. The link works for 24 hours.'); } catch (err) { e.target.disabled = false; KunashApi.showError(err); } };
  };
  if (!token) return show('⚠️', 'This link is incomplete', 'Open the verification link from your email again, or ask for a new one.', '<button class="btn primary w" id="rs">Resend link</button>'), (document.getElementById('rs').onclick = resend);
  try { await KunashApi.get('/api/auth/verify-email', { token }); show('🎉', 'Email verified', 'Your workspace is ready.', '<a class="btn primary w" href="login.html">Continue to sign in</a>'); KModal.confetti(); }
  catch (e) { show('⌛', e.status === 410 || e.code === 'TOKEN_EXPIRED' ? 'This link has expired' : 'We could not verify this link', 'Request a new link and try again.', '<button class="btn primary w" id="rs">Resend link</button>'); document.getElementById('rs').onclick = resend; }
})();
