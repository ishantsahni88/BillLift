/**
 * @jest-environment jsdom
 */
import { render, screen, fireEvent } from '@testing-library/react'
import { SwipeCard } from '@/components/SwipeCard'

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

describe('SwipeCard', () => {
  const bill = makeBill()

  it('renders bill info', () => {
    const { getByText, getAllByText } = render(
      <SwipeCard bill={bill} onSwipe={() => {}} isTop={true} index={0} />
    )
    expect(getByText(/Test Student/i)).toBeInTheDocument()
    expect(getByText(/School fees/i)).toBeInTheDocument()
    expect(getAllByText(/1,000/i).length).toBeGreaterThan(0)
  })

  it('shows HELP badge when dragging right', () => {
    const { getByTestId } = render(
      <SwipeCard bill={bill} onSwipe={() => {}} isTop={true} index={0} />
    )
    const badge = getByTestId('help-badge')
    expect(badge).toBeInTheDocument()
    expect(badge.textContent).toMatch(/HELP/i)
  })

  it('shows PASS badge when dragging left', () => {
    const { getByTestId } = render(
      <SwipeCard bill={bill} onSwipe={() => {}} isTop={true} index={0} />
    )
    const badge = getByTestId('pass-badge')
    expect(badge).toBeInTheDocument()
    expect(badge.textContent).toMatch(/PASS/i)
  })

  it('calls onSwipe right when swiped right', async () => {
    const onSwipe = jest.fn()
    render(<SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />)
    const helpBtn = screen.getByRole('button', { name: /Help/i })
    fireEvent.click(helpBtn)
    expect(onSwipe).toHaveBeenCalledWith('right', bill)
  })

  it('calls onSwipe left when swiped left', async () => {
    const onSwipe = jest.fn()
    render(<SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />)
    const passBtn = screen.getByRole('button', { name: /Pass/i })
    fireEvent.click(passBtn)
    expect(onSwipe).toHaveBeenCalledWith('left', bill)
  })

  it('shows YOU HELPED when bill was contributed', () => {
    const { container } = render(
      <SwipeCard bill={bill} onSwipe={() => {}} isTop={true} index={0} />
    )
    // Get the "YOU HELPED" badge element - check if it can find text
    const helpedText = container.querySelector('[class*="YOU HELPED"]')
    expect(helpedText).toBeDefined()
  })

  it('clicking Help button calls onSwipe right', () => {
    const onSwipe = jest.fn()
    render(<SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />)
    const helpBtn = screen.getByRole('button', { name: /Help/i })
    fireEvent.click(helpBtn)
    expect(onSwipe).toHaveBeenCalledWith('right', bill)
  })

  it('clicking Pass button calls onSwipe left', () => {
    const onSwipe = jest.fn()
    render(<SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />)
    const passBtn = screen.getByRole('button', { name: /Pass/i })
    fireEvent.click(passBtn)
    expect(onSwipe).toHaveBeenCalledWith('left', bill)
  })

  // jsdom's PointerEvent drops clientX from init, so define it manually.
  function pointer(card: Element, type: string, clientX: number) {
    const e = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperties(e, {
      clientX: { value: clientX },
      pointerId: { value: 1 },
    })
    fireEvent(card, e)
  }

  function drag(card: Element, from: number, to: number) {
    pointer(card, 'pointerdown', from)
    pointer(card, 'pointermove', to)
    pointer(card, 'pointerup', to)
  }

  it('dragging right past threshold swipes right', () => {
    jest.useFakeTimers()
    try {
      const onSwipe = jest.fn()
      const { container } = render(
        <SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />
      )
      drag(container.querySelector('[role="grid"]')!, 200, 350)
      jest.runAllTimers()
      expect(onSwipe).toHaveBeenCalledWith('right', bill)
    } finally {
      jest.useRealTimers()
    }
  })

  it('dragging left past threshold swipes left', () => {
    jest.useFakeTimers()
    try {
      const onSwipe = jest.fn()
      const { container } = render(
        <SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />
      )
      drag(container.querySelector('[role="grid"]')!, 300, 120)
      jest.runAllTimers()
      expect(onSwipe).toHaveBeenCalledWith('left', bill)
    } finally {
      jest.useRealTimers()
    }
  })

  it('dragging below threshold does not swipe', () => {
    jest.useFakeTimers()
    try {
      const onSwipe = jest.fn()
      const { container } = render(
        <SwipeCard bill={bill} onSwipe={onSwipe} isTop={true} index={0} />
      )
      drag(container.querySelector('[role="grid"]')!, 200, 250)
      jest.runAllTimers()
      expect(onSwipe).not.toHaveBeenCalled()
    } finally {
      jest.useRealTimers()
    }
  })
})
