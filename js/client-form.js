/* js/client-form.js : KClientForm.open(client|null, onDone) : Add / Edit client drawer (used by clients + client-detail) */
(function () {
  const STATUS = ['ACTIVE', 'PAUSED', 'COMPLETED'];
  window.KClientForm = {
    STATUS,
    async open(c, onDone) {
      const agency = KunashApi.agency(), users = await KLookup.users(), C = KUI.COUNTRIES;
      let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch (e) { zones = C.map((x) => x[3]); }
      const india = (v) => KUI.isIndia(agency.country) && KUI.isIndia(v.country), d = (x) => (x ? String(x).slice(0, 10) : '');
      KModal.form({ variant: 'drawer', title: c ? 'Edit client' : 'Add client', subtitle: c ? c.name : 'Set up a new client workspace', icon: 'users', submitLabel: c ? 'Save changes' : 'Add client', successMessage: c ? 'Client updated' : 'Client added', fields: [
        { section: 'Basic' }, { name: 'logo', label: 'Logo', type: 'image', value: c?.logoPath }, { name: 'name', label: 'Client name', required: true, value: c?.name }, { name: 'industry', label: 'Industry', value: c?.industry }, { name: 'contactName', label: 'Contact person', value: c?.contactName }, { name: 'plan', label: 'Package', type: 'select', options: ['Starter', 'Growth', 'Scale'], value: c?.plan },
        { name: 'businessType', label: 'Business type', type: 'select', options: ['B2B', 'B2C', 'D2C', 'Local business', 'Non-profit', 'Other'], value: c?.businessType },
        { section: 'Location and money' }, { name: 'country', label: 'Country', type: 'select', required: true, options: C.map((x) => ({ value: x[0], label: x[1] })), value: c?.country },
        { name: 'currency', label: 'Currency', type: 'select', required: true, options: [...new Set(C.map((x) => x[2]))], value: c?.currency || agency.currency || 'INR' }, { name: 'timeZone', label: 'Time zone', type: 'select', required: true, options: [...new Set([c?.timeZone || agency.timeZone || 'Asia/Kolkata', ...zones])], value: c?.timeZone || agency.timeZone || 'Asia/Kolkata' },
        { name: 'phone', label: 'Phone', type: 'phone', value: c?.phone }, { name: 'taxId', label: 'Tax ID (optional)', value: c?.taxId },
        { name: 'gstin', label: 'GSTIN', value: c?.gstin, show: india }, { name: 'state', label: 'State', value: c?.state, show: india }, { name: 'city', label: 'City', value: c?.city, show: india },
        { section: 'Project' }, { name: 'packageLink', label: 'Package link', type: 'url', value: c?.packageLink, full: true }, { name: 'startDate', label: 'Start date', type: 'date', value: d(c?.startDate) }, { name: 'endDate', label: 'End date', type: 'date', value: d(c?.endDate) },
        { name: 'managerId', label: 'Account manager', type: 'select', options: users, value: c?.managerId }, { name: 'status', label: 'Status', type: 'select', required: true, options: STATUS, value: c?.status || 'ACTIVE' }],
        onSubmit: async (v, files) => {
          if (v.startDate && v.endDate && v.endDate < v.startDate) { const e = new Error('Check the dates'); e.fields = { endDate: 'End date must be after the start date.' }; throw e; }
          const r = await KunashApi.upload(c ? 'PUT' : 'POST', '/api/clients' + (c ? '/' + c.id : ''), v, files.logo ? { logo: files.logo } : {}); KLookup.reset(); onDone && onDone(r);
        } });
    },
    logo(c, size = 34) { const n = KUI.el(`<span class="ava" style="width:${size}px;height:${size}px">${KUI.esc(KUI.initials(c.name))}</span>`); if (c.logoPath) KunashApi.blobUrl(c.logoPath).then((u) => { n.innerHTML = `<img src="${u}" alt="" style="width:100%;height:100%;object-fit:cover">`; }).catch(() => {}); return n; }
  };
})();