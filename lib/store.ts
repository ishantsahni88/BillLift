import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import path from 'path'
import type { Bill, BillInput, BillStatus } from '@/lib/types'

const DATA_DIR = path.join(process.cwd(), '.data')
const BILLS_FILE = path.join(DATA_DIR, 'bills.json')

function ensureDir() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true })
  }
}

function readJson<T>(file: string, fallback: T): T {
  try {
    if (!existsSync(file)) return fallback
    return JSON.parse(readFileSync(file, 'utf-8'))
  } catch {
    return fallback
  }
}

function writeJson<T>(file: string, data: T) {
  ensureDir()
  writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
}

function nowIso() {
  return new Date().toISOString()
}

export function readBills(): Bill[] {
  return readJson<Bill[]>(BILLS_FILE, [])
}

export function writeBills(bills: Bill[]) {
  writeJson(BILLS_FILE, bills)
}

export function newBill(input: BillInput): Bill {
  const billId = `GH-${Date.now().toString().slice(-6)}`
  return {
    id: `bill-${billId}`,
    billId,
    studentName: input.studentName,
    billType: input.billType,
    amount: Math.round(input.amount * 100) / 100,
    amountPaid: 0,
    school: input.school,
    description: input.description,
    country: 'GH',
    currency: 'GHS',
    status: 'pending',
    createdAt: nowIso(),
    evidenceUrl: input.evidenceUrl ?? null,
    ownerPhone: input.ownerPhone ?? null,
    isTest: false,
    payerName: null,
    payerPhone: null,
    payerEmail: null,
    lastPaymentAmount: null,
    lastPaymentAt: null,
  }
}

export function addBill(input: BillInput): Bill {
  const bills = readBills()
  const bill = newBill(input)
  bills.unshift(bill)
  writeBills(bills)
  return bill
}

export function updateBill(id: string, patch: Partial<Bill>): Bill | null {
  const bills = readBills()
  const idx = bills.findIndex((b) => b.id === id)
  if (idx === -1) return null
  bills[idx] = { ...bills[idx], ...patch }
  writeBills(bills)
  return bills[idx]
}

export function deleteBill(id: string): boolean {
  const bills = readBills()
  const len = bills.length
  const filtered = bills.filter((b) => b.id !== id)
  if (filtered.length === len) return false
  writeBills(filtered)
  return true
}

export function getApprovedBills(): Bill[] {
  return readBills().filter((b) => b.status === 'approved' && !b.isTest)
}

export function getBill(id: string): Bill | null {
  return readBills().find((b) => b.id === id) ?? null
}

export function recordPayment(
  id: string,
  amount: number,
  payerName?: string | null,
  payerPhone?: string | null,
  payerEmail?: string | null,
): Bill | null {
  const bill = getBill(id)
  if (!bill) return null
  const paid = Number(bill.amountPaid || 0) + Number(amount)
  return updateBill(id, {
    amountPaid: Math.round(paid * 100) / 100,
    payerName: payerName ?? bill.payerName,
    payerPhone: payerPhone ?? bill.payerPhone,
    payerEmail: payerEmail ?? bill.payerEmail,
    lastPaymentAmount: Math.round(amount * 100) / 100,
    lastPaymentAt: nowIso(),
    status: paid >= Number(bill.amount) ? ('paid' as BillStatus) : bill.status,
  })
}
