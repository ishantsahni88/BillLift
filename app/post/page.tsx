'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Upload, X, AlertTriangle, CheckCircle, FileImage, Phone } from 'lucide-react'
import { normalizeCanadaPhone } from '@/lib/utils'
import { SUBDIVISIONS } from '@/lib/regions'

const BILL_TYPES = [
  'School fees',
  'Rent',
  'Electricity / Power',
  'Water Bill',
  'Medical Bill',
  'General Bill',
  'Emergency',
  'Miscellaneous',
  'Phone bill',
]

function extractOcrData(text: string, confidence: number): { studentName?: string; amount?: number; billType?: string; date?: string } {
  const result: { studentName?: string; amount?: number; billType?: string; date?: string } = {}
  // Look for dollar amount patterns
  const amountMatch = text.match(/\$CAD\s*([0-9,.]+)/i) || text.match(/CAD\s*([0-9,.]+)/i)
  if (amountMatch) result.amount = parseFloat(amountMatch[1].replace(/,/g, ''))
  // Look for bill type keywords
  if (/tuition|school|student/i.test(text)) result.billType = 'School fees'
  else if (/rent|landlord|lease/i.test(text)) result.billType = 'Rent'
  else if (/electric|hydro|power|bc hydro/i.test(text)) result.billType = 'Electricity / Power'
  else if (/water|utility/i.test(text)) result.billType = 'Water Bill'
  else if (/medical|hospital|doctor/i.test(text)) result.billType = 'Medical Bill'
  else if (/phone|mobile|wireless|rogers|bell/i.test(text)) result.billType = 'Phone bill'
  // Look for name patterns (first line or "name:" prefix)
  const nameMatch = text.match(/name[:\s]+([A-Z][a-z]+\s+[A-Z][a-z]+)/i) || text.split('\n')[0]
  const nameStr = Array.isArray(nameMatch) ? nameMatch[0] : nameMatch
  if (nameStr && nameStr.length > 3 && nameStr.length < 50) result.studentName = nameStr.trim()
  return result
}

