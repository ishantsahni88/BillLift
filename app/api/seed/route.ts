import { NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import path from 'path'
import { isAdminAuthed, isAdminBearer } from '@/lib/auth'

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: 'Run this endpoint with POST to seed the database from schema.sql',
  })
}

export async function POST(req: Request) {
  // Re-running schema.sql is a privileged operation: require the admin
  // session cookie or `Authorization: Bearer <ADMIN_PASSWORD>` (for curl).
  if (!isAdminAuthed() && !isAdminBearer(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const DATABASE_URL = process.env.DATABASE_URL
  if (!DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL not configured' }, { status: 500 })
  }

  try {
    const { Pool } = await import('@neondatabase/serverless')
    const pool = new Pool({ connectionString: DATABASE_URL })

    const schemaPath = path.join(process.cwd(), 'schema.sql')
    const schema = readFileSync(schemaPath, 'utf-8')

    // Execute schema as a single transaction
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(schema)
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }

    await pool.end()

    return NextResponse.json({ ok: true, message: 'Database seeded successfully' })
  } catch (err: any) {
    console.error('Seed failed:', err?.message)
    return NextResponse.json({ error: 'Seeding failed' }, { status: 500 })
  }
}
