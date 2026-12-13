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

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    // Webhook secret not configured - still process but log warning
    console.warn('STRIPE_WEBHOOK_SECRET not configured - skipping signature verification')
  }

  let event: Stripe.Event
  try {
    if (process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_SECRET_KEY) {
      const stripeClient = getStripe()
      event = stripeClient!.webhooks.constructEvent(
        body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      )
    } else {
      event = JSON.parse(body) as Stripe.Event
    }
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
          const updated = await recordPayment(billId, amount, payerName, null, payerEmail)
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
