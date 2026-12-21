/* component/charts.js : tiny inline-SVG charts. KChart.ring / gauge / line / bars / meter  (all colours from CSS vars) */
(function () {
  const esc = KUI.esc, tone = (p) => (p >= 100 ? 'var(--fail-fg)' : p >= 80 ? '#E8A93A' : 'var(--brand-500)');
  const KChart = {
    tone,
    ring(pct, { size = 84, label, sub } = {}) {
      const r = 34, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct || 0));
      return `<svg width="${size}" height="${size}" viewBox="0 0 84 84" role="img" aria-label="${Math.round(p)} percent used"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="9"/>
        <circle cx="42" cy="42" r="${r}" fill="none" stroke="${tone(pct)}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(c * p) / 100} ${c}" transform="rotate(-90 42 42)"/>
        <text x="42" y="${sub ? 42 : 47}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink-900)">${esc(label ?? Math.round(p) + '%')}</text>${sub ? `<text x="42" y="56" text-anchor="middle" font-size="9" fill="var(--ink-400)">${esc(sub)}</text>` : ''}</svg>`;
    },
    gauge(pct, { label } = {}) {
      const p = Math.max(0, Math.min(100, pct || 0)), r = 70, c = Math.PI * r;
      return `<svg viewBox="0 0 180 110" width="100%" style="max-width:220px" role="img" aria-label="${Math.round(p)} percent of quota used"><path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round"/>
        <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="${tone(pct)}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(c * p) / 100} ${c}"/>
        <text x="90" y="82" text-anchor="middle" font-size="26" font-weight="700" fill="var(--ink-900)">${Math.round(p)}%</text>${label ? `<text x="90" y="102" text-anchor="middle" font-size="10" fill="var(--ink-400)">${esc(label)}</text>` : ''}</svg>`;
    },
    meter(used, limit) { const p = limit ? Math.min(100, (used / limit) * 100) : 0; return `<div class="k-prog" style="width:100%;min-width:60px" title="${used} of ${limit ?? 'unlimited'}"><i style="width:${p}%;background:${tone(p)}"></i></div>`; },
    line(data, { height = 220, format = (v) => v } = {}) {
      if (!data || !data.length) return '<div class="k-state"><p>No data for this period yet.</p></div>';
      const W = 640, H = height, pl = 8, pr = 8, pt = 16, pb = 28, max = Math.max(...data.map((d) => d.value), 1) * 1.1;
      const x = (i) => pl + (data.length === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (data.length - 1)), y = (v) => pt + (1 - v / max) * (H - pt - pb);
      const pts = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' '), area = `${x(0)},${H - pb} ${pts} ${x(data.length - 1)},${H - pb}`;
      const step = Math.ceil(data.length / 8);
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Line chart"><defs><linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--brand-500)" stop-opacity=".28"/><stop offset="1" stop-color="var(--brand-500)" stop-opacity="0"/></linearGradient></defs>
        ${[0, 1, 2, 3].map((i) => `<line x1="${pl}" x2="${W - pr}" y1="${pt + (i * (H - pt - pb)) / 3}" y2="${pt + (i * (H - pt - pb)) / 3}" stroke="var(--line)"/>`).join('')}
        <polygon points="${area}" fill="url(#kg)"/><polyline points="${pts}" fill="none" stroke="var(--brand-500)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${data.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.value)}" r="4" fill="var(--card-solid)" stroke="var(--brand-500)" stroke-width="2"><title>${esc(d.label)}: ${esc(format(d.value))}</title></circle>${i % step === 0 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--ink-400)">${esc(d.label)}</text>` : ''}`).join('')}</svg>`;
    },
    /* grouped vertical bars: data [{label, a, b}], series names [['a','Reach'],['b','Impressions']] */
    bars2(data, series, { format = (v) => v } = {}) {
      if (!data || !data.length) return '<div class="k-state"><p>No data for this period yet.</p></div>';
      const W = 640, H = 220, pl = 8, pb = 28, pt = 12, max = Math.max(...data.flatMap((d) => series.map(([k]) => d[k] || 0)), 1) * 1.1, bw = (W - pl * 2) / data.length, gw = Math.min(14, (bw * 0.7) / series.length), step = Math.ceil(data.length / 8), fills = ['var(--brand-500)', 'var(--brand-100)'];
      return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Bar chart">${[0, 1, 2, 3].map((i) => `<line x1="${pl}" x2="${W - pl}" y1="${pt + (i * (H - pt - pb)) / 3}" y2="${pt + (i * (H - pt - pb)) / 3}" stroke="var(--line)"/>`).join('')}
        ${data.map((d, i) => series.map(([k, n], j) => { const h = ((d[k] || 0) / max) * (H - pt - pb); return `<rect x="${pl + i * bw + bw / 2 - (gw * series.length) / 2 + j * gw}" y="${H - pb - h}" width="${gw - 2}" height="${h}" rx="3" fill="${fills[j] || 'var(--ink-400)'}"${j ? ' stroke="var(--brand-500)" stroke-width=".5"' : ''}><title>${esc(d.label)} ${esc(n)}: ${esc(format(d[k] || 0))}</title></rect>`; }).join('') + (i % step === 0 ? `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--ink-400)">${esc(d.label)}</text>` : '')).join('')}</svg>
        <div class="row" style="gap:14px;margin-top:6px">${series.map(([k, n], j) => `<span class="caption row" style="gap:6px"><i style="width:10px;height:10px;border-radius:3px;background:${fills[j]};border:1px solid var(--brand-500);display:inline-block"></i>${esc(n)}</span>`).join('')}</div>`;
    },
    bars(items, { format = (v) => v } = {}) {
      if (!items || !items.length) return '<div class="k-state"><p>Nothing to show yet.</p></div>'; const max = Math.max(...items.map((i) => i.value), 1);
      return items.map((i) => `<div style="margin:12px 0"><div class="row between"><span>${esc(i.label)}</span><b>${esc(format(i.value))}</b></div><div class="k-prog"><i style="width:${(i.value / max) * 100}%"></i></div></div>`).join('');
    }
  };
  window.KChart = KChart;
})();
