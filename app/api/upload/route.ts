import { NextResponse } from 'next/server'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import path from 'path'
import { randomUUID, createHash } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads')

export type UploadKind = 'evidence' | 'proof' | 'avatar' | 'video'

const KIND_DIRS: Record<string, string> = {
  evidence: 'evidence',
  proof: 'proof',
  avatar: 'avatar',
  video: 'video',
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
const VIDEO_TYPES = ['video/mp4', 'video/webm']

// Magic-byte content sniffing. Validates that file contents match claimed MIME.
// Reject known-dangerous file types even if MIME lies.
function verifyContent(buffer: Buffer, claimedType: string): boolean {
  // Reject executables even if MIME lies
  if (claimedType === 'application/x-msdownload' || claimedType === 'application/x-executable' || claimedType === 'text/javascript') {
    return false
  }
  if (claimedType === 'video/mp4') {
    // ISO BMFF: bytes 4-7 are 'ftyp'
    return buffer.length >= 8 && buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70
  }
  if (claimedType === 'video/webm') {
    // EBML header 1A 45 DF A3
    return buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3
  }
  const typeMap: Record<string, number[][]> = {
    'image/jpeg': [[0xff, 0xd8, 0xff]],
    'image/png': [[0x89, 0x50, 0x4e, 0x47]],
    'image/jpg': [[0xff, 0xd8, 0xff]],
    'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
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

  const rawKind = formData.get('kind')
  const kind: UploadKind =
    typeof rawKind === 'string' && rawKind in KIND_DIRS ? (rawKind as UploadKind) : 'evidence'

  const isVideo = kind === 'video'
  const validTypes = isVideo ? VIDEO_TYPES : IMAGE_TYPES
  if (!validTypes.includes(file.type)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
  }

  const maxSize = isVideo ? 25 * 1024 * 1024 : 5 * 1024 * 1024
  if (file.size > maxSize) {
    return NextResponse.json(
      { error: `File too large - max ${isVideo ? 25 : 5}MB` },
      { status: 400 }
    )
  }

  const buffer = Buffer.from(await file.arrayBuffer())

  // Content verification: ensure magic bytes match claimed MIME type
  if (!verifyContent(buffer, file.type)) {
    return NextResponse.json({ error: 'File content does not match claimed type' }, { status: 400 })
  }

  // SHA-256 hash — duplicate-image substrate (compared server-side at post time)
  const hash = createHash('sha256').update(buffer).digest('hex')

  // Filename is fully server-generated: UUID + extension derived from the
  // magic-byte-verified MIME type. Never reuse the client-supplied name —
  // a JPEG polyglot named `x.html` must not be stored/served as HTML.
  const EXT_BY_TYPE: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'application/pdf': 'pdf',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  }
  const ext = EXT_BY_TYPE[file.type] ?? 'bin'
  const fileName = `${randomUUID()}.${ext}`
  const dirName = KIND_DIRS[kind]
  const dir = path.join(UPLOAD_DIR, dirName)

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }

  // Write file to disk (future: switch to Vercel Blob/S3 private storage in production)
  writeFileSync(path.join(dir, fileName), buffer)
  const url = `/uploads/${dirName}/${fileName}`

  return NextResponse.json({ url, hash, kind })
}
