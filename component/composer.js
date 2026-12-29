/* component/composer.js : KComposer.mount(el, opts) | KComposer.open(opts) | KComposer.previewHtml(platform, data) ; KTime helpers
   opts: { clientId, accountId, channel, date:'YYYY-MM-DD', time:'HH:mm', post (edit), onDone(post), close() }
   API : POST /api/posts (multipart: "data" JSON + "media" files) | PUT /api/posts/{id} | GET /api/social-accounts?clientId= | GET /api/social-accounts/{id}/quota | GET /api/media */
(function () {
  const esc = KUI.esc;
  const LIMITS = { FACEBOOK: 63206, INSTAGRAM: 2200, LINKEDIN: 3000 }, PL = { FACEBOOK: ['FB', '', 'Facebook'], INSTAGRAM: ['IG', 'ig', 'Instagram'], LINKEDIN: ['in', 'li', 'LinkedIn'] };
  const load = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('Could not load emoji')); }; document.head.appendChild(s); });
  const loadEmoji = async () => { if (!window.KEMOJI_DATA) await load('component/emoji-data.js'); if (!window.KEmoji) await load('component/emoji-picker.js'); };
  const IG_TYPES = ['POST', 'REEL', 'CAROUSEL', 'STORY'];
  const TYPES = { FACEBOOK: ['POST', 'REEL', 'STORY'], INSTAGRAM: IG_TYPES, LINKEDIN: ['POST'] }, IG_TAGS = 5;
  const tagsOf = (s) => String(s || '').split(/[\s,]+/).filter(Boolean).map((t) => '#' + t.replace(/^#+/, ''));
  const validUrl = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch (e) { return false; } };
  const STEPS = ['Content and channels', 'Media', 'Schedule', 'Review'];
  /* har platform ke apne fields: [key, label, type, placeholder, sirf in formats mein] */
  const COMMON = [['caption', 'Caption', 'area', 'Empty = main caption', ['POST', 'REEL', 'CAROUSEL']], ['hashtags', 'Hashtags', 'text', 'Empty = main hashtags', ['POST', 'REEL', 'CAROUSEL']], ['firstComment', 'First comment', 'area', 'Empty = main first comment', ['POST', 'REEL', 'CAROUSEL']]];
  const FIELDS = {
    FACEBOOK: [...COMMON, ['videoTitle', 'Reel title', 'text', 'Title of the reel', ['REEL']], ['location', 'Location', 'text', 'City or place name', ['POST', 'REEL']]],
    INSTAGRAM: [...COMMON, ['location', 'Location', 'text', 'City or place name', ['POST', 'REEL', 'CAROUSEL']], ['userTags', 'Tag people', 'text', '@username, @username', ['POST', 'REEL', 'CAROUSEL', 'STORY']], ['collaborators', 'Collaborators (max 3)', 'text', '@username, @username', ['POST', 'REEL', 'CAROUSEL']], ['shareToFeed', 'Also show reel in feed', 'check', '', ['REEL']]],
    LINKEDIN: [...COMMON, ['visibility', 'Who can see it', 'select', ['PUBLIC', 'CONNECTIONS'], ['POST']], ['linkTitle', 'Link title', 'text', 'Heading on the link card', ['POST']]]
  };
  const names = (s) => String(s || '').split(/[\s,]+/).filter(Boolean);

  /* ---------- time zone helpers (UTC in, client's zone out) ---------- */
  const parts = (ts, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ts).map((x) => [x.type, x.value]));
  const KTime = {
    offset(ts, tz) { const p = parts(ts, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts; },
    zonedToUtc(local, tz) { const [d, t] = local.split('T'), [y, m, da] = d.split('-').map(Number), [h, mi] = (t || '00:00').split(':').map(Number), guess = Date.UTC(y, m - 1, da, h, mi); return new Date(guess - KTime.offset(guess, tz || 'UTC')).toISOString(); },
    utcToZoned(iso, tz) { const p = parts(new Date(iso).getTime(), tz || 'UTC'); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; },
    label(tz) { try { return new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'short' }).formatToParts(new Date()).find((x) => x.type === 'timeZoneName').value; } catch (e) { return tz || ''; } }
  };
  window.KTime = KTime;

  /* ---------- platform-style previews ---------- */
  function previewHtml(platform, d) {
    const name = esc(d.name || 'Your page'), cap = esc(d.caption || 'Your caption will appear here.').replace(/\n/g, '<br>'), av = `<span class="ava">${esc(KUI.initials(d.name || 'P'))}</span>`, when = esc(d.time || 'Just now');
    const img = d.mediaUrl ? `<img src="${esc(d.mediaUrl)}" alt="Post media">` : '';
    if (platform === 'INSTAGRAM') return `<div class="pvx"><div class="h">${av}<div><b>${name}</b></div></div><div class="m sq">${img || KIcon('image', 40)}</div><div class="c"><b>${name}</b> ${cap}</div></div>`;
    if (platform === 'LINKEDIN') return `<div class="pvx"><div class="h">${av}<div><b>${name}</b><small>${when} · Public</small></div></div><div class="c" style="padding-top:0">${cap}</div>${img ? `<div class="m">${img}</div>` : ''}</div>`;
    return `<div class="pvx"><div class="h">${av}<div><b>${name}</b><small>${when}</small></div></div><div class="c" style="padding-top:0">${cap}</div>${img ? `<div class="m">${img}</div>` : ''}</div>`;
  }
  const videoThumb = (file) => new Promise((res) => { const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.src = URL.createObjectURL(file); v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 2 || 0); }; v.onseeked = () => { try { const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); res(c.toDataURL('image/jpeg', 0.7)); } catch (e) { res(''); } }; v.onerror = () => res(''); });

  function mount(el, o = {}) {
    const P = o.post || {}, S = { step: 0, clientId: P.clientId || o.clientId || '', client: null, caption: P.caption || '', campaignId: P.campaignId || '', media: [], accounts: [], selected: new Set((P.accountIds || []).map(String)), igType: P.channelOptions ? Object.fromEntries(Object.entries(P.channelOptions).map(([k, v]) => [k, v.type])) : {}, local: '', publishNow: false, quota: {}, tab: null, id: P.id || null, campaigns: [], users: [], busy: false, dirty: false };
    S.f = { title: '', objective: '', pillar: '', hashtags: '', link: '', cta: '', utmSource: '', utmMedium: 'social', utmCampaign: '', firstComment: '', altText: '', location: '', assigneeId: '', priority: 'MEDIUM', approvalDue: '', notes: '' };
    Object.keys(S.f).forEach((k) => { if (P[k]) S.f[k] = Array.isArray(P[k]) ? P[k].join(' ') : P[k]; });
    S.f.platformFields = Object.fromEntries(Object.keys(FIELDS).map((p) => [p, { ...(P.platformFields?.[p] || {}) }]));
    Object.entries(P.captions || {}).forEach(([p, v]) => { if (v && S.f.platformFields[p]) S.f.platformFields[p].caption ||= v; });
    (P.media || []).forEach((m) => { const it = { key: 'l' + m.id, kind: 'lib', id: m.id, path: m.path, name: m.name, type: m.type, url: '' }; S.media.push(it); KunashApi.blobUrl(m.path).then((u) => { it.url = u; preview(); if (S.step === 1) pane(); }).catch(() => {}); });
    el.innerHTML = `<div class="cmp"><div class="cmp-main"><div class="k-stepper" id="cs"></div><div class="cmp-pane" id="cp"></div><div class="cmp-foot" id="cf"></div></div><aside class="cmp-prev" aria-label="Live preview"><div class="k-chips" id="ct" role="tablist"></div><div id="cv" aria-live="polite"></div></aside></div>`;
    const $ = (id) => el.querySelector('#' + id); let lastKey = 0;
    const tz = () => S.client?.timeZone || agencyTz(), agencyTz = () => KunashApi.agency().timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const chosen = () => S.accounts.filter((a) => S.selected.has(String(a.id)));
    const err = (k, m) => { const e = el.querySelector(`[data-e="${k}"]`); if (!e) return; e.textContent = m || ''; e.closest('.field')?.classList.toggle('invalid', !!m); };
    const touch = () => { S.dirty = true; };

    const linkFor = () => { const f = S.f; if (!validUrl(f.link)) return ''; const u = new URL(f.link); ['source', 'medium', 'campaign'].forEach((k) => { const v = f['utm' + k[0].toUpperCase() + k.slice(1)]; if (v) u.searchParams.set('utm_' + k, v); }); return u.toString(); };
    const own = (p, k) => S.f.platformFields[p]?.[k] || S.f[k] || ''; /* platform ka apna, warna common */
    const textFor = (p) => [S.f.platformFields[p]?.caption || S.caption, p === 'INSTAGRAM' ? '' : linkFor(), tagsOf(own(p, 'hashtags')).join(' ')].filter(Boolean).join('\n\n');
    const tagCount = (p) => (textFor(p).match(/#[^\s#]+/g) || []).length + (String(own(p, 'firstComment')).match(/#[^\s#]+/g) || []).length;
    const lab = (k, label, control, help = '') => `<div class="field"><label for="f_${k}">${label}</label>${control}${help ? `<div class="help">${help}</div>` : ''}<div class="err" data-e="${k}"></div></div>`;
    const inp = (k, ph = '', type = 'text') => `<input class="input" id="f_${k}" data-k="${k}" type="${type}" placeholder="${ph}" value="${esc(S.f[k])}">`;
    const area = (k, ph) => `<textarea class="textarea" id="f_${k}" data-k="${k}" rows="2" placeholder="${ph}">${esc(S.f[k])}</textarea>`;
    const sel = (k, list) => `<select class="select" id="f_${k}" data-k="${k}">${list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(S.f[k]) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const opts = (s) => [['', 'Select'], ...s.split(',').map((x) => [x, x])];
    $('cp').addEventListener('input', (e) => { const t = e.target, { k, pf, n } = t.dataset; if (!k && !pf) return;
      if (k) { S.f[k] = t.value; err(k, ''); } else { S.f.platformFields[pf][n] = t.type === 'checkbox' ? t.checked : t.value; S.tab = pf; err(n, ''); }
      touch(); counts(); preview(); });

    /* ----- stepper + footer ----- */
    function stepper() { $('cs').innerHTML = STEPS.map((s, n) => `<div class="k-step ${n === S.step ? 'on' : n < S.step ? 'done' : ''}" ${n === S.step ? 'aria-current="step"' : ''}><b>${n < S.step ? '✓' : n + 1}</b>${s}</div>`).join(''); }
    function foot() {
      const last = S.step === 3; $('cf').innerHTML = (S.step ? '<button class="btn" data-a="back">Back</button>' : (o.close ? '<button class="btn" data-a="cancel">Cancel</button>' : '')) +
        (last ? `<button class="btn" data-a="DRAFT">Save draft</button>${/* APPROVAL-SKIP '<button class="btn" data-a="APPROVAL">Send for approval</button>' */ ''}${KunashApi.can('AGENCY_ADMIN', 'EXECUTIVE') ? `<button class="btn primary" data-a="SCHEDULE">${S.publishNow ? 'Publish now' : 'Schedule'}</button>` : ''}` : '<button class="btn primary" data-a="next">Next</button>');
    }
    $('cf').onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a || S.busy) return; if (a === 'cancel') o.close(); else if (a === 'back') go(S.step - 1); else if (a === 'next') { const bad = validate(S.step); if (!Object.keys(bad).length) go(S.step + 1); } else submit(a); };
    function go(n) { S.step = Math.max(0, Math.min(3, n)); stepper(); pane(); foot(); }

    /* ----- validation ----- */
    function validate(upTo, action) {
      const E = {}, ch = chosen(), cap = S.caption.trim();
      const range = upTo === 'all' ? [0, 1, 2, 3] : [upTo];
      if (range.includes(0)) { if (!S.clientId) E.client = 'Choose a client.'; if (!S.f.title.trim()) E.title = 'Enter a post title.'; if (S.f.link && !validUrl(S.f.link)) E.link = 'Enter a full link starting with https://';
        if (ch.some((a) => a.platform === 'INSTAGRAM') && tagCount('INSTAGRAM') > IG_TAGS) E.hashtags = `Instagram allows up to ${IG_TAGS} hashtags.`;
        ch.forEach((a) => { if (textFor(a.platform).length > LIMITS[a.platform]) E.caption = `${PL[a.platform][2]} allows up to ${LIMITS[a.platform]} characters.`; });
        if (ch.some((a) => a.platform === 'INSTAGRAM') && names(S.f.platformFields.INSTAGRAM.collaborators).length > 3) E.collaborators = 'Add up to 3 collaborators.';
        if (!ch.length && action !== 'DRAFT') E.channels = 'Pick at least one channel.'; }
      if (range.includes(2)) {
        const type = (a) => S.igType[a.id] || 'POST';
        if (action !== 'DRAFT') { if (ch.some((a) => (a.platform === 'INSTAGRAM' || type(a) !== 'POST') && !S.media.length)) E.media = 'Add at least one image or video.';
          else if (ch.some((a) => type(a) === 'REEL') && !S.media.some((m) => m.type === 'VIDEO')) E.media = 'A reel needs a video.';
          else if (ch.some((a) => type(a) === 'CAROUSEL') && S.media.length < 2) E.media = 'A carousel needs at least 2 files.'; }
        if (action === 'APPROVAL' && S.f.approvalDue && S.local && !S.publishNow && S.f.approvalDue > S.local.slice(0, 10)) E.approvalDue = 'Approval date must be on or before the publish date.';
        if (ch.some((a) => { const q = S.quota[a.id]; return q && q.limit && q.used >= q.limit; })) E.quota = 'The daily Instagram publishing limit is reached. Pick another day.';
        if ((upTo === 'all' ? action === 'SCHEDULE' : S.step === 2) && !S.publishNow) { if (!S.local) E.when = 'Choose a date and time.'; else if (new Date(KTime.zonedToUtc(S.local, tz())) < new Date() && action === 'SCHEDULE') E.when = 'Pick a time in the future.'; }
      }
      if (upTo === 'all' && !cap && !S.media.length) E.content = 'Add a caption or media first.';
      ['client', 'title', 'link', 'hashtags', 'caption', 'collaborators', 'channels', 'media', 'quota', 'when', 'approvalDue', 'content'].forEach((k) => err(k, E[k]));
      if (upTo === 'all') { const first = Object.keys(E)[0]; if (first) { const st = { client: 0, title: 0, link: 0, hashtags: 0, caption: 0, collaborators: 0, approvalDue: 2, media: 2, channels: 0, quota: 2, when: 2, content: 3 }[first]; if (st !== S.step) go(st); setTimeout(() => Object.keys(E).forEach((k) => err(k, E[k])), 80); } }
      return E;
    }

    /* ----- preview ----- */
    function preview() {
      const ch = chosen(), plats = [...new Map(ch.map((a) => [a.platform, a])).values()]; if (!S.tab || !plats.some((a) => a.platform === S.tab)) S.tab = plats[0]?.platform || 'FACEBOOK';
      $('ct').innerHTML = (plats.length ? plats : [{ platform: 'FACEBOOK' }]).map((a) => `<button type="button" role="tab" data-p="${a.platform}" aria-pressed="${a.platform === S.tab}">${PL[a.platform][2]}</button>`).join('');
      const m = S.media[0], a = ch.find((x) => x.platform === S.tab);
      $('cv').innerHTML = previewHtml(S.tab, { name: a?.name || S.client?.name || 'Your page', caption: textFor(S.tab), mediaUrl: m ? m.url || m.thumb || '' : '', time: S.local ? KUI.dateTime(KTime.zonedToUtc(S.local, tz()), tz()) : 'Just now' });
    }
    $('ct').onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) { S.tab = b.dataset.p; preview(); } };

    /* ----- data loading ----- */
    async function loadClient() {
      S.accounts = []; S.campaigns = []; S.client = null; if (!S.clientId) return;
      try { const [c, a, k] = await Promise.all([KunashApi.get('/api/clients/' + encodeURIComponent(S.clientId)), KunashApi.getPage('/api/social-accounts', { clientId: S.clientId, status: 'CONNECTED', size: 50 }), KunashApi.getPage('/api/campaigns', { clientId: S.clientId, size: 50 }).catch(() => ({ content: [] }))]);
        S.users = (await KunashApi.getPage('/api/users', { size: 100 }).catch(() => ({}))).content || [];
        S.client = c; S.accounts = a.content || []; S.campaigns = k.content || [];
        if (o.accountId && !S.selected.size) S.selected.add(String(o.accountId)); else if (o.channel && !S.selected.size) S.accounts.filter((x) => x.platform === o.channel).forEach((x) => S.selected.add(String(x.id)));
        S.selected = new Set([...S.selected].filter((id) => S.accounts.some((x) => String(x.id) === id))); S.accounts.filter((x) => S.selected.has(String(x.id)) && x.platform === 'INSTAGRAM').forEach((x) => quota(x)); }
      catch (e) { KunashApi.showError(e); }
      if (!S.local) { const d = o.date || (P.scheduledAt ? '' : ''); if (P.scheduledAt) S.local = KTime.utcToZoned(P.scheduledAt, P.timeZone || tz()); else if (d) S.local = `${d}T${o.time || '10:00'}`; }
    }
    async function quota(a) { try { S.quota[a.id] = await KunashApi.get(`/api/social-accounts/${a.id}/quota`); if (S.step === 0) platforms(); } catch (e) { S.quota[a.id] = null; } }

    /* ----- panes ----- */
    function counts() { const c = $('counts'); if (!c) return; const list = chosen().length ? chosen() : [{ platform: 'FACEBOOK' }, { platform: 'INSTAGRAM' }, { platform: 'LINKEDIN' }];
      c.innerHTML = [...new Set(list.map((a) => a.platform))].map((p) => `<span class="count ${textFor(p).length > LIMITS[p] || (p === 'INSTAGRAM' && tagCount(p) > IG_TAGS) ? 'bad' : ''}">${PL[p][2]} ${textFor(p).length}/${LIMITS[p]}${p === 'INSTAGRAM' ? `, ${tagCount(p)}/${IG_TAGS} hashtags` : ''}</span>`).join(''); }
    /* ----- chune hue har platform ka alag section ----- */
    function platforms() {
      const box = $('pfbox'); if (!box) return;
      const ch = chosen(), list = [...new Set(ch.map((a) => a.platform))];
      box.innerHTML = list.map((pf) => {
        const accounts = ch.filter((a) => a.platform === pf), types = accounts.map((a) => S.igType[a.id] || 'POST'), v = S.f.platformFields[pf];
        const format = accounts.map((a) => { const q = pf === 'INSTAGRAM' && S.quota[a.id]; return `<div class="field"><label for="ig${esc(a.id)}">Format: ${esc(a.name)}</label><select class="select" id="ig${esc(a.id)}" data-ig="${esc(a.id)}">${TYPES[pf].map((t) => `<option ${(S.igType[a.id] || 'POST') === t ? 'selected' : ''}>${t}</option>`).join('')}</select>${q ? `<small class="count ${q.used >= q.limit ? 'bad' : ''}">${q.used} of ${q.limit} posts used today</small>` : ''}</div>`; }).join('');
        const fields = FIELDS[pf].filter((f) => f[4].some((t) => types.includes(t))).map(([n, label, type, ph]) => {
          const id = `p_${pf}_${n}`, at = `id="${id}" data-pf="${pf}" data-n="${n}"`;
          if (type === 'check') return `<div class="field wide"><label class="row"><input type="checkbox" ${at} ${v[n] === false ? '' : 'checked'}> ${label}</label></div>`;
          const control = type === 'area' ? `<textarea class="textarea" ${at} rows="2" placeholder="${ph}">${esc(v[n] || '')}</textarea>`
            : type === 'select' ? `<select class="select" ${at}>${ph.map((o) => `<option value="${o}" ${v[n] === o ? 'selected' : ''}>${o === 'PUBLIC' ? 'Anyone' : 'Connections only'}</option>`).join('')}</select>`
            : `<input class="input" ${at} type="text" placeholder="${ph}" value="${esc(v[n] || '')}">`;
          return `<div class="field ${type === 'area' ? 'wide' : ''}"><label for="${id}">${label}</label>${control}<div class="err" data-e="${n}"></div></div>`;
        }).join('');
        return `<fieldset class="pfcard"><legend><span class="plat ${PL[pf][1]}">${PL[pf][0]}</span>${PL[pf][2]}</legend><div class="g2">${format}${fields}</div>${types.includes('STORY') ? '<p class="caption">Stories are published without caption text.</p>' : ''}</fieldset>`;
      }).join('');
      box.querySelectorAll('[data-ig]').forEach((s) => (s.onchange = () => { S.igType[s.dataset.ig] = s.value; touch(); platforms(); }));
    }
    async function pane() {
      const p = $('cp'); p.scrollTop = 0;
      if (S.step === 0) {
        const clients = await KLookup.clients();
        p.innerHTML = `<div class="field"><label for="cl">Client <span class="req">*</span></label><select class="select" id="cl"><option value="">Select a client</option>${clients.map((c) => `<option value="${esc(c.value)}" ${String(c.value) === String(S.clientId) ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select><div class="err" data-e="client"></div></div>
          <div class="field"><span class="lbl">Post to <span class="req">*</span></span>${S.accounts.length ? `<div class="chrow" id="cr">${S.accounts.map((a) => `<button type="button" class="chbtn" data-id="${esc(a.id)}" aria-pressed="${S.selected.has(String(a.id))}"><span class="plat ${PL[a.platform]?.[1] || ''}">${PL[a.platform]?.[0] || '?'}</span>${esc(a.name)}</button>`).join('')}</div>` : `<p class="muted">${S.clientId ? `No connected accounts for this client. <a href="social-accounts.html?clientId=${encodeURIComponent(S.clientId)}">Connect accounts</a>` : 'Choose a client to see their accounts.'}</p>`}<div class="err" data-e="channels"></div></div>
          <div class="g2">${lab('title', 'Post title <span class="req">*</span>', inp('title', 'Internal name, e.g. Diwali offer'), 'Only your team sees this.')}${lab('objective', 'Objective', sel('objective', opts('Awareness,Engagement,Traffic,Lead generation,Sales')))}
          ${lab('pillar', 'Content pillar', sel('pillar', opts('Promotional,Educational,Entertaining,Festive,Testimonial,Announcement')))}<div class="field"><label for="camp">Campaign</label><select class="select" id="camp"><option value="">No campaign</option>${S.campaigns.map((c) => `<option value="${esc(c.id)}" ${String(c.id) === String(S.campaignId) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div>
          <div class="field"><label for="cap">Caption</label><textarea class="textarea" id="cap" rows="7" placeholder="Write something your audience will love...">${esc(S.caption)}</textarea><div class="row wrap" id="counts" style="gap:12px"></div><div class="err" data-e="caption"></div>
          <div><button type="button" class="btn sm" id="emo" aria-expanded="false">😊 Emoji</button></div><div class="emoji hidden" id="eb"></div></div>
          ${lab('hashtags', 'Hashtags', inp('hashtags', '#brand #offer'))}<div class="field"><span class="lbl">Suggested hashtags</span><div class="k-chips" id="hs"><span class="caption">Loading...</span></div></div>
          <div class="sec">Link and tracking</div><div class="g2">${lab('link', 'Destination link', inp('link', 'https://', 'url'), 'Instagram captions do not make links clickable.')}${lab('cta', 'Call to action', sel('cta', opts('Learn more,Shop now,Sign up,Book now,Contact us,Download')))}</div>
          <div class="g3">${lab('utmSource', 'UTM source', inp('utmSource', 'facebook'))}${lab('utmMedium', 'UTM medium', inp('utmMedium'))}${lab('utmCampaign', 'UTM campaign', inp('utmCampaign', 'diwali-sale'))}</div>
          ${lab('firstComment', 'First comment', area('firstComment', 'Posted as the first comment after publishing'))}
          <div class="sec">Platform settings</div><p class="caption">Fill only what should be different on a platform. Empty fields use the common content above.</p><div id="pfbox" style="display:grid;gap:12px"></div>`;
        platforms(); counts(); const cap = $('cap');
        const cr = $('cr'); if (cr) cr.onclick = (e) => { const b = e.target.closest('[data-id]'); if (!b) return; const id = b.dataset.id; S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id);
          b.setAttribute('aria-pressed', S.selected.has(id)); const a = S.accounts.find((x) => String(x.id) === id); if (S.selected.has(id) && a.platform === 'INSTAGRAM') { S.igType[a.id] ||= 'POST'; quota(a); }
          touch(); err('channels', ''); platforms(); counts(); preview(); };
        $('cl').onchange = async (e) => { S.clientId = e.target.value; S.selected.clear(); touch(); await loadClient(); err('client', ''); pane(); preview(); };
        cap.oninput = () => { S.caption = cap.value; touch(); counts(); preview(); err('caption', ''); };
        let target = cap; [cap, $('f_firstComment')].forEach((t) => t.addEventListener('focus', () => (target = t)));
        const insert = (ch) => { target.setRangeText(ch, target.selectionStart, target.selectionEnd, 'end'); target.dispatchEvent(new Event('input', { bubbles: true })); };
        $('emo').onclick = async () => { const box = $('eb'), show = box.classList.toggle('hidden') === false; $('emo').setAttribute('aria-expanded', show);
          if (!show || box.childElementCount) return;
          try { await loadEmoji(); if (!box.childElementCount) KEmoji.mount(box, insert); } catch (e) { KunashApi.showError(e); } };
        $('camp').onchange = (e) => { S.campaignId = e.target.value; touch(); };
        KunashApi.get('/api/posts/hashtag-suggestions', { clientId: S.clientId }).then((l) => { const h = $('hs'); if (!h) return; h.innerHTML = (l || []).slice(0, 10).map((t) => `<button type="button" data-h="${esc(t)}">${esc(t)}</button>`).join('') || '<span class="caption">No suggestions yet.</span>'; }).catch(() => { const h = $('hs'); if (h) h.innerHTML = '<span class="caption">No suggestions yet.</span>'; });
        $('hs').onclick = (e) => { const b = e.target.closest('[data-h]'); if (b) { const t = $('f_hashtags'); t.value = [...new Set(tagsOf(t.value + ' ' + b.dataset.h))].join(' '); t.dispatchEvent(new Event('input', { bubbles: true })); } };
      } else if (S.step === 1) {
        p.innerHTML = `<div class="drop" id="dz"><p><b>Drag and drop images or videos</b></p><p class="muted">Images up to 5 MB (PNG, JPG, WEBP, GIF). Videos up to 100 MB.</p><div class="row" style="justify-content:center;margin-top:10px"><label class="btn primary" for="mf">${KIcon('upload', 16)}Choose files</label><input id="mf" class="sr-only" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm"><button type="button" class="btn" id="lib">${KIcon('image', 16)}From library</button></div></div>
          <div class="field"><div class="err" data-e="media"></div></div><div class="mlist" id="ml"></div><p class="caption">Drag items to change the order. The first one is the cover.</p>${lab('altText', 'Alt text', area('altText', 'Describe the image for screen readers'))}`;
        const add = async (files) => { for (const f of files) { if (S.media.length >= 10) { err('media', 'You can add up to 10 files.'); break; }
            const img = /^image\/(png|jpe?g|webp|gif)$/.test(f.type), vid = /^video\/(mp4|quicktime|webm)$/.test(f.type);
            if (!img && !vid) { err('media', `${f.name}: use an image or video file.`); continue; } if (img && f.size > 5 * 1024 * 1024) { err('media', `${f.name}: images must be 5 MB or smaller.`); continue; } if (vid && f.size > 100 * 1024 * 1024) { err('media', `${f.name}: videos must be 100 MB or smaller.`); continue; }
            err('media', ''); const it = { key: 'f' + ++lastKey, kind: 'file', file: f, name: f.name, type: vid ? 'VIDEO' : 'IMAGE', url: img ? URL.createObjectURL(f) : '', thumb: '' }; S.media.push(it); if (vid) videoThumb(f).then((t) => { it.thumb = t; list(); preview(); }); }
          touch(); list(); preview(); };
        const dz = $('dz'); ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); })); ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
        dz.addEventListener('drop', (e) => add([...e.dataTransfer.files])); $('mf').onchange = (e) => { add([...e.target.files]); e.target.value = ''; };
        $('lib').onclick = () => KMedia.pick({ clientId: S.clientId, max: 10 - S.media.length, onSelect: (items) => { items.forEach((m) => { if (S.media.some((x) => x.id === m.id)) return; const it = { key: 'l' + m.id, kind: 'lib', id: m.id, path: m.path, name: m.name, type: m.type, url: '' }; S.media.push(it); KunashApi.blobUrl(m.thumbPath || m.path).then((u) => { it.url = u; list(); preview(); }).catch(() => {}); }); touch(); list(); preview(); } });
        list();
      } else if (S.step === 2) {
        p.innerHTML = `
          <div class="err" data-e="quota" style="color:var(--fail-fg);font-size:11px"></div><div class="field"><div class="err" data-e="media"></div></div>
          <div class="field"><div class="row between"><label for="pn">Publish now</label><span class="switch"><input type="checkbox" id="pn" ${S.publishNow ? 'checked' : ''}><i></i></span></div></div>
          <div class="field ${S.publishNow ? 'hidden' : ''}" id="wf"><label for="when">Date and time <span class="req">*</span></label><input class="input" id="when" type="datetime-local" value="${esc(S.local)}"><div class="help">Time zone: ${esc(tz())} (${esc(KTime.label(tz()))}). This is the client's time zone.</div><div class="err" data-e="when"></div></div>
          <div class="sec">Team</div><div class="g3">${lab('assigneeId', 'Assigned to', sel('assigneeId', [['', 'Unassigned'], ...S.users.map((u) => [u.id, u.name])]))}${lab('priority', 'Priority', sel('priority', [['LOW', 'Low'], ['MEDIUM', 'Medium'], ['HIGH', 'High']]))}${/* APPROVAL-SKIP lab('approvalDue', 'Approval needed by', inp('approvalDue', '', 'date')) */ ''}</div>
          ${lab('notes', 'Internal notes', area('notes', 'Not visible to the client'))}`;
        $('pn').onchange = (e) => { S.publishNow = e.target.checked; $('wf').classList.toggle('hidden', S.publishNow); touch(); };
        const w = $('when'); w.oninput = () => { S.local = w.value; touch(); err('when', ''); preview(); };
      } else {
        const ch = chosen();
        p.innerHTML = `<div class="card" style="background:var(--brand-50);box-shadow:none"><div class="sumrow"><span class="muted">Client</span><b>${esc(S.client?.name || '-')}</b></div><div class="sumrow"><span class="muted">Channels</span><b>${ch.map((a) => esc(a.name + (a.platform === 'INSTAGRAM' ? ` (${S.igType[a.id] || 'POST'})` : ''))).join(', ') || '-'}</b></div>
          ${ch.map((a) => `<div class="sumrow"><span class="muted">${PL[a.platform][2]} (${esc(S.igType[a.id] || 'POST')})</span><b>${S.igType[a.id] === 'STORY' ? 'Media only' : esc(textFor(a.platform).slice(0, 70) || '-')}</b></div>`).join('')}<div class="sumrow"><span class="muted">Title</span><b>${esc(S.f.title || '-')}</b></div><div class="sumrow"><span class="muted">Objective and pillar</span><b>${esc([S.f.objective, S.f.pillar].filter(Boolean).join(', ') || '-')}</b></div><div class="sumrow"><span class="muted">Link</span><b>${esc(linkFor() || '-')}</b></div><div class="sumrow"><span class="muted">Priority</span><b>${esc(S.f.priority)}</b></div>
          <div class="sumrow"><span class="muted">Caption</span><b style="text-align:right;max-width:60%">${esc(S.caption.slice(0, 90) || '-')}${S.caption.length > 90 ? '...' : ''}</b></div><div class="sumrow"><span class="muted">Media</span><b>${S.media.length} file(s)</b></div>
          <div class="sumrow" style="border:0"><span class="muted">When</span><b>${S.publishNow ? 'Right away' : S.local ? esc(KUI.dateTime(KTime.zonedToUtc(S.local, tz()), tz())) + ' ' + esc(KTime.label(tz())) : 'Not set'}</b></div></div>
          ${['title', 'link', 'hashtags', 'approvalDue', 'content'].map((k) => `<div class="field"><div class="err" data-e="${k}"></div></div>`).join('')}<div class="field"><div class="err" data-e="caption"></div></div><div class="field"><div class="err" data-e="channels"></div></div><div class="field"><div class="err" data-e="media"></div></div><div class="field"><div class="err" data-e="quota"></div></div><div class="field"><div class="err" data-e="when"></div></div>
          <p class="caption">Draft keeps it private. Schedule publishes at the chosen time.</p><div class="k-prog hidden" id="up"><i></i></div>`;
      }
    }
    function list() {
      const l = $('ml'); if (!l) return; l.innerHTML = '';
      S.media.forEach((m, i) => { const d = document.createElement('div'); d.className = 'mitem'; d.draggable = true; d.dataset.i = i; const th = m.kind === 'lib' && !m.url ? KMedia.thumb(m.path, { video: m.type === 'VIDEO' }) : Object.assign(document.createElement('div'), { className: 'thumb ratio', innerHTML: m.url || m.thumb ? `<img alt="" src="${esc(m.url || m.thumb)}">` : KIcon('image', 26) });
        d.appendChild(th); d.insertAdjacentHTML('beforeend', `<span class="n">${i + 1}</span><button type="button" class="x" aria-label="Remove ${esc(m.name)}">${KIcon('x', 12)}</button>`); d.querySelector('.x').onclick = () => { S.media.splice(i, 1); touch(); list(); preview(); }; l.appendChild(d); });
      let from = null; l.ondragstart = (e) => { from = Number(e.target.closest('.mitem')?.dataset.i); }; l.ondragover = (e) => e.preventDefault();
      l.ondrop = (e) => { const to = Number(e.target.closest('.mitem')?.dataset.i); if (from == null || isNaN(to) || from === to) return; const [m] = S.media.splice(from, 1); S.media.splice(to, 0, m); from = null; touch(); list(); preview(); };
    }

    /* ----- submit ----- */
    async function submit(action) {
      const E = validate('all', action); if (Object.keys(E).length) return;
      S.busy = true; const btns = el.querySelectorAll('#cf .btn'); btns.forEach((b) => (b.disabled = true)); const up = $('up'); up && up.classList.remove('hidden');
      const files = S.media.filter((m) => m.kind === 'file').map((m) => m.file), ch = chosen();
      const data = { ...S.f, hashtags: tagsOf(S.f.hashtags), linkWithUtm: linkFor() || null, assigneeId: S.f.assigneeId || null, approvalDue: S.f.approvalDue || null, clientId: S.clientId, caption: S.caption, campaignId: S.campaignId || null, accountIds: ch.map((a) => a.id), captions: Object.fromEntries(ch.map((a) => [a.platform, S.f.platformFields[a.platform].caption || ''])),
        channelOptions: Object.fromEntries(ch.map((a) => { const p = a.platform, type = S.igType[a.id] || 'POST', extra = Object.fromEntries(FIELDS[p].filter((x) => x[4].includes(type)).map(([n]) => [n, S.f.platformFields[p][n] || (n === 'location' ? S.f.location : '')]));
          if ('shareToFeed' in extra) extra.shareToFeed = S.f.platformFields[p].shareToFeed !== false;
          if ('visibility' in extra) extra.visibility ||= 'PUBLIC';
          if (type !== 'STORY') Object.assign(extra, { caption: textFor(p), hashtags: tagsOf(own(p, 'hashtags')), firstComment: own(p, 'firstComment') });
          return [a.id, { type, platform: p, ...extra }]; })),
        media: S.media.map((m) => (m.kind === 'lib' ? { id: m.id } : { upload: true })), action, publishNow: action === 'SCHEDULE' && S.publishNow, scheduledAt: action !== 'DRAFT' && !S.publishNow && S.local ? KTime.zonedToUtc(S.local, tz()) : (action === 'DRAFT' && S.local ? KTime.zonedToUtc(S.local, tz()) : null), timeZone: tz() };
      try { const r = await KunashApi.upload(S.id ? 'PUT' : 'POST', '/api/posts' + (S.id ? '/' + S.id : ''), data, { media: files }, (x) => { if (up) up.firstElementChild.style.width = Math.round(x * 100) + '%'; });
        S.dirty = false; o.onDone && o.onDone(r); done(action);
        if (action === 'SCHEDULE' && S.publishNow && r?.channels?.length) {
          const box = KUI.el(`<div role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:1100;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center"><div class="card" style="background:var(--card-solid);min-width:300px"><h2 class="card-title">Posting result${window.DEMO ? ' (demo)' : ''}</h2>${r.channels.map((c) => `<p><b>${KUI.esc(c.platform)}</b> ${KUI.esc(c.name || '')}: <b style="color:${c.result === 'FAILED' ? '#b91c1c' : '#15803d'}">${c.result === 'FAILED' ? 'Failed, reconnect account' : 'Posted'}</b></p>`).join('')}<button type="button" class="btn primary">OK</button></div></div>`);
          box.querySelector('button').onclick = () => box.remove(); document.body.append(box);
        } }
      catch (e) { S.busy = false; btns.forEach((b) => (b.disabled = false)); up && up.classList.add('hidden'); if (e.fields) Object.entries(e.fields).forEach(([k, m]) => err(k, m)); KunashApi.showError(e); }
    }
    function done(action) {
      const msg = action === 'DRAFT' ? 'Draft saved' : action === 'APPROVAL' ? 'Sent for approval' : S.publishNow ? 'Publishing now' : 'Post scheduled'; KModal.confetti();
      if (o.close) o.close();
      const b = document.createElement('div'); b.className = 'k-success'; b.innerHTML = `<div class="tick">${KIcon('check', 30)}</div><h3>${msg}</h3><p class="muted" style="margin-top:6px">You can follow it in the content calendar.</p>`;
      KModal.open({ title: 'All done', icon: 'calendar', size: 'sm', body: b, footer: [{ label: 'Close' }, { label: 'View in calendar', kind: 'primary', onClick: () => { location.href = 'calendar.html' + (S.local ? '?date=' + S.local.slice(0, 10) : ''); } }] });
      if (!o.close) { el.innerHTML = `<div class="k-state"><h3>${msg}</h3><a class="btn primary" href="calendar.html">View in calendar</a> <button class="btn" onclick="location.reload()">Create another</button></div>`; }
    }

    (async () => { stepper(); foot(); if (S.clientId) await loadClient(); await pane(); preview(); })();
    return { isDirty: () => S.dirty, go };
  }
  function open(o = {}) {
    const b = document.createElement('div'); b.style.margin = '0'; let ctl;
    const h = KModal.open({ variant: 'modal', size: 'xl', title: o.post ? 'Edit post' : 'New post', subtitle: 'Write, preview and schedule', icon: 'megaphone', body: b, footer: [], dirtyCheck: () => !!(ctl && ctl.isDirty()) });
    ctl = mount(b, { ...o, close: () => h.close(true) }); return h;
  }
  window.KComposer = { mount, open, previewHtml, PL, LIMITS };
})();