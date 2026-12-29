/* Agency profile: Razorpay (Agency Admin only).
   GET/PUT /api/agency/whatsapp-numbers {numbers:[{label,number}]} | GET/PUT /api/agency/razorpay {keyId,keySecret,webhookSecret} -> {keyId,isSet} */
(function () {
  const api = KunashApi, host = document.getElementById('connect');
  if (!host || !api.can('AGENCY_ADMIN')) return;
  const esc = KUI.esc, R = '/api/agency/razorpay', KEY = 'demo.connect.' + (api.agency()?.id || '');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const load = async (p) => (window.DEMO ? read()[p] || {} : (await api.get(p)) || {});
  /* demo: secrets are never stored in the browser */
  const save = async (p, v) => { if (String(api.agency()?.status).toUpperCase() === 'SUSPENDED') throw new Error('Workspace is suspended.'); if (!window.DEMO) return api.put(p, v); const d = read(); d[p] = p === R ? { keyId: v.keyId, isSet: true } : v; localStorage.setItem(KEY, JSON.stringify(d)); };
  const box = document.createElement('div'); box.style.cssText = 'display:grid;gap:16px;margin-top:16px'; host.appendChild(box);
  const card = (title, button, body) => `<section class="card"><div class="dh"><h2 class="card-title">${title}</h2><button type="button" class="btn primary" data-a="${button[0]}">${button[1]}</button></div>${body}</section>`;
  async function draw() {
    try {
      const r = await load(R);
      box.innerHTML = card('Razorpay', ['razor', r.isSet ? 'Update keys' : 'Connect'], `<p>${KUI.chip(r.isSet ? 'Connected' : 'Not connected', r.isSet ? 'ok' : 'draft')} <span class="muted">${esc(r.keyId || '')}</span></p>`);
      box.dataset.key = r.keyId || '';
    } catch (e) { box.innerHTML = `<section class="card"><p class="muted">${esc(e.message)}</p></section>`; }
  }
  box.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    KModal.form({ title: 'Razorpay keys', icon: 'wallet', submitLabel: 'Save', successMessage: 'Razorpay saved', fields: [{ name: 'keyId', label: 'Key ID', required: true, value: box.dataset.key }, { name: 'keySecret', label: 'Key secret', required: true }, { name: 'webhookSecret', label: 'Webhook secret' }],
      onSubmit: async (v) => { if (!/^rzp_(test|live)_\w+$/.test(v.keyId)) throw new Error('Key ID starts with rzp_test_ or rzp_live_.'); await save(R, v); await draw(); } });
  };
  draw();
})();