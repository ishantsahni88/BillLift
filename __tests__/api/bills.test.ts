/**
 * @jest-environment node
 */
import { GET, POST } from '@/app/api/bills/route'

jest.mock('@/lib/store', () => ({
  getApprovedBills: jest.fn(),
  readBills: jest.fn(),
  addBill: jest.fn(),
}))

import { getApprovedBills, readBills, addBill } from '@/lib/store'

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

  it('returns all bills when include_pending=1', async () => {
    const res = await GET(new Request('http://localhost/api/bills?include_pending=1'))
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(data.bills).toHaveLength(2)
    expect(readBills).toHaveBeenCalled()
  })
})

describe('POST /api/bills', () => {
  beforeEach(() => {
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
