/**
 * @jest-environment node
 */
import {
  addBill,
  newBill,
  getBill,
  getApprovedBills,
  updateBill,
  recordPayment,
  deleteBill,
  readBills,
  writeBills,
} from '@/lib/store'
import type { Bill, BillInput } from '@/lib/types'

const fs = require('fs')
const ORIGINAL_BILLS = fs.existsSync('.data/bills.json')
  ? fs.readFileSync('.data/bills.json', 'utf-8')
  : '[]'

const billInput: BillInput = {
  billId: 'CA-TEST-001',
  studentName: 'Test Student',
  billType: 'School fees',
  amount: 500,
  school: 'Test School',
  description: 'Test description',
  ownerPhone: '14165551234',
  ownerEmail: 'test@example.com',
  evidenceUrl: null,
  evidenceOcr: null,
}

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: 'bill-CA-TEST-001',
  billId: 'CA-TEST-001',
  studentName: 'Test Student',
  billType: 'School fees',
  amount: 500,
  amountPaid: 0,
  school: 'Test School',
  description: 'Test description',
  country: 'CA',
  currency: 'CAD',
  status: 'pending',
  createdAt: new Date().toISOString(),
  evidenceUrl: null,
  evidenceOcr: null,
  ownerPhone: '14165551234',
  ownerEmail: 'test@example.com',
  isTest: false,
  payerName: null,
  payerPhone: null,
  payerEmail: null,
  lastPaymentAmount: null,
  lastPaymentAt: null,
  ...overrides,
})

beforeAll(() => {
  // Clear the JSON file before tests
  try {
    fs.writeFileSync('.data/bills.json', JSON.stringify([], null, 2))
  } catch {}
})

afterAll(() => {
  // Restore original seed data so local dev app is not clobbered
  try {
    fs.writeFileSync('.data/bills.json', ORIGINAL_BILLS)
  } catch {}
})

describe('newBill', () => {
  it('creates a bill with pending status', () => {
    const b = newBill(billInput)
    expect(b.status).toBe('pending')
    expect(b.amount).toBe(500)
    expect(b.amountPaid).toBe(0)
    expect(b.isTest).toBe(false)
    expect(b.payerName).toBeNull()
    expect(b.country).toBe('CA')
    expect(b.currency).toBe('CAD')
    expect(b.billId).toMatch(/^CA-\d{6}$/)
  })
})

describe('addBill', () => {
  it('adds a bill and returns it', async () => {
    const b = await addBill(billInput)
    expect(b.id).toBeDefined()
    expect(b.studentName).toBe('Test Student')
  })

  it('persists bill so getBill retrieves it', async () => {
    const added = await addBill({ ...billInput })
    const found = await getBill(added.id)
    expect(found).not.toBeNull()
    expect(found?.studentName).toBe('Test Student')
  })

  it('getBill returns null for missing bill', async () => {
    const found = await getBill('bill-NONEXISTENT')
    expect(found).toBeNull()
  })
})

describe('getApprovedBills', () => {
  it('returns only approved bills', async () => {
    const fs = require('fs')
    fs.writeFileSync(
      '.data/bills.json',
      JSON.stringify(
        [
          { ...makeBill(), id: 'bill-1', status: 'approved' },
          { ...makeBill(), id: 'bill-2', status: 'pending' },
          { ...makeBill(), id: 'bill-3', status: 'approved', isTest: true },
        ],
        null,
        2
      )
    )

    const approved = await getApprovedBills()
    expect(approved.length).toBe(1)
    expect(approved[0].id).toBe('bill-1')
    expect(approved[0].isTest).toBe(false)
  })
})

describe('updateBill', () => {
  it('updates bill fields', async () => {
    const fs = require('fs')
    fs.writeFileSync(
      '.data/bills.json',
      JSON.stringify([makeBill({ id: 'bill-update-1', status: 'pending' })], null, 2)
    )

    const updated = await updateBill('bill-update-1', { status: 'approved' })
    expect(updated).not.toBeNull()
    expect(updated?.status).toBe('approved')

    const check = await getBill('bill-update-1')
    expect(check?.status).toBe('approved')
  })

  it('returns null for missing bill', async () => {
    const updated = await updateBill('bill-missing', { status: 'approved' })
    expect(updated).toBeNull()
  })
})

describe('recordPayment', () => {
  it('records payment and flips to paid when cleared', async () => {
    const fs = require('fs')
    fs.writeFileSync(
      '.data/bills.json',
      JSON.stringify(
        [makeBill({ id: 'bill-pay-1', amount: 1000, amountPaid: 0, status: 'approved' })],
        null,
        2
      )
    )

    const updated = await recordPayment(
      'bill-pay-1',
      1000,
      'Donor',
      '14165559999',
      'donor@example.com'
    )
    expect(updated).not.toBeNull()
    expect(updated?.amountPaid).toBe(1000)
    expect(updated?.status).toBe('paid')
    expect(updated?.payerName).toBe('Donor')
    expect(updated?.payerPhone).toBe('14165559999')
    expect(updated?.payerEmail).toBe('donor@example.com')
  })

  it('partial payment does not flip status', async () => {
    const fs = require('fs')
    fs.writeFileSync(
      '.data/bills.json',
      JSON.stringify(
        [makeBill({ id: 'bill-pay-2', amount: 1000, amountPaid: 0, status: 'approved' })],
        null,
        2
      )
    )

    const updated = await recordPayment('bill-pay-2', 300, 'Donor')
    expect(updated?.amountPaid).toBe(300)
    expect(updated?.status).toBe('approved')
  })
})

describe('deleteBill', () => {
  it('deletes an existing bill', async () => {
    const fs = require('fs')
    fs.writeFileSync(
      '.data/bills.json',
      JSON.stringify([makeBill({ id: 'bill-del-1' }), makeBill({ id: 'bill-del-2' })], null, 2)
    )

    const ok = await deleteBill('bill-del-1')
    expect(ok).toBe(true)

    const bills = await readBills()
    expect(bills.length).toBe(1)
    expect(bills[0].id).toBe('bill-del-2')
  })

  it('returns false for missing bill', async () => {
    const ok = await deleteBill('bill-nope')
    expect(ok).toBe(false)
  })
})
