import { neon } from '@neondatabase/serverless'
import type { Bill, BillInput, BillStatus, BillOcrResult } from '@/lib/types'
import { addPayment, paymentExistsForSession } from '@/lib/payments-store'

const DATABASE_URL = process.env.DATABASE_URL

// `sql` is Neon's tagged-template query function (HTTP driver).
// Do NOT bind Pool.query here — it cannot be used as a tagged template and
// silently throws inside try/catch, returning empty results.
let sql: any = null
let useDb = false

// Initialize database connection if DATABASE_URL is available
if (DATABASE_URL) {
  try {
    sql = neon(DATABASE_URL)
    useDb = true
  } catch {
    // Fall back to file-based storage if DB unavailable
  }
}

// Normalize DB rows: Neon returns snake_case keys (student_name, bill_type)
// but the app expects camelCase (studentName, billType). Convert once here
// so all the existing mapping code continues to work unchanged.
function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_m, letter) => letter.toUpperCase())
}

// Single source-of-truth mapper: DB row → Bill.
// Accepts both snake_case (raw SQL * rows) and camelCase (normalizeDbRow output)
// so all call sites share it. All new fields default to null for old rows.
function toBill(row: any): Bill {
  const pick = (...keys: string[]) => {
    for (const k of keys) if (row[k] !== undefined) return row[k]
    return undefined
  }
  return {
    id: row.id,
    billId: pick('billId', 'bill_id'),
    studentName: pick('studentName', 'student_name'),
    billType: pick('billType', 'bill_type'),
    amount: Number(pick('amount')) || 0,
    amountPaid: Number(pick('amountPaid', 'amount_paid')) || 0,
    school: pick('school') ?? null,
    description: pick('description') ?? null,
    country: pick('country') ?? null,
    currency: pick('currency') ?? null,
    status: pick('status') as BillStatus,
    createdAt: pick('createdAt', 'created_at'),
    evidenceUrl: pick('evidenceUrl', 'evidence_url') ?? null,
    evidenceOcr: pick('evidenceOcr', 'evidence_ocr') ?? null,
    ownerPhone: pick('ownerPhone', 'owner_phone') ?? null,
    ownerEmail: pick('ownerEmail', 'owner_email') ?? null,
    isTest: pick('isTest', 'is_test') ?? false,
    payerName: pick('payerName', 'payer_name') ?? null,
    payerPhone: pick('payerPhone', 'payer_phone') ?? null,
    payerEmail: pick('payerEmail', 'payer_email') ?? null,
    lastPaymentAmount: pick('lastPaymentAmount', 'last_payment_amount') ?? null,
    lastPaymentAt: pick('lastPaymentAt', 'last_payment_at') ?? null,
    province: pick('province') ?? null,
    city: pick('city') ?? null,
    dueDate: pick('dueDate', 'due_date') ?? null,
    householdSize: pick('householdSize', 'household_size') ?? null,
    fundraiserUrl: pick('fundraiserUrl', 'fundraiser_url') ?? null,
    evidenceHash: pick('evidenceHash', 'evidence_hash') ?? null,
  } as Bill
}

function normalizeDbRow(row: any): any {
  const result: any = {}
  for (const [key, value] of Object.entries(row)) {
    result[toCamelCase(key)] = value
  }
  return result
}

// --- Database (Postgres/Neon) ---

export interface DBBill extends Bill {
  id: string
  ownerEmail: string | null
  evidenceOcr: BillOcrResult | null
}

export async function readBillsDb(): Promise<DBBill[]> {
  if (!useDb) return []
  try {
    const rows = await sql`SELECT * FROM bills ORDER BY created_at DESC`
    return rows.map(normalizeDbRow) as DBBill[]
  } catch {
    return []
  }
}

