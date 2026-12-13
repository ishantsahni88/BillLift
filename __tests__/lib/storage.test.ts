import {
  readContributions,
  addContribution,
  getContributedBillIds,
  removeContributedBillId,
  clearContributions,
  getSwipedBillIds,
  addSwipedBillId,
  clearSwipedBillIds,
  removeSwipedBillId,
} from '@/lib/storage'

const mockLocalStorage = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(global, 'localStorage', { value: mockLocalStorage, writable: true })

beforeEach(() => {
  localStorage.clear()
})

describe('contributions', () => {
  it('starts empty', () => {
    expect(readContributions()).toEqual([])
  })

  it('adds a contribution', () => {
    addContribution({
      billId: 'bill-1',
      amount: 100,
      currency: 'CAD',
      name: 'Donor',
      phone: '14165551234',
      email: 'donor@example.com',
      at: '2026-01-01T00:00:00.000Z',
    })

    const contribs = readContributions()
    expect(contribs.length).toBe(1)
    expect(contribs[0].billId).toBe('bill-1')
    expect(contribs[0].amount).toBe(100)
  })

  it('getContributedBillIds returns unique bill IDs', () => {
    addContribution({
      billId: 'bill-1',
      amount: 50,
      currency: 'CAD',
      name: 'A',
      phone: null,
      email: null,
      at: '2026-01-01',
    })
    addContribution({
      billId: 'bill-2',
      amount: 50,
      currency: 'CAD',
      name: 'B',
      phone: null,
      email: null,
      at: '2026-01-01',
    })
    addContribution({
      billId: 'bill-1',
      amount: 50,
      currency: 'CAD',
      name: 'C',
      phone: null,
      email: null,
      at: '2026-01-01',
    })

    expect(getContributedBillIds()).toEqual(['bill-1', 'bill-2'])
  })

  it('removeContributedBillId removes all entries for a bill', () => {
    addContribution({
      billId: 'bill-1',
      amount: 50,
      currency: 'CAD',
      name: 'A',
      phone: null,
      email: null,
      at: '2026-01-01',
    })
    addContribution({
      billId: 'bill-1',
      amount: 50,
      currency: 'CAD',
      name: 'B',
      phone: null,
      email: null,
      at: '2026-01-01',
    })
    removeContributedBillId('bill-1')

    expect(readContributions()).toEqual([])
    expect(getContributedBillIds()).toEqual([])
  })

  it('clearContributions clears everything', () => {
    addContribution({
      billId: 'bill-1',
      amount: 50,
      currency: 'CAD',
      name: 'A',
      phone: null,
      email: null,
      at: '2026-01-01',
    })
    clearContributions()

    expect(readContributions()).toEqual([])
    expect(getContributedBillIds()).toEqual([])
  })
})

describe('swiped bill ids', () => {
  it('starts empty', () => {
    expect(getSwipedBillIds()).toEqual([])
  })

  it('adds a swiped bill id', () => {
    addSwipedBillId('bill-1')
    expect(getSwipedBillIds()).toEqual(['bill-1'])
  })

  it('does not duplicate', () => {
    addSwipedBillId('bill-1')
    addSwipedBillId('bill-1')
    expect(getSwipedBillIds()).toEqual(['bill-1'])
  })

  it('clearSwipedBillIds clears everything', () => {
    addSwipedBillId('bill-1')
    addSwipedBillId('bill-2')
    clearSwipedBillIds()

    expect(getSwipedBillIds()).toEqual([])
  })

  it('removeSwipedBillId undoes a pass', () => {
    addSwipedBillId('bill-1')
    addSwipedBillId('bill-2')
    removeSwipedBillId('bill-2')
    expect(getSwipedBillIds()).toEqual(['bill-1'])
  })

  it('prunes entries from before today (next-day refill)', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(23, 59, 0, 0)
    localStorage.setItem(
      'swipedebt_swiped',
      JSON.stringify([{ id: 'old-bill', at: yesterday.toISOString() }])
    )
    addSwipedBillId('today-bill')
    expect(getSwipedBillIds()).toEqual(['today-bill'])
  })

  it('migrates legacy string[] format as today entries', () => {
    localStorage.setItem('swipedebt_swiped', JSON.stringify(['legacy-1', 'legacy-2']))
    expect(getSwipedBillIds()).toEqual(['legacy-1', 'legacy-2'])
  })
})
