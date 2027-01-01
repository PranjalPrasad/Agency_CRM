/* GET/PUT /api/agency/me (multipart "data" + "logo"), GET /api/agency/usage
   Profile fields added: tagline, about, services, instagram, linkedin, facebook */
(function () {
  const $ = (id) => document.getElementById(id), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN'), canBrand = KunashApi.user().role === 'SUPER_ADMIN' /* logo, naam, theme sirf Kunash */, root = $('root');
  const COUNTRY = (v) => KUI.COUNTRIES.find((c) => c[0] === v || c[1] === v);
  const zones = () => (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []).concat('Asia/Kolkata', 'UTC', a.timeZone).filter((z, i, l) => z && l.indexOf(z) === i).sort();
  const link = (v) => (/^https?:\/\//i.test(v || '') ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v.replace(/^https?:\/\/(www\.)?/i, ''))}</a>` : esc(v));
  const fullUrl = (v) => { v = String(v || '').trim(); return v && !/^https?:\/\//i.test(v) ? 'https://' + v : v; };
  const urlCheck = (site) => (v) => {
    const bad = site ? `Enter a ${site} link.` : 'Enter a valid link, for example https://youragency.com';
    try {
      const host = new URL(fullUrl(v)).hostname.replace(/^www\./, '');
      return !host.includes('.') || (site && host !== site && !host.endsWith('.' + site)) ? bad : '';
    } catch (e) { return bad; }
  };
  const RULES = {
    name: { validate: (v) => (v.trim() ? '' : 'Agency name is required.') },
    website: { validate: urlCheck() },
    instagram: { validate: urlCheck('instagram.com') },
    linkedin: { validate: urlCheck('linkedin.com') },
    facebook: { validate: urlCheck('facebook.com') }
  };
  let a = {}, usage = {};

  const SECTIONS = {
    details: ['Agency details', 'building', [['name', 'Agency name', { required: true }], ['tagline', 'Tagline'], ['website', 'Website', { type: 'url' }], ['about', 'About', { type: 'textarea' }]]],
    contact: ['Contact', 'mail', [['email', 'Email', { type: 'email', required: true }], ['phone', 'Phone', { type: 'phone', help: 'Country code in the first box, number in the second' }], ['address', 'Address', { type: 'textarea' }]]],
    social: ['Services and social', 'megaphone', [['services', 'Services', { help: 'Separate with commas, for example SEO, Paid ads, Social media' }], ['instagram', 'Instagram link', { type: 'url' }], ['linkedin', 'LinkedIn link', { type: 'url' }], ['facebook', 'Facebook link', { type: 'url' }]]],
    region: ['Region and billing', 'globe', [['country', 'Country', { type: 'select' }], ['currency', 'Currency', { type: 'select' }], ['timeZone', 'Time zone', { type: 'select' }]]]
  };
  const options = (k) => (k === 'country' ? KUI.COUNTRIES.map((c) => ({ value: c[0], label: c[1] })) : k === 'currency' ? [...new Set(KUI.COUNTRIES.map((c) => c[2]).concat(a.currency || []))].map((v) => ({ value: v, label: v })) : zones().map((v) => ({ value: v, label: v })));
  const show = (k) => {
    if (!a[k]) return '<span class="ap-none">Not added</span>';
    if (k === 'country') return esc(COUNTRY(a[k])?.[1] || a[k]);
    if (k === 'services') return `<span class="ap-chips">${String(a[k]).split(',').map((s) => s.trim()).filter(Boolean).map((s) => `<span class="chip chip-brand">${esc(s)}</span>`).join('')}</span>`;
    return link(a[k]);
  };

  function render() {
    const logo = a.logoUrl ? `<img class="ap-logo" id="lg" src="${esc(a.logoUrl)}" alt="Agency logo">` : `<span class="ap-logo" id="lg">${esc(KUI.initials(a.name))}</span>`;
    const checks = [['logo', 'Logo', a.logoUrl || a.logoPath, 'logo'], ['tagline', 'Tagline', a.tagline, 'details'], ['website', 'Website', a.website, 'details'], ['about', 'About', a.about, 'details'], ['email', 'Email', a.email, 'contact'], ['phone', 'Phone', a.phone, 'contact'], ['services', 'Services', a.services, 'social'], ['social', 'A social link', a.instagram || a.linkedin || a.facebook, 'social']];
    const score = Math.round((checks.filter((c) => c[2]).length / checks.length) * 100), missing = checks.filter((c) => !c[2]);
    const meters = [['activeClients', 'Active clients', 'users'], ['staffUsers', 'Team members', 'user'], ['socialAccounts', 'Social accounts', 'share'], ['postsThisMonth', 'Posts this month', 'calendar'], ['storageGb', 'Storage (GB)', 'folder']].filter(([k]) => usage[k]);
    const meta = [COUNTRY(a.country)?.[1] || a.country, a.currency, a.timeZone].filter(Boolean);
    root.innerHTML = `<section class="card ap-hero"><div class="ap-cover"></div><div class="ap-id">${logo}<div class="ap-name"><h2>${esc(a.name)}</h2><p>${esc(a.tagline || 'Add a tagline that tells clients what you do best')}</p><div class="ap-chips">${meta.map((m) => `<span class="chip">${esc(m)}</span>`).join('')}${a.website ? `<span class="chip">${link(a.website)}</span>` : ''}</div></div>${canBrand ? '<button class="btn primary" data-edit="logo">Change logo</button>' : ''}${canBrand && (a.logoUrl || a.logoPath) ? '<button class="btn" data-edit="removeLogo">Remove logo</button>' : ''}</div></section>
      ${meters.length ? `<section class="ap-usage" aria-label="Plan usage">${meters.map(([k, l, i]) => { const u = usage[k], p = u.limit ? Math.min(100, Math.round((u.used / u.limit) * 100)) : 0; return `<div class="card ap-stat"><span class="ap-ic">${KIcon(i, 18)}</span><small>${l}</small><b>${esc(u.used)}<em> / ${esc(u.limit ?? '∞')}</em></b><span class="ap-meter"><i style="width:${p}%"></i></span></div>`; }).join('')}</section>` : ''}
      <div class="ap-grid"><div class="ap-cards">${Object.entries(SECTIONS).map(([key, [title, icon, fields]]) => `<section class="card"><div class="dh"><h2 class="card-title ap-title"><span class="ap-ic">${KIcon(icon, 16)}</span>${title}</h2>${canEdit ? `<button class="btn sm" data-edit="${key}">Edit</button>` : ''}</div><dl>${fields.map(([k, l]) => `<div><dt>${l}</dt><dd>${show(k)}</dd></div>`).join('')}${key === 'details' && a.subdomain ? `<div><dt>Workspace address</dt><dd>${esc(a.subdomain)}</dd></div>` : ''}</dl></section>`).join('')}</div>
      <aside class="card ap-side"><h2 class="card-title">Profile strength</h2><div class="donut" style="background:conic-gradient(var(--brand-500) ${score}%,var(--line) 0)"><span><b>${score}%</b><small>complete</small></span></div>
        ${missing.length ? missing.map((c) => (canEdit && (canBrand || c[3] !== 'logo') ? `<button class="ap-todo" data-edit="${c[3]}">+ Add ${c[1].toLowerCase()}</button>` : `<span class="ap-todo">${c[1]} missing</span>`)).join('') : '<p class="ap-done">Your profile is complete.</p>'}
        ${canEdit ? '<a class="btn" href="#branding">Email &amp; invoice settings</a>' : ''}</aside></div>`;
    if (!a.logoUrl && a.logoPath) KunashApi.blobUrl(a.logoPath).then((u) => { const l = $('lg'); if (l) l.outerHTML = `<img class="ap-logo" id="lg" src="${esc(u)}" alt="Agency logo">`; }).catch(() => {});
  }

  /* keep sidebar, tab title and session in step with the profile */
  function sync() {
    const s = KunashApi.session();
    if (s) {
      s.agency = { ...s.agency, name: a.name, logoUrl: a.logoUrl || '', logoPath: a.logoPath || null, currency: a.currency, timeZone: a.timeZone, country: a.country };
      try { localStorage.setItem('kunash.session', JSON.stringify(s)); } catch (e) {}
    }
    const img = document.querySelector('.k-logo'), foot = document.querySelector('.k-foot');
    if (img) {
      img.alt = a.name;
      if (a.logoUrl || !a.logoPath) img.src = a.logoUrl || KLogo();
      else KunashApi.blobUrl(a.logoPath).then((u) => (img.src = u)).catch(() => {});
    }
    if (foot) foot.textContent = `© ${new Date().getFullYear()} ${a.name}`;
    document.title = `Agency Profile | ${a.name}`;
  }

  async function save(values, file) {
    const next = { ...a, ...values };
    const res = await KunashApi.upload('PUT', '/api/agency/me', next, file ? { logo: file } : {});
    delete next.removeLogo;
    a = { ...next, ...res };
    sync(); render(); KModal.toast({ type: 'success', message: 'Profile saved' });
  }

  async function removeLogo() {
    if (!(await KModal.confirm({ title: 'Remove logo?', message: 'Your initials will be shown instead.', tone: 'danger', confirmLabel: 'Remove' }))) return;
    try { await save({ removeLogo: true, logoUrl: '', logoPath: null }); } catch (e) { KunashApi.showError(e); }
  }

  function edit(key) {
    const isLogo = key === 'logo', [title, icon, list] = isLogo ? ['Agency logo', 'image', []] : SECTIONS[key];
    const fields = isLogo ? [{ name: 'logo', label: 'Logo', type: 'image', value: a.logoUrl || a.logoPath }] : list.map(([name, label, o = {}]) => ({
      name, label, ...o, ...RULES[name],
      value: name === 'country' ? COUNTRY(a.country)?.[0] : a[name],
      ...(name === 'phone' ? { countryCode: COUNTRY(a.country)?.[4] } : {}),
      ...(o.type === 'select' ? { options: options(name) } : {})
    }));
    const modal = KModal.form({
      title, icon, subtitle: 'Changes apply across your workspace', submitLabel: 'Save changes', fields,
      onSubmit: async (values, files) => {
        const file = files.logo || null;
        if (isLogo && !file) throw Object.assign(new Error('Choose an image'), { fields: { logo: 'Choose an image first.' } });
        Object.keys(values).forEach((k) => { values[k] = RULES[k]?.validate && k !== 'name' ? fullUrl(values[k]) : String(values[k] ?? '').trim(); });
        if (values.services) values.services = [...new Set(values.services.split(',').map((s) => s.trim()).filter(Boolean))].join(', ');
        await save(values, file);
      }
    });
    const nameBox = modal.body.querySelector('[name=name]');
    if (nameBox && !canBrand) { nameBox.readOnly = true; nameBox.title = 'Contact Kunash to change the agency name'; }
    /* country badalte hi currency aur time zone bhar do */
    const country = modal.body.querySelector('[name=country]');
    if (country) country.onchange = () => {
      const c = COUNTRY(country.value);
      if (!c) return;
      modal.body.querySelector('[name=currency]').value = c[2];
      modal.body.querySelector('[name=timeZone]').value = c[3];
    };
  }

  root.onclick = (e) => {
    const b = e.target.closest('[data-edit]');
    if (!b || !canEdit) return;
    if (b.dataset.edit === 'removeLogo') removeLogo(); else edit(b.dataset.edit);
  };

  async function load() {
    root.innerHTML = '<div class="card"><div class="skel" style="height:160px"></div></div><div class="card"><div class="skel" style="height:260px"></div></div>';
    try {
      const [me, use] = await Promise.all([KunashApi.get('/api/agency/me'), KunashApi.get('/api/agency/usage').catch(() => ({}))]);
      usage = use || {};
      a = me;
      render(); sync();
    } catch (e) {
      root.innerHTML = `<div class="card k-state"><h3>We could not load your agency profile</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`;
      $('rt').onclick = load;
    }
  }
  load();
})();