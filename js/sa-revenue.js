(function () {
  if (!KunashApi.guard('SUPER_ADMIN')) return;
  const $ = (id) => document.getElementById(id), STATUS = { PAID: 'ok', UNPAID: 'warn', OVERDUE: 'err', VOID: 'draft' };
  async function load() {
    $('kpis').innerHTML = SA.kpiSkeleton(2); $('line').innerHTML = $('split').innerHTML = '<div class="skel" style="height:200px"></div>';
    try { const r = await KunashApi.get('/api/admin/revenue'), c = r.currency || 'USD', f = (v) => KUI.money(v, c);
      $('kpis').innerHTML = SA.kpi('MRR', f(r.mrr), 'trend') + SA.kpi('ARR', f(r.arr), 'chart');
      $('line').innerHTML = KChart.line((r.monthly || []).map((m) => ({ label: m.month, value: m.amount })), { format: f }); $('split').innerHTML = KChart.bars((r.byPlan || []).map((p) => ({ label: p.plan, value: p.amount })), { format: f }); }
    catch (e) { SA.errorState($('kpis'), e, load); $('line').innerHTML = $('split').innerHTML = ''; }
  }
  load();
  KTable.create({ el: '#list', urlKey: 'inv', searchPlaceholder: 'Search invoices or agencies...', defaultSort: 'issuedAt,desc', emptyState: { title: 'No invoices yet', message: 'Platform invoices will be listed here.' },
    fetch: (p, s) => KunashApi.getPage('/api/admin/revenue/invoices', p, s),
    onExport: async (st) => { try { await KunashApi.download('/api/admin/revenue/invoices/export', { q: st.q, sort: st.sort, ...st.filters }, 'invoices.csv'); } catch (e) { KunashApi.showError(e); } },
    filters: { title: 'Filter invoices', icon: 'receipt', fields: [{ name: 'status', label: 'Status', type: 'select', options: Object.keys(STATUS) }, { name: 'plan', label: 'Plan', type: 'text' }, { name: 'from', label: 'From', type: 'date' }, { name: 'to', label: 'To', type: 'date' }] },
    columns: [{ key: 'number', label: 'Invoice', sortable: true }, { key: 'agency', label: 'Agency', render: SA.agencyCell }, { key: 'plan', label: 'Plan' }, { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => KUI.money(r.amount, r.currency) },
      { key: 'status', label: 'Status', render: (r) => KUI.chip(String(r.status).toLowerCase(), STATUS[r.status] || 'draft') }, { key: 'issuedAt', label: 'Issued', sortable: true, render: (r) => SA.day(r.issuedAt) }] });
})();
