import type { Bill } from '@/lib/types'

export type SortOption = 'newest' | 'most-funded' | 'most-needed' | 'name-asc' | 'name-desc' | 'remaining-asc'
export type DueWindow = '7' | '30' | 'overdue' | null
export type HouseholdBucket = '1' | '2-4' | '5+' | 'all'

export interface FilterOpts {
  search?: string
  typeFilter?: string
  amountMin?: number | null
  amountMax?: number | null
  province?: string | null
  dueWindow?: DueWindow
  household?: HouseholdBucket
  budget?: number | null
  sort?: SortOption
  now?: Date
}

export const ALL_BILL_TYPES = [
  'School fees',
  'Rent',
  'Electricity / Power',
  'Water Bill',
  'Medical Bill',
  'General Bill',
  'Emergency',
  'Miscellaneous',
  'Phone bill',
]

export function remainingOf(b: Bill): number {
  return Math.max(0, Number(b.amount) - Number(b.amountPaid || 0))
}

function dueMatch(b: Bill, window: DueWindow, now: Date): boolean {
  if (!window) return true
  if (!b.dueDate) return false
  const due = new Date(b.dueDate)
  if (Number.isNaN(due.getTime())) return false
  const diffDays = (due.getTime() - now.getTime()) / 86400000
  if (window === 'overdue') return diffDays < 0
  if (window === '7') return diffDays >= 0 && diffDays <= 7
  return diffDays >= 0 && diffDays <= 30
}

function householdMatch(b: Bill, bucket: HouseholdBucket): boolean {
  if (!bucket || bucket === 'all') return true
  const n = b.householdSize
  if (n === null || n === undefined) return false
  if (bucket === '1') return n === 1
  if (bucket === '2-4') return n >= 2 && n <= 4
  return n >= 5
}

export function filterAndSortBills(bills: Bill[], opts: FilterOpts = {}): Bill[] {
  const {
    search = '',
    typeFilter = 'All',
    amountMin = null,
    amountMax = null,
    province = null,
    dueWindow = null,
    household = 'all',
    budget = null,
    sort = 'newest',
    now = new Date(),
  } = opts

  const q = search.trim().toLowerCase()
  const matchedCategory =
    q && q.length >= 3 && q !== 'bill'
      ? ALL_BILL_TYPES.find(t => {
          const cat = t.toLowerCase()
          const firstWord = cat.split(/[\s/]+/).filter(Boolean)[0]
          return cat === q || firstWord === q || cat.includes(q)
        }) ?? null
      : null
  const tokens = q && !matchedCategory ? q.split(/\s+/).filter(Boolean) : []

  const filtered = bills.filter(b => {
    if (typeFilter !== 'All' && b.billType !== typeFilter) return false
    if (matchedCategory) {
      if (b.billType !== matchedCategory) return false
    } else if (tokens.length > 0) {
      const words = `${b.studentName} ${b.billId} ${b.school} ${b.description} ${b.billType} ${b.city ?? ''} ${b.province ?? ''}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
      if (!tokens.every(tok => words.some(w => w.startsWith(tok)))) return false
    }
    if (amountMin !== null && amountMin !== undefined && Number(b.amount) < amountMin) return false
    if (amountMax !== null && amountMax !== undefined && Number(b.amount) > amountMax) return false
    if (province && (b.province ?? '').toUpperCase() !== province.toUpperCase()) return false
    if (!dueMatch(b, dueWindow, now)) return false
    if (!householdMatch(b, household)) return false
    if (budget !== null && budget !== undefined && remainingOf(b) > budget) return false
    return true
  })

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'most-funded': {
        const pa = Number(a.amountPaid || 0) / Math.max(1, Number(a.amount))
        const pb = Number(b.amountPaid || 0) / Math.max(1, Number(b.amount))
        return pb - pa
      }
      case 'most-needed':
        return remainingOf(b) - remainingOf(a)
      case 'remaining-asc':
        return remainingOf(a) - remainingOf(b)
      case 'name-asc':
        return (a.studentName || '').localeCompare(b.studentName || '')
      case 'name-desc':
        return (b.studentName || '').localeCompare(a.studentName || '')
      case 'newest':
      default:
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    }
  })
}
