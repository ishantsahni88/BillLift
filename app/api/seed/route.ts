import { NextResponse } from 'next/server'
import { readFileSync } from 'fs'
import path from 'path'

export async function GET() {
  return NextResponse.json({
    ok: true,
    message: 'Run this endpoint with POST to seed the database from schema.sql',
  })
}

export async function POST() {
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
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
