/* DEMO only: makes the shared import (KImport) work for clients. Real backend: /api/import/CLIENTS/template | preview | commit */
(function () {
  if (!window.DEMO) return;
  const api = KunashApi, { upload, post, download } = api, P = '/api/import/CLIENTS/';
  const HEAD = { Name: 'name', 'Contact name': 'contactName', Package: 'plan', Industry: 'industry', Country: 'country', Currency: 'currency', Status: 'status', Phone: 'phone', Email: 'email', Manager: 'managerName', 'Start date': 'startDate', 'End date': 'endDate' };
  let pending = null;
  api.upload = async (m, path, data, files, progress) => {
    if (path !== P + 'preview') return upload(m, path, data, files, progress);
    const wb = XLSX.read(await files.file.arrayBuffer(), { cellDates: true }), raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const rows = [], errors = [];
    raw.forEach((r, i) => { const x = {}; Object.entries(HEAD).forEach(([h, k]) => { x[k] = r[h] instanceof Date ? KUI.ymd(r[h]) : String(r[h] ?? '').trim(); });
      if (!x.name) errors.push({ row: i + 2, message: 'Name is required' }); else if (x.email && !/^\S+@\S+\.\S+$/.test(x.email)) errors.push({ row: i + 2, message: 'Email is not valid' }); else rows.push(x); });
    pending = { file: files.file.name, rows };
    return { importId: 'demo', total: raw.length, valid: rows.length, invalid: errors.length, errors, sample: rows.slice(0, 5).map(({ name, industry, country, status }) => ({ name, industry, country, status })) };
  };
  api.post = async (path, body) => { if (path !== P + 'commit') return post(path, body); const r = await post('/api/clients/import', pending); return { created: r.added, skipped: r.skipped }; };
  api.download = async (path, params, name) => { if (path !== P + 'template') return download(path, params, name);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([Object.keys(HEAD)]), 'Clients'); XLSX.writeFile(wb, name); };
})();