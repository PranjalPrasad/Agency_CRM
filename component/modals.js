/* component/modals.js : window.KModal  (open, form, confirm, stepper, toast, upgrade, confetti) */
(function () {
  const esc = KUI.esc, stack = [];
  const root = () => document.getElementById('modal-root') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'modal-root' }));
  const tile = (icon) => (icon && KIcon.has(icon) ? KIcon(icon, 22) : esc(icon || '📣'));
  let uid = 0; const nid = () => 'kf' + (++uid);

  function open(o = {}) {
    const ov = document.createElement('div'), id = nid(), drawer = false; /* every form opens as a centred overlay */
    ov.className = 'k-ov' + (drawer ? ' drawer' : '');
    ov.innerHTML = `<div class="k-dlg ${o.size || 'md'}" role="dialog" aria-modal="true" aria-labelledby="${id}t">
      <div class="k-head"><span class="k-tile">${tile(o.icon)}</span><div class="grow"><h2 id="${id}t">${esc(o.title || '')}</h2>${o.subtitle ? `<p>${esc(o.subtitle)}</p>` : ''}</div>
      <button class="k-x" aria-label="Close">${KIcon('x')}</button></div>
      <div class="k-body"></div><div class="k-foot-bar"></div></div>`;
    const dlg = ov.firstElementChild, body = dlg.querySelector('.k-body'), foot = dlg.querySelector('.k-foot-bar');
    if (o.body instanceof Node) body.appendChild(o.body); else body.innerHTML = o.body || '';
    const h = { el: ov, body, dlg, dirty: false, opener: document.activeElement, opts: o };
    const dirtyFn = () => (typeof o.dirtyCheck === 'function' ? o.dirtyCheck() : h.dirty);
    if (o.dirtyCheck) body.addEventListener('input', () => { h.dirty = true; });
    h.setFooter = (btns) => {
      foot.innerHTML = ''; foot.classList.toggle('hidden', !btns || !btns.length);
      (btns || []).forEach((b) => { const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.kind || 'secondary'); el.textContent = b.label;
        el.onclick = async () => { if (b.onClick) { el.disabled = true; try { await b.onClick(h, el); } finally { el.disabled = false; } } else h.close(true); }; b.el = el; foot.appendChild(el); });
    };
    h.setFooter(o.footer || (o.footer === undefined ? [{ label: 'Close', kind: 'secondary' }] : []));
    h.progress = (p) => { let b = foot.querySelector('.k-prog'); if (!b) { foot.style.position = 'relative'; b = document.createElement('div'); b.className = 'k-prog'; b.style.cssText = 'position:absolute;left:0;right:0;top:-3px;margin:0;border-radius:0'; b.innerHTML = '<i></i>'; foot.prepend(b); } b.firstElementChild.style.width = Math.round(p * 100) + '%'; if (p >= 1) setTimeout(() => b.remove(), 600); };
    let closed = false, asking = false;
    /* Cancel / Close / X: turant band. */
    h.close = () => {
      if (closed) return true; closed = true;
      const i = stack.indexOf(h); if (i > -1) stack.splice(i, 1); ov.remove();
      if (!stack.length) document.body.classList.remove('k-lock');
      document.removeEventListener('keydown', h.key); if (h.opener && h.opener.focus) h.opener.focus(); o.onClose && o.onClose(); return true;
    };
    /* Esc / backdrop click: galti se data na udey, isliye sirf yahan puchte hain */
    h.dismiss = async () => {
      if (asking) return;
      if (dirtyFn()) { asking = true; const ok = await confirm({ title: 'Discard changes?', message: 'You have unsaved changes. Close anyway?', confirmLabel: 'Discard' }); asking = false; if (!ok) return; }
      h.close();
    };
    h.key = (e) => {
      if (stack[stack.length - 1] !== h) return;
      if (e.key === 'Escape') { e.stopPropagation(); h.dismiss(); }
      if (e.key === 'Tab') { const f = [...dlg.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null); if (!f.length) return;
        const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener('keydown', h.key);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) h.dismiss(); });
    dlg.querySelector('.k-x').onclick = () => h.close();
    root().appendChild(ov); stack.push(h); document.body.classList.add('k-lock');
    const first = dlg.querySelector('input:not([type=hidden]),select,textarea'); (first || dlg.querySelector('.k-x')).focus();
    return h;
  }

  function confirm({ title = 'Are you sure?', message = '', tone = 'info', confirmLabel = 'Confirm', cancelLabel = 'Cancel' } = {}) {
    return new Promise((res) => {
      const danger = tone === 'danger', b = document.createElement('div'); b.className = 'k-confirm ' + tone;
      b.innerHTML = `<span class="k-tile">${KIcon(danger ? 'trash' : 'info', 26)}</span><p class="muted">${esc(message)}</p>`;
      let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
      const h = open({ title, size: 'sm', body: b, onClose: () => fin(false), footer: [
        { label: cancelLabel, kind: 'secondary', onClick: (m) => { fin(false); m.close(true); } },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', onClick: (m) => { fin(true); m.close(true); } }] });
    });
  }

  /* ---------- form builder ---------- */
  function imagePicker(f, wrap) {
    const pv = wrap.querySelector('.pv'), inp = wrap.querySelector('input[type=file]'), err = wrap.closest('.field').querySelector('.err'); let file = null;
    inp.onchange = () => { const x = inp.files[0]; if (!x) return;
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(x.type)) { err.textContent = 'Use a PNG, JPG, WEBP or GIF image.'; wrap.closest('.field').classList.add('invalid'); inp.value = ''; return; }
      if (x.size > 5 * 1024 * 1024) { err.textContent = 'Image must be 5 MB or smaller.'; wrap.closest('.field').classList.add('invalid'); inp.value = ''; return; }
      wrap.closest('.field').classList.remove('invalid'); file = x; pv.innerHTML = `<img alt="Preview" src="${URL.createObjectURL(x)}">`; wrap.dispatchEvent(new Event('input', { bubbles: true })); };
    return () => file;
  }
  function buildField(f, h) {
    const id = nid(), w = document.createElement('div'); w.className = 'field' + (f.full || ['textarea', 'chips', 'tags', 'image', 'file', 'multiselect'].includes(f.type) ? ' full' : ''); w.dataset.name = f.name;
    const lbl = f.label ? `<label for="${id}">${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>` : '';
    const val = f.value, ph = esc(f.placeholder || ''), t = f.type || 'text'; let ctl = '', get;
    const A = `id="${id}" name="${esc(f.name)}" ${f.required ? 'required' : ''} ${f.disabled ? 'disabled' : ''}`;
    if (t === 'textarea') ctl = `<textarea class="textarea" ${A} placeholder="${ph}">${esc(val)}</textarea>`;
    else if (t === 'select') ctl = `<select class="select" ${A}><option value="">${esc(f.placeholder || 'Select...')}</option>${(f.options || []).map((o) => { const v = o.value ?? o, l = o.label ?? o; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    else if (t === 'search') { w.className = 'field full'; w.innerHTML = lbl.replace(/for="[^"]+"/, '') + '<div data-combo></div><div class="err"></div>'; let sel = val ? { value: val, label: f.valueLabel || String(val) } : null;
      KLookup.combo(w.querySelector('[data-combo]'), { fetch: f.fetch, value: sel, placeholder: f.placeholder, onSelect: (i) => { sel = i; w.dispatchEvent(new Event('input', { bubbles: true })); } }); return { w, get: () => (sel ? sel.value : '') }; }
    else if (t === 'toggle') { w.className = 'field full'; ctl = `<div class="row between"><label for="${id}">${esc(f.label)}${f.help ? `<div class="help">${esc(f.help)}</div>` : ''}</label><span class="switch"><input type="checkbox" ${A} ${val ? 'checked' : ''}><i></i></span></div>`; w.innerHTML = ctl + '<div class="err"></div>'; return { w, get: () => w.querySelector('input').checked }; }
    else if (t === 'phone') { let cc = f.countryCode || '+91', nat = val || ''; if (/^\+/.test(nat)) { const m = ['+971', '+966', '+91', '+65', '+61', '+49', '+44', '+33', '+31', '+27', '+1'].find((c) => nat.startsWith(c)); if (m) { cc = m; nat = nat.slice(m.length); } }
      ctl = `<div class="row" style="gap:8px"><input class="input" style="width:92px" data-cc value="${esc(cc)}" aria-label="Country code" inputmode="tel"><input class="input" ${A} type="tel" inputmode="numeric" placeholder="${ph || 'Phone number'}" value="${esc(nat)}"></div>`; }
    else if (t === 'money') ctl = `<div class="row" style="gap:8px"><input class="input" style="width:92px" data-cur value="${esc(f.currency || '')}" maxlength="3" aria-label="Currency" placeholder="USD"><input class="input" ${A} type="number" step="0.01" min="0" placeholder="${ph || '0.00'}" value="${esc(val)}"></div>`;
    else if (t === 'datetime') ctl = `<input class="input" ${A} type="datetime-local" value="${esc(val)}">${f.timeZone ? `<div class="help">Time zone: ${esc(f.timeZone)}</div>` : ''}`;
    else if (t === 'chips' || t === 'multiselect') {
      const sel = new Set([].concat(val || []).map(String)); ctl = `<div class="k-chips" role="group" aria-label="${esc(f.label || '')}">${(f.options || []).map((o) => { const v = o.value ?? o, l = o.label ?? o; return `<button type="button" data-v="${esc(v)}" aria-pressed="${sel.has(String(v))}">${esc(l)}</button>`; }).join('')}</div>`;
      w.innerHTML = lbl + ctl + '<div class="help"></div><div class="err"></div>'; const cw = w.querySelector('.k-chips');
      cw.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true'; if (t === 'chips' && !f.multiple) cw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', String(on)); w.dispatchEvent(new Event('input', { bubbles: true })); };
      if (f.help) w.querySelector('.help').textContent = f.help; return { w, get: () => [...cw.querySelectorAll('[aria-pressed=true]')].map((b) => b.dataset.v) };
    } else if (t === 'tags') {
      const tags = [].concat(val || []); ctl = `<div class="k-tags"><input id="${id}" placeholder="${esc(f.placeholder || 'Type and press Enter')}"></div>`; w.innerHTML = lbl + ctl + '<div class="err"></div>';
      const box = w.querySelector('.k-tags'), inp = w.querySelector('input'); const draw = () => { box.querySelectorAll('.k-tag').forEach((n) => n.remove()); tags.forEach((x, i) => { const s = document.createElement('span'); s.className = 'k-tag'; s.innerHTML = `${esc(x)} <button type="button" aria-label="Remove ${esc(x)}" style="all:unset;cursor:pointer">${KIcon('x', 12)}</button>`; s.querySelector('button').onclick = () => { tags.splice(i, 1); draw(); w.dispatchEvent(new Event('input', { bubbles: true })); }; box.insertBefore(s, inp); }); };
      inp.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) { e.preventDefault(); tags.push(inp.value.trim()); inp.value = ''; draw(); w.dispatchEvent(new Event('input', { bubbles: true })); } }; draw(); return { w, get: () => tags.slice() };
    } else if (t === 'image') {
      ctl = `<div class="k-img"><div class="pv">${KIcon('image', 26)}</div><div><label class="btn sm" for="${id}">${KIcon('upload', 14)} Choose image</label><input id="${id}" class="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><div class="help">PNG, JPG, WEBP or GIF, up to 5 MB.</div></div></div><div class="k-prog hidden"><i></i></div>`;
      w.innerHTML = lbl.replace(/for="[^"]+"/, '') + ctl + '<div class="err"></div>'; const g = imagePicker(f, w.querySelector('.k-img'));
      if (val) KunashApi.blobUrl(val).then((u) => { const pv = w.querySelector('.pv'); if (!g()) pv.innerHTML = `<img alt="" src="${u}">`; }).catch(() => {}); return { w, get: g, isFile: true };
    } else if (t === 'file') { ctl = `<input class="input" ${A} type="file" ${f.accept ? `accept="${esc(f.accept)}"` : ''} ${f.multiple ? 'multiple' : ''} style="padding-top:9px">`; w.innerHTML = lbl + ctl + '<div class="err"></div>'; return { w, get: () => [...w.querySelector('input').files], isFile: true }; }
    else ctl = `<input class="input" ${A} type="${t === 'phone' ? 'tel' : ['email', 'number', 'date', 'password', 'url'].includes(t) ? t : 'text'}" placeholder="${ph}" value="${esc(val)}">`;
    w.innerHTML = lbl + ctl + (f.help ? `<div class="help">${esc(f.help)}</div>` : '') + '<div class="err"></div>';
    get = () => {
      const i = w.querySelector('[name]'); if (t === 'phone') { const cc = w.querySelector('[data-cc]').value.trim(), n = i.value.replace(/\D/g, ''); return n ? cc + n : ''; }
      if (t === 'money') return { amount: i.value === '' ? null : Number(i.value), currency: w.querySelector('[data-cur]').value.toUpperCase() };
      if (t === 'number') return i.value === '' ? null : Number(i.value); return i.value;
    };
    return { w, get };
  }
  function validate(f, v) {
    const empty = v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && 'amount' in v && v.amount == null);
    if (f.required && empty) return `${f.label || 'This field'} is required.`;
    if (empty) return ''; if (f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Enter a valid email address.';
    if (f.type === 'phone' && !/^\+[1-9]\d{7,14}$/.test(v)) return 'Enter a valid phone number (E.164, e.g. +919876543210).';
    return f.validate ? f.validate(v) || '' : '';
  }
  function form(o = {}) {
    const fm = document.createElement('form'); fm.className = 'k-form'; fm.noValidate = true; fm.insertAdjacentHTML('afterbegin', '<button type="submit" hidden></button>'); const fields = [];
    (o.fields || []).forEach((f) => { if (f.section) { fm.insertAdjacentHTML('beforeend', `<div class="k-sec">${esc(f.section)}</div>`); return; } const b = buildField(f, null); b.f = f; fields.push(b); fm.appendChild(b.w); });
    const collect = () => { const values = {}, files = {}; fields.forEach((b) => { if (b.w.classList.contains('hidden')) return; const v = b.get(); if (b.isFile) files[b.f.name] = v; else values[b.f.name] = v; }); return { values, files }; };
    const refresh = () => { const { values } = collect(); fields.forEach((b) => { if (b.f.show) b.w.classList.toggle('hidden', !b.f.show(values)); }); }; fm.addEventListener('input', refresh); refresh();
    const run = async (h, btn) => {
      const { values, files } = collect(); let bad = 0; fields.forEach((b) => { b.w.classList.remove('invalid'); if (b.w.classList.contains('hidden')) return; const m = validate(b.f, b.isFile ? files[b.f.name] : values[b.f.name]); if (m) { bad++; b.w.classList.add('invalid'); b.w.querySelector('.err').textContent = m; } });
      if (bad) { const x = fm.querySelector('.invalid input,.invalid select,.invalid textarea'); x && x.focus(); return; }
      btn.textContent = 'Saving...';
      try { await o.onSubmit(values, files, h); h.dirty = false; if (o.successMessage) { toast({ type: 'success', message: o.successMessage }); confetti(); } h.close(true); }
      catch (e) { btn.textContent = o.submitLabel || 'Save'; if (e && e.fields) Object.entries(e.fields).forEach(([k, m]) => { const b = fields.find((x) => x.f.name === k); if (b) { b.w.classList.add('invalid'); b.w.querySelector('.err').textContent = m; } }); else KunashApi.showError(e); return; }
    };
    fm.onsubmit = (e) => { e.preventDefault(); const btn = h.el.querySelector('.btn.primary'); btn.click(); };
    const h = open({ variant: o.variant || (fields.length > 7 ? 'drawer' : 'modal'), size: o.size || 'md', ...o, body: fm, dirtyCheck: true,
      footer: [{ label: 'Cancel', kind: 'secondary', onClick: (m) => m.close() }, { label: o.submitLabel || 'Save', kind: 'primary', onClick: run }] });
    h.setErrors = (m) => Object.entries(m).forEach(([k, v]) => { const b = fields.find((x) => x.f.name === k); if (b) { b.w.classList.add('invalid'); b.w.querySelector('.err').textContent = v; } });
    return h;
  }

  /* ---------- stepper ---------- */
  function stepper(o = {}) {
    const steps = o.steps || [], state = o.state || {}; let i = 0; const wrap = document.createElement('div');
    const bar = document.createElement('div'); bar.className = 'k-stepper'; const pane = document.createElement('div'); wrap.append(bar, pane); wrap.style.margin = '-24px'; pane.style.padding = '24px';
    const h = open({ variant: o.variant || 'modal', size: o.size || 'lg', title: o.title, subtitle: o.subtitle, icon: o.icon || 'rocket', body: wrap, dirtyCheck: () => true, footer: [] });
    const paint = () => {
      bar.innerHTML = steps.map((s, n) => `<div class="k-step ${n === i ? 'on' : n < i ? 'done' : ''}" ${n === i ? 'aria-current="step"' : ''}><b>${n < i ? '✓' : n + 1}</b>${esc(s.title)}</div>`).join('');
      pane.innerHTML = ''; const s = steps[i]; s.render ? s.render(pane, state, h) : (pane.innerHTML = s.body || '');
      const last = i === steps.length - 1;
      h.setFooter([{ label: i ? 'Back' : 'Cancel', kind: 'secondary', onClick: (m) => (i ? (i--, paint()) : m.close()) },
        { label: last ? (o.finishLabel || 'Finish') : 'Next', kind: 'primary', onClick: async (m, btn) => {
          if (s.validate && (await s.validate(state, pane)) === false) return;
          if (!last) { i++; paint(); return; }
          try { await o.onFinish(state, m); m.close(true); if (o.successMessage) { toast({ type: 'success', message: o.successMessage }); confetti(); } } catch (e) { KunashApi.showError(e); } } }]);
    };
    paint(); h.state = state; return h;
  }

  /* ---------- toast / confetti / upgrade ---------- */
  function toast({ type = 'info', title = '', message = '', ms = 4200 } = {}) {
    let box = document.querySelector('.k-toasts'); if (!box) { box = document.createElement('div'); box.className = 'k-toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'k-toast ' + type; t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = `<span class="ti">${KIcon(type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info', 18)}</span><span class="tx">${title ? `<b>${esc(title)}</b>` : ''}<span>${esc(message)}</span></span><button type="button" class="tc" aria-label="Close">${KIcon('x', 14)}</button>`;
    t.querySelector('.tc').onclick = () => t.remove(); box.appendChild(t); setTimeout(() => t.remove(), ms); return t;
  }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = document.createElement('div'); c.className = 'k-confetti'; c.setAttribute('aria-hidden', 'true');
    const cols = [(getComputedStyle(document.documentElement).getPropertyValue('--brand-500').trim() || '#E8630A'), '#FFD9B3', '#9ADBB3', '#9DB9F5', '#F5A0AD', '#FFE08A'];
    for (let n = 0; n < 46; n++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[n % cols.length]; p.style.animationDelay = Math.random() * .5 + 's'; p.style.animationDuration = 1.2 + Math.random() + 's'; c.appendChild(p); }
    document.body.appendChild(c); setTimeout(() => c.remove(), 2800);
  }
  function upgrade({ message = 'You have reached the limit of your current plan.' } = {}) {
    const b = document.createElement('div'); b.className = 'k-success'; b.innerHTML = `<div class="tick" style="background:var(--brand-100);color:var(--brand-600)">${KIcon('rocket', 30)}</div><h3>Time to grow your plan</h3><p class="muted" style="margin-top:6px">${esc(message)}</p>`;
    return open({ title: 'Plan limit reached', icon: 'rocket', size: 'sm', body: b, footer: [{ label: 'Maybe later', kind: 'secondary' }, { label: 'Upgrade plan', kind: 'primary', onClick: () => { location.href = 'billing.html'; } }] });
  }

  window.KModal = { open, form, confirm, stepper, toast, upgrade, confetti, closeAll: () => [...stack].forEach((h) => h.close(true)) };
})();