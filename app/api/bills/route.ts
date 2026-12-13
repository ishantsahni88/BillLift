import { NextResponse } from 'next/server'
import { getApprovedBills, addBill, readBills } from '@/lib/store'
import { isAdminAuthed } from '@/lib/auth'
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
  const bill = await addBill({
    billId: body.billId ?? '',
    studentName: body.studentName,
    billType: body.billType ?? 'General Bill',
    amount: Number(body.amount),
    school: body.school,
    description: body.description,
    ownerPhone: body.ownerPhone ?? null,
    ownerEmail: body.ownerEmail ?? null,
    evidenceUrl: body.evidenceUrl ?? null,
    evidenceOcr: body.evidenceOcr ?? null,
  })
  return NextResponse.json({ bill }, { status: 201 })
}
