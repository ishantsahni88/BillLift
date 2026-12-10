import { NextResponse } from 'next/server'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads')

// Magic-byte content sniffing. Validates that file contents match claimed MIME.
// Reject known-dangerous file types even if MIME lies.
function verifyContent(buffer: Buffer, claimedType: string): boolean {
  const typeMap: Record<string, number[][]> = {
    'image/jpeg': [[0xff, 0xd8, 0xff]],
    'image/png': [[0x89, 0x50, 0x4e, 0x47]],
    'image/jpg': [[0xff, 0xd8, 0xff]],
    'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
  }
  // Reject executables even if MIME lies
  if (claimedType === 'application/x-msdownload' || claimedType === 'application/x-executable' || claimedType === 'text/javascript') {
    return false
  }
  const signatures = typeMap[claimedType] || []
  for (const sig of signatures) {
    if (buffer.length >= sig.length && sig.every((b, i) => buffer[i] === b)) {
      return true
    }
  }
  return false
}

export async function POST(req: Request) {
  const formData = await req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
  if (!validTypes.includes(file.type)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large - max 5MB' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())

  // Content verification: ensure magic bytes match claimed MIME type
  if (!verifyContent(buffer, file.type)) {
    return NextResponse.json({ error: 'File content does not match claimed type' }, { status: 400 })
  }

  // UUID prefix for collision-resistant filenames
  const safeName = file.name.replace(/[^\w.-]+/g, '_').slice(0, 50)
  const fileName = `${randomUUID()}_${safeName}`
  const dir = path.join(UPLOAD_DIR, 'evidence')

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }

  // Write file to disk (future: switch to Vercel Blob private storage in production)
  writeFileSync(path.join(dir, fileName), buffer)
  const url = `/uploads/evidence/${fileName}`

  // PII redaction note: ownerPhone and ownerEmail are masked via redactPII()
  // in the storage layer (lib/store.ts) before persisting bill records.
  // The file URL itself contains only the safe UUID-based filename.

  return NextResponse.json({ url })
}