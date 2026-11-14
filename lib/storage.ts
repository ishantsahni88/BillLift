export interface ContributionRecord {
  billId: string
  amount: number
  currency: string
  name: string | null
  phone: string | null
  email: string | null
  at: string
}

const KEY = 'swipedebt_contributions'

export function readContributions(): ContributionRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function addContribution(record: ContributionRecord) {
  if (typeof window === 'undefined') return
  const list = readContributions()
  list.unshift(record)
  window.localStorage.setItem(KEY, JSON.stringify(list))
}

export function getContributedBillIds(): string[] {
  return Array.from(new Set(readContributions().map((c) => c.billId)))
}

export function removeContributedBillId(billId: string) {
  if (typeof window === 'undefined') return
  const list = readContributions().filter((c) => c.billId !== billId)
  window.localStorage.setItem(KEY, JSON.stringify(list))
}

export function clearContributions() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(KEY)
}
