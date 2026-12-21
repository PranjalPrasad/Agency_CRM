(async function () {
  const brand = await KAuth.init(), $ = (id) => document.getElementById(id), f = $('f'), go = $('go'), errBox = $('formerr');
  const C = KAuth.COUNTRIES, cur = [...new Set(C.map((c) => c[2]))];
  let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch (e) { zones = [...new Set(C.map((c) => c[3]))]; }
  $('country').innerHTML = KAuth.options(C.map((c) => [c[0], c[1]]), 'IN');
  $('cur').innerHTML = KAuth.options(cur.map((c) => [c, c]), 'INR'); $('tz').innerHTML = KAuth.options(zones.map((z) => [z, z]), 'Asia/Kolkata');
  $('country').onchange = () => { const c = C.find((x) => x[0] === $('country').value); if (!c) return; $('cur').value = c[2]; $('tz').value = c[3]; $('cc').value = c[4]; };
  KAuth.pwToggle($('pwt'), $('pw')); KAuth.meter($('pw'), $('meter'));

  // live subdomain availability
  let subOk = false;
  $('sub-d').oninput = KUI.debounce(async () => {
    const v = $('sub-d').value.trim().toLowerCase(), h = $('subhelp'); subOk = false;
    if (!/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(v)) { h.textContent = 'Use 3 to 32 letters, numbers or dashes.'; h.style.color = ''; return; }
    h.textContent = 'Checking...';
    try { const r = await KunashApi.get('/api/public/subdomain-available', { name: v }); subOk = !!r.available; h.textContent = subOk ? 'Great, this address is available.' : 'This address is taken. Try another.'; h.style.color = subOk ? 'var(--ok-fg)' : 'var(--fail-fg)'; }
    catch (e) { h.textContent = 'Could not check right now.'; }
  }, 400);

  $('next').onclick = () => {
    KAuth.clear(f); let bad = KAuth.bad($('aname'), $('aname').value.trim() ? '' : 'Enter your agency name.');
    bad = KAuth.bad($('sub-d'), subOk ? '' : 'Pick an available subdomain.') || bad; if (bad) return;
    $('p1').classList.add('hidden'); $('p2').classList.remove('hidden'); $('s2').classList.add('on'); $('sub').textContent = 'Step 2 of 2: your admin account'; $('name').focus();
  };
  $('back').onclick = () => { $('p2').classList.add('hidden'); $('p1').classList.remove('hidden'); $('s2').classList.remove('on'); $('sub').textContent = 'Step 1 of 2: your agency'; };

  f.onsubmit = async (e) => {
    e.preventDefault(); if ($('p2').classList.contains('hidden')) return $('next').click();
    KAuth.clear(f); errBox.classList.add('hidden'); $('terr').textContent = '';
    const phone = $('cc').value.trim() + $('phone').value.replace(/\D/g, '');
    let bad = KAuth.bad($('name'), $('name').value.trim() ? '' : 'Enter your name.');
    bad = KAuth.bad($('email'), /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($('email').value) ? '' : 'Enter a valid email address.') || bad;
    bad = KAuth.bad($('phone'), /^\+[1-9]\d{7,14}$/.test(phone) ? '' : 'Enter a valid phone number.') || bad;
    bad = KAuth.bad($('pw'), KAuth.strength($('pw').value) >= 3 && $('pw').value.length >= 8 ? '' : 'Use 8+ characters with upper and lower case letters and a number.') || bad;
    if (!$('terms').checked) { $('terr').textContent = 'Please accept the terms to continue.'; $('terr').parentElement.classList.add('invalid'); bad = true; }
    if (bad) return; KAuth.busy(go, true, 'Creating');
    try {
      await KunashApi.post('/api/agencies/signup', { agency: { name: $('aname').value.trim(), subdomain: $('sub-d').value.trim().toLowerCase(), country: $('country').value, currency: $('cur').value, timeZone: $('tz').value },
        admin: { name: $('name').value.trim(), email: $('email').value.trim(), phone, password: $('pw').value }, acceptTerms: true });
      KModal.confetti();
      const b = document.createElement('div'); b.className = 'au-state'; b.innerHTML = `<span class="k-tile">✉️</span><h2>Check your email</h2><p class="muted">We sent a verification link to <b>${KUI.esc($('email').value)}</b>. Open it to activate your workspace.</p>`;
      KModal.open({ title: 'Workspace created', subtitle: 'Almost there', icon: 'rocket', size: 'sm', body: b, footer: [{ label: 'Go to sign in', kind: 'primary', onClick: () => { location.href = 'index.html'; } }] });
    } catch (err) { if (err.fields && err.fields.subdomain) { $('p2').classList.add('hidden'); $('p1').classList.remove('hidden'); KAuth.bad($('sub-d'), err.fields.subdomain); } else KAuth.banner(errBox, err.message); }
    KAuth.busy(go, false, 'Create workspace');
  };
})();
