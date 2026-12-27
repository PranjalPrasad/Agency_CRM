(async function () {
  await KAuth.init();
  const $ = (id) => document.getElementById(id), f = $('f'), go = $('go'), errBox = $('formerr');
  KAuth.pwToggle($('pwt'), $('pw'));

  function finish(r) { KAuth.save(r, $('rem').checked); location.href = KAuth.home(r.user.role); }

  function openMfa(mfaToken) {
    const body = document.createElement('div');
    body.innerHTML = '<p class="muted" style="text-align:center">Enter the 6-digit code from your authenticator app.</p><div id="otp"></div><div id="merr" class="au-alert err hidden" role="alert"></div><p class="muted" style="text-align:center"><span id="timer"></span> <button class="btn ghost sm" id="resend" disabled>Resend code</button></p>';
    const h = KModal.open({ title: 'Two-step verification', subtitle: 'One more step to keep your workspace safe', icon: '🔐', size: 'sm', body, footer: [{ label: 'Cancel', kind: 'secondary' }] });
    let busy = false;
    const otp = KAuth.otp(body.querySelector('#otp'), async (code) => {
      if (busy) return; busy = true;
      try { const r = await KunashApi.post('/api/auth/mfa', { mfaToken, code }); h.close(true); finish(r); }
      catch (e) { KAuth.banner(body.querySelector('#merr'), e.message || 'That code did not work. Try again.'); otp.clear(); }
      busy = false;
    });
    otp.focus();
    let left = 30; const t = body.querySelector('#timer'), rs = body.querySelector('#resend');
    const tick = () => { t.textContent = left ? `Resend in ${left}s` : ''; rs.disabled = left > 0; if (left) { left--; setTimeout(tick, 1000); } };
    tick();
    rs.onclick = async () => { try { await KunashApi.post('/api/auth/mfa/resend', { mfaToken }); KModal.toast({ type: 'success', message: 'A new code is on its way.' }); left = 30; tick(); } catch (e) { KunashApi.showError(e); } };
  }

  f.onsubmit = async (e) => {
    e.preventDefault(); KAuth.clear(f); errBox.classList.add('hidden'); $('suspended').classList.add('hidden');
    let bad = KAuth.bad($('email'), /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($('email').value) ? '' : 'Enter a valid email address.');
    bad = KAuth.bad($('pw'), $('pw').value ? '' : 'Enter your password.') || bad; if (bad) return;
    KAuth.busy(go, true, 'Signing in');
    try {
      const r = await KunashApi.post('/api/auth/login', { email: $('email').value.trim(), password: $('pw').value, remember: $('rem').checked });
      if (r.mfaRequired) openMfa(r.mfaToken); else finish(r);
    } catch (err) {
      if (err.code === 'WORKSPACE_SUSPENDED') $('suspended').classList.remove('hidden');
      else KAuth.banner(errBox, err.status === 401 ? 'Email or password is not correct.' : err.message);
      if (err.code === 'EMAIL_NOT_VERIFIED') errBox.insertAdjacentHTML('beforeend', ' <a href="verify-email.html">Get a new link</a>');
    }
    KAuth.busy(go, false, 'Sign in');
  };
})();