import { NextResponse } from 'next/server'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import path from 'path'

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads')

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
  const safeName = file.name.replace(/[^\w.-]+/g, '_')
  const fileName = `${Date.now()}_${safeName}`
  const dir = path.join(UPLOAD_DIR, 'evidence')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(path.join(dir, fileName), buffer)
  const url = `/uploads/evidence/${fileName}`
  return NextResponse.json({ url })
}