export async function writeBillsDb(bills: DBBill[]): Promise<void> {
  if (!useDb) return
  try {
    for (const bill of bills) {
      await sql`
        INSERT INTO bills (id, bill_id, student_name, bill_type, amount, amount_paid, school, description, country, currency, status, created_at, evidence_url, evidence_ocr, owner_phone, owner_email, is_test, payer_name, payer_phone, payer_email, last_payment_amount, last_payment_at, province, city, due_date, household_size, fundraiser_url, evidence_hash)
        VALUES (${bill.id}, ${bill.billId}, ${bill.studentName}, ${bill.billType}, ${bill.amount}, ${bill.amountPaid}, ${bill.school}, ${bill.description}, ${bill.country}, ${bill.currency}, ${bill.status}, ${bill.createdAt}, ${bill.evidenceUrl}, ${bill.evidenceOcr ?? null}, ${bill.ownerPhone}, ${bill.ownerEmail ?? null}, ${bill.isTest}, ${bill.payerName}, ${bill.payerPhone}, ${bill.payerEmail}, ${bill.lastPaymentAmount}, ${bill.lastPaymentAt}, ${bill.province ?? null}, ${bill.city ?? null}, ${bill.dueDate ?? null}, ${bill.householdSize ?? null}, ${bill.fundraiserUrl ?? null}, ${bill.evidenceHash ?? null})
        ON CONFLICT (id) DO UPDATE SET
          student_name = EXCLUDED.student_name,
          bill_type = EXCLUDED.bill_type,
          amount = EXCLUDED.amount,
          amount_paid = EXCLUDED.amount_paid,
          school = EXCLUDED.school,
          description = EXCLUDED.description,
          country = EXCLUDED.country,
          currency = EXCLUDED.currency,
          status = EXCLUDED.status,
          evidence_url = EXCLUDED.evidence_url,
          evidence_ocr = EXCLUDED.evidence_ocr,
          owner_phone = EXCLUDED.owner_phone,
          owner_email = EXCLUDED.owner_email,
          is_test = EXCLUDED.is_test,
          payer_name = EXCLUDED.payer_name,
          payer_phone = EXCLUDED.payer_phone,
          payer_email = EXCLUDED.payer_email,
          last_payment_amount = EXCLUDED.last_payment_amount,
          last_payment_at = EXCLUDED.last_payment_at,
          province = EXCLUDED.province,
          city = EXCLUDED.city,
          due_date = EXCLUDED.due_date,
          household_size = EXCLUDED.household_size,
          fundraiser_url = EXCLUDED.fundraiser_url,
          evidence_hash = EXCLUDED.evidence_hash
      `
    }
  } catch {}
}

export async function newBillDb(input: BillInput): Promise<DBBill> {
  const billId = `CA-${Date.now().toString().slice(-6)}`
  const bill: DBBill = {
    id: `bill-${billId}`,
    billId,
    studentName: input.studentName,
    billType: input.billType ?? 'General Bill',
    amount: Math.round(input.amount * 100) / 100,
    amountPaid: 0,
    school: input.school,
    description: input.description,
    country: 'CA',
    currency: 'CAD',
    status: 'pending',
    createdAt: new Date().toISOString(),
    evidenceUrl: input.evidenceUrl ?? null,
    evidenceOcr: input.evidenceOcr ?? null,
    ownerPhone: input.ownerPhone ?? null,
    ownerEmail: input.ownerEmail ?? null,
    isTest: false,
    payerName: null,
    payerPhone: null,
    payerEmail: null,
    lastPaymentAmount: null,
    lastPaymentAt: null,
    province: input.province ?? null,
    city: input.city ?? null,
    dueDate: input.dueDate ?? null,
    householdSize: input.householdSize ?? null,
    fundraiserUrl: input.fundraiserUrl ?? null,
    evidenceHash: input.evidenceHash ?? null,
  }

  if (useDb) {
    await sql`
      INSERT INTO bills (id, bill_id, student_name, bill_type, amount, amount_paid, school, description, country, currency, status, created_at, evidence_url, evidence_ocr, owner_phone, owner_email, is_test, payer_name, payer_phone, payer_email, last_payment_amount, last_payment_at, province, city, due_date, household_size, fundraiser_url, evidence_hash)
      VALUES (${bill.id}, ${bill.billId}, ${bill.studentName}, ${bill.billType}, ${bill.amount}, ${bill.amountPaid}, ${bill.school}, ${bill.description}, ${bill.country}, ${bill.currency}, ${bill.status}, ${bill.createdAt}, ${bill.evidenceUrl}, ${bill.evidenceOcr ?? null}, ${bill.ownerPhone}, ${bill.ownerEmail ?? null}, ${bill.isTest}, ${bill.payerName}, ${bill.payerPhone}, ${bill.payerEmail}, ${bill.lastPaymentAmount}, ${bill.lastPaymentAt}, ${bill.province ?? null}, ${bill.city ?? null}, ${bill.dueDate ?? null}, ${bill.householdSize ?? null}, ${bill.fundraiserUrl ?? null}, ${bill.evidenceHash ?? null})
      ON CONFLICT (id) DO NOTHING
    `
  }

  return bill
}