export default function PostBillPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [evidenceUrl, setEvidenceUrl] = useState<string>('')
  const [evidenceHash, setEvidenceHash] = useState<string>('')
  const [preview, setPreview] = useState<string>('')
  const [error, setError] = useState('')
  const [ocrText, setOcrText] = useState('')
  const [ocrConfidence, setOcrConfidence] = useState(0)
  const [form, setForm] = useState({
    country: 'Canada - CAD (CA)',
    bill_type: 'School fees',
    student_name: '',
    bill_id: '',
    amount: '',
    school: '',
    description: '',
    owner_phone: '',
    owner_email: '',
    province: '',
    city: '',
    due_date: '',
    household_size: '',
    fundraiser_url: '',
  })

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    if (file.size > 5 * 1024 * 1024) {
      setError('File too large - max 5MB')
      return
    }
    if (!['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'].includes(file.type)) {
      setError('Only JPG, PNG, PDF')
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setEvidenceUrl(data.url)
      setEvidenceHash(data.hash ?? '')
      setPreview(file.type === 'application/pdf' ? 'pdf' : URL.createObjectURL(file))
      // Run OCR after successful upload
      runOcr(file)
    } catch (err: any) {
      setError('Upload failed: ' + err.message)
      setPreview('')
    }
    setUploading(false)
  }

  async function runOcr(file: File) {
    setOcrText('')
    setOcrConfidence(0)
    try {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('eng')
      const result = await worker.recognize(file)
      await worker.terminate()
      const text = result.data.text || ''
      setOcrText(text)
      setOcrConfidence(result.data.confidence || 0)
      // Extract and prefill form fields
      const extracted = extractOcrData(text, result.data.confidence || 0)
      setForm(prev => ({
        ...prev,
        student_name: prev.student_name || extracted.studentName || '',
        amount: prev.amount || (extracted.amount ? extracted.amount.toString() : ''),
        bill_type: prev.bill_type || extracted.billType || 'School fees',
      }))
    } catch (err: any) {
      console.error('OCR failed:', err)
      setError('OCR failed - you can still upload and fill manually')
    }
  }

  function removeEvidence() {
    setEvidenceUrl('')
    setEvidenceHash('')
    setPreview('')
    setOcrText('')
    setOcrConfidence(0)
  }

  async function handleSubmit() {
    setError('')
    const cleanPhone = normalizeCanadaPhone(form.owner_phone)
    if (!form.student_name.trim() || form.student_name.length < 2) {
      setError('Enter full name')
      return
    }
    if (!form.bill_id.trim()) {
      setError('Enter Bill ID / Reference')
      return
    }
    const amountNum = Number(form.amount)
    if (!amountNum || amountNum < 1) {
      setError('Enter valid CAD amount - e.g. 100 not 10000')
      return
    }
    if (amountNum > 1000) {
      setError('Amount too high - max $1,000 CAD per bill')
      return
    }
    if (!form.school.trim()) {
      setError('Enter Biller / Landlord / School')
      return
    }
    if (!form.description.trim() || form.description.length < 10) {
      setError('Explain story - min 10 chars')
      return
    }
    if (!cleanPhone) {
      setError('Enter your phone number')
      return
    }
    if (cleanPhone.length !== 11 || !cleanPhone.startsWith('1')) {
      setError('Enter valid Canada phone')
      return
    }
    if (!evidenceUrl) {
      setError('Evidence REQUIRED - Upload a file')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billId: form.bill_id.trim(),
          studentName: form.student_name.trim(),
          billType: form.bill_type,
          amount: amountNum,
          school: form.school.trim(),
          description: form.description.trim(),
          ownerPhone: cleanPhone,
          ownerEmail: form.owner_email.trim() || null,
          evidenceUrl,
          evidenceHash: evidenceHash || null,
          evidenceOcr: ocrText ? { text: ocrText, confidence: ocrConfidence, extracted: extractOcrData(ocrText, ocrConfidence) } : null,
          province: form.province || null,
          city: form.city.trim() || null,
          dueDate: form.due_date || null,
          householdSize: form.household_size ? Number(form.household_size) : null,
          fundraiserUrl: form.fundraiser_url.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to post bill')
      router.push('/')
    } catch (err: any) {
      setError(err.message)
    }
    setLoading(false)
  }

  const cleanPreviewPhone = normalizeCanadaPhone(form.owner_phone)
  const isFormValid =
    form.student_name &&
    form.bill_id &&
    Number(form.amount) >= 1 &&
    Number(form.amount) <= 1000 &&
    form.school &&
    form.description.length >= 10 &&
    cleanPreviewPhone.length >= 11 &&
    evidenceUrl &&
    !uploading

  return (
    <div className="min-h-screen bg-background text-slate-900 p-4">
      <div className="max-w-[520px] mx-auto">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-sm text-slate-500"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h1 className="font-bold">Post Your Bill</h1>
          <button
            onClick={() => router.push('/')}
            className="w-8 h-8 rounded-full bg-subtle flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="bg-surface rounded-[20px] border border-subtle p-5 space-y-4">
          <p className="text-[11px] text-slate-500 bg-warning/10 border border-warning/20 rounded-lg p-2">
            Evidence + phone required. Admin verifies before showing on home.
          </p>
          <div>
            <label className="text-[11px] text-slate-400">Country / Currency</label>
            <select
              value={form.country}
              onChange={e => setForm({ ...form, country: e.target.value })}
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            >
              <option>Canada - CAD (CA)</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Bill Type</label>
            <select
              value={form.bill_type}
              onChange={e => setForm({ ...form, bill_type: e.target.value })}
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            >
              {BILL_TYPES.map(t => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Your Name *</label>
            <input
              value={form.student_name}
              onChange={e => setForm({ ...form, student_name: e.target.value })}
              placeholder="Full name"
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Bill / Reference ID *</label>
            <input
              value={form.bill_id}
              onChange={e => setForm({ ...form, bill_id: e.target.value })}
              placeholder="Electric meter no, rent ID, student ID"
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Amount in CAD *</label>
            <input
              type="number"
              value={form.amount}
              onChange={e => setForm({ ...form, amount: e.target.value })}
              placeholder="$CAD e.g. 100"
              min={1}
              max={1000}
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
            <p className="text-[10px] text-slate-500 mt-1">Max $1,000 per bill (CAD)</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-slate-400">Province / Territory</label>
              <select
                value={form.province}
                onChange={e => setForm({ ...form, province: e.target.value })}
                className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
              >
                <option value="">Select region</option>
                {SUBDIVISIONS.map(s => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">City</label>
              <input
                value={form.city}
                onChange={e => setForm({ ...form, city: e.target.value })}
                placeholder="City (optional)"
                className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Due date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={e => setForm({ ...form, due_date: e.target.value })}
                className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Household size</label>
              <input
                type="number"
                min={1}
                value={form.household_size}
                onChange={e => setForm({ ...form, household_size: e.target.value })}
                placeholder="e.g. 4 (optional)"
                className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Fundraiser link (optional)</label>
            <input
              type="url"
              value={form.fundraiser_url}
              onChange={e => setForm({ ...form, fundraiser_url: e.target.value })}
              placeholder="https://… (GoFundMe, etc.)"
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Biller / Landlord / School *</label>
            <input
              value={form.school}
              onChange={e => setForm({ ...form, school: e.target.value })}
              placeholder="Hydro, Landlord, UBC..."
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 flex items-center gap-1">
              <Phone className="w-3 h-3" />
              Your Phone (Owner) * - donors/admin can contact you
            </label>
            <input
              value={form.owner_phone}
              onChange={e => setForm({ ...form, owner_phone: e.target.value })}
              placeholder="4165551234 or 14165551234"
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              {cleanPreviewPhone
                ? `Saved as ${cleanPreviewPhone} ✓ ${cleanPreviewPhone.length >= 11 ? 'Valid' : 'Invalid'}`
                : 'Enter Canada number - will be verified by admin, hidden from public until approved'}
            </p>
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Your Email (for notifications)</label>
            <input
              value={form.owner_email}
              onChange={e => setForm({ ...form, owner_email: e.target.value })}
              placeholder="you@email.com (optional)"
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">Your Story *</label>
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="Explain situation..."
              rows={3}
              className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
            />
            <div className="text-[10px] text-slate-500 mt-1">{form.description.length}/10 min</div>
          </div>
          <div className="space-y-2">
            <label className="text-[11px] text-slate-400">
              Evidence * <span className="text-error">REQUIRED</span>
            </label>
            {!evidenceUrl ? (
              <label className="w-full bg-surface border border-dashed border-warning/50 rounded-xl px-3 py-6 flex flex-col items-center gap-2 cursor-pointer hover:bg-warning/5">
                <Upload className="w-6 h-6 text-warning" />
                <span className="text-sm font-bold text-slate-900">
                  {uploading ? 'Uploading...' : 'Upload evidence'}
                </span>
                <span className="text-[10px] text-slate-500">JPG, PNG, PDF - max 5MB</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFile}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            ) : (
              <div className="bg-pay/10 border border-pay/20 rounded-xl p-3 flex items-center gap-3">
                <div className="w-12 h-12 bg-subtle rounded-lg flex items-center justify-center overflow-hidden">
                  {preview === 'pdf' ? (
                    <FileImage className="w-6 h-6" />
                  ) : (
                    <img src={preview} alt="evidence" className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold flex items-center gap-1 text-pay">
                    <CheckCircle className="w-4 h-4" />
                    Evidence uploaded
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">evidence</div>
                  <a
                    href={evidenceUrl}
                    target="_blank"
                    className="text-[10px] text-warning underline"
                  >
                    View
                  </a>
                </div>
                <button
                  onClick={removeEvidence}
                  className="w-7 h-7 bg-subtle rounded-full flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
          {ocrText && (
            <div className="bg-primary/10 border border-primary/20 rounded-xl p-3">
              <div className="text-xs font-bold text-primary flex items-center gap-1 mb-2">
                OCR Analysis
                <span className="text-[10px] text-slate-500">({ocrConfidence.toFixed(0)}% confidence)</span>
              </div>
              <div className="text-[10px] text-slate-700 bg-surface rounded p-2 max-h-[120px] overflow-y-auto">
                {ocrText.slice(0, 300)}
                {ocrText.length > 300 ? '...' : ''}
              </div>
              {ocrConfidence < 50 && (
                <p className="text-[10px] text-warning mt-1">Low confidence - please verify manually</p>
              )}
            </div>
          )}
          {error && (
            <div className="bg-error/10 border border-error/20 text-error text-xs rounded-xl p-3">
              {error}
            </div>
          )}
          <button
            onClick={handleSubmit}
            disabled={!isFormValid || loading}
            className="w-full bg-primary text-white font-black py-4 rounded-xl disabled:opacity-30"
          >
            {loading
              ? 'Posting...'
              : uploading
                ? 'Uploading...'
                : `Post Bill ${cleanPreviewPhone ? `• ${cleanPreviewPhone}` : ''} ${evidenceUrl ? '✓' : '(Need Evidence)'}`}
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => router.push('/')}
              className="flex-1 bg-subtle py-3 rounded-xl text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              onClick={() => router.back()}
              className="flex-1 bg-subtle/50 py-3 rounded-xl text-sm text-slate-500"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}