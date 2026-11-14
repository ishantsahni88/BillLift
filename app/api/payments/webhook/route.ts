import { NextResponse } from 'next/server'
import { verifyCheckoutSession } from '@/lib/payments'

export async function POST(req: Request) {
  const body = await req.text()
  const signature = req.headers.get('stripe-signature') || ''

  try {
    // Re-fetch the session to verify payment status
    // Note: In a real setup, you'd use the Stripe CLI/webhook secrets.
    // For now, we just parse the session ID from the body and re-verify.
    // The primary pattern is the redirect success_url flow.
    const { sessionId } = JSON.parse(body).data?.object || {}
    if (!sessionId) {
      return NextResponse.json({ received: true, event: 'no_session_id' })
    }

    const verified = await verifyCheckoutSession(sessionId)
    return NextResponse.json({ received: true, verified })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}