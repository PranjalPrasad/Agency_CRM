/* component/icons.js : Lucide-style icons + tiny UI helpers (KIcon, KUI). Load FIRST. */
(function () {
  const P = {
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dashboard:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3.5 2.4 3.5 5.5"/>',
    share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    calendar:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    approve:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    megaphone:'<path d="m3 11 14-6v14L3 13z"/><path d="M7 13.5V19a1.5 1.5 0 0 0 3 0v-3.5M21 9v6"/>',
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    receipt:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
    tasks:'<path d="m3 6 2 2 3-3M3 13l2 2 3-3M11 7h10M11 14h10M11 20h10"/>',
    trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    shield:'<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
    plug:'<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
    palette:'<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/>',
    building:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
    layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    gauge:'<path d="M12 14l4-4"/><path d="M3.3 17a9 9 0 1 1 17.4 0"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    clipboard:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
    home:'<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
    down:'<path d="m6 9 6 6 6-6"/>', up:'<path d="m6 15 6-6 6 6"/>', right:'<path d="m9 6 6 6-6 6"/>', left:'<path d="m15 6-6 6 6 6"/>',
    first:'<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>', last:'<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/>',
    x:'<path d="M6 6l12 12M18 6 6 18"/>', plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
    download:'<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', upload:'<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
    more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
    rocket:'<path d="M5 15c-1 1-2 4-2 6 2 0 5-1 6-2M14 4c4-2 7-1 7-1s1 3-1 7l-7 7-6-6z"/><circle cx="15" cy="9" r="1.5"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    chat:'<path d="M21 12a8 8 0 0 1-11.7 7L3 21l2-5.5A8 8 0 1 1 21 12z"/>',
    copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    thumb:'<path d="M7 11v9H3v-9zM7 11l4-8a2.5 2.5 0 0 1 2.5 3L13 9h6a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 20H7"/>',
    send:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>', check:'<path d="m5 12 5 5 9-10"/>',
    alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>', info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>', logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>',
    eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11h14V8M10 12h4"/>',
    edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    sort:'<path d="m8 9 4-4 4 4M8 15l4 4 4-4"/>', circle:'<circle cx="12" cy="12" r="9"/>'
  };
  window.KIcon = (n, s = 18, cls = '') =>
    `<svg class="ic ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.circle}</svg>`;
  window.KIcon.has = (n) => !!P[n];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); };
  const rgb2hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lum = (a) => { const f = a.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  window.KUI = {
    COUNTRIES: [['IN', 'India', 'INR', 'Asia/Kolkata', '+91'], ['US', 'United States', 'USD', 'America/New_York', '+1'], ['GB', 'United Kingdom', 'GBP', 'Europe/London', '+44'], ['AE', 'United Arab Emirates', 'AED', 'Asia/Dubai', '+971'], ['SA', 'Saudi Arabia', 'SAR', 'Asia/Riyadh', '+966'], ['SG', 'Singapore', 'SGD', 'Asia/Singapore', '+65'], ['AU', 'Australia', 'AUD', 'Australia/Sydney', '+61'], ['CA', 'Canada', 'CAD', 'America/Toronto', '+1'], ['DE', 'Germany', 'EUR', 'Europe/Berlin', '+49'], ['FR', 'France', 'EUR', 'Europe/Paris', '+33']],
    ymd: (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    isIndia: (c) => /^(in|india)$/i.test(String(c || '')),
    /* tints from one primary colour */
    tints(hex) { const b = hex2rgb(hex), w = [255, 255, 255], k = [0, 0, 0]; return { 500: rgb2hex(b), 600: rgb2hex(mix(b, k, 0.1)), 100: rgb2hex(mix(b, w, 0.88)), 50: rgb2hex(mix(b, w, 0.94)) }; },
    contrast(h1, h2) { const a = lum(hex2rgb(h1)), b = lum(hex2rgb(h2)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); },
    applyBrand(c) { if (!c) return; let st = document.getElementById('brand-vars'); if (!st) { st = document.createElement('style'); st.id = 'brand-vars'; document.head.appendChild(st); }
      st.textContent = `:root{--brand-500:${c[500]};--brand-600:${c[600]}}:root:not([data-theme="dark"]){--brand-100:${c[100]};--brand-50:${c[50]}}`; },
    esc, initials,
    debounce(fn, ms = 400) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
    chip(label, kind = 'draft') { return `<span class="chip chip-${esc(kind)}">${esc(label)}</span>`; },
    avatar(name, src) { return src ? `<img class="ava" src="${esc(src)}" alt="">` : `<span class="ava" aria-hidden="true">${esc(initials(name))}</span>`; },
    money(amount, currency) { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount); } catch (e) { return `${amount} ${currency || ''}`; } },
    dateTime(utc, tz) { if (!utc) return '-'; try { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: tz || undefined }).format(new Date(utc)); } catch (e) { return String(utc); } },
    el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  };
})();

