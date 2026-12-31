/* Dashboard: Team aur Activity log */
document.addEventListener('DOMContentLoaded', () => {
  if (!window.DEMO) return; /* demo data: real team Users page par hai */
  const K = window.KAccess, main = document.querySelector('main');
  const user = JSON.parse(localStorage.getItem('kunash.session') || 'null')?.user || {};
  if (!K || !main || K.ctx.embed || K.clientId || !['SUPER_ADMIN', 'AGENCY_ADMIN'].includes(user.role)) return;
  const esc = (s) => KUI.esc(String(s ?? '')), hq = user.role === 'SUPER_ADMIN' && K.tid === 'hq';
  const ROLES = { GRAPHIC_DESIGNER: ['Graphic Designer', ['dashboard', 'composer', 'calendar', 'tasks']], ACCOUNTANT: ['Accountant', ['dashboard', 'payments', 'invoices', 'reports']] };
  const initials = (n) => esc(String(n || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase());
  const ago = (at) => { const m = Math.round((Date.now() - new Date(at)) / 6e4); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
  const roleName = (r) => ROLES[r]?.[0] || String(r || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

  document.head.insertAdjacentHTML('beforeend', `<style>
  .dt{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:16px;margin-top:16px;align-items:start}
  .dt-h{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}.dt-h h2{margin:0}
  .dt-list{max-height:380px;overflow:auto}.dt-row{display:flex;gap:12px;align-items:center;padding:11px 2px;border-bottom:1px solid var(--line)}.dt-row:last-child{border:0}
  .dt-av{width:36px;height:36px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:13px;font-weight:700;background:var(--brand-100);color:var(--brand-600)}
  .dt-main{flex:1;min-width:0;overflow-wrap:anywhere}.dt-sub{font-size:12.5px;color:var(--ink-400)}
  .dt-tag{font-size:12px;padding:3px 9px;border-radius:99px;background:var(--brand-50);color:var(--brand-600);white-space:nowrap}
  .dt-pop{position:fixed;inset:0;z-index:1001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:14px}
  .dt-pop form{width:min(560px,100%);max-height:90vh;overflow:auto;background:var(--card-solid)}
  .dt-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 12px}
  .dt-mods{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0 14px}
  .dt-mods label{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:10px}
  </style>`);

  const wrap = KUI.el('<div class="dt"></div>');
  const row = (name, sub, right) => `<div class="dt-row"><span class="dt-av">${initials(name)}</span><div class="dt-main"><b>${esc(name)}</b><div class="dt-sub">${sub}</div></div>${right}</div>`;

  const team = KUI.el(`<section class="card"><div class="dt-h"><h2 class="card-title">My team</h2>${hq ? '<button type="button" class="btn primary sm">+ Add member</button>' : ''}</div><div class="dt-list"></div></section>`);
  const drawTeam = () => {
    const list = (K.agency()?.users || []).filter((u) => !/^(SUPER_ADMIN|CLIENT_)/.test(u.role));
    if (list.length < 4) [['Priya Nair', 'Social Media Manager', 'EXECUTIVE'], ['Karan Mehta', 'Graphic Designer', 'DESIGNER'], ['Isha Kulkarni', 'Content Writer', 'EXECUTIVE']].forEach(([name, job, role]) => list.push({ name, email: job + ' (demo)', role }));
    team.querySelector('.dt-list').innerHTML = list.map((u) => row(u.name, esc(u.email), `<span class="dt-tag">${esc(roleName(u.role))}</span>`)).join('') || '<p class="muted">No team members yet. Add your first member.</p>';
  };

  const log = KUI.el('<section class="card"><div class="dt-h"><h2 class="card-title">Activity log</h2><input class="input" type="search" placeholder="Search activity" aria-label="Search activity" style="max-width:190px"></div><div class="dt-list"></div></section>');
  const drawLog = () => {
    const d = K.db(), q = log.querySelector('input').value.toLowerCase();
    const rows = d.log.filter((l) => (hq || l.agencyId === K.tid)).map((l) => ({ ...l, agency: d.agencies.find((a) => a.id === l.agencyId)?.name || '' }))
      .filter((l) => [l.who, l.action, l.detail, l.agency].join(' ').toLowerCase().includes(q)).slice(0, 50);
    log.querySelector('.dt-list').innerHTML = rows.map((l) => row(l.who || 'System', `${esc(l.action)}${l.detail && l.detail !== l.who ? ': ' + esc(l.detail) : ''}<br>${esc([hq && l.agency, l.role && roleName(l.role)].filter(Boolean).join(' · '))}`, `<span class="dt-sub">${ago(l.at)}</span>`)).join('') || '<p class="muted">No activity found.</p>';
  };
  log.querySelector('input').oninput = drawLog;

  function addMember() {
    const pop = KUI.el(`<div class="dt-pop" role="dialog" aria-modal="true" aria-label="Add team member"><form class="card"><h2 class="card-title">Add team member</h2>
      <div class="dt-two"><div class="field"><label>Name</label><input class="input" name="who" required></div><div class="field"><label>Email</label><input class="input" name="email" type="email" required></div>
      <div class="field"><label>Password (min 8)</label><input class="input" name="pass" minlength="8" required autocomplete="off"></div><div class="field"><label>Role</label><select class="select" name="role">${Object.entries(ROLES).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div>
      <b>Module access</b><div class="dt-mods"></div><p role="alert" class="muted"></p><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn" data-x>Cancel</button><button class="btn primary">Save member</button></div></form></div>`);
    const f = pop.querySelector('form');
    const mods = () => {
      const saved = K.agency('hq').roles?.[f.elements.role.value], on = saved ? Object.keys(saved) : ROLES[f.elements.role.value][1];
      pop.querySelector('.dt-mods').innerHTML = Object.entries(K.MODULES).map(([k, l]) => `<label><input type="checkbox" name="m" value="${k}" ${on.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('');
    };
    f.elements.role.onchange = mods;
    pop.querySelector('[data-x]').onclick = () => pop.remove();
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f)), email = v.email.trim().toLowerCase(), org = K.agency('hq');
      if (K.db().agencies.some((a) => a.users.some((u) => u.email === email && (a.id !== 'hq' || u.role === 'SUPER_ADMIN')))) return void (pop.querySelector('[role=alert]').textContent = 'This email is already in use.');
      const perms = Object.fromEntries(new FormData(f).getAll('m').map((m) => [m, Object.fromEntries(K.ACTIONS.map((a) => [a, true]))]));
      K.update('hq', { roles: { ...org.roles, [v.role]: perms }, users: [...org.users.filter((u) => u.email !== email), { name: v.who, email, role: v.role, pass: v.pass }] });
      K.log('Team member saved', `${email}, ${roleName(v.role)}`, 'hq'); pop.remove(); drawTeam(); drawLog();
    };
    mods(); document.body.append(pop);
  }
  team.querySelector('button')?.addEventListener('click', addMember);

  wrap.append(team, log); main.append(wrap); drawTeam(); drawLog();
});