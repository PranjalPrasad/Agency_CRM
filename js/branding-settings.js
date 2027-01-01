/* API: GET/PUT /api/agency/branding (multipart "data" + "logo" + "favicon"), POST /api/agency/branding/reset, POST /api/agency/domain-request */
(function () {
  if (!KunashApi.can('AGENCY_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, DEFAULT = '#E8630A';
  const TEXT = ['name', 'emailFromName', 'emailFrom', 'replyTo', 'reportHeader', 'reportFooter', 'invoiceHeader', 'invoiceFooter'];
  const PRESETS = [['Sunset', DEFAULT], ['Ocean', '#2563EB'], ['Growth', '#15803D'], ['Creator', '#7C3AED'], ['Bold', '#DB2777'], ['Teal', '#0F766E']];
  const TABS = [['identity', 'Identity'], ['colours', 'Colours'], ['email', 'Email'], ['docs', 'Reports & invoices'], ['domain', 'Domain']];
  const VIEWS = [['app', 'Workspace'], ['login', 'Login'], ['mail', 'Email'], ['report', 'Report'], ['invoice', 'Invoice']];
  let saved, f, files = {}, urls = {}, dirty = false, demo = false, tab = KunashApi.user().role === 'SUPER_ADMIN' ? 'identity' : 'email', view = KunashApi.user().role === 'SUPER_ADMIN' ? 'app' : 'mail';
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v), isMail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const demoKey = () => 'kunash.branding.' + (KunashApi.agency().id || 'demo');
  const toast = (type, message) => KModal.toast({ type, message });
  const dataUrl = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const src = (k) => urls[k] || saved[k + 'Url'] || '';

  const fld = (id, label, hint, type = 'text') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" type="${type}" placeholder="${esc(hint)}" value="${esc(f[id] || '')}"><div class="err"></div></div>`;
  const area = (id, label, hint) => `<div class="field"><label for="${id}">${label}</label><textarea class="textarea" id="${id}" rows="2" maxlength="200" placeholder="${esc(hint)}">${esc(f[id] || '')}</textarea></div>`;
  const picker = (k, label, hint) => `<div class="bk-drop" data-drop="${k}"><div class="bk-thumb" id="${k}-pv">${KIcon('image', 22)}</div><div><b>${label}</b><small>${hint}</small><label class="btn sm" for="${k}">${KIcon('upload', 14)} Choose or drop file</label><input id="${k}" class="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"><div class="bk-err" id="${k}-err" role="alert"></div></div></div>`;

  function build() {
    const panes = {
      identity: fld('name', 'Agency name', 'Your agency name') + picker('logo', 'Logo', 'Shown in the sidebar, emails and documents') + picker('favicon', 'Favicon', 'Square icon for the browser tab'),
      colours: `<div class="bk-chips" role="group" aria-label="Colour themes">${PRESETS.map(([n, c]) => `<button type="button" data-c="${c}" style="--c:${c}"><i></i>${n}</button>`).join('')}</div>
        <div class="field"><label for="hex">Primary colour</label><div class="bk-row"><input type="color" id="pick" value="${f.primary}" aria-label="Pick colour"><input class="input" id="hex" value="${f.primary}" maxlength="7"></div><div class="err"></div></div><div class="bk-sw" id="sw"></div><div id="cw"></div>`,
      email: fld('emailFromName', 'Sender name', 'e.g. Team at your agency') + fld('emailFrom', 'From address', 'hello@youragency.com', 'email') + fld('replyTo', 'Reply-to address', 'support@youragency.com', 'email'),
      docs: area('reportHeader', 'Report header', 'Monthly performance report') + area('reportFooter', 'Report footer', 'Thank you for growing with us') + area('invoiceHeader', 'Invoice header', 'Tax invoice') + area('invoiceFooter', 'Invoice footer', 'Payment due within 7 days'),
      domain: `<div class="field"><label for="sub">Your workspace address</label><div class="bk-row"><input class="input" id="sub" readonly value="${esc(f.subdomain || '')}" placeholder="Not assigned yet"><button class="btn" id="copy" ${f.subdomain ? '' : 'disabled'}>Copy</button></div></div>
        <div><button class="btn primary" id="cd">Request custom domain</button>${f.customDomainAllowed ? '' : '<p class="caption">Available on higher plans.</p>'}</div>
        <div class="bk-danger"><div><b>Reset branding</b><small>Go back to the default look.</small></div><button class="btn danger" id="reset">Reset</button></div>`
    };
    $('panes').innerHTML = TABS.map(([k]) => `<div class="bk-pane" data-pane="${k}">${panes[k]}</div>`).join('');
    TEXT.forEach((k) => { if ($(k)) $(k).oninput = () => { f[k] = $(k).value; $(k).closest('.field').classList.remove('invalid'); const e = $(k).closest('.field').querySelector('.err'); if (e) e.textContent = ''; touch(); render(); }; });
    ['logo', 'favicon'].forEach((k) => {
      $(k).onchange = () => take(k, $(k).files[0]);
      const d = document.querySelector(`[data-drop="${k}"]`);
      d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); };
      d.ondragleave = () => d.classList.remove('over');
      d.ondrop = (e) => { e.preventDefault(); d.classList.remove('over'); take(k, e.dataTransfer.files[0]); };
    });
    document.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => colour(b.dataset.c)));
    $('pick').oninput = () => colour($('pick').value);
    $('hex').oninput = () => { const v = $('hex').value.trim(), field = $('hex').closest('.field'); field.classList.toggle('invalid', !isHex(v)); field.querySelector('.err').textContent = isHex(v) ? '' : 'Use a 6-digit colour like #E8630A.'; f.primary = v; touch(); if (isHex(v)) { $('pick').value = v; render(); } };
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(f.subdomain); toast('success', 'Address copied'); } catch (e) { $('sub').select(); toast('error', 'Press Ctrl+C to copy the selected address.'); } };
    $('cd').onclick = domain; $('reset').onclick = reset;
    if (KunashApi.user().role !== 'SUPER_ADMIN') $('reset').style.display = 'none';
    show();
  }

  function take(k, file) {
    if (!file) return;
    const limit = demo ? 1 : 5;
    const msg = !/^image\//.test(file.type) ? 'Use an image file.' : file.size > limit * 1048576 ? `Image must be ${limit} MB or smaller.` : '';
    $(k + '-err').textContent = msg; if (msg) return;
    files[k] = file; urls[k] = URL.createObjectURL(file); touch(); render();
  }
  function colour(v) { f.primary = v; $('pick').value = v; $('hex').value = v; $('hex').closest('.field').classList.remove('invalid'); $('hex').closest('.field').querySelector('.err').textContent = ''; touch(); render(); }

  function show() {
    $('tabs').innerHTML = TABS.filter(([k]) => KunashApi.user().role === 'SUPER_ADMIN' || ['email', 'docs'].includes(k)).map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-t="${k}">${l}</button>`).join('');
    document.querySelectorAll('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== tab));
  }

  function render() {
    const hex = isHex(f.primary) ? f.primary : saved.primary, t = KUI.tints(hex), name = esc(f.name || 'Your agency');
    const logo = src('logo'), mark = logo ? `<img class="bk-lg" src="${esc(logo)}" alt="">` : `<span class="bk-lg">${esc(KUI.initials(f.name || 'Your agency'))}</span>`;
    const checks = [['Agency name', f.name], ['Logo', logo || saved.logoPath], ['Favicon', src('favicon') || saved.faviconPath], ['Email sender', f.emailFromName && f.emailFrom], ['Report text', f.reportHeader], ['Invoice text', f.invoiceHeader]];
    const done = checks.filter((c) => c[1]).length, score = Math.round((done / checks.length) * 100);
    $('hero').style.cssText = `--brand-500:${t[500]};--brand-600:${t[600]}`;
    $('hero').innerHTML = `${mark}<div><h2>${name}</h2><p>Brand kit used across your workspace and client communication</p><div class="bk-todo">${checks.map(([l, v]) => `<span class="${v ? 'ok' : ''}">${v ? '✓' : '+'} ${l}</span>`).join('')}</div></div><div class="bk-score" style="background:conic-gradient(#fff ${score}%,rgba(255,255,255,.3) 0)"><span><b>${score}%</b><small>ready</small></span></div>`;
    $('sw').innerHTML = [50, 100, 500, 600].map((k) => `<div><i style="background:${t[k]}"></i>${t[k].toUpperCase()}</div>`).join('');
    $('cw').innerHTML = KUI.contrast('#ffffff', t[500]) < 3 ? '<div class="bk-warn" role="alert">White button text is hard to read on this colour. Try a darker shade.</div>' : '';
    const head = (sub) => `<div class="bk-head">${mark}<div><b>${name}</b><small>${esc(sub)}</small></div></div>`;
    const html = {
      app: `<div class="bk-app"><nav>${head('Workspace')}<span class="on">Dashboard</span><span>Campaigns</span><span>Leads</span></nav><div><div class="bk-tile"><small>Leads this month</small><b>248</b></div><div class="bk-bars">${[35, 55, 45, 70, 60, 90].map((h) => `<i style="height:${h}%"></i>`).join('')}</div><span class="bk-btn">New campaign</span></div></div>`,
      login: `<div class="bk-doc bk-center">${mark}<b>Sign in to ${name}</b><span class="bk-input">Email</span><span class="bk-input">Password</span><span class="bk-btn">Sign in</span></div>`,
      mail: `<div class="bk-doc"><small>From: ${esc(f.emailFromName || f.name || 'Your agency')} &lt;${esc(f.emailFrom || 'hello@youragency.com')}&gt;</small><small>Reply to: ${esc(f.replyTo || f.emailFrom || 'hello@youragency.com')}</small>${head('Your campaign report is ready')}<p>Hi, here is this month’s performance summary.</p><span class="bk-btn">View report</span></div>`,
      report: `<div class="bk-doc">${head(f.reportHeader || 'Monthly performance report')}<div class="bk-kv"><span><small>Reach</small><b>42.6K</b></span><span><small>Clicks</small><b>1,830</b></span><span><small>Leads</small><b>248</b></span></div><small>${esc(f.reportFooter || 'Report footer')}</small></div>`,
      invoice: `<div class="bk-doc">${head(f.invoiceHeader || 'Invoice')}<div class="bk-line"><span>Social media management</span><b>₹25,000</b></div><div class="bk-line"><span>Ad campaign fee</span><b>₹10,000</b></div><div class="bk-line"><b>Total</b><b>₹35,000</b></div><small>${esc(f.invoiceFooter || 'Invoice footer')}</small></div>`
    };
    $('views').innerHTML = VIEWS.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === view}">${l}</button>`).join('');
    $('prev').innerHTML = `<div style="--brand-50:${t[50]};--brand-100:${t[100]};--brand-500:${t[500]};--brand-600:${t[600]}">${html[view]}</div><p class="caption">Sample figures, for preview only.</p>`;
    ['logo', 'favicon'].forEach((k) => { if (src(k)) $(k + '-pv').innerHTML = `<img alt="" src="${esc(src(k))}">`; });
  }

  function touch() {
    if (dirty) return; dirty = true;
    $('bar').innerHTML = '<div class="savebar" role="region" aria-label="Unsaved changes"><span><b>You have unsaved changes</b><br><small class="caption">They apply to your agency after you save.</small></span><span class="bk-row"><button class="btn" id="discard">Discard</button><button class="btn primary" id="save">Save changes</button></span></div>';
    $('discard').onclick = () => boot(saved);
    $('save').onclick = save;
  }
  const fail = (t, id, msg) => { tab = t; show(); const field = $(id).closest('.field'); field.classList.add('invalid'); field.querySelector('.err').textContent = msg; $(id).focus(); };

  /* push the saved brand into the session, sidebar and page colours */
  function paint(r) {
    const colors = r.colors || KUI.tints(r.primary || DEFAULT), s = KunashApi.session();
    KUI.applyBrand(colors);
    const logoUrl = r.logoUrl ?? s?.agency?.logoUrl;
    if (s) { s.agency = { ...s.agency, name: r.name || s.agency.name, colors, logoPath: r.logoPath ?? s.agency.logoPath, logoUrl, faviconUrl: r.faviconUrl ?? s.agency.faviconUrl }; try { localStorage.setItem('kunash.session', JSON.stringify(s)); } catch (e) {} }
    const img = document.querySelector('.k-logo'), foot = document.querySelector('.k-foot');
    if (img) img.src = logoUrl || KLogo();
    if (foot) foot.textContent = `© ${new Date().getFullYear()} ${r.name}`;
    if (!logoUrl && r.logoPath && img) KunashApi.blobUrl(r.logoPath).then((u) => (img.src = u)).catch(() => {});
  }

  async function save() {
    f.name = String(f.name || '').trim();
    if (!f.name) return fail('identity', 'name', 'Enter your agency name.');
    if (!isHex(f.primary)) return fail('colours', 'hex', 'Use a 6-digit colour like #E8630A.');
    for (const k of ['emailFrom', 'replyTo']) if (!isMail(f[k])) return fail('email', k, 'Enter a valid email address.');
    if (!(await KModal.confirm({ title: 'Save branding?', message: 'Your team and clients will see the new colours and logo.', confirmLabel: 'Save' }))) return;
    const btn = $('save'); btn.disabled = true;
    const colors = KUI.tints(f.primary), body = { primary: f.primary, colors };
    TEXT.forEach((k) => (body[k] = f[k] || ''));
    try {
      let r;
      if (demo) {
        r = { ...f, colors };
        for (const k of ['logo', 'favicon']) if (files[k]) r[k + 'Url'] = await dataUrl(files[k]);
        localStorage.setItem(demoKey(), JSON.stringify(r));
      } else r = { ...f, colors, ...(await KunashApi.upload('PUT', '/api/agency/branding', body, files)) };
      paint(r); boot(r); KAccess.log('Branding changed', r.primary); toast('success', demo ? 'Saved in this browser (demo)' : 'Branding saved');
    } catch (e) { btn.disabled = false; KunashApi.showError(e); }
  }

  async function reset() {
    if (!(await KModal.confirm({ title: 'Reset branding?', message: 'Your logo, colours, email sender and texts go back to the defaults.', tone: 'danger', confirmLabel: 'Reset' }))) return;
    try {
      let r;
      if (demo) { localStorage.removeItem(demoKey()); r = { name: f.name || saved.name, primary: DEFAULT, logoUrl: '', faviconUrl: '' }; }
      else r = await KunashApi.post('/api/agency/branding/reset');
      r = { ...r, primary: r.primary || DEFAULT, colors: r.colors || KUI.tints(r.primary || DEFAULT) };
      paint(r); boot(r); toast('success', 'Branding reset');
    } catch (e) { KunashApi.showError(e); }
  }

  function domain() {
    if (!f.customDomainAllowed) return KModal.upgrade({ message: 'Custom domains are part of higher plans. Upgrade to use your own address.' });
    KModal.form({ title: 'Request custom domain', subtitle: 'We will email DNS steps', icon: 'globe', submitLabel: 'Send request', successMessage: 'Request sent', fields: [{ name: 'domain', label: 'Domain', required: true, help: 'For example crm.youragency.com', validate: (v) => (/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v) ? '' : 'Enter a valid domain name.') }], onSubmit: (v) => KunashApi.post('/api/agency/domain-request', v) });
  }

  function boot(r) {
    saved = { ...r, primary: r.primary || DEFAULT }; f = { ...saved }; files = {}; urls = {}; dirty = false; $('bar').innerHTML = '';
    build(); render();
    ['logo', 'favicon'].forEach((k) => { const p = saved[k + 'Path']; if (p && !saved[k + 'Url']) KunashApi.blobUrl(p).then((u) => { if (!files[k]) { urls[k] = u; render(); } }).catch(() => {}); });
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; show(); if (tab === 'email') view = 'mail'; if (tab === 'docs') view = 'report'; if (tab === 'identity' || tab === 'colours') view = 'app'; if (saved) render(); } };
  $('views').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { view = b.dataset.v; render(); } };
  async function load() {
    $('panes').innerHTML = '<div class="skel" style="height:320px;margin-top:16px"></div>';
    try {
      let r = await KunashApi.get('/api/agency/branding');
      demo = !r || r.name === undefined;
      if (demo) { let local; try { local = JSON.parse(localStorage.getItem(demoKey())); } catch (e) {} r = local || { name: KunashApi.agency().name }; if (local) paint(local); }
      boot(r);
    } catch (e) { $('panes').innerHTML = `<div class="k-state"><h3>We could not load branding</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; $('rt').onclick = load; }
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  load();
})();