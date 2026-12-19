/* js/api.js : MINIMAL KunashApi so the shared components run.
   Replace the body with your real auth/session code later. Keep the same method names. */
(function () {
  const BASE = window.KUNASH_API_BASE || '';
  const S = () => { try { const s = JSON.parse(localStorage.getItem('kunash.session')) || null; if (s && s.expiresAt && Date.now() > s.expiresAt) { localStorage.removeItem('kunash.session'); return null; } return s; } catch (e) { return null; } };
  const blobCache = new Map();

  async function request(method, path, { params, body, form, signal } = {}) {
    const url = new URL(BASE + path, location.origin);
    Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, v); });
    const headers = {}; const s = S();
    if (s && s.token) headers.Authorization = 'Bearer ' + s.token;
    if (body && !form) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, { method, headers, body: form || (body ? JSON.stringify(body) : undefined), signal });
    if (res.status === 401 && !window.PAGE?.public) { location.href = 'login.html'; return; }
    if (!res.ok) { let m = res.statusText, b = {}; try { b = await res.json(); m = b.message || m; } catch (e) {} const err = new Error(m); err.status = res.status; err.code = b.code; err.fields = b.fields; throw err; }
    return res.status === 204 ? null : res.json();
  }

  window.KunashApi = {
    get: (p, params) => request('GET', p, { params }),
    post: (p, body) => request('POST', p, { body }),
    put: (p, body) => request('PUT', p, { body }),
    patch: (p, body) => request('PATCH', p, { body }),
    del: (p) => request('DELETE', p),
    /* page is 1-based here; backend gets 0-based "page" (Spring style). Change in ONE place if needed. */
    getPage(path, { page = 1, size = 10, sort, q, ...filters } = {}, signal) {
      return request('GET', path, { params: { page: page - 1, size, sort, q, ...filters }, signal });
    },
    /* FormData: JSON under part "data" as Blob, files under their own part name */
    upload(method, path, data, files = {}) {
      const fd = new FormData();
      fd.append('data', new Blob([JSON.stringify(data || {})], { type: 'application/json' }));
      Object.entries(files).forEach(([k, v]) => [].concat(v).filter(Boolean).forEach((f) => fd.append(k, f)));
      return request(method, path, { form: fd });
    },
    async blobUrl(path) {
      if (!path) return '';
      if (blobCache.has(path)) return blobCache.get(path);
      const s = S(); const res = await fetch(BASE + path, { headers: s && s.token ? { Authorization: 'Bearer ' + s.token } : {} });
      if (!res.ok) throw new Error('image');
      const u = URL.createObjectURL(await res.blob()); blobCache.set(path, u); return u;
    },
    session: S,
    user() { const s = S(); return (s && s.user) || { name: 'Dev User', email: 'dev@example.com', role: 'AGENCY_ADMIN', id: 'dev' }; },
    agency() { const s = S(); return (s && s.agency) || { id: 'dev', name: 'Demo Agency', logoPath: null, status: 'ACTIVE' }; },
    can(...roles) { return roles.flat().includes(this.user().role); },
    flag(name) { const s = S(); return !(s && s.flags && s.flags[name] === false); },
    /* page guard: returns false (and shows a friendly card) when the role is not allowed */
    guard(...roles) { if (this.can(...roles)) return true; const p = document.getElementById('page'); if (p) p.innerHTML = '<div class="card k-state"><h3>You do not have access to this page</h3><p>Ask your agency admin if you need it.</p><a class="btn primary" href="javascript:history.back()">Go back</a></div>'; return false; },
    async download(path, params, filename) {
      const url = new URL(BASE + path, location.origin); Object.entries(params || {}).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, v); });
      const s = S(); const res = await fetch(url, { headers: s && s.token ? { Authorization: 'Bearer ' + s.token } : {} }); if (!res.ok) throw new Error('Download failed');
      const a = document.createElement('a'); a.href = URL.createObjectURL(await res.blob()); a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
    },
    showError(err) { const m = (err && err.message) || 'Something went wrong. Please try again.'; window.KModal ? KModal.toast({ type: 'error', message: m }) : alert(m); }
  };
})();
