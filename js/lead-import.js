/* js/lead-import.js : Meta Lead Ads sheet / CSV / Excel / Google Sheet import, in an overlay. */
(function () {
  const K = window.KunashApi, esc = KUI.esc;
  const remember = (v) => { try { if (v === undefined) return localStorage.getItem('kunash.sheetUrl') || ''; localStorage.setItem('kunash.sheetUrl', v); } catch (e) {} return ''; };
  /* real backend: pehle column matching dikhao, phir chune hue client mein import */
  const readHead = async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const enc = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    const lines = new TextDecoder(enc).decode(bytes).split(/\r?\n/).filter((l) => l.trim());
    const sep = lines[0].includes('\t') ? '\t' : ',';
    return { rows: lines.length - 1, head: lines[0].split(sep).map((h) => h.replace(/^"|"$/g, '').trim()) };
  };
  const meaning = (h) => {
    const k = h.toLowerCase().replace(/[\s-]+/g, '_');
    if (['full_name', 'name', 'customer_name', 'lead_name'].includes(k)) return 'Name';
    if (['phone_number', 'phone', 'mobile', 'mobile_number', 'contact_number'].includes(k)) return 'Phone';
    if (['email', 'email_address'].includes(k)) return 'Email';
    if (k === 'city') return 'City';
    return 'Extra detail';
  };
  function liveImport(clients, onDone) {
    const b = KUI.el(`<div class="lbody"><div role="radiogroup" aria-label="Whose leads" style="display:flex;gap:20px;margin-bottom:12px"><label><input type="radio" name="whose" value="client" checked> Client leads</label><label data-ag hidden><input type="radio" name="whose" value="agency"> Agency leads</label></div><label class="field" data-cl>Client<select class="select" data-c><option value="">Choose client</option>${clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('')}</select></label><input class="input" type="file" accept=".csv,.tsv,.txt" aria-label="Leads CSV file"><div data-out></div></div>`);
    const out = b.querySelector('[data-out]'); let file = null, ok = false, busy = false, own = null;
    const agencyPicked = () => b.querySelector('[name=whose]:checked').value === 'agency';
    KunashApi.get('/api/leads/own-client').then((r) => {
      own = r.clientId; b.querySelector('[data-ag]').hidden = !own;
      [...b.querySelector('[data-c]').options].filter((o) => o.value === String(own)).forEach((o) => o.remove());
    }).catch(() => {});
    b.querySelectorAll('[name=whose]').forEach((r) => { r.onchange = () => { b.querySelector('[data-cl]').hidden = agencyPicked(); }; });
    b.querySelector('input[type=file]').onchange = async (e) => {
      file = e.target.files[0]; ok = false; out.innerHTML = '';
      if (!file) return;
      const { rows, head } = await readHead(file);
      ok = head.some((h) => ['Phone', 'Email'].includes(meaning(h)));
      out.innerHTML = `<p><b>${rows}</b> rows. ${ok ? 'Columns match.' : 'No phone or email column found.'}</p><div style="max-height:260px;overflow:auto"><table class="tbl"><thead><tr><th>Sheet column</th><th>CRM field</th></tr></thead><tbody>${head.map((h) => `<tr><td>${esc(h)}</td><td>${meaning(h)}</td></tr>`).join('')}</tbody></table></div>`;
    };
    KModal.open({ title: 'Import leads (Meta / CSV)', icon: 'upload', size: 'lg', body: b, footer: [{ label: 'Close' }, { label: 'Import', kind: 'primary', onClick: async () => {
      const client = agencyPicked() ? own : b.querySelector('[data-c]').value;
      if (busy) return;
      if (!client || !ok) return K.showError(new Error('Choose a client and a file with a phone or email column.'));
      busy = true;
      try {
        const r = await K.upload('POST', '/api/leads/import?clientId=' + Number(client), {}, { file });
        out.innerHTML = `<p><b>${r.imported}</b> imported, ${r.duplicates} duplicates, ${r.invalid} invalid (of ${r.total}).</p>${(r.errors || []).slice(0, 10).map((x) => `<p>Row ${esc(x.row)}: ${esc(x.message)}</p>`).join('')}`;
        onDone();
      } catch (e) { K.showError(e); } finally { busy = false; }
    } }] });
  }
  async function open(clients, onDone) {
    if (!window.KLeadStore) return liveImport(clients, onDone);
    const b = document.createElement('div'); b.className = 'lbody';
    b.innerHTML = `<label class="field">Client<select class="select" data-c><option value="">Choose client</option>${clients.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('')}</select></label>
      <label class="ldrop"><input type="file" accept=".csv,.tsv,.txt,.xlsx,.xls" hidden><b data-fn>Choose your Meta leads file</b><small>Excel or CSV. Click here or drop the file</small></label>
      <div class="bar"><input class="input" type="url" data-url placeholder="Or paste the Google Sheet link (Meta auto-delivery sheet)" aria-label="Google Sheet link"><button type="button" class="btn" data-load>Load sheet</button><button type="button" class="btn" data-tpl>Sample file</button></div>
      <div data-out class="lbody"></div>`;
    const own = window.ownLeadClient, sel = b.querySelector('[data-c]');
    if (own && [...sel.options].some((o) => o.value === own)) {
      const radios = KUI.el('<div role="radiogroup" aria-label="Whose leads" style="display:flex;gap:20px;margin-bottom:12px"><label><input type="radio" name="whose" value="client" checked> Client leads</label><label><input type="radio" name="whose" value="agency"> Agency leads</label></div>');
      b.prepend(radios);
      radios.onchange = (e) => { const agency = e.target.value === 'agency'; sel.closest('.field').hidden = agency; sel.value = agency ? own : ''; sel.dispatchEvent(new Event('change', { bubbles: true })); };
    }
    const q = (s) => b.querySelector(s); let preview = null, file = null, run = 0, busy = false;
    const h = KModal.open({ title: 'Import leads (Meta / CSV)', icon: 'upload', size: 'lg', body: b, footer: [{ label: 'Cancel' }, { label: 'Import', kind: 'primary', onClick: async (m) => {
      if (busy) return;
      if (!preview || !preview.sample.some((x) => x.status === 'New')) return K.showError(new Error('Choose a client and a file with at least one new lead.'));
      busy = true;
      try { const r = await K.post('/api/import/LEADS/commit', { importId: preview.importId }); KModal.toast({ type: 'success', message: `${r.created} added, ${r.skipped} skipped` }); m.close(true); onDone(); }
      catch (e) { K.showError(e); } finally { busy = false; }
    } }] });
    q('[data-url]').value = remember();
    async function show() {
      const mine = ++run; preview = null; q('[data-out]').innerHTML = '';
      if (!file) return;
      q('[data-fn]').textContent = file.name;
      if (!q('[data-c]').value) { q('[data-out]').innerHTML = '<p class="muted">Choose the client to see the preview.</p>'; return; }
      try {
        window.KLeadStore.importClient = q('[data-c]').value;
        const p = await K.upload('POST', '/api/import/LEADS/preview', {}, { file }); if (mine !== run) return;
        preview = p;
        const fresh = p.sample.filter((x) => x.status === 'New'), count = (r) => fresh.filter((x) => x.rating === r).length;
        q('[data-out]').innerHTML = `<div class="lsum">${[['In file', p.total], ['New to import', fresh.length], ['Skipped', p.total - fresh.length], ['Hot / Warm / Cold', `${count('Hot')} / ${count('Warm')} / ${count('Cold')}`]].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
          <div class="tw" style="max-height:260px;overflow:auto"><table class="tbl"><thead><tr><th>Name</th><th>Phone</th><th>City</th><th>Details</th><th>Interest</th><th>Status</th></tr></thead><tbody>${p.sample.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.phone || x.email)}</td><td>${esc(x.city || '-')}</td><td>${esc(x.details || '-')}</td><td>${KUI.chip(x.rating, { Hot: 'err', Warm: 'warn', Cold: 'info' }[x.rating])}</td><td>${KUI.chip(x.status, x.status === 'New' ? 'ok' : 'draft')}</td></tr>`).join('')}</tbody></table></div>
          ${p.errors.length ? `<p class="muted">${p.errors.slice(0, 5).map((x) => `Row ${x.row}: ${esc(x.message)}`).join('<br>')}${p.errors.length > 5 ? `<br>and ${p.errors.length - 5} more` : ''}</p>` : ''}`;
      } catch (e) { if (mine === run) K.showError(e); }
    }
    q('[data-c]').onchange = show;
    q('input[type=file]').onchange = (e) => { file = e.target.files[0]; show(); };
    const drop = q('.ldrop');
    drop.ondragover = (e) => e.preventDefault();
    drop.ondrop = (e) => { e.preventDefault(); file = e.dataTransfer.files[0]; show(); };
    q('[data-tpl]').onclick = () => K.download('/api/import/LEADS/template', {}, 'leads-template.csv');
    q('[data-load]').onclick = async () => {
      const url = q('[data-url]').value.trim(); if (!url) return;
      const m = url.match(/spreadsheets\/d\/([\w-]{20,})/), g = url.match(/gid=(\d+)/);
      try {
        const res = await fetch(m ? `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${g ? '&gid=' + g[1] : ''}` : url), text = await res.text();
        if (!res.ok || /^\s*</.test(text)) throw new Error('not csv');
        file = new File([text], 'Google Sheet.csv'); remember(url); show();
      } catch (e) { K.showError(new Error('Could not load the sheet. Share it by link or publish it to web as CSV.')); }
    };
  }
  window.KLeadImport = { open };
})();