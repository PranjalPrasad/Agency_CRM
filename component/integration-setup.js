/* Har client ka third-party setup. KSetup.open({clientId,name}) | KSetup.sheet(el, clientId)
   Token/secret browser mein SAVE NAHI hote; sirf connect request ke saath backend ko jaate hain. */
(function () {
  const KEY = 'demo.integrations', esc = (s) => KUI.esc(String(s ?? ''));
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  /* [key, label, required, secret, help] */
  const F = {
    meta: ['Facebook + Instagram', [['appId', 'Meta App ID', 1], ['pageId', 'Facebook Page ID', 1], ['igId', 'Instagram business account ID'], ['adId', 'Ad account ID'], ['token', 'Long-lived access token', 1, 1]]],
    linkedin: ['LinkedIn', [['appId', 'App client ID', 1], ['orgId', 'Company page (organization) ID', 1], ['adId', 'Ad account ID'], ['token', 'Access token', 1, 1]]]
  };
  function csvUrl(u) {
    const url = new URL(u);
    if (url.hostname !== 'docs.google.com') throw new Error('Paste a Google Sheets link.');
    if (u.includes('/d/e/')) return u.replace(/pubhtml.*|pub\?.*/, 'pub?output=csv');
    const id = (u.match(/\/d\/([\w-]+)/) || [])[1]; if (!id) throw new Error('This is not a sheet link.');
    const gid = (u.match(/gid=(\d+)/) || [])[1];
    return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${gid ? '&gid=' + gid : ''}`;
  }
  const parse = (t) => {
    const rows = [[]]; let c = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { rows[rows.length - 1].push(c); c = ''; }
      else if (ch === '\n') { rows[rows.length - 1].push(c); c = ''; rows.push([]); }
      else if (ch !== '\r') c += ch;
    }
    rows[rows.length - 1].push(c);
    return rows.filter((r) => r.some(Boolean));
  };
  async function load(u) {
    const r = await fetch(csvUrl(u)), t = await r.text();
    if (!r.ok || /^\s*</.test(t)) throw new Error('Sheet could not be read. Check its sharing setting.');
    return parse(t);
  }
  async function sheet(el, clientId) {
    const u = all()[clientId]?.sheet?.url; if (!u) return;
    const box = KUI.el('<section class="card" style="margin-top:16px"><h2 class="card-title">Leads from Meta sheet</h2><div class="tw">Loading…</div></section>'); el.append(box);
    try {
      const [h = [], ...rows] = await load(u);
      box.lastElementChild.innerHTML = `<table class="tbl"><thead><tr>${h.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    } catch (e) { box.lastElementChild.textContent = e.message; }
  }
  function open({ clientId, name }) {
    let tab = 'meta';
    const el = KUI.el(`<div role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:14px"><div class="card" style="width:min(520px,100%);max-height:92vh;overflow:auto;background:var(--card-solid)"></div></div>`);
    const draw = () => {
      const saved = all()[clientId]?.[tab] || {};
      const P = ['INSTAGRAM', 'FACEBOOK', 'LINKEDIN'], mine = JSON.parse(localStorage.getItem('demo.platforms') || '{}')[clientId] || window.KAccess?.agency()?.platforms || P;
      el.firstElementChild.innerHTML = `<h2 class="card-title">Integrations: ${esc(name)}</h2><div class="k-tabs" style="margin-top:12px">${Object.entries(F).map(([k, [l]]) => `<button type="button" data-t="${k}" class="${k === tab ? 'on' : ''}">${l}${all()[clientId]?.[k] ? ' ✓' : ''}</button>`).join('')}</div>
        <div data-plat style="display:flex;gap:12px;flex-wrap:wrap;margin:10px 0"><b>This client uses:</b>${P.map((p) => `<label><input type="checkbox" value="${p}" ${mine.includes(p) ? 'checked' : ''}> ${p[0] + p.slice(1).toLowerCase()}</label>`).join('')}</div>
        <form>${F[tab][1].map(([k, l, req, secret, help]) => `<div class="field"><label>${l}${req ? ' *' : ''}</label><input class="input" name="${k}" type="${secret ? 'password' : 'text'}" autocomplete="off" value="${esc(saved[k])}" ${req ? 'required' : ''}>${help ? `<small class="muted">${help}</small>` : ''}</div>`).join('')}
        <p data-msg role="alert" class="muted"></p><div class="row" style="gap:8px;justify-content:flex-end"><button type="button" class="btn" data-x>Close</button><button class="btn primary">Save and connect</button></div></form>`;
      el.querySelector('form').onsubmit = async (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.target)), msg = el.querySelector('[data-msg]');
        msg.textContent = 'Connecting…';
        try {
          {
            const x = await KunashApi.post('/api/social-accounts/connect/' + tab, { clientId, ...v });
            if (x?.authUrl) { location.href = x.authUrl; return; }
          }
          delete v.token;
          const d = all(); d[clientId] = { ...d[clientId], [tab]: v }; localStorage.setItem(KEY, JSON.stringify(d));
          draw(); el.querySelector('[data-msg]').textContent = 'Saved.';
        } catch (err) { msg.textContent = err.message || 'Could not connect.'; }
      };
    };
    el.onchange = (e) => {
      if (!e.target.closest('[data-plat]')) return;
      const d = JSON.parse(localStorage.getItem('demo.platforms') || '{}');
      d[clientId] = [...el.querySelectorAll('[data-plat] input:checked')].map((i) => i.value); localStorage.setItem('demo.platforms', JSON.stringify(d));
    };
    el.onclick = (e) => { if (e.target.closest('[data-x]')) return el.remove(); const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); } };
    draw(); document.body.append(el);
  }
  /* Leads page par: client chuno, sheet link do */
  async function leads(main) {
    const { content = [] } = await KunashApi.getPage('/api/clients', { page: 1, size: 100 });
    const box = KUI.el(`<section class="card" style="margin-top:16px"><h2 class="card-title">Meta leads sheet</h2>
      <form class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0"><select class="select" name="client" aria-label="Client">${content.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>
      <input class="input" name="url" type="url" required placeholder="Google Sheet link" aria-label="Google Sheet link" style="flex:1;min-width:220px"><button class="btn primary">Load sheet</button></form>
      <p class="muted" role="alert">Sheet sharing: Anyone with the link can view.</p><div data-rows></div></section>`);
    main.append(box);
    const f = box.querySelector('form'), msg = box.querySelector('[role=alert]'), out = box.querySelector('[data-rows]');
    const show = () => { f.url.value = all()[f.client.value]?.sheet?.url || ''; out.innerHTML = ''; sheet(out, f.client.value); };
    f.client.onchange = show;
    f.onsubmit = async (e) => {
      e.preventDefault(); msg.textContent = 'Loading…';
      try {
        await load(f.url.value);
        const d = all(), id = f.client.value; d[id] = { ...d[id], sheet: { url: f.url.value } }; localStorage.setItem(KEY, JSON.stringify(d));
        show(); msg.textContent = 'Saved.';
      } catch (err) { msg.textContent = err.message || 'Sheet could not be loaded.'; }
    };
    show();
  }
  window.KSetup = { open, sheet, leads };
})();
