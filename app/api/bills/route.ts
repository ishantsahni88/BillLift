import { NextResponse } from 'next/server'
import { getApprovedBills, addBill, readBills } from '@/lib/store'
import { isAdminAuthed } from '@/lib/auth'
import { MAX_BILL_DOLLARS } from '@/lib/config'
import { normalizeProvince } from '@/lib/regions'
import type { BillInput } from '@/lib/types'

export async function GET(req: Request) {
  const url = new URL(req.url)
  // D1: pending/all bills (incl. owner contact details) are admin-only.
  // Unauthenticated callers always get the approved public feed.
  const includePending =
    url.searchParams.get('include_pending') === '1' && isAdminAuthed()
  const bills = includePending ? await readBills() : await getApprovedBills()
  return NextResponse.json({ bills })
}

export async function POST(req: Request) {
  const body: BillInput = await req.json().catch(() => ({}) as Partial<BillInput>)
  const required: (keyof BillInput)[] = ['studentName', 'amount', 'school', 'description']
  const missing = required.find(k => body[k] === undefined || body[k] === '')
  if (missing) {
    return NextResponse.json({ error: `Missing required field: ${missing}` }, { status: 400 })
  }

  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'Amount must be a positive number' }, { status: 400 })
  }
  // $1,000 cap applies to NEW posts only (existing seed bills are grandfathered).
  if (amount > MAX_BILL_DOLLARS) {
    return NextResponse.json(
      { error: `Bills are capped at $${MAX_BILL_DOLLARS.toLocaleString()} CAD per bill` },
      { status: 400 }
    )
  }

  // Duplicate evidence image check (SHA-256 hash from /api/upload)
  const evidenceHash = body.evidenceHash ? String(body.evidenceHash) : null
  if (evidenceHash) {
    const existing = await readBills()
    if (existing.some(b => b.evidenceHash && b.evidenceHash === evidenceHash)) {
      return NextResponse.json(
        { error: 'This evidence image has already been used for another bill' },
        { status: 409 }
      )
    }
  }

  const householdSize =
    body.householdSize === null || body.householdSize === undefined || body.householdSize === ('' as any)
      ? null
      : Number(body.householdSize)
  const fundraiserUrl = body.fundraiserUrl ? String(body.fundraiserUrl).trim() : null

  const bill = await addBill({
    billId: body.billId ?? '',
    studentName: body.studentName,
    billType: body.billType ?? 'General Bill',
    amount,
    school: body.school,
    description: body.description,
    ownerPhone: body.ownerPhone ?? null,
    ownerEmail: body.ownerEmail ?? null,
    evidenceUrl: body.evidenceUrl ?? null,
    evidenceOcr: body.evidenceOcr ?? null,
    province: normalizeProvince(body.province),
    city: body.city ? String(body.city).trim().slice(0, 80) : null,
    dueDate: body.dueDate ? String(body.dueDate).slice(0, 32) : null,
    householdSize:
      householdSize !== null && Number.isFinite(householdSize) && householdSize >= 1
        ? Math.floor(householdSize)
        : null,
    fundraiserUrl: fundraiserUrl && /^https?:\/\//i.test(fundraiserUrl) ? fundraiserUrl.slice(0, 300) : null,
    evidenceHash,
  })
  return NextResponse.json({ bill }, { status: 201 })
}
