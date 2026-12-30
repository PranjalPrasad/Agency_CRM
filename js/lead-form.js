/* js/lead-form.js : shared by leads + lead-detail. Leads never become clients in Phase 1. */
(function () {
  const STAGES = [['NEW', 'New', 'draft'], ['CONTACTED', 'Contacted', 'scheduled'], ['QUALIFIED', 'Qualified', 'in_approval'], ['PROPOSAL', 'Proposal', 'published'], ['WON', 'Won', 'approved'], ['LOST', 'Lost', 'failed']];
  const SOURCES = [['META_FORM', 'Meta form', 'FB'], ['LINKEDIN_FORM', 'LinkedIn form', 'in'], ['SHEET_IMPORT', 'Sheet import', 'XL'], ['MANUAL', 'Manual', '+']];
  const flag = (l) => { const cc = (l.countryCode || (KUI.COUNTRIES.find((c) => c[1] === l.country || c[0] === l.country) || [])[0] || '').toUpperCase(); return /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt())) : ''; };
  window.KLeadForm = {
    STAGES, SOURCES, flag,
    stageChip: (s) => { const x = STAGES.find((a) => a[0] === s) || [s, s, 'draft']; return `<span class="chip chip-${x[2]}" ${s === 'WON' ? 'title="Client\'s own sales outcome" aria-label="Won. Client\'s own sales outcome"' : ''}>${KUI.esc(x[1])}${s === 'WON' ? ' ⓘ' : ''}</span>`; },
    source: (s) => { const x = SOURCES.find((a) => a[0] === s); return x ? `<span class="chip chip-brand" title="${x[1]}">${x[2]}</span> ${x[1]}` : KUI.esc(s || '-'); },
    async open(l, onDone) {
      const [users, clients] = await Promise.all([KLookup.users(), KLookup.clients()]);
      KModal.form({ variant: 'drawer', title: l ? 'Edit lead' : 'Add lead', subtitle: l ? l.name : 'Capture a new enquiry', icon: 'target', submitLabel: l ? 'Save changes' : 'Add lead', successMessage: l ? 'Lead updated' : 'Lead added', fields: [
        { name: 'clientId', label: 'Client', type: 'select', required: true, options: clients, value: l?.clientId || window.leadClient }, { name: 'name', label: 'Name', required: true, value: l?.name }, { name: 'company', label: 'Company', value: l?.company }, { name: 'designation', label: 'Designation', value: l?.designation },
        { name: 'companySize', label: 'Company size', type: 'select', options: ['1-10', '11-50', '51-200', '201-1000', '1000+'], value: l?.companySize }, { name: 'website', label: 'Website', type: 'url', value: l?.website },
        { name: 'country', label: 'Country', type: 'select', options: KUI.COUNTRIES.map((c) => ({ value: c[0], label: c[1] })), value: l?.countryCode || l?.country }, { name: 'industry', label: 'Industry', value: l?.industry },
        { name: 'phone', label: 'Phone', type: 'phone', value: l?.phone }, { name: 'email', label: 'Email', type: 'email', value: l?.email },
        { name: 'source', label: 'Source', type: 'select', required: true, options: SOURCES.map((s) => ({ value: s[0], label: s[1] })), value: l?.source || 'MANUAL' }, { name: 'campaignId', label: 'Campaign', type: 'search', valueLabel: l?.campaignName, value: l?.campaignId, fetch: async (q) => ((await KunashApi.getPage('/api/campaigns', { q, size: 10 })).content || []).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'stage', label: 'Stage', type: 'select', required: true, options: STAGES.map((s) => ({ value: s[0], label: s[1] })), value: l?.stage || 'NEW' }, { name: 'ownerId', label: 'Owner', type: 'select', options: users, value: l?.ownerId }, { name: 'notes', label: 'Notes', type: 'textarea', value: l?.notes }],
        onSubmit: async (v) => { if (!v.phone && !v.email) { const e = new Error('Add a phone or an email'); e.fields = { email: 'Add a phone number or an email.' }; throw e; } v.ownerUserId = v.ownerId || null; const r = await KunashApi[l ? 'put' : 'post'](l ? '/api/leads/' + l.id : '/api/leads', v); onDone && onDone(r); } });
    }
  };
})();
