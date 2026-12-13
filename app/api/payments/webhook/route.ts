import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getBill, recordPayment } from '@/lib/store'
import { notifyContributionReceived, notifyBillCleared } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

const getStripe = () => {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return null
  return new Stripe(key, {
    apiVersion: '2026-11-18.endive',
  })
}

export async function POST(req: Request) {
  const body = await req.text()
  const signature = req.headers.get('stripe-signature') || ''

  // Fail closed: without a webhook secret we cannot verify the caller, and
  // trusting an unsigned body would let anyone forge "payments".
  if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
    console.error('Webhook received but Stripe is not configured (missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET)')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 })
  }

  let event: Stripe.Event
  try {
    const stripeClient = getStripe()
    event = stripeClient!.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return NextResponse.json({ error: 'Webhook signature verification failed' }, { status: 400 })
  }

  try {
    // Handle checkout.session.completed event
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session
      const billId = session.metadata?.billId
      const payerName = session.metadata?.payerName || null
      const payerEmail = session.metadata?.payerEmail || session.customer_email || null

      if (billId && session.payment_status === 'paid') {
        const amount = session.amount_total ? session.amount_total / 100 : 0
        const bill = await getBill(billId)
        if (bill) {
          // stripeSessionId makes replays idempotent (see recordPayment guard).
          const updated = await recordPayment(billId, amount, payerName, null, payerEmail, {
            method: 'stripe',
            stripeSessionId: session.id,
          })
          console.log(`Payment recorded for bill ${billId}: ${amount}`)
          // Poster notification (Phase 1): previously only the manual PATCH
          // path notified. Fire-and-forget so email failure can't break the webhook.
          if (updated?.ownerEmail) {
            const noteBill = {
              studentName: updated.studentName,
              billId: updated.billId,
              currency: updated.currency,
              amountPaid: Number(updated.amountPaid || 0),
              amount: Number(updated.amount),
              billType: updated.billType,
            }
            if (updated.status === 'paid') {
              void notifyBillCleared(updated.ownerEmail, noteBill)
            } else {
              void notifyContributionReceived(updated.ownerEmail, noteBill, payerName, amount)
            }
          }
        }
      }
    }
    // Handle other events if needed
    return NextResponse.json({ received: true })
  } catch (err: any) {
    console.error('Webhook handler error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
