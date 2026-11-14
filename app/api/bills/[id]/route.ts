import { NextResponse } from 'next/server'
import { getBill, updateBill, deleteBill, recordPayment } from '@/lib/store'

interface RouteContext {
  params: { id: string }
}

export async function GET(req: Request, ctx: RouteContext) {
  const { id } = ctx.params
  const bill = await getBill(id)
  if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  return NextResponse.json({ bill })
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = ctx.params
  const patch = await req.json().catch(() => null)
  if (!patch) return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })

  // Special-case payment recording when amountPaid delta is requested
  if (typeof patch.recordPayment === 'number') {
    const bill = await recordPayment(
      id,
      patch.recordPayment,
      patch.payerName,
      patch.payerPhone,
      patch.payerEmail,
    )
    if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
    return NextResponse.json({ bill })
  }

  const updated = await updateBill(id, patch)
  if (!updated) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  return NextResponse.json({ bill: updated })
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const { id } = ctx.params
  const ok = await deleteBill(id)
  if (!ok) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}