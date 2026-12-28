/* Client overlay: sirf is client ka kaam, bina stat cards aur bina iframe */
(function () {
  const prev = window.K360; if (!prev) return;
  const esc = (s) => KUI.esc(String(s ?? '')), api = () => KunashApi;
  const nice = (s) => String(s || '-').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
  const money = (v) => '₹' + Math.round(+v || 0).toLocaleString('en-IN');
  const wa = (phone, text) => { let n = String(phone || '').replace(/\D/g, ''); if (n.length === 10) n = '91' + n; window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank'); };
  const chip = (s) => `<span class="co-chip">${esc(nice(s))}</span>`;
  const table = (head, rows, empty) => (rows.length ? `<div class="tw"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<p class="muted">${empty}</p>`);
  const css = `.co{position:fixed;inset:4vh 4vw;z-index:999;background:var(--card-solid);border-radius:16px;box-shadow:0 0 0 100vmax rgba(0,0,0,.55);display:flex;flex-direction:column;overflow:hidden}
  .co-h{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:12px 16px;border-bottom:2px solid var(--brand-500)}.co-h h2{margin:0 12px 0 0;font-size:18px}
  .co-h button[data-t]{border:0;background:none;padding:7px 12px;border-radius:8px;cursor:pointer;color:inherit}.co-h button[aria-selected=true]{background:var(--brand-500);color:#fff}
  .co-b{padding:18px;overflow:auto;flex:1;display:flex;flex-direction:column}.co-b>*{flex-shrink:0}.co-b>.co-cal{flex:1 0 520px;width:100%;border:0;border-radius:12px}.co-item{transition:box-shadow .15s}.co-item:hover{box-shadow:0 4px 18px rgba(0,0,0,.09)}.co .tbl th{background:var(--brand-50)}.co-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
  .co-item{border:1px solid rgba(128,128,128,.25);border-radius:12px;padding:12px 14px;margin-bottom:10px}.co-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .co-chip{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--brand-100);white-space:nowrap}.co-meter{height:8px;border-radius:9px;background:var(--brand-100);margin:8px 0}.co-meter i{display:block;height:100%;border-radius:9px;background:var(--brand-500)}`;

  /* chhota form overlay, har action isi mein khulta hai */
  function sheet(title, html, label, submit) {
    const el = KUI.el(`<div role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:1003;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:14px"><form class="card" style="width:min(500px,100%);max-height:90vh;overflow:auto;background:var(--card-solid)"><h2 class="card-title">${esc(title)}</h2>${html}<p data-msg role="alert" class="muted"></p><div class="co-acts" style="justify-content:flex-end"><button type="button" class="btn" data-x>Close</button>${label ? `<button class="btn primary">${label}</button>` : ''}</div></form></div>`);
    el.onclick = (e) => { if (e.target.closest('[data-x]')) el.remove(); };
    el.firstElementChild.onsubmit = async (e) => {
      e.preventDefault();
      try { await submit(Object.fromEntries(new FormData(e.target)), new FormData(e.target)); el.remove(); }
      catch (err) { el.querySelector('[data-msg]').textContent = err.message || 'Could not save.'; }
    };
    document.body.append(el);
  }
  const field = (name, label, attrs = '') => `<div class="field"><label>${label}</label><input class="input" name="${name}" ${attrs}></div>`;
  const area = (name, label, value = '', req = true) => `<div class="field"><label>${label}</label><textarea class="input" name="${name}" rows="4" ${req ? 'required' : ''}>${esc(value)}</textarea></div>`;

  function client({ title, clientId }) {
    const ro = !!window.KAccess?.viewOnly, q = { clientId, page: 1, size: 100 };
    const btn = (a, label, id = '', cls = '') => (ro ? '' : `<button type="button" class="btn sm ${cls}" data-a="${a}" data-id="${esc(id)}">${label}</button>`);
    const bar = (text, action = '') => `<div class="co-bar"><b>${text}</b><span>${action}</span></div>`;
    const list = async (p) => (await api().getPage('/api/' + p, q)).content || [];
    let tab = 'overview', info = {}, rows = [], acts = {}, stage = '';

    const TABS = {
      overview: ['Overview', async () => {
        const c = info;
        return bar('Client details', btn('connect', 'Connect accounts', '', 'primary')) + [['Contact person', c.contactName], ['Phone', c.phone], ['Email', c.email], ['Plan', c.plan], ['Client since', c.createdAt && day(c.createdAt)]].filter((r) => r[1]).map(([k, v]) => `<div class="co-item"><span class="muted">${k}</span><br><b>${esc(v)}</b></div>`).join('');
      }],
      social: ['Social Accounts', async () => {
        rows = await list('social-accounts');
        return bar('Connected accounts', btn('connect', 'Connect account', '', 'primary')) + table(['Account', 'Platform', 'Status', 'Valid till'], rows.map((r) => `<tr><td><b>${esc(r.name)}</b><br><span class="muted">${esc(r.handle)}</span></td><td>${nice(r.platform)}</td><td>${chip(r.status)}</td><td>${day(r.expiresAt)}</td></tr>`), 'No account connected yet.');
      }],
      posts: ['Facebook + Instagram', async () => bar('Content calendar', btn('post', '+ Add new post', '', 'primary')) ],
      /* APPROVAL-SKIP approvals: ['Approvals', async () => {
        rows = await list('approvals');
        return bar('Approval history and requests') + (rows.map((a) => `<div class="co-item"><b>${esc(a.title)}</b> ${chip(a.status)}<div class="muted">${nice(a.type)}, scheduled ${day(a.scheduledAt)}</div><div class="co-acts"><button type="button" class="btn sm" data-a="view" data-id="${a.id}">View</button>${a.status === 'PENDING' ? btn('APPROVE', 'Manual approve', a.id, 'primary') + btn('CHANGES', 'Request changes', a.id) + btn('REJECT', 'Reject', a.id) + btn('send', 'Send on WhatsApp', a.id) + btn('remind', 'Reminder', a.id) : ''}</div></div>`).join('') || '<p class="muted">No approval requests.</p>');
      }], */
      campaigns: ['Campaigns', async () => {
        rows = await list('campaigns');
        return bar('How this client\'s money is being used') + (rows.map((c) => {
          const used = c.budget ? Math.min(100, Math.round((c.spend / c.budget) * 100)) : 0, left = Math.ceil((new Date(c.endDate) - Date.now()) / 864e5), cpl = c.leads ? c.spend / c.leads : 0;
          const next = c.status !== 'ACTIVE' ? 'Not running now.' : left <= 7 ? 'Ending soon: ask the client about renewal.' : used >= 80 ? 'Budget almost used: plan a top-up.' : !c.leads && c.spend ? 'No leads yet: check the ad and audience.' : 'Running normally.';
          return `<div class="co-item"><b>${esc(c.name)}</b> ${chip(c.status)}<div class="co-meter"><i style="width:${used}%"></i></div><div>${money(c.spend)} of ${money(c.budget)} used (${used}%), ${c.leads} leads${cpl ? `, ${money(cpl)} per lead` : ''}</div><div class="muted">${left > 0 ? left + ' days left. ' : 'Ended. '}${next}</div></div>`;
        }).join('') || '<p class="muted">No campaigns yet.</p>');
      }],
      leads: ['Leads', async () => {
        rows = await list('leads');
        const stages = [...new Set(rows.map((l) => l.stage))], shown = rows.filter((l) => !stage || l.stage === stage);
        return bar('Follow-up list', `<select class="select" data-stage aria-label="Stage"><option value="">All stages</option>${stages.map((s) => `<option ${s === stage ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`) + (shown.map((l) => `<div class="co-item"><b>${esc(l.name)}</b> ${chip(l.stage)}<div class="muted">${esc(l.company || '')} ${nice(l.source)}, received ${day(l.receivedAt)}</div><div class="co-acts"><button type="button" class="btn sm" data-a="call" data-id="${l.id}">Call</button>${btn('leadwa', 'WhatsApp', l.id)}<button type="button" class="btn sm" data-a="mail" data-id="${l.id}">Email</button></div></div>`).join('') || '<p class="muted">No leads.</p>');
      }],
      payments: ['Payments', async () => {
        const [inv, paid] = await Promise.all([list('invoices'), list('payments')]); rows = inv;
        return bar('Invoices') + table(['Invoice', 'Amount', 'Due', 'Status', ''], inv.map((i) => `<tr><td>${esc(i.number)}</td><td>${money(i.amount)}</td><td>${day(i.dueDate)}</td><td>${chip(i.status)}</td><td>${+i.outstanding > 0 ? btn('due', 'Remind', i.id) : ''}</td></tr>`), 'No invoices.')
          + `<div style="height:16px"></div>` + bar('Payments received') + table(['Date', 'Amount', 'Method', 'Reference'], paid.map((p) => `<tr><td>${day(p.date)}</td><td>${money(p.amount)}</td><td>${esc(p.method)}</td><td>${esc(p.reference)}</td></tr>`), 'No payments yet.');
      }]
    };

    const el = KUI.el(`<div class="co" role="dialog" aria-modal="true" aria-label="${esc(title)}"><style>${css}</style><div class="co-h"><h2>${esc(title)}</h2>${Object.entries(TABS).map(([k, [l]]) => `<button type="button" data-t="${k}">${l}</button>`).join('')}<button type="button" class="btn sm" data-close style="margin-left:auto">Close</button></div><div class="co-b"></div></div>`);
    const body = el.querySelector('.co-b');
    const draw = async () => {
      const now = tab;
      el.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === now));
      body.textContent = 'Loading…';
      try {
        const html = await TABS[now][1](); if (now !== tab) return;
        body.innerHTML = html;
        if (now === 'posts') { /* name iframe jodne se PEHLE, warna poora sidebar andar dikhta hai */
          const f = Object.assign(document.createElement('iframe'), { className: 'co-cal', title: 'Facebook and Instagram calendar', name: 'k360:' + JSON.stringify({ embed: 1, agency: window.KAccess?.ctx.agency, clientId }) });
          f.src = `fb-ig-manager.html?id=${clientId}&clientId=${clientId}`; f.onload = () => f.contentDocument.head.insertAdjacentHTML('beforeend', '<style>#kpis,#chatbot-root,.k-chat,.cb-fab{display:none!important}</style>');
          body.append(f);
        }
      } catch (e) { body.textContent = e.message || 'Could not load.'; }
    };

    acts = {
      connect: () => KSetup.open({ clientId, name: title }),
      post: async () => {
        const accounts = (await list('social-accounts')).filter((a) => ['FACEBOOK', 'INSTAGRAM'].includes(a.platform));
        sheet('Add new post', field('title', 'Title', 'required') + area('caption', 'Caption')
          + `<div class="field"><label>Post to</label>${accounts.map((a) => `<label style="display:block"><input type="checkbox" name="acc" value="${a.id}"> ${esc(a.name)} (${nice(a.platform)})</label>`).join('') || 'Connect an account first.'}</div>`
          + field('when', 'Date and time', 'type="datetime-local" required') + '<div class="field"><label>Save as</label><select class="select" name="action"><option value="DRAFT">Draft</option><option value="APPROVAL">Send for approval</option><option value="SCHEDULE">Schedule</option></select></div>', 'Save post', async (v, form) => {
          const accountIds = form.getAll('acc').map(Number); if (!accountIds.length) throw new Error('Choose at least one account.');
          await api().post('/api/posts', { clientId, title: v.title, caption: v.caption, scheduledAt: new Date(v.when).toISOString(), accountIds, action: v.action }); draw();
        });
      },
      view: (a) => sheet(a.title, `<p>${chip(a.status)}</p><p>${esc(a.caption)}</p><p class="muted">Scheduled ${day(a.scheduledAt)}</p>`),
      remind: (a) => sheet('Send reminder', `<p>Remind the client about "${esc(a.title)}"?</p>`, 'Send reminder', () => api().post('/api/approvals/remind', { ids: [a.id] })),
      send: async (a) => {
        const link = await api().get(`/api/approvals/${a.id}/link`);
        sheet('Send on WhatsApp', area('text', 'Message', `Hello ${title}, please review and approve "${a.title}": ${link.url}`), 'Open WhatsApp', (v) => wa(info.phone, v.text));
      },
      call: (l) => sheet('Call ' + l.name, `<p style="font-size:22px"><b>${esc(l.phone || 'No phone number')}</b></p><p class="muted">On a phone, Call now opens the dialer. On a computer, copy the number.</p>`
        + (l.phone ? `<div class="co-acts"><a class="btn primary" href="tel:${esc(l.phone)}">Call now</a><button type="button" class="btn" onclick="navigator.clipboard.writeText('${String(l.phone).replace(/[^\d+ ]/g, '')}').then(()=>this.textContent='Copied')">Copy number</button></div>` : '')),
      mail: (l) => sheet('Email ' + l.name, field('to', 'To', `type="email" required value="${esc(l.email)}"`) + field('subject', 'Subject', `required value="${esc('Your enquiry with ' + title)}"`) + area('text', 'Message', `Hello ${l.name}, thank you for your enquiry with ${title}.`)
        + '<div class="field"><label>Send using</label><select class="select" name="via"><option value="gmail">Gmail in browser</option><option value="app">Mail app on this device</option></select></div>', 'Open email', (v) => {
          const s = encodeURIComponent(v.subject), b = encodeURIComponent(v.text), to = encodeURIComponent(v.to);
          if (v.via === 'gmail') window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${s}&body=${b}`, '_blank'); else location.href = `mailto:${to}?subject=${s}&body=${b}`;
        }),
      leadwa: (l) => sheet('WhatsApp ' + l.name, area('text', 'Message', `Hello ${l.name}, thank you for your enquiry with ${title}.`), 'Open WhatsApp', (v) => wa(l.phone, v.text)),
      due: (i) => sheet('Payment reminder', area('text', 'Message', `Hello ${title}, invoice ${i.number} of ${money(i.amount)} is due on ${day(i.dueDate)}.`), 'Open WhatsApp', (v) => wa(info.phone, v.text))
    };
    [['APPROVE', 'Manual approve'], ['CHANGES', 'Request changes'], ['REJECT', 'Reject']].forEach(([decision, label]) => {
      acts[decision] = (a) => sheet(label, `<p>${esc(a.title)}</p>` + area('reason', decision === 'APPROVE' ? 'Note (optional)' : 'Reason', '', decision !== 'APPROVE'), label, async (v) => { await api().post(`/api/approvals/${a.id}/decision`, { decision, reason: v.reason }); draw(); });
    });

    el.onclick = async (e) => {
      if (e.target.closest('[data-close]')) return el.remove();
      const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; return draw(); }
      const a = e.target.closest('[data-a]'); if (a) try { await acts[a.dataset.a](rows.find((r) => String(r.id) === a.dataset.id)); } catch (err) { api().showError(err); }
    };
    el.onchange = (e) => { if (e.target.matches('[data-stage]')) { stage = e.target.value; draw(); } };
    document.body.append(el);
    api().get('/api/clients/' + clientId).then((c) => (info = c), () => {}).finally(draw);
  }
  window.K360 = (o) => (o.clientId ? client(o) : prev(o));
})();
