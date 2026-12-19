/* component/import.js : shared import overlay.  KImport.open({ type:'CLIENTS'|'LEADS'|'CALENDAR', title, onDone })
   API: GET  /api/import/{type}/template                      -> file
        POST /api/import/{type}/preview  (multipart "file")   -> { importId, total, valid, invalid, errors:[{row,message}], sample:[{...}] }
        POST /api/import/{type}/commit   { importId }          -> { created, skipped } */
(function () {
  const esc = KUI.esc, LABEL = { CLIENTS: 'clients', LEADS: 'leads', CALENDAR: 'calendar posts' };
  const template = async (type) => { try { await KunashApi.download(`/api/import/${type}/template`, {}, `${type.toLowerCase()}-template.xlsx`); } catch (e) { KunashApi.showError(e); } };
  function open({ type, title, onDone }) {
    const what = LABEL[type] || 'records';
    return KModal.stepper({ title: title || `Import ${what}`, subtitle: 'Upload, check, then import', icon: 'upload', size: 'lg', finishLabel: 'Import now',
      steps: [
        { title: 'Upload', render: (el, s) => {
            el.innerHTML = `<div class="grid" style="gap:14px"><p class="muted">Use our template so columns match. Excel (.xlsx) and CSV files up to 10 MB work.</p><div><button type="button" class="btn" id="tpl">${KIcon('download', 16)}Download template</button></div>
              <div class="field"><label for="imp">Choose file</label><input id="imp" class="input" type="file" accept=".xlsx,.xls,.csv" style="padding-top:9px"><div class="err"></div></div><div class="k-prog hidden" id="ip"><i></i></div>${s.file ? `<p class="chip chip-ok">${esc(s.file.name)}</p>` : ''}</div>`;
            el.querySelector('#tpl').onclick = () => template(type); el.querySelector('#imp').onchange = (e) => { s.file = e.target.files[0] || null; };
          },
          validate: async (s, el) => {
            const f = el.querySelector('.field'); f.classList.remove('invalid');
            const bad = (m) => { f.classList.add('invalid'); f.querySelector('.err').textContent = m; return false; };
            if (!s.file) return bad('Choose a file first.'); if (!/\.(xlsx|xls|csv)$/i.test(s.file.name)) return bad('Use an Excel or CSV file.'); if (s.file.size > 10 * 1024 * 1024) return bad('File must be 10 MB or smaller.');
            const prog = el.querySelector('#ip'); prog.classList.remove('hidden'); prog.firstElementChild.style.width = '60%';
            try { const fd = new FormData(); fd.append('file', s.file); s.preview = await KunashApi.upload('POST', `/api/import/${type}/preview`, {}, { file: s.file }); } catch (e) { prog.classList.add('hidden'); KunashApi.showError(e); return false; }
          } },
        { title: 'Review', render: (el, s) => {
            const p = s.preview || {}, cols = p.sample && p.sample[0] ? Object.keys(p.sample[0]).slice(0, 6) : [];
            el.innerHTML = `<div class="row wrap" style="gap:10px;margin-bottom:14px">${KUI.chip(`${p.total ?? 0} rows`, 'info')}${KUI.chip(`${p.valid ?? 0} ready`, 'ok')}${p.invalid ? KUI.chip(`${p.invalid} need fixing`, 'err') : ''}</div>
              ${p.errors && p.errors.length ? `<div class="au-alert err" style="margin-bottom:14px;padding:12px 14px;border-radius:14px;background:var(--fail-bg);color:var(--fail-fg)"><b>Fix these in your file, then upload again:</b><ul style="margin:6px 0 0;padding-left:18px;font-weight:500">${p.errors.slice(0, 8).map((x) => `<li>Row ${x.row}: ${esc(x.message)}</li>`).join('')}</ul>${p.errors.length > 8 ? `<p>and ${p.errors.length - 8} more</p>` : ''}</div>` : ''}
              ${cols.length ? `<div class="k-scroll"><table class="k-table" style="min-width:480px"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${p.sample.slice(0, 5).map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="caption" style="margin-top:8px">Showing the first rows as a preview.</p>` : ''}`;
          },
          validate: (s) => { if (!s.preview || !s.preview.valid) { KModal.toast({ type: 'error', message: 'No valid rows to import. Fix the file and upload again.' }); return false; } } },
        { title: 'Import', render: (el, s) => { el.innerHTML = `<div class="k-success"><div class="tick" style="background:var(--brand-100);color:var(--brand-600)">${KIcon('upload', 28)}</div><h3>Ready to import ${s.preview.valid} ${esc(what)}</h3><p class="muted" style="margin-top:6px">${s.preview.invalid ? `${s.preview.invalid} row(s) with problems will be skipped.` : 'Everything looks good.'}</p></div>`; } }],
      onFinish: async (s) => { const r = await KunashApi.post(`/api/import/${type}/commit`, { importId: s.preview.importId }); KModal.toast({ type: 'success', message: `${r.created ?? s.preview.valid} ${what} imported` }); KModal.confetti(); onDone && onDone(r); } });
  }
  window.KImport = { open, template };
})();