export async function updateBillDb(id: string, patch: Partial<Bill>): Promise<DBBill | null> {
  if (!useDb) return null
  try {
    const updates: string[] = []
    const values: any[] = []
    let valIdx = 1

    if (patch.amountPaid !== undefined) {
      updates.push(`amount_paid = $${valIdx++}`)
      values.push(patch.amountPaid)
    }
    if (patch.status !== undefined) {
      updates.push(`status = $${valIdx++}`)
      values.push(patch.status)
    }
    if (patch.payerName !== undefined) {
      updates.push(`payer_name = $${valIdx++}`)
      values.push(patch.payerName)
    }
    if (patch.payerPhone !== undefined) {
      updates.push(`payer_phone = $${valIdx++}`)
      values.push(patch.payerPhone)
    }
    if (patch.payerEmail !== undefined) {
      updates.push(`payer_email = $${valIdx++}`)
      values.push(patch.payerEmail)
    }
    if (patch.studentName !== undefined) {
      updates.push(`student_name = $${valIdx++}`)
      values.push(patch.studentName)
    }
    if (patch.amount !== undefined) {
      updates.push(`amount = $${valIdx++}`)
      values.push(Number(patch.amount))
    }
    if (patch.evidenceOcr !== undefined) {
      updates.push(`evidence_ocr = $${valIdx++}`)
      values.push(patch.evidenceOcr)
    }
    if (patch.lastPaymentAmount !== undefined) {
      updates.push(`last_payment_amount = $${valIdx++}`)
      values.push(patch.lastPaymentAmount)
    }
    if (patch.lastPaymentAt !== undefined) {
      updates.push(`last_payment_at = $${valIdx++}`)
      values.push(patch.lastPaymentAt)
    }
    // New fields (Phase 0)
    if (patch.province !== undefined) {
      updates.push(`province = $${valIdx++}`)
      values.push(patch.province)
    }
    if (patch.city !== undefined) {
      updates.push(`city = $${valIdx++}`)
      values.push(patch.city)
    }
    if (patch.dueDate !== undefined) {
      updates.push(`due_date = $${valIdx++}`)
      values.push(patch.dueDate)
    }
    if (patch.householdSize !== undefined) {
      updates.push(`household_size = $${valIdx++}`)
      values.push(patch.householdSize)
    }
    if (patch.fundraiserUrl !== undefined) {
      updates.push(`fundraiser_url = $${valIdx++}`)
      values.push(patch.fundraiserUrl)
    }
    if (patch.evidenceHash !== undefined) {
      updates.push(`evidence_hash = $${valIdx++}`)
      values.push(patch.evidenceHash)
    }

    if (updates.length === 0) return null

    const text = `UPDATE bills SET ${updates.join(', ')} WHERE id = $${valIdx}`
    const rows = await sql.query(text, values)
    return rows[0] ?? null
  } catch {
    return null
  }
}

export async function deleteBillDb(id: string): Promise<boolean> {
  if (!useDb) return false
  try {
    await sql`DELETE FROM bills WHERE id = ${id}`
    return true
  } catch {
    return false
  }
}

export async function getApprovedBillsDb(): Promise<DBBill[]> {
  if (!useDb) return []
  try {
    const rows =
      await sql`SELECT * FROM bills WHERE status = 'approved' AND is_test = false ORDER BY created_at DESC`
    return rows.map(normalizeDbRow) as DBBill[]
  } catch {
    return []
  }
}

export async function getBillDb(id: string): Promise<DBBill | null> {
  if (!useDb) return null
  try {
    const rows = await sql`SELECT * FROM bills WHERE id = ${id}`
    const row = rows[0]
    return row ? normalizeDbRow(row) : null
  } catch {
    return null
  }
}

export async function recordPaymentDb(
  id: string,
  amount: number,
  payerName?: string | null,
  payerPhone?: string | null,
  payerEmail?: string | null
): Promise<DBBill | null> {
  if (!useDb) return null
  // D3: never accept zero/negative/non-finite payments; cap at bill amount
  // (protects the Stripe webhook from over-applying on races).
  if (!Number.isFinite(amount) || amount <= 0) return null
  try {
    const rows = await sql`
      UPDATE bills
      SET amount_paid = LEAST(amount_paid + ${amount}, amount),
          payer_name = COALESCE(${payerName}, payer_name),
          payer_phone = COALESCE(${payerPhone}, payer_phone),
          payer_email = COALESCE(${payerEmail}, payer_email),
          last_payment_amount = ${amount},
          last_payment_at = NOW(),
          status = CASE WHEN LEAST(amount_paid + ${amount}, amount) >= amount THEN 'paid' ELSE status END
      WHERE id = ${id} AND amount_paid < amount
      RETURNING *
    `
    const row = rows[0]
    return row ? normalizeDbRow(row) : null
  } catch {
    return null
  }
}

