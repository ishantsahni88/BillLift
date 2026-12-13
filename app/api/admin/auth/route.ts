import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createAdminToken, isAdminAuthed, safeEqual } from '@/lib/auth'

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD

// Per-IP login throttle (in-memory; best-effort per serverless instance).
const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000
const attempts = new Map<string, { count: number; resetAt: number }>()

function isRateLimited(ip: string): boolean {
  const entry = attempts.get(ip)
  if (!entry) return false
  if (Date.now() > entry.resetAt) {
    attempts.delete(ip)
    return false
  }
  return entry.count >= MAX_ATTEMPTS
}

function recordFailedAttempt(ip: string) {
  const now = Date.now()
  const entry = attempts.get(ip)
  if (!entry || now > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS })
  } else {
    entry.count++
  }
}

export async function POST(req: Request) {
  if (!ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 })
  }
  const body = await req.json().catch(() => null)
  if (!body?.password) {
    return NextResponse.json({ error: 'Password required' }, { status: 400 })
  }
  if (!safeEqual(String(body.password), ADMIN_PASSWORD)) {
    recordFailedAttempt(ip)
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 })
  }

  const token = createAdminToken()
  if (!token) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }
  const cookieStore = cookies()
  cookieStore.set('swipedebt_admin', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 8, // 8 hours
    path: '/',
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE() {
  const cookieStore = cookies()
  cookieStore.delete('swipedebt_admin')
  return NextResponse.json({ ok: true })
}

export async function GET() {
  return NextResponse.json({ authenticated: isAdminAuthed() })
}
