/**
 * Builds D1 rows for Centurion Desktop's Billing (`invoices`, `invoice_items`)
 * and HQ Finance Ledger (`finance_transactions`) when a Speculum Form order completes.
 */

export function detectPaymentMethod(captureData) {
  const source = captureData?.payment_source
  if (source && typeof source === 'object') {
    if (source.venmo) return 'Venmo (via PayPal)'
    if (source.card) return 'Card (via PayPal)'
  }
  return 'PayPal'
}

function buildOrderSuffix(orderId) {
  const cleaned = String(orderId || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  if (!cleaned) return '0000'
  return cleaned.slice(-4).padStart(4, '0')
}

export function buildCenturionFinancialRecords({
  orderId,
  captureId = '',
  buyerName = 'Speculum Form Coach',
  licenseEmail = '',
  payerEmail = '',
  paidAmountStr = '59.99',
  productName = 'Speculum Form Pro — Lifetime License',
  captureData = null,
  nowIso = new Date().toISOString(),
  accountId = 'acct-paypal',
  accountName = 'PayPal Business',
  provider = 'paypal',
  paymentMethodOverride = '',
  stripeSessionId = '',
  stripePaymentIntentId = '',
}) {
  const today = nowIso.slice(0, 10)
  const dateStamp = today.replace(/-/g, '')
  const suffix = buildOrderSuffix(orderId)
  const isStripe = provider === 'stripe'
  const paymentMethod =
    paymentMethodOverride || (isStripe ? 'Stripe' : detectPaymentMethod(captureData))

  const invoiceId = `sf-inv-${orderId}`
  const invoiceNumber = `SF-${dateStamp}-${suffix}`
  const itemId = `sf-item-${orderId}`
  const txId = `sf-tx-${orderId}`

  const firstCapture =
    captureData?.purchase_units?.[0]?.payments?.captures?.[0] || null
  const feeValue = firstCapture?.seller_receivable_breakdown?.paypal_fee?.value
  const netValue = firstCapture?.seller_receivable_breakdown?.net_amount?.value

  let notes = isStripe
    ? `Stripe Session ${orderId}${stripePaymentIntentId ? ` | PaymentIntent ${stripePaymentIntentId}` : ''}`
    : `PayPal Order ${orderId}`
  if (!isStripe && captureId) {
    notes += ` | Capture ${captureId}`
  }
  if (!isStripe && feeValue && netValue) {
    notes += ` | PayPal fee: $${feeValue} | Net: $${netValue}`
  }

  return {
    invoice: {
      id: invoiceId,
      number: invoiceNumber,
      created: nowIso,
      updated: nowIso,
      customer: buyerName,
      customerEmail: licenseEmail,
      status: 'Paid',
      issuedOn: today,
      dueOn: today,
      quoteNumber: '',
      tax: '',
      notes,
      brand: 'Legacy Computing Services',
      paymentLink: '',
      sessionId: '',
      packageName: productName,
      paymentMethod,
      paidOn: today,
      payToken: '',
      paypalOrderId: isStripe ? '' : orderId,
      paypalCaptureId: isStripe ? '' : captureId,
      paypalPayerEmail: isStripe ? '' : payerEmail,
      stripeSessionId: isStripe ? (stripeSessionId || orderId) : '',
      stripePaymentIntentId: isStripe ? (stripePaymentIntentId || captureId) : '',
      reminderCount: 0,
      lastReminderAt: '',
      remindersPaused: 0,
    },
    invoiceItem: {
      id: itemId,
      invoiceId,
      invoiceNumber,
      description: productName,
      qty: '1',
      unitPrice: paidAmountStr,
    },
    transaction: {
      id: txId,
      created: nowIso,
      updated: nowIso,
      date: today,
      accountId,
      accountName,
      brand: 'Legacy Computing Services',
      type: 'Income',
      payee: buyerName,
      category: 'Speculum Form Sales',
      memo: `${productName} (${licenseEmail})`,
      amount: paidAmountStr,
      paymentMethod,
      status: 'Cleared',
      reference: isStripe ? (stripePaymentIntentId || captureId || orderId) : (captureId || orderId),
      invoiceId,
      invoiceNumber,
      taxDeductible: '',
      receipts: '',
      externalId: isStripe ? `speculum:stripe-${orderId}` : `speculum:paypal-${orderId}`,
    },
  }
}
