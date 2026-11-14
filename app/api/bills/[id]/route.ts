import { NextResponse } from 'next/server'
import { getBill, updateBill, deleteBill, recordPayment } from '@/lib/store'
import { isAdminAuthed } from '@/lib/auth'
import { notifyBillStatusChanged, notifyContributionReceived } from '@/lib/notifications'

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

  // Payment recording is public (anyone can donate)
  if (typeof patch.recordPayment === 'number') {
    const bill = await recordPayment(
      id,
      patch.recordPayment,
      patch.payerName,
      patch.payerPhone,
      patch.payerEmail,
    )
    if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })

    // Fire-and-forget: notify bill owner that a contribution was received
    // (only if owner has email configured)
    if (bill.ownerEmail) {
      const donorName = patch.payerName || 'Someone'
      const contributionAmount = patch.recordPayment
      void notifyContributionReceived(
        bill.ownerEmail,
        {
          studentName: bill.studentName,
          billId: bill.billId,
          currency: bill.currency,
          amountPaid: Number(bill.amountPaid || 0),
          amount: Number(bill.amount),
          billType: bill.billType,
        },
        donorName,
        contributionAmount,
      )
    }

    return NextResponse.json({ bill })
  }

  // Status changes / other admin mutations require auth
  if (!isAdminAuthed()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // When status changes, notify bill owner
  if (patch.status) {
    try {
      const existing = await getBill(id)
      if (existing && existing.status !== patch.status && existing.ownerEmail) {
        void notifyBillStatusChanged(
          existing.ownerEmail,
          existing.studentName,
          existing.billId,
          patch.status,
        )
      }
    } catch {}
  }

  const updated = await updateBill(id, patch)
  if (!updated) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  return NextResponse.json({ bill: updated })
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const { id } = ctx.params
  if (!isAdminAuthed()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ok = await deleteBill(id)
  if (!ok) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  return NextResponse.json({ success: true })
}