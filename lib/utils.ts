import type { Bill } from '@/lib/types'

export function formatMoney(amount: number, currency = 'CAD') {
  return `$${currency} ${Number(amount || 0).toLocaleString()}`
}

export function remaining(bill: Bill) {
  return Math.max(0, Number(bill.amount) - Number(bill.amountPaid || 0))
}

export function progressPercent(bill: Bill) {
  const total = Number(bill.amount) || 0
  if (total === 0) return 0
  return Math.min(100, Math.round((Number(bill.amountPaid || 0) / total) * 100))
}

export function maskPhone(phone: string | null) {
  if (!phone) return 'No phone'
  const p = phone.toString()
  if (p.length < 7) return p
  return `${p.slice(0, 6)}****`
}

export function redactPII(bill: Bill): Bill {
  return {
    ...bill,
    ownerPhone: maskPhone(bill.ownerPhone),
    ownerEmail: bill.ownerEmail ? bill.ownerEmail.replace(/[^\s@]/g, 'X').replace(/(.{1})(.*)/, '$1****$2') : null,
  }
}

// Convert a stored evidence URL (absolute or relative) into an in-app
// evidence viewer path so it works on any host (production, preview, local).
export function evidenceHref(evidenceUrl: string | null): string | null {
  if (!evidenceUrl) return null
  const match = evidenceUrl.match(/\/evidence\/([^/?#]+)/)
  if (match) return `/evidence/${match[1]}`
  return evidenceUrl
}

export function normalizeCanadaPhone(input: string) {
  if (!input) return ''
  let p = input.trim().replace(/\s+/g, '').replace(/^\+/, '').replace(/[^\d]/g, '')
  // Strip leading 0 and prepend 1 (Canada/US domestic format)
  if (p.startsWith('0')) p = '1' + p.slice(1)
  // If 10 digits, prepend 1; if 11 digits starting with 1, keep as-is
  if (p.length === 10) p = '1' + p
  if (p.length === 11 && !p.startsWith('1')) p = '1' + p
  return p
}
