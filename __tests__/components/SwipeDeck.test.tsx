/**
 * @jest-environment jsdom
 */
import { render, screen, fireEvent } from '@testing-library/react'
import { SwipeDeck } from '@/components/SwipeDeck'
import { addSwipedBillId, clearSwipedBillIds } from '@/lib/storage'

const makeBill = (overrides: Partial<any> = {}): any => ({
  id: 'bill-test',
  billId: 'CA-TEST-100',
  studentName: 'Test Student',
  billType: 'School fees',
  amount: 1000,
  amountPaid: 0,
  school: 'Test School',
  description: 'Test description about a bill that needs to be at least this long for testing.',
  country: 'CA',
  currency: 'CAD',
  status: 'approved',
  createdAt: '2026-10-28T14:22:00.000Z',
  evidenceUrl: null,
  ownerPhone: '14165551234',
  ownerEmail: null,
  isTest: false,
  payerName: null,
  payerPhone: null,
  payerEmail: null,
  lastPaymentAmount: null,
  lastPaymentAt: null,
  ...overrides,
})

describe('SwipeDeck', () => {
  it('shows the top bill from the initial bills prop', () => {
    const water = makeBill({ id: 'water-1', studentName: 'Water Person', billType: 'Water Bill' })
    render(<SwipeDeck bills={[water]} onHelp={() => {}} onPass={() => {}} />)
    expect(screen.getByText(/Water Person/i)).toBeInTheDocument()
  })

  it('replaces the deck when the bills prop changes (search/filter)', () => {
    const water = makeBill({ id: 'water-1', studentName: 'Water Person', billType: 'Water Bill' })
    const rent = makeBill({ id: 'rent-1', studentName: 'Rent Person', billType: 'Rent' })
    const noop = () => {}
    const { rerender } = render(<SwipeDeck bills={[water]} onHelp={noop} onPass={noop} />)
    expect(screen.getByText(/Water Person/i)).toBeInTheDocument()

    // Simulate searching "Rent": parent passes a new filtered bill set.
    rerender(<SwipeDeck bills={[rent]} onHelp={noop} onPass={noop} />)

    expect(screen.getByText(/Rent Person/i)).toBeInTheDocument()
    expect(screen.queryByText(/Water Person/i)).not.toBeInTheDocument()
  })

  it('Review Again restores previously swiped bills', () => {
    clearSwipedBillIds()
    const rent1 = makeBill({ id: 'rent-1', studentName: 'Rent One', billType: 'Rent' })
    const rent2 = makeBill({ id: 'rent-2', studentName: 'Rent Two', billType: 'Rent' })
    addSwipedBillId('rent-1')
    addSwipedBillId('rent-2')
    const noop = () => {}
    render(<SwipeDeck bills={[rent1, rent2]} onHelp={noop} onPass={noop} />)
    // Both already swiped in a previous session -> empty deck
    expect(screen.getByText(/All caught up/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Review Again/i }))
    expect(screen.getByText(/Rent One/i)).toBeInTheDocument()
    clearSwipedBillIds()
  })

  it('shows empty state when filtered set is empty', () => {
    const water = makeBill({ id: 'water-1', studentName: 'Water Person', billType: 'Water Bill' })
    const noop = () => {}
    const { rerender } = render(<SwipeDeck bills={[water]} onHelp={noop} onPass={noop} />)
    rerender(<SwipeDeck bills={[]} onHelp={noop} onPass={noop} />)
    expect(screen.getByText(/All caught up/i)).toBeInTheDocument()
    expect(screen.queryByText(/Water Person/i)).not.toBeInTheDocument()
  })
})