export async function getBillByIdDb(id: string): Promise<DBBill | null> {
  if (!useDb) return null
  try {
    const rows = await sql`SELECT * FROM bills WHERE bill_id = ${id}`
    const row = rows[0]
    return row ? normalizeDbRow(row) : null
  } catch {
    return null
  }
}

// --- LocalStorage fallback (for local dev without DB) ---

const DATA_DIR = '.data'
const BILLS_FILE = `${DATA_DIR}/bills.json`

function ensureDir() {
  try {
    const fs = require('fs')
    if (!require('fs').existsSync(DATA_DIR)) {
      require('fs').mkdirSync(DATA_DIR, { recursive: true })
    }
  } catch {}
}

function readJson(file: string) {
  try {
    const fs = require('fs')
    if (!require('fs').existsSync(file)) return []
    return JSON.parse(require('fs').readFileSync(file, 'utf-8'))
  } catch {
    return []
  }
}

function writeJson(file: string, data: any) {
  ensureDir()
  try {
    const fs = require('fs')
    require('fs').writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
  } catch {}
}

// --- Exported functions: use DB when available, fall back to JSON ---

export async function readBills(): Promise<Bill[]> {
  if (useDb) {
    const dbBills = await readBillsDb()
    return dbBills.map(toBill)
  }
  const bills = readJson(BILLS_FILE)
  // JSON fallback: normalize old rows that lack new fields
  return bills.map((b: any) => ({
    ...b,
    province: b.province ?? null,
    city: b.city ?? null,
    dueDate: b.dueDate ?? null,
    householdSize: b.householdSize ?? null,
    fundraiserUrl: b.fundraiserUrl ?? null,
    evidenceHash: b.evidenceHash ?? null,
  }))
}

export async function writeBills(bills: Bill[]): Promise<void> {
  if (useDb) {
    await writeBillsDb(
      bills.map(b => ({
        id: b.id,
        billId: b.billId,
        studentName: b.studentName,
        billType: b.billType,
        amount: b.amount,
        amountPaid: b.amountPaid,
        school: b.school,
        description: b.description,
        country: b.country,
        currency: b.currency,
        status: b.status,
        createdAt: b.createdAt,
        evidenceUrl: b.evidenceUrl,
        evidenceOcr: b.evidenceOcr ?? null,
        ownerPhone: b.ownerPhone,
        ownerEmail: b.ownerEmail ?? null,
        isTest: b.isTest,
        payerName: b.payerName,
        payerPhone: b.payerPhone,
        payerEmail: b.payerEmail,
        lastPaymentAmount: b.lastPaymentAmount,
        lastPaymentAt: b.lastPaymentAt,
        province: b.province ?? null,
        city: b.city ?? null,
        dueDate: b.dueDate ?? null,
        householdSize: b.householdSize ?? null,
        fundraiserUrl: b.fundraiserUrl ?? null,
        evidenceHash: b.evidenceHash ?? null,
      }))
    )
  } else {
    writeJson(BILLS_FILE, bills)
  }
}

export function newBill(input: BillInput): Bill {
  const generated = `CA-${Date.now().toString().slice(-6)}`
  // Preserve the user-entered bill/reference ID as the display reference (D5);
  // the internal id always stays the generated, URL-safe one.
  const ref = (input.billId ?? '').trim()
  const billId = ref ? ref.slice(0, 64) : generated
  return {
    id: `bill-${generated}`,
    billId,
    studentName: input.studentName,
    billType: input.billType ?? 'General Bill',
    amount: Math.round(input.amount * 100) / 100,
    amountPaid: 0,
    school: input.school,
    description: input.description,
    country: 'CA',
    currency: 'CAD',
    status: 'pending',
    createdAt: new Date().toISOString(),
    evidenceUrl: input.evidenceUrl ?? null,
    evidenceOcr: input.evidenceOcr ?? null,
    ownerPhone: input.ownerPhone ?? null,
    ownerEmail: input.ownerEmail ?? null,
    isTest: false,
    payerName: null,
    payerPhone: null,
    payerEmail: null,
    lastPaymentAmount: null,
    lastPaymentAt: null,
    province: input.province ?? null,
    city: input.city ?? null,
    dueDate: input.dueDate ?? null,
    householdSize: input.householdSize ?? null,
    fundraiserUrl: input.fundraiserUrl ?? null,
    evidenceHash: input.evidenceHash ?? null,
  }
}

export async function addBill(input: BillInput): Promise<Bill> {
  const bill = newBill(input)
  const bills = await readBills()
  // bill_id is UNIQUE in the DB (D5) — suffix a repeated user reference.
  if (bills.some(b => b.billId === bill.billId)) {
    let n = 2
    while (bills.some(b => b.billId === `${bill.billId}-${n}`)) n++
    bill.billId = `${bill.billId}-${n}`
  }
  bills.unshift(bill)
  await writeBills(bills)
  return bill
}

