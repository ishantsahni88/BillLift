import {
  formatMoney,
  remaining,
  progressPercent,
  maskPhone,
  normalizeCanadaPhone,
} from '@/lib/utils'
import type { Bill } from '@/lib/types'

const bill = (overrides: Partial<Bill> = {}): Bill => ({
  id: 'bill-CA-100001',
  billId: 'CA-100001',
  studentName: 'Maya Chen',
  billType: 'School fees',
  amount: 1500,
  amountPaid: 450,
  school: 'UBC',
  description: 'Tuition',
  country: 'CA',
  currency: 'CAD',
  status: 'approved',
  createdAt: '2026-10-28T14:22:00.000Z',
  evidenceUrl: null,
  evidenceOcr: null,
  ownerPhone: '14165551234',
  ownerEmail: null,
  isTest: false,
  payerName: null,
  payerPhone: null,
  payerEmail: null,
  lastPaymentAmount: null,
  lastPaymentAt: null,
  province: null,
  city: null,
  dueDate: null,
  householdSize: null,
  fundraiserUrl: null,
  evidenceHash: null,
  ...overrides,
})

describe('formatMoney', () => {
  it('formats a number with currency', () => {
    expect(formatMoney(1500, 'CAD')).toBe('$CAD 1,500')
  })

  it('defaults to CAD', () => {
    expect(formatMoney(100)).toBe('$CAD 100')
  })

  it('handles zero', () => {
    expect(formatMoney(0, 'USD')).toBe('$USD 0')
  })
})

describe('remaining', () => {
  it('returns amount minus paid', () => {
    expect(remaining(bill())).toBe(1050)
  })

  it('never returns negative when overpaid', () => {
    expect(remaining(bill({ amount: 100, amountPaid: 500 }))).toBe(0)
  })
})

describe('progressPercent', () => {
  it('returns 30% for 450/1500', () => {
    expect(progressPercent(bill())).toBe(30)
  })

  it('returns 100 when fully paid', () => {
    expect(progressPercent(bill({ amount: 1500, amountPaid: 1500 }))).toBe(100)
  })

  it('returns 0 for zero amount', () => {
    expect(progressPercent(bill({ amount: 0 }))).toBe(0)
  })

  it('caps at 100', () => {
    expect(progressPercent(bill({ amount: 100, amountPaid: 500 }))).toBe(100)
  })
})

describe('maskPhone', () => {
  it('masks long numbers', () => {
    expect(maskPhone('14165551234')).toBe('141655****')
  })

  it('returns short strings unchanged', () => {
    expect(maskPhone('123')).toBe('123')
  })

  it('returns "No phone" for null', () => {
    expect(maskPhone(null)).toBe('No phone')
  })
})

describe('normalizeCanadaPhone', () => {
  it('strips spaces and +', () => {
    expect(normalizeCanadaPhone('+1 416-555-1234')).toBe('14165551234')
  })

  it('prepends 1 to 10-digit numbers', () => {
    expect(normalizeCanadaPhone('4165551234')).toBe('14165551234')
  })

  it('strips leading 0', () => {
    expect(normalizeCanadaPhone('04165551234')).toBe('14165551234')
  })

  it('keeps 11-digit numbers starting with 1', () => {
    expect(normalizeCanadaPhone('14165551234')).toBe('14165551234')
  })

  it('returns empty for empty input', () => {
    expect(normalizeCanadaPhone('')).toBe('')
  })
})
