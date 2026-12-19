/* js/auth-common.js : branding by host, session save, OTP input, password meter. Used by all public pages. */
(function () {
  const esc = KUI.esc;
  const COUNTRIES = [
    ['IN', 'India', 'INR', 'Asia/Kolkata', '+91'], ['US', 'United States', 'USD', 'America/New_York', '+1'], ['GB', 'United Kingdom', 'GBP', 'Europe/London', '+44'],
    ['AE', 'United Arab Emirates', 'AED', 'Asia/Dubai', '+971'], ['SA', 'Saudi Arabia', 'SAR', 'Asia/Riyadh', '+966'], ['SG', 'Singapore', 'SGD', 'Asia/Singapore', '+65'],
    ['AU', 'Australia', 'AUD', 'Australia/Sydney', '+61'], ['CA', 'Canada', 'CAD', 'America/Toronto', '+1'], ['DE', 'Germany', 'EUR', 'Europe/Berlin', '+49'],
    ['FR', 'France', 'EUR', 'Europe/Paris', '+33'], ['NL', 'Netherlands', 'EUR', 'Europe/Amsterdam', '+31'], ['ZA', 'South Africa', 'ZAR', 'Africa/Johannesburg', '+27']
  ];
  const A = {
    COUNTRIES, brand: null,
    async init() {
      try { A.brand = await KunashApi.get('/api/public/agency-by-host'); } catch (e) { A.brand = null; }
      const b = A.brand || { name: 'Your workspace' }; window.__brand = b;
      KunashApi.agency = () => ({ id: b.id, name: b.name, logoPath: b.logoPath, status: b.status });
      if (b.colors) Object.entries(b.colors).forEach(([k, v]) => document.documentElement.style.setProperty('--brand-' + k, v));
      document.querySelectorAll('[data-brand-name]').forEach((n) => (n.textContent = b.name));
      const slot = document.querySelector('[data-brand-logo]'); if (slot) { slot.textContent = KUI.initials(b.name); if (b.logoPath) KunashApi.blobUrl(b.logoPath).then((u) => { slot.outerHTML = `<img src="${u}" alt="">`; }).catch(() => {}); }
      document.title = `${window.PAGE?.title || ''} | ${b.name}`;
      const s = document.createElement('script'); s.src = 'component/chatbot.js'; document.body.appendChild(s); // help-only mode (PAGE.public)
      return b;
    },
    save(r, remember) {
      const session = { token: r.token, user: r.user, agency: r.agency, flags: r.flags, expiresAt: Date.now() + (remember ? 30 * 864e5 : 12 * 36e5) };
      localStorage.setItem('kunash.session', JSON.stringify(session));
    },
    home(role) { return role === 'SUPER_ADMIN' ? 'sa-agencies.html' : /^CLIENT_/.test(role) ? 'portal-home.html' : 'dashboard.html'; },
    banner(el, msg, kind = 'err') { el.className = 'au-alert ' + kind; el.innerHTML = esc(msg); el.classList.remove('hidden'); },
    pwToggle(btn, input) { btn.innerHTML = KIcon('eye', 18); btn.onclick = () => { const s = input.type === 'password'; input.type = s ? 'text' : 'password'; btn.setAttribute('aria-label', s ? 'Hide password' : 'Show password'); }; },
    strength(p) { let s = 0; if (p.length >= 8) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p) && p.length >= 10) s++; return p ? Math.max(1, s) : 0; },
    meter(input, el) { el.innerHTML = '<i></i><i></i><i></i><i></i>'; input.addEventListener('input', () => { el.dataset.s = A.strength(input.value); }); },
    otp(el, onDone) {
      el.className = 'otp'; el.innerHTML = Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" autocomplete="${i ? 'off' : 'one-time-code'}" aria-label="Digit ${i + 1}">`).join('');
      const ins = [...el.querySelectorAll('input')], val = () => ins.map((i) => i.value).join('');
      ins.forEach((inp, i) => {
        inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && ins[i + 1]) ins[i + 1].focus(); if (val().length === 6) onDone(val()); };
        inp.onkeydown = (e) => { if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus(); };
        inp.onpaste = (e) => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return; e.preventDefault(); t.split('').forEach((c, k) => (ins[k].value = c)); (ins[t.length] || ins[5]).focus(); if (t.length === 6) onDone(t); };
      });
      return { focus: () => ins[0].focus(), clear: () => { ins.forEach((i) => (i.value = '')); ins[0].focus(); } };
    },
    bad(input, msg) { const f = input.closest('.field'); f.classList.toggle('invalid', !!msg); const e = f.querySelector('.err'); if (e) e.textContent = msg || ''; return !!msg; },
    clear(form) { form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid')); },
    qs: (k) => new URLSearchParams(location.search).get(k),
    busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = on ? label + '...' : btn.dataset.l; },
    options(list, sel) { return list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join(''); }
  };
  window.KAuth = A;
})();
