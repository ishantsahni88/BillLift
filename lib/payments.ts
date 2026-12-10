/**
 * Payment processing layer for BillionaireSwipe.
 *
 * Configuration:
 * - Set STRIPE_SECRET_KEY and NEXT_PUBLIC_APP_URL in your env to enable
 *   Stripe Checkout payments.
 * - When STRIPE_SECRET_KEY is not set, the app falls back to manual
 *   recording (amountPaid increment via /api/bills/[id] PATCH).
 *
 * Uses Stripe's REST API directly via fetch — no SDK dependency.
 */

export const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY

export const stripeEnabled = Boolean(STRIPE_SECRET_KEY)

interface CheckoutParams {
  billId: string
  amount: number
  currency?: string
  payerName?: string | null
  payerEmail?: string | null
}

// Create a Stripe Checkout Session for a contribution.
// Returns the hosted checkout URL.
export async function createCheckoutSession({
  billId,
  amount,
  currency = 'cad',
  payerName,
  payerEmail,
}: CheckoutParams): Promise<string> {
  if (!STRIPE_SECRET_KEY) {
    throw new Error('Stripe is not configured')
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const body = new URLSearchParams()
  body.set('mode', 'payment')
  body.set('payment_method_types[0]', 'card')
  body.set('line_items[0][price_data][currency]', currency.toLowerCase())
  body.set('line_items[0][price_data][unit_amount]', String(Math.round(amount * 100)))
  body.set('line_items[0][price_data][product_data][name]', `BillionaireSwipe contribution`)
  body.set('line_items[0][quantity]', '1')
  body.set('success_url', `${appUrl}/pay/${billId}?checkout=success`)
  body.set('cancel_url', `${appUrl}/pay/${billId}?checkout=cancel`)
  body.set('metadata[billId]', billId)
  if (payerName) body.set('metadata[payerName]', payerName)
  if (payerEmail) {
    body.set('metadata[payerEmail]', payerEmail)
    body.set('customer_email', payerEmail)
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Stripe checkout error: ${err}`)
  }

  const data = await res.json()
  if (!data.url) throw new Error('Stripe did not return a checkout URL')
  return data.url as string
}

// Authoritatively verify a completed checkout session by re-fetching it
// from Stripe. Never trust a webhook/redirect payload alone.
export async function verifyCheckoutSession(sessionId: string): Promise<{
  paid: boolean
  amount: number
  billId: string
  payerName: string | null
  payerEmail: string | null
}> {
  const empty = { paid: false, amount: 0, billId: '', payerName: null, payerEmail: null }
  if (!STRIPE_SECRET_KEY || !sessionId) return empty

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } }
  )
  if (!res.ok) return empty

  const session = await res.json()
  return {
    paid: session.payment_status === 'paid',
    amount: session.amount_total ? session.amount_total / 100 : 0,
    billId: session.metadata?.billId || '',
    payerName: session.metadata?.payerName || null,
    payerEmail: session.metadata?.payerEmail || session.customer_email || null,
  }
}