/* LinkedIn, Facebook, Instagram aur Meta ke icons, har page par */
(() => {
  const svg = (body) => `<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
  const ICON = {
    linkedin: svg('<rect width="24" height="24" rx="5" fill="#0A66C2"/><path fill="#fff" d="M5 10h3v9H5zM5 5h3v3H5zM10 10h3v1.300c1.500-2.200 6-2 6 2V19h-3v-5c0-2-3-2-3 0v5h-3z"/>'),
    facebook: svg('<circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#fff" d="M13.500 24v-9h3l.5-3.500h-3.500V9.500c0-1 .5-1.800 2-1.800H17V4.700s-1.200-.2-2.400-.2c-2.600 0-4.100 1.500-4.100 4.300v2.700h-3V15h3v9z"/>'),
    instagram: svg('<defs><linearGradient id="si-ig" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#FEDA75"/><stop offset=".5" stop-color="#D62976"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><rect width="24" height="24" rx="6" fill="url(#si-ig)"/><g fill="none" stroke="#fff" stroke-width="1.800"><rect x="5" y="5" width="14" height="14" rx="4"/><circle cx="12" cy="12" r="3.300"/></g><circle cx="16.300" cy="7.700" r="1.100" fill="#fff"/>'),
    meta: svg('<path fill="none" stroke="#0866FF" stroke-width="2.600" stroke-linecap="round" d="M2.500 16c0-4 2-9 4.500-9 3.500 0 6.500 10 10 10 2.500 0 4.500-1.500 4.500-4S20 7 17 7c-3.500 0-6.500 10-10 10-2.500 0-4.500 0-4.500-1z"/>')
  };
  const SHORT = { li: 'linkedin', in: 'linkedin', fb: 'facebook', f: 'facebook', ig: 'instagram' };
  const NAME = /linkedin|facebook|instagram|\bMeta\b/i;
  const make = (key) => { const s = document.createElement('span'); s.className = 'si'; s.dataset.k = key; s.innerHTML = ICON[key]; s.style.cssText = 'display:inline-block;width:1.15em;height:1.15em;vertical-align:-.2em;margin-right:.3em'; return s; };
  function paint() {
    document.querySelectorAll('.plat:not([data-si])').forEach((b) => {
      const key = SHORT[['li', 'fb', 'ig'].find((c) => b.classList.contains(c)) || b.textContent.trim().toLowerCase()];
      if (!key) return;
      b.dataset.si = '1'; b.title = b.title || key; b.innerHTML = ICON[key];
      b.style.cssText += ';display:inline-block;width:22px;height:22px;min-width:22px;padding:0;border:0;background:none;vertical-align:middle';
    });
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((node) => {
      let t = node;
      for (let m; t && (m = NAME.exec(t.nodeValue));) {
        if (t.parentElement.closest('script,style,option,textarea,svg,.plat,.si,[contenteditable],[data-noicon]')) return;
        const row = t.parentElement.closest('tr'), logo = m[0].toLowerCase();
        if (row && row.querySelector(`.si[data-k="${logo}"], .plat`)) return;
        const at = m.index ? t.splitText(m.index) : t;
        if (!at.previousSibling?.classList?.contains('si') && !at.previousElementSibling?.matches('.plat')) at.before(make(m[0].toLowerCase()));
        t = at.nodeValue.length > m[0].length ? at.splitText(m[0].length) : null;
      }
    });
  }
  const start = () => {
    let queued = false;
    const watch = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
    const run = () => { queued = false; watch.disconnect(); paint(); watch.observe(document.body, { childList: true, subtree: true, characterData: true }); };
    run();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
