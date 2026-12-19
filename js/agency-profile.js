(async function () {
  const root = document.getElementById('cards'), esc = KUI.esc, canEdit = KunashApi.can('AGENCY_ADMIN');
  const COUNTRIES = ['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Singapore', 'Australia', 'Canada', 'Germany'];
  let a;
  const skeleton = () => { root.innerHTML = [1, 2, 3, 4].map(() => '<div class="card"><div class="skel" style="height:18px;width:40%"></div><div class="skel" style="height:14px;margin-top:16px"></div><div class="skel" style="height:14px;margin-top:10px;width:70%"></div></div>').join(''); };
  const row = (k, v) => `<div class="row between" style="padding:8px 0;border-bottom:1px dashed var(--line)"><span class="muted">${k}</span><b style="text-align:right">${esc(v || '-')}</b></div>`;
  const card = (key, icon, title, inner) => `<section class="card"><div class="row between" style="margin-bottom:8px"><h2 class="card-title row" style="gap:10px"><span class="k-tile" style="width:36px;height:36px;font-size:18px">${KIcon(icon)}</span>${title}</h2>${canEdit ? `<button class="btn sm" data-edit="${key}">${KIcon('edit', 14)}Edit</button>` : ''}</div>${inner}</section>`;

  function render() {
    root.innerHTML =
      card('details', 'building', 'Agency details', row('Agency name', a.name) + row('Subdomain', a.subdomain) + row('Country', a.country) + row('Website', a.website)) +
      card('logo', 'image', 'Logo', `<div class="row" style="gap:16px;padding:8px 0"><span class="k-badge" id="lg" style="width:72px;height:72px;border-radius:20px;font-size:26px">${esc(KUI.initials(a.name))}</span><p class="muted">Shown in the sidebar, reports, invoices and sign-in page.</p></div>`) +
      card('money', 'wallet', 'Currency and time zone', row('Currency', a.currency) + row('Time zone', a.timeZone)) +
      card('contact', 'mail', 'Contact', row('Email', a.email) + row('Phone', a.phone) + row('Address', a.address));
    if (a.logoPath) KunashApi.blobUrl(a.logoPath).then((u) => { const l = document.getElementById('lg'); if (l) l.outerHTML = `<img src="${u}" alt="Agency logo" style="width:72px;height:72px;border-radius:20px;object-fit:cover">`; }).catch(() => {});
  }
  const FORMS = {
    details: { title: 'Agency details', icon: 'building', fields: [{ name: 'name', label: 'Agency name', required: true, value: () => a.name }, { name: 'website', label: 'Website', type: 'url', value: () => a.website }, { name: 'country', label: 'Country', type: 'select', options: COUNTRIES, value: () => a.country }] },
    logo: { title: 'Agency logo', icon: 'image', fields: [{ name: 'logo', label: 'Logo', type: 'image', value: () => a.logoPath }] },
    money: { title: 'Currency and time zone', icon: 'wallet', fields: [{ name: 'currency', label: 'Currency', required: true, help: 'Three-letter code, for example INR or USD', value: () => a.currency }, { name: 'timeZone', label: 'Time zone', required: true, help: 'For example Asia/Kolkata', value: () => a.timeZone }] },
    contact: { title: 'Contact details', icon: 'mail', fields: [{ name: 'email', label: 'Email', type: 'email', required: true, value: () => a.email }, { name: 'phone', label: 'Phone', type: 'phone', value: () => a.phone }, { name: 'address', label: 'Address', type: 'textarea', value: () => a.address }] }
  };
  root.onclick = (e) => {
    const k = e.target.closest('[data-edit]')?.dataset.edit; if (!k) return; const F = FORMS[k];
    KModal.form({ variant: 'drawer', title: F.title, subtitle: 'Changes apply across your workspace', icon: F.icon, submitLabel: 'Save changes', fields: F.fields.map((f) => ({ ...f, value: f.value() })),
      onSubmit: async (values, files) => { a = await KunashApi.upload('PUT', '/api/agency/me', { ...a, ...values }, files.logo ? { logo: files.logo } : {}); render(); KModal.toast({ type: 'success', message: 'Saved' }); } });
  };
  async function load() {
    skeleton();
    try { a = await KunashApi.get('/api/agency/me'); render(); }
    catch (e) { root.innerHTML = `<div class="card k-state" style="grid-column:1/-1"><h3>We could not load your agency profile</h3><p>${esc(e.message)}</p><button class="btn primary" id="rt">Retry</button></div>`; document.getElementById('rt').onclick = load; }
  }
  load();
})();
