import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD

export async function POST(req: Request) {
  if (!ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Server not configured' }, { status: 500 })
  }
  const body = await req.json().catch(() => null)
  if (!body?.password) {
    return NextResponse.json({ error: 'Password required' }, { status: 400 })
  }
  if (body.password !== ADMIN_PASSWORD) {
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 })
  }

  const cookieStore = cookies()
  cookieStore.set('swipedebt_admin', 'authenticated', {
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
  const cookieStore = cookies()
  const cookie = cookieStore.get('swipedebt_admin')?.value
  return NextResponse.json({ authenticated: cookie === 'authenticated' })
}
