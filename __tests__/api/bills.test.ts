/**
 * @jest-environment node
 */
import { GET, POST } from '@/app/api/bills/route'
import { PATCH } from '@/app/api/bills/[id]/route'

jest.mock('@/lib/store', () => ({
  getApprovedBills: jest.fn(),
  readBills: jest.fn(),
  addBill: jest.fn(),
  getBill: jest.fn(),
  updateBill: jest.fn(),
  deleteBill: jest.fn(),
  recordPayment: jest.fn(),
}))

jest.mock('@/lib/notifications', () => ({
  notifyBillStatusChanged: jest.fn(),
  notifyContributionReceived: jest.fn(),
}))

const mockIsAdminAuthed = jest.fn()
jest.mock('@/lib/auth', () => ({
  isAdminAuthed: () => mockIsAdminAuthed(),
}))

import { getApprovedBills, readBills, addBill, getBill, recordPayment } from '@/lib/store'

const mockApproved = [
  {
    id: 'bill-1',
    billId: 'CA-1',
    studentName: 'Maya',
    status: 'approved',
    amount: 1500,
    amountPaid: 450,
    isTest: false,
  },
]
const mockAll = [
  ...mockApproved,
  {
    id: 'bill-2',
    billId: 'CA-2',
    studentName: 'Liam',
    status: 'pending',
    amount: 850,
    amountPaid: 0,
    isTest: false,
  },
]

describe('GET /api/bills', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsAdminAuthed.mockReturnValue(false)
    ;(getApprovedBills as jest.Mock).mockResolvedValue(mockApproved)
    ;(readBills as jest.Mock).mockResolvedValue(mockAll)
  })

  it('returns approved bills by default', async () => {
    const res = await GET(new Request('http://localhost/api/bills'))
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.bills).toHaveLength(1)
    expect(getApprovedBills).toHaveBeenCalled()
  })

  it('returns all bills when include_pending=1 and caller is authed admin (D1)', async () => {
    mockIsAdminAuthed.mockReturnValue(true)
    const res = await GET(new Request('http://localhost/api/bills?include_pending=1'))
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.bills).toHaveLength(2)
    expect(readBills).toHaveBeenCalled()
  })

  it('ignores include_pending=1 for unauthenticated callers (D1)', async () => {
    const res = await GET(new Request('http://localhost/api/bills?include_pending=1'))
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.bills).toHaveLength(1)
    expect(readBills).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/bills/[id] recordPayment validation (D3)', () => {
  const bill = {
    id: 'bill-1',
    billId: 'CA-1',
    studentName: 'Maya',
    status: 'approved',
    amount: 500,
    amountPaid: 200,
    currency: 'CAD',
    ownerEmail: null,
  }
  const patch = (body: unknown) =>
    PATCH(
      new Request('http://localhost/api/bills/bill-1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      { params: { id: 'bill-1' } }
    )

  beforeEach(() => {
    jest.clearAllMocks()
    ;(getBill as jest.Mock).mockResolvedValue(bill)
    ;(recordPayment as jest.Mock).mockResolvedValue({ ...bill, amountPaid: 300 })
  })

  it('accepts a valid partial payment', async () => {
    const res = await patch({ recordPayment: 100, payerName: 'Donor' })
    expect(res.status).toBe(200)
    expect(recordPayment).toHaveBeenCalledWith('bill-1', 100, 'Donor', undefined, undefined)
  })

  it('rejects payment exceeding the remaining balance', async () => {
    const res = await patch({ recordPayment: 301 })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/remaining/i)
    expect(recordPayment).not.toHaveBeenCalled()
  })

  it('rejects zero and negative amounts', async () => {
    expect((await patch({ recordPayment: 0 })).status).toBe(400)
    expect((await patch({ recordPayment: -50 })).status).toBe(400)
    expect(recordPayment).not.toHaveBeenCalled()
  })

  it('rejects payment on an already fully funded bill', async () => {
    ;(getBill as jest.Mock).mockResolvedValue({ ...bill, amountPaid: 500, status: 'paid' })
    const res = await patch({ recordPayment: 10 })
    expect(res.status).toBe(400)
    expect(recordPayment).not.toHaveBeenCalled()
  })

  it('returns 404 for a missing bill', async () => {
    ;(getBill as jest.Mock).mockResolvedValue(null)
    const res = await patch({ recordPayment: 10 })
    expect(res.status).toBe(404)
    expect(recordPayment).not.toHaveBeenCalled()
  })

  it('rejects anonymous manual payment when Stripe is configured (webhook-only)', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_fake'
    mockIsAdminAuthed.mockReturnValue(false)
    try {
      const res = await patch({ recordPayment: 100, payerName: 'Donor' })
      expect(res.status).toBe(401)
      expect(recordPayment).not.toHaveBeenCalled()
    } finally {
      delete process.env.STRIPE_SECRET_KEY
    }
  })

  it('allows manual payment for an authed admin even when Stripe is configured', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_fake'
    mockIsAdminAuthed.mockReturnValue(true)
    try {
      const res = await patch({ recordPayment: 100, payerName: 'Donor' })
      expect(res.status).toBe(200)
      expect(recordPayment).toHaveBeenCalled()
    } finally {
      delete process.env.STRIPE_SECRET_KEY
    }
  })
})

describe('POST /api/bills', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(addBill as jest.Mock).mockImplementation(async input => ({
      id: 'bill-new',
      ...input,
      status: 'pending',
      amountPaid: 0,
    }))
  })

  it('creates a bill with valid input', async () => {
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        studentName: 'Test User',
        amount: 500,
        school: 'Test School',
        description: 'A valid description of at least ten characters',
      }),
    })
    const res = await POST(req)
    const data = await res.json()
    expect(res.status).toBe(201)
    expect(data.bill.studentName).toBe('Test User')
  })

  it('rejects when required fields are missing', async () => {
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({ studentName: 'Test' }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/Missing required field/)
  })

  it('rejects bills over the $1,000 cap for new posts', async () => {
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        studentName: 'Test User',
        amount: 1500,
        school: 'Test School',
        description: 'Over the cap description',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toMatch(/1,000/)
    expect(addBill).not.toHaveBeenCalled()
  })

  it('rejects a duplicate evidence hash with 409', async () => {
    ;(readBills as jest.Mock).mockResolvedValue([{ id: 'bill-x', evidenceHash: 'abc123' }])
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        studentName: 'Test User',
        amount: 100,
        school: 'Test School',
        description: 'Duplicate evidence bill',
        evidenceHash: 'abc123',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(409)
    expect(addBill).not.toHaveBeenCalled()
  })

  it('passes through province/city/due/household/fundraiser fields', async () => {
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        studentName: 'Test User',
        amount: 100,
        school: 'Test School',
        description: 'Fields passthrough bill',
        province: 'on',
        city: 'Toronto',
        dueDate: '2027-01-15',
        householdSize: 4,
        fundraiserUrl: 'https://example.com/fundraiser',
        ownerEmail: 'owner@example.com',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(201)
    const input = (addBill as jest.Mock).mock.calls.at(-1)[0]
    expect(input.province).toBe('ON')
    expect(input.city).toBe('Toronto')
    expect(input.dueDate).toBe('2027-01-15')
    expect(input.householdSize).toBe(4)
    expect(input.fundraiserUrl).toBe('https://example.com/fundraiser')
    expect(input.ownerEmail).toBe('owner@example.com')
  })

  it('rejects empty description', async () => {
    const req = new Request('http://localhost/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        studentName: 'Test',
        amount: 100,
        school: 'School',
        description: '',
      }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })
})
