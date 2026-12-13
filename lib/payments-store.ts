import { neon } from '@neondatabase/serverless'
import type { Payment, PaymentInput, PaymentMethod } from '@/lib/types'

// Payments ledger — the authoritative record of every contribution.
// Dual storage mirrors lib/store.ts: Neon when DATABASE_URL is configured,
// otherwise .data/payments.json. Amounts are integer cents.

const DATABASE_URL = process.env.DATABASE_URL

let sql: any = null
let useDb = false
if (DATABASE_URL) {
  try {
    sql = neon(DATABASE_URL)
    useDb = true
  } catch {
    // Fall back to file-based storage if DB unavailable
  }
}

function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_m, letter) => letter.toUpperCase())
}

function normalizePaymentRow(row: any): Payment {
  const p: any = {}
  for (const [key, value] of Object.entries(row)) {
    p[toCamelCase(key)] = value
  }
  p.grossCents = Number(p.grossCents) || 0
  p.feeCents = Number(p.feeCents) || 0
  p.netCents = Number(p.netCents) || 0
  return p as Payment
}

const DATA_DIR = '.data'
const PAYMENTS_FILE = `${DATA_DIR}/payments.json`

function ensureDir() {
  try {
    const fs = require('fs')
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  } catch {}
}

function readJsonPayments(): Payment[] {
  try {
    const fs = require('fs')
    if (!fs.existsSync(PAYMENTS_FILE)) return []
    const parsed = JSON.parse(fs.readFileSync(PAYMENTS_FILE, 'utf-8'))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeJsonPayments(payments: Payment[]) {
  ensureDir()
  try {
    require('fs').writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2), 'utf-8')
  } catch {}
}

export async function readPayments(): Promise<Payment[]> {
  if (useDb) {
    try {
      const rows = await sql`SELECT * FROM payments ORDER BY created_at DESC`
      return (rows as any[]).map(normalizePaymentRow)
    } catch {
      return []
    }
  }
  return readJsonPayments()
}

export async function listCountedPayments(): Promise<Payment[]> {
  const all = await readPayments()
  return all.filter(p => p.status === 'counted')
}

/**
 * Append a payment to the ledger. Idempotent on stripeSessionId when provided:
 * a replayed webhook for the same session+bill returns the existing row.
 * Never throws — ledger write failure must not break the bill update.
 */
export async function addPayment(input: PaymentInput): Promise<Payment | null> {
  try {
    const payment: Payment = {
      id: `pay-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      billId: input.billId,
      donorUserId: input.donorUserId ?? null,
      donorEmail: input.donorEmail ?? null,
      donorName: input.donorName ?? null,
      method: (input.method ?? 'manual') as PaymentMethod,
      grossCents: Math.round(input.grossCents),
      feeCents: Math.round(input.feeCents ?? 0),
      netCents: Math.round(input.netCents ?? input.grossCents),
      status: input.status ?? 'counted',
      stripeSessionId: input.stripeSessionId ?? null,
      cartId: input.cartId ?? null,
      proofUrl: input.proofUrl ?? null,
      confirmDeadline: input.confirmDeadline ?? null,
      createdAt: new Date().toISOString(),
      confirmedAt: input.status === 'counted' ? new Date().toISOString() : null,
    }

    if (useDb) {
      await sql`
        INSERT INTO payments (id, bill_id, donor_user_id, donor_email, donor_name, method, gross_cents, fee_cents, net_cents, status, stripe_session_id, cart_id, proof_url, confirm_deadline, created_at, confirmed_at)
        VALUES (${payment.id}, ${payment.billId}, ${payment.donorUserId}, ${payment.donorEmail}, ${payment.donorName}, ${payment.method}, ${payment.grossCents}, ${payment.feeCents}, ${payment.netCents}, ${payment.status}, ${payment.stripeSessionId}, ${payment.cartId}, ${payment.proofUrl}, ${payment.confirmDeadline}, ${payment.createdAt}, ${payment.confirmedAt})
        ON CONFLICT (stripe_session_id, bill_id) DO NOTHING
      `
      return payment
    }

    const payments = readJsonPayments()
    if (
      payment.stripeSessionId &&
      payments.some(p => p.stripeSessionId === payment.stripeSessionId && p.billId === payment.billId)
    ) {
      return payments.find(p => p.stripeSessionId === payment.stripeSessionId && p.billId === payment.billId) ?? null
    }
    payments.unshift(payment)
    writeJsonPayments(payments)
    return payment
  } catch {
    return null
  }
}

/** True when a ledger row already exists for this Stripe session + bill (webhook replay guard). */
export async function paymentExistsForSession(
  stripeSessionId: string,
  billId: string
): Promise<boolean> {
  const all = await readPayments()
  return all.some(p => p.stripeSessionId === stripeSessionId && p.billId === billId)
}

/** Total cents counted (actually received) across all payments. */
export async function totalCountedCents(): Promise<number> {
  const counted = await listCountedPayments()
  return counted.reduce((s, p) => s + (Number(p.netCents) || 0), 0)
}
