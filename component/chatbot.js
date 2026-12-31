/* component/chatbot.js : universal floating assistant. Adapter = sendMessage(text, context).
   Works today with a local FAQ; calls POST /api/assistant/chat when KUNASH_ASSISTANT_API = true. */
(function () {
  if (window.KunashApi && !KunashApi.flag('assistant')) return;
  const P = window.PAGE || {}, user = KunashApi.user(), agency = KunashApi.agency(), esc = KUI.esc, helpOnly = !!P.public;
  const first = String(user.name || '').split(' ')[0] || 'there', HKEY = 'kunash.chat.' + (user.id || 'anon');

  const FAQ = [
    [['add client', 'new client', 'create client'], 'To add a client:\n1. Open **Clients** from the sidebar.\n2. Click **Add Client**.\n3. Fill in the basics and save.'],
    [['connect instagram', 'instagram', 'facebook', 'connect account'], 'To connect Instagram:\n1. Open **Social Accounts** and pick the client.\n2. Click **Connect Facebook + Instagram**.\n3. Make sure Instagram is a Business or Creator account linked to a Facebook Page.'],
    [['schedule', 'post', 'composer'], 'To schedule a post:\n1. Open **Content Calendar** and click **Add New Post**.\n2. Add caption and media, pick channels.\n3. Choose date and time, then **Schedule**.'],
    [['import', 'excel', 'csv'], 'Use the **Import** button on Clients, Leads or Content Calendar. Download the template first, fill it in, then upload it.'],
    /* APPROVAL-SKIP [['approval', 'approve'], 'Send a post or the whole month for approval. The client gets a secure link and can approve or request changes. Track it under **Approvals**.'], */
    [['billing', 'plan', 'limit', 'upgrade'], 'Check usage and upgrade under **Billing & Plan**. Limits cover active clients, staff users, social accounts, posts and storage.'],
    [['failed', 'fail', 'error'], 'A failed post shows the reason in its detail panel. Fix the issue (often an expired connection) and press **Retry**.']
  ];
  const CHIPS = {
    calendar: ['How do I schedule a post?', 'Import calendar from Excel', 'Why did a post fail?'], clients: ['How do I add a client?', 'Import clients from Excel'],
    'social-accounts': ['How do I connect Instagram?'], billing: ['What counts as an active client?', 'How do I upgrade?'],
    default: ['How do I add a client?', 'How do I schedule a post?', 'Where do I see billing limits?']
  };
  const chips = () => (helpOnly ? ['How do I sign in?', 'Why is my workspace suspended?'] : (CHIPS[P.key] || (/^portal/.test(P.key || '') ? ['Where are my invoices?'] : CHIPS.default)));

  // real backend ho toh jawab CRM ke data se aaye
  if (window.DEMO === false) window.KUNASH_ASSISTANT_API = true;
  async function sendMessage(text, context) {
    if (!helpOnly && window.KUNASH_ASSISTANT_API) { const r = await KunashApi.post('/api/assistant/chat', { message: text, page: context.page, role: context.role, agencyId: context.agencyId }); return { reply: r.reply, suggestions: r.suggestions || [] }; }
    const t = text.toLowerCase(); const hit = FAQ.find(([k]) => k.some((w) => t.includes(w)));
    await new Promise((r) => setTimeout(r, 500));
    if (helpOnly) return { reply: /suspend/.test(t) ? 'A suspended workspace is read-only. Please contact your agency admin.' : 'Enter your email and password on the sign-in form. Use **Forgot password** if you need a reset link.', suggestions: [] };
    return { reply: hit ? hit[1] : 'I can help with clients, social accounts, scheduling and billing. Try one of the suggestions below.', suggestions: hit ? [] : CHIPS.default };
  }

  const md = (s) => '<p>' + esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/(?:^|\n)((?:\d+\. .+(?:\n|$))+)/g, (m, b) => '</p><ol>' + b.trim().split('\n').map((l) => `<li>${l.replace(/^\d+\. /, '')}</li>`).join('') + '</ol><p>')
    .replace(/(?:^|\n)((?:- .+(?:\n|$))+)/g, (m, b) => '</p><ul>' + b.trim().split('\n').map((l) => `<li>${l.slice(2)}</li>`).join('') + '</ul><p>').replace(/\n/g, '<br>') + '</p>';

  let hist = []; try { hist = JSON.parse(sessionStorage.getItem(HKEY)) || []; } catch (e) {}
  const save = () => { try { sessionStorage.setItem(HKEY, JSON.stringify(hist.slice(-60))); } catch (e) {} };
  const time = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const fab = document.createElement('button'); fab.className = 'kb-fab pulse'; fab.setAttribute('aria-label', 'Open assistant'); fab.setAttribute('aria-expanded', 'false');
  fab.innerHTML = KIcon('chat', 26) + '<span class="kb-unread"></span>';
  const panel = document.createElement('section'); panel.className = 'kb-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Assistant');
  panel.innerHTML = `<div class="kb-head"><span class="av" id="kb-av">${esc(KUI.initials(agency.name))}</span><div class="t"><b>${esc(agency.name)} Assistant</b><small><i></i>Online</small></div>
      <button class="kb-ib" data-a="menu" aria-label="More options" aria-haspopup="true">${KIcon('more', 18)}</button><button class="kb-ib" data-a="min" aria-label="Minimise">${KIcon('minus', 18)}</button><button class="kb-ib" data-a="close" aria-label="Close">${KIcon('x', 18)}</button></div>
    <div class="kb-body" aria-live="polite" aria-relevant="additions"></div><div class="kb-chips"></div>
    <div class="kb-foot"><textarea rows="1" placeholder="Ask me anything..." aria-label="Message"></textarea><button class="kb-send" aria-label="Send">${KIcon('send', 18)}</button></div>`;
  document.body.append(fab, panel);
  const body = panel.querySelector('.kb-body'), chipBox = panel.querySelector('.kb-chips'), ta = panel.querySelector('textarea'), sendBtn = panel.querySelector('.kb-send');
  if (agency.logoPath) KunashApi.blobUrl(agency.logoPath).then((u) => { panel.querySelector('#kb-av').innerHTML = `<img src="${u}" alt="">`; }).catch(() => {});

  function add(m, store = true) {
    const d = document.createElement('div'); d.className = 'kb-msg ' + m.role; d.innerHTML = `<div class="kb-bub">${m.role === 'bot' ? md(m.text) : '<p>' + esc(m.text).replace(/\n/g, '<br>') + '</p>'}</div>
      <div class="kb-meta"><span>${time(m.at)}</span>${m.role === 'bot' ? `<button data-c aria-label="Copy reply">${KIcon('copy', 14)}</button><span>Helpful?</span><button data-up aria-label="Helpful" aria-pressed="${m.vote === 1}">${KIcon('thumb', 14)}</button><button data-dn aria-label="Not helpful" aria-pressed="${m.vote === -1}">${KIcon('thumb', 14, '')}</button>` : ''}</div>`;
    if (m.role === 'bot') { d.querySelector('[data-dn] svg').style.transform = 'rotate(180deg)';
      d.querySelector('[data-c]').onclick = () => { navigator.clipboard?.writeText(m.text); KModal?.toast({ type: 'success', message: 'Copied' }); };
      const v = (n) => () => { m.vote = n; save(); d.querySelector('[data-up]').setAttribute('aria-pressed', n === 1); d.querySelector('[data-dn]').setAttribute('aria-pressed', n === -1); }; d.querySelector('[data-up]').onclick = v(1); d.querySelector('[data-dn]').onclick = v(-1); }
    body.appendChild(d); body.scrollTop = body.scrollHeight; if (store) { hist.push(m); save(); } return d;
  }
  const showChips = (list) => { chipBox.innerHTML = ''; (list || []).slice(0, 4).forEach((c) => { const b = document.createElement('button'); b.textContent = c; b.onclick = () => ask(c); chipBox.appendChild(b); }); };
  const typing = () => { const d = document.createElement('div'); d.className = 'kb-msg bot'; d.innerHTML = '<div class="kb-bub"><span class="kb-dots" aria-label="Assistant is typing"><i></i><i></i><i></i></span></div>'; body.appendChild(d); body.scrollTop = body.scrollHeight; return d; };

  async function ask(text) {
    text = (text || '').trim(); if (!text) return; ta.value = ''; ta.style.height = 'auto'; chipBox.innerHTML = '';
    add({ role: 'user', text, at: Date.now() }); const t = typing(); sendBtn.disabled = true;
    try { const r = await sendMessage(text, { page: P.key, role: user.role, agencyId: agency.id }); t.remove(); add({ role: 'bot', text: r.reply, at: Date.now() }); showChips(r.suggestions); }
    catch (e) { t.remove(); const d = add({ role: 'bot', text: 'Sorry, I could not reach the assistant.', at: Date.now() }, false); d.classList.add('kb-retry'); const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'Retry'; b.onclick = () => { d.remove(); ask(text); }; d.appendChild(b); }
    sendBtn.disabled = false; ta.focus();
  }
  function openP() { panel.hidden = false; fab.setAttribute('aria-expanded', 'true'); fab.classList.remove('pulse'); fab.querySelector('.kb-unread')?.remove(); ta.focus(); }
  function closeP() { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); fab.focus(); }
  fab.onclick = () => (panel.hidden ? openP() : closeP());
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeP(); } });
  sendBtn.onclick = () => ask(ta.value);
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(ta.value); } };
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 110) + 'px'; };
  panel.querySelector('.kb-head').onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; panel.querySelector('.kb-menu')?.remove(); if (!a) return; if (a === 'close' || a === 'min') return closeP();
    const m = document.createElement('div'); m.className = 'kb-menu'; m.innerHTML = `<button data-m="clear">${KIcon('trash', 16)}Clear chat</button><button data-m="dl">${KIcon('download', 16)}Download chat</button>`; panel.appendChild(m);
    m.onclick = (ev) => { const k = ev.target.closest('button')?.dataset.m; m.remove();
      if (k === 'clear') { hist = []; save(); body.innerHTML = ''; greet(); }
      if (k === 'dl') { const txt = hist.map((x) => `[${time(x.at)}] ${x.role === 'bot' ? 'Assistant' : 'You'}: ${x.text}`).join('\n\n'); const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a2.download = 'chat.txt'; a2.click(); } };
  };
  function greet() { add({ role: 'bot', text: helpOnly ? 'Hi! I can help you sign in or fix access problems.' : `Hi ${first}! I'm here to help you around ${agency.name}. What would you like to do?`, at: Date.now() }, false); showChips(chips()); }
  if (hist.length) { hist.forEach((m) => add(m, false)); showChips(chips()); } else greet();
})();