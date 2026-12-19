(async function () {
  await KAuth.init(); const $ = (id) => document.getElementById(id), f = $('f'), go = $('go'), token = KAuth.qs('token'), errBox = $('formerr');
  KAuth.pwToggle($('pwt'), $('pw')); KAuth.meter($('pw'), $('meter'));
  const dead = (m) => { $('head').innerHTML = `<h1 class="au-h">Invite not available</h1><p class="muted">${KUI.esc(m)}</p><p style="margin-top:12px"><a href="login.html">Go to sign in</a></p>`; };
  if (!token) return dead('This invite link is incomplete. Ask your admin to send it again.');
  try {
    const i = await KunashApi.get('/api/auth/invite-info', { token });
    $('who').innerHTML = `You have been invited to <b>${KUI.esc(i.agencyName)}</b> as <span class="chip chip-brand">${KUI.esc(String(i.role).replace(/_/g, ' ').toLowerCase())}</span>`;
    if (i.name) $('name').value = i.name; f.classList.remove('hidden');
  } catch (e) { return dead(e.status === 410 ? 'This invite has expired. Ask your admin for a new one.' : 'We could not find this invite.'); }
  f.onsubmit = async (e) => {
    e.preventDefault(); KAuth.clear(f); errBox.classList.add('hidden');
    let bad = KAuth.bad($('name'), $('name').value.trim() ? '' : 'Enter your name.'); bad = KAuth.bad($('pw'), KAuth.strength($('pw').value) >= 3 && $('pw').value.length >= 8 ? '' : 'Use 8+ characters with upper and lower case letters and a number.') || bad; if (bad) return;
    KAuth.busy(go, true, 'Joining');
    try { const r = await KunashApi.post('/api/auth/accept-invite', { token, name: $('name').value.trim(), password: $('pw').value }); if (r && r.token) { KAuth.save(r, false); location.href = KAuth.home(r.user.role); } else location.href = 'login.html'; }
    catch (err) { KAuth.banner(errBox, err.message); }
    KAuth.busy(go, false, 'Join workspace');
  };
})();
