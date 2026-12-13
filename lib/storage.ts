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
  return Array.from(new Set(readContributions().map(c => c.billId)))
}

export function removeContributedBillId(billId: string) {
  if (typeof window === 'undefined') return
  const list = readContributions().filter(c => c.billId !== billId)
  window.localStorage.setItem(KEY, JSON.stringify(list))
}

export function clearContributions() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(KEY)
}

const SWIPED_KEY = 'swipedebt_swiped'

export interface SwipedEntry {
  id: string
  at: string
}

function startOfToday(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function readSwipedEntries(): SwipedEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(SWIPED_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Legacy format: plain string[] — migrate as "today" so existing passes
    // are kept for the rest of the current day, then expire tomorrow.
    if (parsed.length > 0 && typeof parsed[0] === 'string') {
      const migrated: SwipedEntry[] = parsed.map(id => ({ id, at: new Date().toISOString() }))
      try {
        window.localStorage.setItem(SWIPED_KEY, JSON.stringify(migrated))
      } catch {}
      return migrated
    }
    return parsed.filter(
      (e: any) => e && typeof e.id === 'string' && typeof e.at === 'string'
    ) as SwipedEntry[]
  } catch {
    return []
  }
}

function writeSwipedEntries(entries: SwipedEntry[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SWIPED_KEY, JSON.stringify(entries))
  } catch {}
}

/** Today's swiped ids only — entries older than local midnight are pruned,
 *  which is what makes the deck refill the next day. */
export function getSwipedBillIds(): string[] {
  const cutoff = startOfToday()
  const entries = readSwipedEntries()
  const fresh = entries.filter(e => new Date(e.at).getTime() >= cutoff)
  if (fresh.length !== entries.length) writeSwipedEntries(fresh)
  return fresh.map(e => e.id)
}

export function addSwipedBillId(billId: string) {
  if (typeof window === 'undefined') return
  const ids = getSwipedBillIds()
  if (!ids.includes(billId)) {
    const entries = readSwipedEntries().filter(e => e.id !== billId)
    writeSwipedEntries([{ id: billId, at: new Date().toISOString() }, ...entries])
  }
}

/** Undo a pass: removes the bill from today's swiped list so it reappears. */
export function removeSwipedBillId(billId: string) {
  if (typeof window === 'undefined') return
  const entries = readSwipedEntries().filter(e => e.id !== billId)
  writeSwipedEntries(entries)
}

export function clearSwipedBillIds() {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(SWIPED_KEY)
}
