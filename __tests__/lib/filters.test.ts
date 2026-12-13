import { filterAndSortBills, remainingOf } from '@/lib/filters'
import type { Bill } from '@/lib/types'

const makeBill = (overrides: Partial<Bill> = {}): Bill => ({
  id: 'bill-1',
  billId: 'CA-1',
  studentName: 'Test Student',
  billType: 'Rent',
  amount: 1000,
  amountPaid: 0,
  school: 'Test School',
  description: 'Test description',
  country: 'CA',
  currency: 'CAD',
  status: 'approved',
  createdAt: '2026-12-01T00:00:00.000Z',
  evidenceUrl: null,
  evidenceOcr: null,
  ownerPhone: null,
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

const now = new Date('2026-12-10T00:00:00.000Z')

describe('filterAndSortBills', () => {
  it('filters by province (case-insensitive)', () => {
    const bills = [
      makeBill({ id: 'a', province: 'ON' }),
      makeBill({ id: 'b', province: 'BC' }),
    ]
    expect(filterAndSortBills(bills, { province: 'on' }).map(b => b.id)).toEqual(['a'])
  })

  it('filters by budget using remaining amount', () => {
    const bills = [
      makeBill({ id: 'a', amount: 1000, amountPaid: 900 }), // remaining 100
      makeBill({ id: 'b', amount: 800, amountPaid: 0 }), // remaining 800
    ]
    expect(filterAndSortBills(bills, { budget: 200 }).map(b => b.id)).toEqual(['a'])
  })

  it('sorts by remaining ascending', () => {
    const bills = [
      makeBill({ id: 'b', amount: 800, amountPaid: 0 }),
      makeBill({ id: 'a', amount: 1000, amountPaid: 900 }),
    ]
    expect(filterAndSortBills(bills, { sort: 'remaining-asc' }).map(b => b.id)).toEqual(['a', 'b'])
  })

  it('filters by due window and excludes bills without a due date', () => {
    const bills = [
      makeBill({ id: 'soon', dueDate: '2026-12-15' }),
      makeBill({ id: 'later', dueDate: '2027-02-01' }),
      makeBill({ id: 'nodate', dueDate: null }),
      makeBill({ id: 'past', dueDate: '2026-12-01' }),
    ]
    expect(filterAndSortBills(bills, { dueWindow: '7', now }).map(b => b.id)).toEqual(['soon'])
    expect(filterAndSortBills(bills, { dueWindow: 'overdue', now }).map(b => b.id)).toEqual(['past'])
    expect(filterAndSortBills(bills, { dueWindow: '30', now }).map(b => b.id)).toEqual(['soon'])
  })

  it('filters by household bucket', () => {
    const bills = [
      makeBill({ id: 'a', householdSize: 1 }),
      makeBill({ id: 'b', householdSize: 3 }),
      makeBill({ id: 'c', householdSize: 6 }),
      makeBill({ id: 'd', householdSize: null }),
    ]
    expect(filterAndSortBills(bills, { household: '1' }).map(x => x.id)).toEqual(['a'])
    expect(filterAndSortBills(bills, { household: '2-4' }).map(x => x.id)).toEqual(['b'])
    expect(filterAndSortBills(bills, { household: '5+' }).map(x => x.id)).toEqual(['c'])
  })

  it('searches category names exactly (regression: returns only that category)', () => {
    const bills = [
      makeBill({ id: 'w', billType: 'Water Bill', description: 'water arrears' }),
      makeBill({ id: 'r', billType: 'Rent', description: 'rent due' }),
    ]
    expect(filterAndSortBills(bills, { search: 'water' }).map(b => b.id)).toEqual(['w'])
    expect(filterAndSortBills(bills, { search: 'rent' }).map(b => b.id)).toEqual(['r'])
  })

  it('remainingOf clamps at zero', () => {
    expect(remainingOf(makeBill({ amount: 100, amountPaid: 150 }))).toBe(0)
    expect(remainingOf(makeBill({ amount: 100, amountPaid: 30 }))).toBe(70)
  })
})
