/* Inline editing on purpose: a live preview must stay visible while you edit. Save / Reset use overlays.
   API: GET/PUT /api/agency/branding (multipart "data" + "logo" + "favicon"), POST /api/agency/branding/reset, POST /api/agency/domain-request */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, DEFAULT = '#F5A25D';
  let saved, f, files = {}, dirty = false;

  const card = (icon, title, inner) => `<section class="card"><h2 class="card-title row" style="gap:10px;margin-bottom:14px"><span class="k-tile" style="width:36px;height:36px;font-size:18px">${KIcon(icon)}</span>${title}</h2><div class="grid" style="gap:14px">${inner}</div></section>`;
  const fld = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" value="${esc(val || '')}" ${extra}><div class="err"></div></div>`;
  const area = (id, label, val) => `<div class="field"><label for="${id}">${label}</label><textarea class="textarea" id="${id}" rows="2">${esc(val || '')}</textarea></div>`;
  const picker = (id, label, hint) => `<div class="field"><span class="lbl">${label}</span><div class="k-img"><div class="pv" id="${id}-pv">${KIcon('image', 24)}</div><div><label class="btn sm" for="${id}">${KIcon('upload', 14)} Choose image</label><input id="${id}" class="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"><div class="help">${hint}</div><div class="err"></div></div></div></div>`;

  function build() {
    $('cards').innerHTML =
      card('building', 'Identity', fld('name', 'Agency name', f.name) + picker('logo', 'Logo', 'PNG, JPG, WEBP or SVG, up to 5 MB.') + picker('favicon', 'Favicon', 'Square image, up to 5 MB.')) +
      card('palette', 'Colours', `<div class="field"><label for="hex">Primary colour</label><div class="colorrow"><input type="color" id="pick" value="${f.primary}" aria-label="Pick colour"><input class="input" id="hex" value="${f.primary}" maxlength="7" style="max-width:140px"><button class="btn sm" id="defc">Use soft orange</button></div><div class="err"></div></div><div class="swatches" id="sw"></div><div id="cw"></div>`) +
      card('mail', 'Email sender', fld('emailFromName', 'Sender name', f.emailFromName) + fld('emailFrom', 'From address', f.emailFrom, 'type="email"') + fld('replyTo', 'Reply-to address', f.replyTo, 'type="email"')) +
      card('file', 'Report and invoice text', area('reportHeader', 'Report header', f.reportHeader) + area('reportFooter', 'Report footer', f.reportFooter) + area('invoiceHeader', 'Invoice header', f.invoiceHeader) + area('invoiceFooter', 'Invoice footer', f.invoiceFooter)) +
      card('globe', 'Domain', `<div class="field"><label for="sub">Your address</label><div class="row" style="gap:8px"><input class="input" id="sub" readonly value="${esc(f.subdomain || '')}"><button class="btn" id="copy">${KIcon('copy', 16)}Copy</button></div></div><div><button class="btn" id="cd">${KIcon(f.customDomainAllowed ? 'plug' : 'rocket', 16)}Request custom domain</button>${f.customDomainAllowed ? '' : '<span class="caption" style="margin-left:10px">Available on higher plans</span>'}</div>`) +
      `<div><button class="btn danger" id="reset">Reset to default</button></div>`;
    ['logo', 'favicon'].forEach((k) => { const i = $(k); i.onchange = () => { const x = i.files[0]; if (!x) return; const e = i.closest('.field').querySelector('.err');
      if (!/^image\//.test(x.type)) { e.textContent = 'Use an image file.'; return; } if (x.size > 5 * 1024 * 1024) { e.textContent = 'Image must be 5 MB or smaller.'; return; } e.textContent = ''; files[k] = x; $(k + '-pv').innerHTML = `<img alt="Preview" src="${URL.createObjectURL(x)}">`; touch(); render(); }; });
    ['name', 'emailFromName', 'emailFrom', 'replyTo', 'reportHeader', 'reportFooter', 'invoiceHeader', 'invoiceFooter'].forEach((k) => { $(k).oninput = () => { f[k] = $(k).value; touch(); render(); }; });
    const setColor = (v) => { f.primary = v; $('pick').value = v; $('hex').value = v; touch(); render(); };
    $('pick').oninput = () => setColor($('pick').value); $('defc').onclick = () => setColor(DEFAULT);
    $('hex').oninput = () => { const v = $('hex').value.trim(); const ok = /^#[0-9a-f]{6}$/i.test(v); $('hex').closest('.field').classList.toggle('invalid', !ok); $('hex').closest('.field').querySelector('.err').textContent = ok ? '' : 'Use a 6-digit colour like #F5A25D.'; if (ok) { f.primary = v; $('pick').value = v; touch(); render(); } };
    $('copy').onclick = () => { navigator.clipboard?.writeText(f.subdomain || ''); KModal.toast({ type: 'success', message: 'Address copied' }); };
    $('cd').onclick = () => (f.customDomainAllowed ? KModal.form({ title: 'Request custom domain', subtitle: 'We will email DNS steps', icon: 'globe', submitLabel: 'Send request', successMessage: 'Request sent', fields: [{ name: 'domain', label: 'Domain', required: true, help: 'For example crm.youragency.com', validate: (v) => (/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v) ? '' : 'Enter a valid domain name.') }], onSubmit: (v) => KunashApi.post('/api/agency/domain-request', v) }) : KModal.upgrade({ message: 'Custom domains are part of higher plans. Upgrade to use your own address.' }));
    $('reset').onclick = async () => { if (!(await KModal.confirm({ title: 'Reset branding?', message: 'Your logo, colours, email sender and texts go back to the defaults.', tone: 'danger', confirmLabel: 'Reset' }))) return; try { const r = await KunashApi.post('/api/agency/branding/reset'); apply(r); KModal.toast({ type: 'success', message: 'Branding reset' }); } catch (e) { KunashApi.showError(e); } };
    ['logo', 'favicon'].forEach((k) => { const p = saved[k + 'Path']; if (p) KunashApi.blobUrl(p).then((u) => { if (!files[k]) $(k + '-pv').innerHTML = `<img alt="" src="${u}">`; }).catch(() => {}); });
  }

  let logoUrl = '';
  function render() {
    const t = KUI.tints(f.primary), cw = [];
    if (KUI.contrast('#ffffff', t[500]) < 3) cw.push('White text on buttons will be hard to read with this colour. Try a darker shade.');
    if (KUI.contrast(t[600], t[100]) < 4.5) cw.push('Active menu text may be hard to read on its light background.');
    $('sw').innerHTML = [50, 100, 500, 600].map((k) => `<div><i style="background:${t[k]}"></i>${k}</div>`).join(''); $('cw').innerHTML = cw.map((m) => `<div class="warnbox" role="alert">${KIcon('alert', 16)} ${esc(m)}</div>`).join('');
    const st = `--brand-50:${t[50]};--brand-100:${t[100]};--brand-500:${t[500]};--brand-600:${t[600]}`, initial = esc(KUI.initials(f.name)), logo = files.logo ? URL.createObjectURL(files.logo) : logoUrl;
    const lg = logo ? `<img src="${logo}" alt="">` : `<span class="lg">${initial}</span>`;
    $('prev').innerHTML = `<div class="brand-col" style="${st}" role="img" aria-label="Preview of your branding">
      <div class="pv-card"><h4>Sidebar</h4><div class="pv-body"><div class="pv-side"><div class="pv-head" style="margin-bottom:6px">${lg}<b>${esc(f.name || 'Your agency')}</b></div><div class="pv-item on">Dashboard</div><div class="pv-item">Clients</div><div class="pv-item">Calendar</div></div></div></div>
      <div class="pv-card"><h4>Button</h4><div class="pv-body"><span class="pv-btn">Add client</span></div></div>
      <div class="pv-card"><h4>Report header</h4><div class="pv-body"><div class="pv-head">${lg}<div><b>${esc(f.name || 'Your agency')}</b><div class="caption">${esc(f.reportHeader || 'Monthly performance report')}</div></div></div><p class="caption" style="margin-top:8px">${esc(f.reportFooter || '')}</p></div></div>
      <div class="pv-card"><h4>Invoice header</h4><div class="pv-body"><div class="pv-head">${lg}<div><b>${esc(f.name || 'Your agency')}</b><div class="caption">${esc(f.invoiceHeader || 'Invoice')}</div></div></div><p class="caption" style="margin-top:8px">${esc(f.invoiceFooter || '')}</p></div></div></div>`;
  }
  function touch() { if (dirty) return; dirty = true; $('bar').innerHTML = `<div class="savebar" role="region" aria-label="Unsaved changes"><span><b>You have unsaved changes</b><br><small class="caption">Colours apply across the app after you save.</small></span><span class="row"><button class="btn" id="discard">Discard</button><button class="btn primary" id="save">Save changes</button></span></div>`;
    $('discard').onclick = () => { f = { ...saved }; files = {}; dirty = false; $('bar').innerHTML = ''; build(); render(); }; $('save').onclick = save; }
  async function save() {
    const t = KUI.tints(f.primary); if (!/^#[0-9a-f]{6}$/i.test(f.primary)) return KModal.toast({ type: 'error', message: 'Fix the colour first.' });
    if (!(await KModal.confirm({ title: 'Save branding?', message: 'Your team and clients will see the new colours and logo.', confirmLabel: 'Save' }))) return;
    const btn = $('save'); btn.disabled = true;
    try { const { logo, favicon } = files; const r = await KunashApi.upload('PUT', '/api/agency/branding', { name: f.name, primary: f.primary, colors: t, emailFromName: f.emailFromName, emailFrom: f.emailFrom, replyTo: f.replyTo, reportHeader: f.reportHeader, reportFooter: f.reportFooter, invoiceHeader: f.invoiceHeader, invoiceFooter: f.invoiceFooter }, { ...(logo ? { logo } : {}), ...(favicon ? { favicon } : {}) });
      apply(r || { ...f, colors: t }); KModal.toast({ type: 'success', message: 'Branding saved' }); KModal.confetti(); } catch (e) { btn.disabled = false; KunashApi.showError(e); }
  }
  function apply(r) { // save to session so every page picks it up, and paint the app now
    const s = KunashApi.session(); if (s) { s.agency = { ...s.agency, name: r.name || f.name, logoPath: r.logoPath ?? s.agency.logoPath, colors: r.colors || KUI.tints(r.primary || f.primary) }; localStorage.setItem('kunash.session', JSON.stringify(s)); }
    KUI.applyBrand(r.colors || KUI.tints(r.primary || f.primary)); saved = { ...saved, ...r }; f = { ...saved }; files = {}; dirty = false; $('bar').innerHTML = ''; boot();
  }
  async function boot() { build(); logoUrl = ''; render(); if (saved.logoPath) KunashApi.blobUrl(saved.logoPath).then((u) => { logoUrl = u; render(); }).catch(() => {}); }
  async function load() {
    $('cards').innerHTML = [1, 2, 3].map(() => '<div class="card"><div class="skel" style="height:120px"></div></div>').join('');
    try { saved = await KunashApi.get('/api/agency/branding'); saved.primary = saved.primary || DEFAULT; f = { ...saved }; boot(); }
    catch (e) { $('cards').innerHTML = `<div class="card k-state"><h3>We could not load branding</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();
