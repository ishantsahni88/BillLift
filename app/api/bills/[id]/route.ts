import { NextResponse } from 'next/server'
import { getBill, updateBill, deleteBill, recordPayment } from '@/lib/store'
import { isAdminAuthed } from '@/lib/auth'
import {
  notifyBillStatusChanged,
  notifyContributionReceived,
  notifyBillCleared,
} from '@/lib/notifications'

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

  // Manual payment recording (the no-Stripe fallback the pay page uses when
  // Stripe is not enabled). When Stripe IS configured, real payments arrive
  // via the verified webhook — an anonymous manual record would let anyone
  // mark bills paid for free, so it requires admin auth in that case.
  // REQUIRE_ADMIN_FOR_MANUAL_PAYMENTS=1 forces the gate even without Stripe.
  if (typeof patch.recordPayment === 'number') {
    const manualPaymentsAdminOnly =
      !!process.env.STRIPE_SECRET_KEY || process.env.REQUIRE_ADMIN_FOR_MANUAL_PAYMENTS === '1'
    if (manualPaymentsAdminOnly && !isAdminAuthed()) {
      return NextResponse.json(
        { error: 'Manual payments are disabled. Pay via checkout.' },
        { status: 401 }
      )
    }
    // D3: validate amount server-side before recording anything.
    const amt = patch.recordPayment
    if (!Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }
    const existing = await getBill(id)
    if (!existing) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
    const remaining = Math.max(
      0,
      Number(existing.amount) - Number(existing.amountPaid || 0)
    )
    if (remaining <= 0) {
      return NextResponse.json({ error: 'This bill is already fully funded' }, { status: 400 })
    }
    if (amt > remaining) {
      return NextResponse.json(
        { error: `Amount exceeds remaining balance of ${remaining}` },
        { status: 400 }
      )
    }
    const bill = await recordPayment(
      id,
      patch.recordPayment,
      patch.payerName,
      patch.payerPhone,
      patch.payerEmail
    )
    if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 })

    // Fire-and-forget: notify bill owner (cleared variant when this payment
    // fully funded the bill, mirroring the webhook path).
    if (bill.ownerEmail) {
      const donorName = patch.payerName || 'Someone'
      const contributionAmount = patch.recordPayment
      const noteBill = {
        studentName: bill.studentName,
        billId: bill.billId,
        currency: bill.currency,
        amountPaid: Number(bill.amountPaid || 0),
        amount: Number(bill.amount),
        billType: bill.billType,
      }
      if (bill.status === 'paid') {
        void notifyBillCleared(bill.ownerEmail, noteBill)
      } else {
        void notifyContributionReceived(bill.ownerEmail, noteBill, donorName, contributionAmount)
      }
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
          patch.status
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
