export type BillStatus = 'pending' | 'approved' | 'paid' | 'rejected'

export const BILL_CATEGORIES = [
  'School fees',
  'Rent',
  'Electricity / Power',
  'Water Bill',
  'Medical Bill',
  'General Bill',
  'Emergency',
  'Miscellaneous',
  'Phone bill',
] as const

export type BillCategory = (typeof BILL_CATEGORIES)[number]

export interface Bill {
  id: string
  billId: string
  studentName: string
  billType: string
  amount: number
  amountPaid: number
  school: string
  description: string
  country: string
  currency: string
  status: BillStatus
  createdAt: string
  evidenceUrl: string | null
  ownerPhone: string | null
  ownerEmail: string | null
  isTest: boolean
  payerName: string | null
  payerPhone: string | null
  payerEmail: string | null
  lastPaymentAmount: number | null
  lastPaymentAt: string | null
}

export interface BillInput {
  billId: string
  studentName: string
  billType: string
  amount: number
  school: string
  description: string
  ownerPhone: string | null
  ownerEmail: string | null
  evidenceUrl: string | null
}