export async function updateBill(id: string, patch: Partial<Bill>): Promise<Bill | null> {
  if (useDb) {
    const updated = await updateBillDb(id, patch)
    if (updated) {
      // Sync to JSON fallback too
      const bills = await readBills()
      const idx = bills.findIndex(b => b.id === id)
      if (idx !== -1) {
        bills[idx] = { ...bills[idx], ...updated }
        await writeBills(bills)
      }
    }
    return updated
  }
  const bills = await readBills()
  const idx = bills.findIndex(b => b.id === id)
  if (idx === -1) return null
  bills[idx] = { ...bills[idx], ...patch }
  await writeBills(bills)
  return bills[idx]
}

export async function deleteBill(id: string): Promise<boolean> {
  if (useDb) {
    return await deleteBillDb(id)
  }
  const bills = await readBills()
  const len = bills.length
  const filtered = bills.filter(b => b.id !== id)
  if (filtered.length === len) return false
  await writeBills(filtered)
  return true
}

export async function getApprovedBills(): Promise<Bill[]> {
  if (useDb) {
    const dbBills = await getApprovedBillsDb()
    return dbBills.map(toBill)
  }
  const bills = await readBills()
  return bills.filter(b => b.status === 'approved' && !b.isTest)
}

export async function getBill(id: string): Promise<Bill | null> {
  if (useDb) {
    const dbBill = await getBillDb(id)
    if (dbBill) {
      return toBill(dbBill)
    }
    return null
  }
  const bills = await readBills()
  return bills.find(b => b.id === id) ?? null
}

export async function recordPayment(
  id: string,
  amount: number,
  payerName?: string | null,
  payerPhone?: string | null,
  payerEmail?: string | null,
  opts?: { method?: 'stripe' | 'venmo' | 'manual'; stripeSessionId?: string | null }
): Promise<Bill | null> {
  // Webhook replay guard: a Stripe session may only be counted once per bill.
  // Returns null on duplicate so callers skip re-notification too.
  if (opts?.stripeSessionId) {
    try {
      if (await paymentExistsForSession(opts.stripeSessionId, id)) return null
    } catch {}
  }
  // We always update the bill first. If DB mode succeeds and payments-store is
  // available, we additionally create a ledger row (best-effort; failure must not
  // break the bill update per the ledger design requirement).
  // DB path returns a normalized (camelCase) row; normalize to full Bill shape.
  const rawResult = useDb
    ? await recordPaymentDb(id, amount, payerName, payerPhone, payerEmail)
    : await recordPaymentJson(id, amount, payerName, payerPhone, payerEmail)
  if (!rawResult) return null
  const billResult: Bill = useDb ? toBill(rawResult) : rawResult

  // Best-effort: add a ledger row. Never throw — ledger write failure must not
  // break the bill update (per design). addPayment itself never throws.
  await addPayment({
    billId: billResult.id,
    donorEmail: (payerEmail ?? billResult.payerEmail) ?? null,
    donorName: (payerName ?? billResult.payerName) ?? null,
    method: opts?.method ?? 'manual',
    grossCents: Math.round(amount * 100),
    feeCents: 0,
    netCents: Math.round(amount * 100),
    status: 'counted',
    stripeSessionId: opts?.stripeSessionId ?? null,
  })

  return billResult
}

// JSON fallback: update bill amountPaid/status (same logic as DB path) and
// return the updated bill.
async function recordPaymentJson(
  id: string,
  amount: number,
  payerName?: string | null,
  payerPhone?: string | null,
  payerEmail?: string | null
): Promise<Bill | null> {
  const bill = await getBill(id)
  if (!bill) return null
  if (!Number.isFinite(amount) || amount <= 0) return null
  if (Number(bill.amountPaid || 0) >= Number(bill.amount)) return null
  const paid = Math.min(Number(bill.amountPaid || 0) + Number(amount), Number(bill.amount))
  const cleared = paid >= Number(bill.amount)
  return updateBill(id, {
    amountPaid: Math.round(paid * 100) / 100,
    status: cleared ? 'paid' : bill.status,
    payerName: payerName ?? bill.payerName,
    payerPhone: payerPhone ?? bill.payerPhone,
    payerEmail: payerEmail ?? bill.payerEmail,
    lastPaymentAmount: Math.round(amount * 100) / 100,
    lastPaymentAt: new Date().toISOString(),
    evidenceOcr: bill.evidenceOcr,
  })
}
