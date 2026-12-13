import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual, createHash } from 'crypto'

// Admin session token: `v1.<expiryMs>.<hmac>` signed with ADMIN_TOKEN_SECRET
// (falls back to ADMIN_PASSWORD). Replaces the old static 'authenticated'
// cookie sentinel, which anyone could forge without the password.
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000

function adminSecret(): string | null {
  return process.env.ADMIN_TOKEN_SECRET || process.env.ADMIN_PASSWORD || null
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function createAdminToken(): string | null {
  const secret = adminSecret()
  if (!secret) return null
  const payload = `v1.${Date.now() + TOKEN_TTL_MS}`
  return `${payload}.${sign(payload, secret)}`
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  const secret = adminSecret()
  if (!secret || !token) return false
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'v1') return false
  const exp = Number(parts[1])
  if (!Number.isFinite(exp) || exp < Date.now()) return false
  const expected = sign(`v1.${parts[1]}`, secret)
  const a = Buffer.from(expected)
  const b = Buffer.from(parts[2])
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Constant-time string equality (hashes first so lengths never leak). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}

export function isAdminAuthed(): boolean {
  return verifyAdminToken(cookies().get('swipedebt_admin')?.value)
}

/** For curl/script callers (e.g. POST /api/seed): `Authorization: Bearer <ADMIN_PASSWORD>`. */
export function isAdminBearer(req: Request): boolean {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return false
  const header = req.headers.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return token.length > 0 && safeEqual(token, password)
}
