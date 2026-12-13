/**
 * @jest-environment node
 */
import { createAdminToken, verifyAdminToken, safeEqual, isAdminBearer } from '@/lib/auth'

describe('admin token', () => {
  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'test-admin-password'
    delete process.env.ADMIN_TOKEN_SECRET
  })

  afterAll(() => {
    delete process.env.ADMIN_PASSWORD
  })

  it('round-trips a freshly created token', () => {
    const token = createAdminToken()
    expect(token).toBeTruthy()
    expect(verifyAdminToken(token)).toBe(true)
  })

  it('rejects the old forgeable sentinel and tampered tokens', () => {
    expect(verifyAdminToken('authenticated')).toBe(false)
    const token = createAdminToken() as string
    const tampered = token.slice(0, -2) + (token.endsWith('a') ? 'bb' : 'aa')
    expect(verifyAdminToken(tampered)).toBe(false)
    expect(verifyAdminToken(`${token}x`)).toBe(false)
    expect(verifyAdminToken(undefined)).toBe(false)
    expect(verifyAdminToken(null)).toBe(false)
  })

  it('rejects tokens signed with a different secret', () => {
    const token = createAdminToken() as string
    process.env.ADMIN_PASSWORD = 'rotated-password'
    expect(verifyAdminToken(token)).toBe(false)
  })

  it('fails closed when no secret is configured', () => {
    delete process.env.ADMIN_PASSWORD
    expect(createAdminToken()).toBeNull()
    expect(verifyAdminToken('v1.9999999999999.whatever')).toBe(false)
  })
})

describe('safeEqual / isAdminBearer', () => {
  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'test-admin-password'
  })

  afterAll(() => {
    delete process.env.ADMIN_PASSWORD
  })

  it('safeEqual matches equal strings only', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'abcd')).toBe(false)
  })

  it('isAdminBearer accepts only the correct bearer password', () => {
    const ok = new Request('http://localhost/api/seed', {
      headers: { Authorization: 'Bearer test-admin-password' },
    })
    const bad = new Request('http://localhost/api/seed', {
      headers: { Authorization: 'Bearer wrong' },
    })
    const none = new Request('http://localhost/api/seed')
    expect(isAdminBearer(ok)).toBe(true)
    expect(isAdminBearer(bad)).toBe(false)
    expect(isAdminBearer(none)).toBe(false)
  })
})
