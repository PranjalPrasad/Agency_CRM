/* js/payment-form.js : KPaymentForm.open({ invoice?, onDone })   POST /api/payments */
(function () {
  window.KPaymentForm = { open({ invoice, onDone } = {}) {
    const ag = KunashApi.agency(), METHODS = ['BANK_TRANSFER', 'UPI', 'CARD', 'CASH', 'CHEQUE', 'RAZORPAY', 'OTHER'];
    KModal.form({ title: 'Record payment', subtitle: invoice ? `Invoice ${invoice.number}` : 'Money received from a client', icon: 'wallet', submitLabel: 'Record payment', successMessage: 'Payment recorded', fields: [
      ...(invoice ? [] : [{ name: 'invoiceId', label: 'Invoice', type: 'search', required: true, placeholder: 'Search by invoice number', fetch: async (q) => ((await KunashApi.getPage('/api/invoices', { q, size: 10, status: 'UNPAID' })).content || []).map((i) => ({ value: i.id, label: `${i.number} · ${i.clientName} · ${KUI.money(i.amount, i.currency)}` })) }]),
      { name: 'amount', label: 'Amount', type: 'money', required: true, currency: invoice?.currency || ag.currency || '', value: invoice ? invoice.balance ?? invoice.amount : undefined },
      { name: 'date', label: 'Payment date', type: 'date', required: true, value: KUI.ymd(new Date()) }, { name: 'method', label: 'Method', type: 'select', required: true, options: METHODS.map((m) => ({ value: m, label: m.replace('_', ' ').toLowerCase() })), value: 'BANK_TRANSFER' },
      { name: 'reference', label: 'Reference', help: 'Transaction ID or cheque number' },
      { name: 'exchangeRate', label: `Exchange rate to ${ag.currency || 'agency currency'}`, type: 'number', help: 'Needed when the payment currency differs from your agency currency', show: (v) => v.amount && v.amount.currency && ag.currency && v.amount.currency !== ag.currency },
      { name: 'notes', label: 'Notes', type: 'textarea' }],
      onSubmit: async (v) => { if (v.amount.currency !== ag.currency && ag.currency && !(Number(v.exchangeRate) > 0)) { const e = new Error('Exchange rate needed'); e.fields = { exchangeRate: 'Enter the exchange rate.' }; throw e; }
        await KunashApi.post('/api/payments', { invoiceId: invoice ? invoice.id : v.invoiceId, amount: v.amount.amount, currency: v.amount.currency, date: v.date, method: v.method, reference: v.reference, exchangeRate: v.exchangeRate || null, notes: v.notes }); onDone && onDone(); } });
  } };
})();
