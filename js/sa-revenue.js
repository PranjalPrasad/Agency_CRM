/* Revenue: GET /api/admin/revenue, /revenue/invoices (page,size,sort,q,status,plan,from,to) | POST /revenue/invoices, /revenue/invoices/{number}/{payment|remind|void|refund} */
(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), esc = KUI.esc, API = '/api/admin/revenue', INV = API + '/invoices';
  const STATUS = { PAID: 'ok', UNPAID: 'warn', OVERDUE: 'err', VOID: 'draft', REFUNDED: 'info' };
  let data = {}, invoices = [], agencies = [], rows = [], seq = 0;
  const st = { page: 1, size: KPager.savedSize('sa-revenue', 10), sort: 'issuedAt,desc', q: '', status: '', plan: '', from: '', to: '' }, picked = new Map();
  const filters = () => ({ q: st.q, sort: st.sort, status: st.status, plan: st.plan, from: st.from, to: st.to });
  const money = (v) => KUI.money(v || 0, data.currency || 'INR');
  const open = (r) => r.status === 'UNPAID' || r.status === 'OVERDUE';
  const late = (r) => Math.max(0, Math.floor((Date.now() - new Date(r.dueAt)) / 86400000));
  const total = (list) => list.reduce((t, r) => t + (r.amount || 0), 0);
  const own = () => invoices.filter((r) => r.currency === (data.currency || 'INR'));
  const btn = (a, r, l, icon) => `<button type="button" data-ia="${a}" data-n="${esc(r.number)}" title="${l}" aria-label="${l}">${KIcon(icon, 15)}</button>`;

  function draw() {
    const months = (data.monthly || []).slice(-Number($('range').value)), move = (data.movement || []).slice(-months.length);
    const last = move[move.length - 1] || {}, prev = months[months.length - 2]?.amount || 0;
    const net = (last.new || 0) + (last.expansion || 0) - (last.contraction || 0) - (last.churn || 0);
    const paying = agencies.filter((a) => a.mrr > 0).length, list = own(), billed = list.filter((r) => r.status !== 'VOID' && r.status !== 'REFUNDED');
    const paid = billed.filter((r) => r.status === 'PAID'), due = billed.filter(open), overdue = due.filter((r) => late(r) > 0);
    $('kpis').innerHTML = [['MRR', money(data.mrr), 'trend'], ['ARR', money(data.arr), 'chart'], ['Net new MRR, this month', (net > 0 ? '+' : '') + money(net), 'rocket'], ['Average per agency', money(paying ? data.mrr / paying : 0), 'users'],
      ['MRR churn, this month', prev ? (((last.churn || 0) / prev) * 100).toFixed(1) + '%' : '-', 'alert'], ['Collection rate', total(billed) ? Math.round((total(paid) / total(billed)) * 100) + '%' : '-', 'approve'], ['Outstanding', money(total(due)), 'wallet'], ['Overdue', money(total(overdue)), 'alert']]
      .map(([l, v, i]) => SA.kpi(l, v, i)).join('');
    $('line').innerHTML = KChart.line(months.map((m) => ({ label: m.month, value: m.amount })), { format: money });
    $('move').innerHTML = KChart.bars2(move.map((m) => ({ label: m.month, up: m.new + m.expansion, down: m.churn + m.contraction })), [['up', 'New and expansion'], ['down', 'Churn and contraction']], { format: money }) + '<p class="muted rv-key"><span>New and expansion</span><span>Churn and contraction</span></p>';
    $('split').innerHTML = KChart.bars((data.byPlan || []).map((p) => ({ label: p.plan, value: p.amount })), { format: money });
    $('aging').innerHTML = KChart.bars([['Not due yet', 0, 0], ['1 to 30 days late', 1, 30], ['31 to 60 days late', 31, 60], ['Over 60 days late', 61, Infinity]].map(([label, a, b]) => ({ label, value: total(due.filter((r) => late(r) >= a && late(r) <= b)) })), { format: money });
  }

  async function load() {
    try {
      const [r, i, a] = await Promise.all([KunashApi.get(API), KunashApi.getPage(INV, { page: 1, size: 100000 }), KunashApi.getPage('/api/admin/agencies', { page: 1, size: 100000 })]);
      data = r; invoices = i.content || []; agencies = a.content || []; draw(); fillFilters();
    } catch (e) { SA.errorState($('kpis'), e, load); }
  }
  const done = (message) => { KModal.toast({ type: 'success', message }); picked.clear(); selection(); load(); table(); };
  const today = () => new Date().toLocaleDateString('en-CA');

  function create() {
    KModal.form({ title: 'New invoice', subtitle: 'For setup fees, add-ons or manual billing', icon: 'receipt', submitLabel: 'Create invoice', fields: [
      { name: 'agencyId', label: 'Agency', type: 'select', required: true, options: agencies.map((a) => ({ value: a.id, label: a.name })) },
      { name: 'amount', label: `Amount (${data.currency || 'INR'})`, type: 'number', required: true, validate: (v) => (v <= 0 ? 'Enter an amount above 0.' : '') },
      { name: 'dueAt', label: 'Due date', type: 'date', required: true, validate: (v) => (v < today() ? 'Choose today or a later date.' : '') },
      { name: 'note', label: 'Description', type: 'textarea', required: true }],
      onSubmit: async (v) => { await KunashApi.post(INV, { ...v, currency: data.currency || 'INR' }); done('Invoice created'); } });
  }

  function act(kind, r) {
    const path = `${INV}/${encodeURIComponent(r.number)}/`, base = [['Agency', r.name], ['Amount', KUI.money(r.amount, r.currency)]];
    if (kind === 'view') return SA.infoForm({ title: r.number, subtitle: 'Invoice details', icon: 'receipt', submitLabel: 'Open agency', rows: [...base, ['Plan', r.plan], ['Status', r.status], ['Issued', SA.day(r.issuedAt)], ['Due', SA.day(r.dueAt)], ['Paid on', r.paidAt ? SA.day(r.paidAt) : '-'], ['Method', r.method || '-'], ['Reference', r.reference || '-'], ['Note', r.note || '-']],
      onSubmit: async () => { location.href = 'sa-agency-detail.html?tab=subscription&id=' + encodeURIComponent(r.agencyId); } });
    if (kind === 'payment') return KModal.form({ title: `Record payment for ${r.number}`, subtitle: `${r.name}, ${KUI.money(r.amount, r.currency)} in full`, icon: 'wallet', submitLabel: 'Record payment', fields: [
      { name: 'paidAt', label: 'Payment date', type: 'date', required: true, value: today(), validate: (v) => (v > today() ? 'Date cannot be in the future.' : '') },
      { name: 'method', label: 'Method', type: 'select', required: true, options: ['Bank transfer', 'UPI', 'Card', 'Cheque', 'Cash'] }, { name: 'reference', label: 'Transaction reference', required: true }],
      onSubmit: async (v) => { await KunashApi.post(path + 'payment', v); done('Payment recorded'); } });
    if (kind === 'remind') return KModal.form({ title: `Send reminder for ${r.number}`, subtitle: `To the admin of ${r.name}`, icon: 'receipt', submitLabel: 'Send reminder', fields: [
      { name: 'message', label: 'Message', type: 'textarea', required: true, value: `Invoice ${r.number} for ${KUI.money(r.amount, r.currency)} was due on ${SA.day(r.dueAt)}. Please complete the payment.` }],
      onSubmit: async (v) => { await KunashApi.post(path + 'remind', v); done('Reminder sent'); } });
    const [label, note] = kind === 'void' ? ['Void', 'The invoice will no longer be collectable.'] : ['Refund', 'The full amount is marked as refunded.'];
    KModal.form({ title: `${label} ${r.number}?`, subtitle: `${r.name}, ${KUI.money(r.amount, r.currency)}. ${note}`, icon: 'receipt', submitLabel: `${label} invoice`, fields: [{ name: 'reason', label: 'Reason', type: 'textarea', required: true, help: 'Saved in the audit log' }],
      onSubmit: async (v) => { await KunashApi.post(path + kind, v); done(kind === 'void' ? 'Invoice voided' : 'Invoice refunded'); } });
  }

  function fillFilters() {
    const set = (k, first, values) => { const el = document.querySelector(`[data-f=${k}]`); el.innerHTML = `<option value="">${first}</option>` + values.map((v) => `<option value="${esc(v)}">${esc(v[0] + v.slice(1).toLowerCase())}</option>`).join(''); el.value = st[k]; };
    set('status', 'All statuses', Object.keys(STATUS));
    set('plan', 'All plans', [...new Set(invoices.map((r) => r.plan).filter(Boolean))].sort());
  }
  const selection = () => { $('sel').classList.toggle('hidden', !picked.size); $('selN').textContent = `${picked.size} selected`; };
  const actions = (r) => `<div class="ib">${btn('view', r, 'View', 'eye')}${open(r) ? btn('payment', r, 'Record payment', 'approve') + btn('remind', r, 'Send reminder', 'share') + btn('void', r, 'Void', 'trash') : ''}${r.status === 'PAID' ? btn('refund', r, 'Refund', 'wallet') : ''}</div>`;

  async function table() {
    const mine = ++seq; let r;
    try { r = await KunashApi.getPage(INV, { page: st.page, size: st.size, ...filters() }); }
    catch (e) { $('tw').innerHTML = `<div class="k-state"><p>${esc(e.message)}</p><button class="btn primary" data-retry>Retry</button></div>`; $('pg').innerHTML = ''; return; }
    if (mine !== seq) return;
    if (!r.content.length && st.page > 1) { st.page = Math.max(1, r.totalPages); return table(); }
    rows = r.content;
    const th = (k, l, c = '') => `<th class="${c}"><button type="button" data-s="${k}">${l}${st.sort.startsWith(k + ',') ? (st.sort.endsWith('asc') ? ' ▲' : ' ▼') : ''}</button></th>`;
    $('tw').innerHTML = rows.length ? `<div class="tw"><table class="tbl"><thead><tr><th><input type="checkbox" id="all" aria-label="Select all on this page" ${rows.every((x) => picked.has(x.number)) ? 'checked' : ''}></th>${th('number', 'Invoice')}${th('name', 'Agency')}${th('plan', 'Plan')}${th('amount', 'Amount', 'num')}${th('status', 'Status')}${th('issuedAt', 'Issued')}${th('dueAt', 'Due')}<th>Actions</th></tr></thead><tbody>${rows.map((x) => `<tr data-n="${esc(x.number)}">
      <td><input type="checkbox" class="pick" aria-label="Select ${esc(x.number)}" ${picked.has(x.number) ? 'checked' : ''}></td>
      <td><b>${esc(x.number)}</b></td><td><b>${esc(x.name)}</b><small>${esc(x.subdomain || '')}</small></td><td>${esc(x.plan || '-')}</td>
      <td class="num">${KUI.money(x.amount, x.currency)}</td><td>${KUI.chip(String(x.status).toLowerCase(), STATUS[x.status] || 'draft')}</td><td>${SA.day(x.issuedAt)}</td>
      <td>${SA.day(x.dueAt)}${open(x) && late(x) ? `<small class="rv-late">${late(x)} days late</small>` : ''}</td><td>${actions(x)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="k-state"><h3>No invoices found</h3><p>Change the filters or create an invoice.</p></div>';
    KPager.render($('pg'), { ...r, number: r.number ?? st.page - 1 }, (p) => {
      st.page = p.size !== st.size ? 1 : p.page; st.size = p.size;
      try { localStorage.setItem('kunash.pagesize.sa-revenue', p.size); } catch (e) {}
      table();
    });
    selection();
  }
  const restart = () => { st.page = 1; picked.clear(); selection(); table(); };

  function bulkRemind() {
    const list = [...picked.values()].filter(open);
    if (!list.length) return KModal.toast({ message: 'Select unpaid or overdue invoices.' });
    KModal.form({ title: `Send ${list.length} reminder${list.length > 1 ? 's' : ''}`, subtitle: 'Paid, void and refunded invoices are skipped', icon: 'receipt', submitLabel: 'Send reminders', fields: [
      { name: 'message', label: 'Message', type: 'textarea', required: true, value: 'Your invoice payment is pending. Please complete it.' }],
      onSubmit: async (v) => { for (const r of list) await KunashApi.post(`${INV}/${encodeURIComponent(r.number)}/remind`, v); done('Reminders sent'); } });
  }
  function csv(list) {
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const out = [['Invoice', 'Agency', 'Plan', 'Amount', 'Currency', 'Status', 'Issued', 'Due'], ...list.map((r) => [r.number, r.name, r.plan, r.amount, r.currency, r.status, String(r.issuedAt).slice(0, 10), String(r.dueAt).slice(0, 10)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + out.map((l) => l.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'invoices.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  $('q').oninput = KUI.debounce(() => { st.q = $('q').value.trim(); restart(); }, 300);
  document.querySelectorAll('[data-f]').forEach((el) => (el.onchange = () => { st[el.dataset.f] = el.value; restart(); }));
  $('clr').onclick = () => { st.q = $('q').value = ''; document.querySelectorAll('[data-f]').forEach((el) => (st[el.dataset.f] = el.value = '')); restart(); };
  $('add').onclick = create; $('bulkRemind').onclick = bulkRemind; $('bulkExp').onclick = () => csv([...picked.values()]);
  $('exp').onclick = async () => { try { csv((await KunashApi.getPage(INV, { page: 1, size: 100000, ...filters() })).content); } catch (e) { KunashApi.showError(e); } };
  $('tw').onclick = (e) => {
    if (e.target.closest('[data-retry]')) return table();
    const s = e.target.closest('[data-s]'); if (s) { st.sort = st.sort === s.dataset.s + ',asc' ? s.dataset.s + ',desc' : s.dataset.s + ',asc'; st.page = 1; return table(); }
    if (e.target.id === 'all') { rows.forEach((x) => (e.target.checked ? picked.set(x.number, x) : picked.delete(x.number))); $('tw').querySelectorAll('.pick').forEach((c) => (c.checked = e.target.checked)); return selection(); }
    const tr = e.target.closest('tr[data-n]'); if (!tr) return;
    const r = rows.find((x) => x.number === tr.dataset.n);
    if (e.target.matches('.pick')) { e.target.checked ? picked.set(r.number, r) : picked.delete(r.number); return selection(); }
    const b = e.target.closest('[data-ia]'); if (b) act(b.dataset.ia, r);
  };
  $('range').onchange = draw;
  load(); table();
})();