/* Uses /api/social-accounts (list), POST /connect/{meta|linkedin}, GET /{id}/quota, DELETE /{id} */
(function () {
  if (!KunashApi.guard('AGENCY_ADMIN', 'EXECUTIVE')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/social-accounts';
  const PL = { FACEBOOK: ['Facebook', 'FB', ''], INSTAGRAM: ['Instagram', 'IG', 'ig'], LINKEDIN: ['LinkedIn', 'in', 'li'] };
  const st = { page: 1, size: 10, sort: 'expiresAt,asc', q: '', platform: '', status: '' };
  let rows = [], seq = 0, timer;

  /* status decides health; an old expiry date also counts as expired */
  function health(r) {
    if (r.status === 'NEEDS_RECONNECT' || r.tokenHealth === 'NEEDS_RECONNECT') return ['Needs reconnect', 'chip-err'];
    if (r.tokenHealth === 'EXPIRED' || (r.expiresAt && new Date(r.expiresAt) < new Date())) return ['Expired', 'chip-err'];
    if (r.status === 'EXPIRING' || r.tokenHealth === 'EXPIRING') return ['Expiring soon', 'chip-warn'];
    return ['Healthy', 'chip-ok'];
  }
  const date = (d) => (d ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(d)) : 'No expiry');
  const empty = (t, m) => `<div class="k-state"><h3>${t}</h3><p>${m}</p></div>`;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  async function overview() {
    let all = [];
    try {
      for (let page = 1, more = true; more && page <= 20; page++) {
        const r = await KunashApi.getPage(API, { page, size: 100 });
        all = all.concat(r.content || []); more = page < r.totalPages;
      }
    } catch (e) { $('kpis').innerHTML = $('hub').innerHTML = $('warn').innerHTML = ''; return; }
    const n = (list, cls) => list.filter((r) => health(r)[1] === cls).length;
    const ok = n(all, 'chip-ok'), soon = n(all, 'chip-warn'), bad = n(all, 'chip-err');
    $('kpis').innerHTML = [['Total connections', all.length, 'share'], ['Healthy', ok, 'approve'], ['Expiring soon', soon, 'alert'], ['Need attention', bad, 'plug'], ['Health score', pct(ok, all.length) + '%', 'gauge']]
      .map(([l, v, i]) => `<div class="card kcard" style="display:flex"><span class="k-tile">${KIcon(i, 18)}</span><div><small>${l}</small><br><b>${v}</b></div></div>`).join('');
    $('hub').innerHTML = Object.entries(PL).map(([k, [name, short, cls]]) => {
      const list = all.filter((r) => r.platform === k), good = n(list, 'chip-ok');
      return `<button type="button" class="in-ch" data-pl="${k}" aria-pressed="${st.platform === k}"><span class="plat ${cls}">${short}</span><span><b>${name}</b><small>${list.length ? `${good} of ${list.length} healthy` : 'Not connected'}</small></span><strong>${pct(good, list.length)}%</strong><span class="in-meter"><i style="width:${pct(good, list.length)}%"></i></span></button>`;
    }).join('');
    $('warn').innerHTML = soon + bad ? `<div class="in-warn">${KIcon('alert', 18)}<span><b>${soon + bad}</b> connection(s) need a reconnect to keep posts publishing.</span></div>` : '';
  }

  function quota() {
    rows.forEach((r) => {
      const cell = $('tw').querySelector(`[data-quota="${CSS.escape(String(r.id))}"]`);
      if (!cell) return;
      if (r.platform !== 'INSTAGRAM') { cell.innerHTML = '<small>Not limited</small>'; return; }
      KunashApi.get(`${API}/${r.id}/quota`)
        .then((q) => { cell.innerHTML = q && q.limit ? `<div class="prog"><span><i style="width:${Math.min(100, pct(q.used, q.limit))}%"></i></span><b>${q.used}/${q.limit}</b></div>` : '<small>Unavailable</small>'; })
        .catch(() => { cell.innerHTML = '<small>Unavailable</small>'; });
    });
  }

  async function table() {
    const my = ++seq; let r;
    try { r = await KunashApi.getPage(API, { ...st }); }
    catch (e) { if (my === seq) { $('tw').innerHTML = empty('Could not load connections', esc(e.message)); $('pg').innerHTML = ''; } return; }
    if (my !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (k, l) => `<th><button data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>`;
    $('tw').innerHTML = rows.length ? `<table class="tbl"><thead><tr>${th('name', 'Account')}${th('clientName', 'Client')}<th>Token health</th>${th('expiresAt', 'Expires')}<th>Publishing quota</th><th>Actions</th></tr></thead><tbody>${rows.map((x) => {
      const [label, cls] = health(x), p = PL[x.platform] || [x.platform, '?', ''];
      return `<tr><td><div class="cell2"><span class="plat ${p[2]}">${esc(p[1])}</span><div><b>${esc(x.name)}</b><small>${esc(p[0])}</small></div></div></td><td>${esc(x.clientName || '')}</td><td><span class="chip ${cls}">${label}</span></td><td>${date(x.expiresAt)}</td><td data-quota="${esc(x.id)}"><div class="skel" style="width:120px;height:8px"></div></td>
        <td><div class="acts"><button class="btn sm" data-a="re" data-id="${esc(x.id)}">Reconnect</button><button class="btn sm danger" data-a="del" data-id="${esc(x.id)}">Disconnect</button></div></td></tr>`;
    }).join('')}</tbody></table>` : empty('No connections found', 'Change the filters or connect an account.');
    KPager.render($('pg'), { ...r, number: r.page }, (p) => { st.page = p.size !== st.size ? 1 : p.page; st.size = p.size; table(); });
    quota();
  }

  const refresh = () => { overview(); table(); };
  const filter = (k, v) => {
    st[k] = v; st.page = 1; table();
    if (k === 'platform') $('hub').querySelectorAll('[data-pl]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pl === v));
  };

  $('hub').onclick = (e) => { const b = e.target.closest('[data-pl]'); if (!b) return; const v = st.platform === b.dataset.pl ? '' : b.dataset.pl; $('platform').value = v; filter('platform', v); };
  $('platform').onchange = (e) => filter('platform', e.target.value);
  $('status').onchange = (e) => filter('status', e.target.value);
  $('q').oninput = () => { clearTimeout(timer); timer = setTimeout(() => filter('q', $('q').value.trim()), 300); };
  $('clr').onclick = () => { $('q').value = $('status').value = $('platform').value = ''; st.q = st.status = ''; filter('platform', ''); };

  $('tw').onclick = async (e) => {
    const s = e.target.closest('[data-s]');
    if (s) { st.sort = s.dataset.s + (st.sort === s.dataset.s + ',asc' ? ',desc' : ',asc'); st.page = 1; return table(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const r = rows.find((x) => String(x.id) === b.dataset.id); if (!r) return;
    try {
      if (b.dataset.a === 're') {
        b.disabled = true;
        const x = await KunashApi.post(`${API}/connect/${r.platform === 'LINKEDIN' ? 'linkedin' : 'meta'}`, { clientId: r.clientId, accountId: r.id });
        if (x && x.authUrl) { location.href = x.authUrl; return; }
        KModal.toast({ type: 'success', message: 'Reconnected' });
      } else {
        if (!(await KModal.confirm({ title: `Disconnect ${r.name}?`, message: 'Scheduled posts for this account will stop publishing.', tone: 'danger', confirmLabel: 'Disconnect' }))) return;
        await KunashApi.del(`${API}/${r.id}`);
        KModal.toast({ type: 'success', message: 'Disconnected' });
      }
      refresh();
    } catch (err) { b.disabled = false; KunashApi.showError(err); }
  };
  const sel = $('setup-client');
  KunashApi.getPage('/api/clients', { size: 100 }).then((r) => { sel.innerHTML = (r.content || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(''); }, KunashApi.showError);
  $('setup').onclick = () => { if (sel.value) KSetup.open({ clientId: +sel.value, name: sel.selectedOptions[0].text }); };
  refresh();
})();
/* real backend: Meta / LinkedIn sign in */
if (!window.DEMO) (async () => {
  const api = KunashApi, q = new URLSearchParams(location.search), base = '/api/social-accounts/oauth/';
  try {
    if (q.get('code') && q.get('state')) {
      await api.post(base + sessionStorage.getItem('oauth.provider') + '/complete', { code: q.get('code'), state: q.get('state') });
      history.replaceState(null, '', 'integrations.html');
      location.reload();
      return;
    }
    const clients = await api.get('/api/clients/options');
    const card = KUI.el(`<section class="card"><h2 class="card-title">Connect a client account</h2><select class="select" aria-label="Client">${clients.map((c) => `<option value="${Number(c.id)}">${KUI.esc(c.name || c.label)}</option>`).join('')}</select> <button type="button" class="btn primary" data-p="meta">Facebook and Instagram</button> <button type="button" class="btn" data-p="linkedin">LinkedIn</button></section>`);
    card.onclick = async (e) => {
      const b = e.target.closest('[data-p]'); if (!b) return;
      try {
        sessionStorage.setItem('oauth.provider', b.dataset.p);
        const r = await api.get(base + b.dataset.p + '/start', { clientId: card.querySelector('select').value });
        location.assign(r.url);
      } catch (x) { api.showError(x); }
    };
    document.getElementById('hub').before(card);
  } catch (x) { api.showError(x); }
})();
