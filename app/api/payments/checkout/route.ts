import { NextResponse } from 'next/server'
import { getBill } from '@/lib/store'
import { createCheckoutSession, stripeEnabled } from '@/lib/payments'

export async function GET() {
  return NextResponse.json({ stripeEnabled })
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body?.billId || !body?.amount) {
    return NextResponse.json({ error: 'billId and amount required' }, { status: 400 })
  }

  const bill = await getBill(body.billId)
  if (!bill) {
    return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  }

  const amount = Number(body.amount)
  const left = Math.max(0, Number(bill.amount) - Number(bill.amountPaid || 0))
  if (left <= 0) {
    return NextResponse.json({ error: 'This bill is already fully funded' }, { status: 400 })
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > left) {
    return NextResponse.json({ error: `Amount must be between 1 and ${left}` }, { status: 400 })
  }

  if (!stripeEnabled) {
    return NextResponse.json({ error: 'Stripe not configured' }, { status: 503 })
  }

  try {
    const url = await createCheckoutSession({
      billId: bill.id,
      amount,
      payerName: body.payerName || undefined,
      payerEmail: body.payerEmail || undefined,
    })
    return NextResponse.json({ url })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
