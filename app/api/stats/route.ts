import { NextResponse } from 'next/server'
import { readBills } from '@/lib/store'

export const dynamic = 'force-dynamic'

/**
 * Public aggregates for the home-page live counter strip.
 * Based on bills (not the ledger alone) so historical amountPaid is included;
 * the ledger only exists from Phase 0 forward.
 * Test bills are excluded from money totals.
 */
export async function GET() {
  try {
    const bills = await readBills()
    const real = bills.filter(b => !b.isTest)
    const approved = real.filter(b => b.status === 'approved')
    const cleared = real.filter(b => b.status === 'paid')

    const round2 = (n: number) => Math.round(n * 100) / 100
    const totalPaid = round2(real.reduce((s, b) => s + Number(b.amountPaid || 0), 0))
    const totalRemainingApproved = round2(
      approved.reduce((s, b) => s + Math.max(0, Number(b.amount) - Number(b.amountPaid || 0)), 0)
    )

    return NextResponse.json({
      approvedCount: approved.length,
      clearedCount: cleared.length,
      totalPaid,
      totalRemainingApproved,
      currency: 'CAD',
    })
  } catch {
    return NextResponse.json(
      { approvedCount: 0, clearedCount: 0, totalPaid: 0, totalRemainingApproved: 0, currency: 'CAD' },
      { status: 200 }
    )
  }
}
