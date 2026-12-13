'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  Check,
  X,
  Eye,
  Trash2,
  Search,
  ExternalLink,
  DollarSign,
  Clock,
  AlertTriangle,
  Phone,
  Mail,
  MessageCircle,
  User,
  FlaskConical,
  Lock,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  FileText,
  Brain,
} from 'lucide-react'
import type { Bill, BillOcrResult } from '@/lib/types'
import { formatMoney, progressPercent } from '@/lib/utils'

export default function AdminPage() {
  const [isAuthed, setIsAuthed] = useState(false)
  const [passInput, setPassInput] = useState('')
  const [passError, setPassError] = useState('')
  const [checkingAuth, setCheckingAuth] = useState(true)

  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'paid' | 'rejected'>('all')
  const [search, setSearch] = useState('')
  const [selectedEvidence, setSelectedEvidence] = useState<string | null>(null)
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null)
  const [showTest, setShowTest] = useState(false)
  const [ocrReviewMode, setOcrReviewMode] = useState(false)
  const [ocrReviewBill, setOcrReviewBill] = useState<Bill | null>(null)

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/admin/auth')
        const data = await res.json()
        setIsAuthed(data.authenticated === true)
      } catch {
        setIsAuthed(false)
      }
      setCheckingAuth(false)
    }
    checkAuth()
  }, [])

  async function handleLogin(e?: any) {
    if (e) e.preventDefault()
    setPassError('')
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passInput }),
      })
      if (res.ok) {
        setIsAuthed(true)
        setPassInput('')
      } else {
        const data = await res.json()
        setPassError(data.error || 'Wrong password')
      }
    } catch {
      setPassError('Network error')
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' })
    } catch {}
    setIsAuthed(false)
  }

  async function fetchBills() {
    setLoading(true)
    try {
      // D1: admin needs pending/rejected too (route gates this to authed admin)
      const res = await fetch('/api/bills?include_pending=1')
      const data = await res.json()
      setBills(data.bills ?? [])
    } catch {
      setBills([])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (isAuthed && !checkingAuth) fetchBills()
  }, [isAuthed, checkingAuth])

  const stats = useMemo(() => {
    const realBills = bills.filter(b => !b.isTest)
    const testBills = bills.filter(b => b.isTest)
    const total = realBills.length
    const pending = realBills.filter(b => b.status === 'pending').length
    const approved = realBills.filter(b => b.status === 'approved').length
    const paid = realBills.filter(b => b.status === 'paid').length
    const totalAmount = realBills.reduce((s, b) => s + Number(b.amount), 0)
    const totalPaid = realBills.reduce((s, b) => s + Number(b.amountPaid || 0), 0)
    return {
      total,
      pending,
      approved,
      paid,
      totalAmount,
      totalPaid,
      testCount: testBills.length,
      allCount: bills.length,
    }
  }, [bills])

  const filtered = useMemo(() => {
    return bills.filter(b => {
      if (!showTest && b.isTest) return false
      if (filter !== 'all' && b.status !== filter) return false
      if (search) {
        const haystack =
          `${b.studentName} ${b.billId} ${b.school} ${b.description} ${b.ownerPhone} ${b.payerName} ${b.payerEmail} ${b.payerPhone}`.toLowerCase()
        if (!haystack.includes(search.toLowerCase())) return false
      }
      return true
    })
  }, [bills, filter, search, showTest])

  const ocrBills = useMemo(() => bills.filter(b => b.evidenceOcr), [bills])

  async function updateStatus(id: string, status: string) {
    if (!confirm(`Mark as ${status}?`)) return
    await fetch(`/api/bills/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    fetchBills()
  }

  async function toggleTest(id: string, is_test: boolean) {
    await fetch(`/api/bills/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTest: !is_test }),
    })
    fetchBills()
  }

  async function deleteBill(id: string) {
    if (!confirm('Delete permanently?')) return
    await fetch(`/api/bills/${id}`, { method: 'DELETE' })
    setBills(b => b.filter(x => x.id !== id))
  }

  async function deleteAllTest() {
    if (!confirm(`Delete ALL ${stats.testCount} test bills permanently?`)) return
    await Promise.all(
      bills.filter(b => b.isTest).map(b => fetch(`/api/bills/${b.id}`, { method: 'DELETE' }))
    )
    fetchBills()
  }

  async function acceptOcr(billId: string, ocr: BillOcrResult) {
    const patch: Record<string, unknown> = { status: 'approved' }
    if (!bills.find(b => b.id === billId)?.studentName) patch.studentName = ocr.extracted?.studentName ?? ''
    if (!bills.find(b => b.id === billId)?.amount) patch.amount = ocr.extracted?.amount ?? 0
    await fetch(`/api/bills/${billId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    fetchBills()
  }

  async function rejectOcr(billId: string) {
    await fetch(`/api/bills/${billId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'pending', evidenceOcr: null }),
    })
    fetchBills()
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-slate-500">Checking auth...</div>
      </div>
    )
  }

  if (!isAuthed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-[360px] space-y-4">
          <a
            href="/"
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-300 underline transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Homepage
          </a>
          <form
            onSubmit={handleLogin}
            className="bg-surface border border-subtle rounded-[20px] p-8 w-full space-y-4"
          >
            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-black" />
            </div>
            <h1 className="text-center font-black text-xl text-slate-900">Admin Login</h1>
            <p className="text-center text-xs text-slate-400">
              Enter password to access BillionaireSwipe Admin
            </p>
            <input
              type="password"
              value={passInput}
              onChange={e => setPassInput(e.target.value)}
              placeholder="Password"
              className="w-full bg-surface border border-subtle rounded-xl px-4 py-3 text-sm text-slate-900"
            />
            {passError && <div className="text-xs text-error text-center">{passError}</div>}
            <button
              type="submit"
              className="w-full bg-primary text-white font-black py-3 rounded-xl"
            >
              Unlock Admin
            </button>
            <a
              href="/"
              className="block text-center text-[11px] text-slate-500 hover:text-slate-300 underline mt-2"
            >
              Cancel and return to homepage
            </a>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-slate-900 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <h1 className="text-2xl font-black flex items-center gap-2">
            Admin — BillionaireSwipe
            <span className="text-[11px] font-normal text-slate-500">
              ({stats.allCount} total • {stats.testCount} test hidden)
            </span>
          </h1>
          <div className="flex gap-2 items-center flex-wrap">
            <a
              href="/"
              className="px-3 py-1.5 bg-subtle rounded-full text-sm flex items-center gap-1 hover:bg-subtle/80"
            >
              <ArrowLeft className="w-3 h-3" />
              Home
            </a>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 bg-error/10 text-error border border-error/20 rounded-full text-xs"
            >
              Logout
            </button>
            <button
              onClick={() => setShowTest(!showTest)}
              className={`px-3 py-1.5 rounded-full text-xs border flex items-center gap-1 ${showTest ? 'bg-primary text-white font-bold border-primary' : 'bg-subtle border-subtle'}`}
            >
              <FlaskConical className="w-3 h-3" />
              {showTest ? `Hide Test (${stats.testCount})` : `Show Test (${stats.testCount})`}
            </button>
            {stats.testCount > 0 && (
              <button
                onClick={deleteAllTest}
                className="px-3 py-1.5 bg-error/10 text-error border border-error/20 rounded-full text-xs"
              >
                Delete Test Data
              </button>
            )}
            <button
              onClick={fetchBills}
              className="px-3 py-1.5 bg-primary text-white rounded-full text-sm font-bold"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="bg-surface rounded-xl p-3 border border-subtle">
            <div className="text-[11px] text-slate-500">Real Bills</div>
            <div className="text-xl font-bold text-slate-900">{stats.total}</div>
            <div className="text-[10px] text-slate-400">
              {formatMoney(stats.totalAmount, 'CAD')} total
            </div>
          </div>
          <div className="bg-warning/10 rounded-xl p-3 border border-warning/20">
            <div className="text-[11px] text-warning flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Pending
            </div>
            <div className="text-xl font-bold">{stats.pending}</div>
          </div>
          <div className="bg-pay/10 rounded-xl p-3 border border-pay/20">
            <div className="text-[11px] text-pay">Approved</div>
            <div className="text-xl font-bold text-slate-900">{stats.approved}</div>
          </div>
          <div className="bg-primary/10 rounded-xl p-3 border border-primary/20">
            <div className="text-[11px] text-primary flex items-center gap-1">
              <DollarSign className="w-3 h-3" />
              Cleared
            </div>
            <div className="text-xl font-bold text-slate-900">{stats.paid}</div>
            <div className="text-[10px] text-slate-400">
              {formatMoney(stats.totalPaid, 'CAD')} paid
            </div>
          </div>
          <div className="bg-surface rounded-xl p-3 border border-subtle">
            <div className="text-[11px] text-slate-500">Remaining</div>
            <div className="text-xl font-bold text-slate-900">
              {formatMoney(stats.totalAmount - stats.totalPaid, 'CAD')}
            </div>
          </div>
          <div className="bg-warning/5 rounded-xl p-3 border border-warning/20">
            <div className="text-[11px] text-warning flex items-center gap-1">
              <FlaskConical className="w-3 h-3" />
              Test Bills
            </div>
            <div className="text-xl font-bold">{stats.testCount}</div>
            <div className="text-[10px] text-slate-500">hidden from home</div>
          </div>
        </div>

        <div className="flex gap-2 bg-surface/30 rounded-xl border border-subtle p-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name, owner phone, payer phone, bill ID..."
              className="w-full bg-surface border border-subtle rounded-full pl-9 pr-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map(s => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs border capitalize shrink-0 ${filter === s ? 'bg-primary text-white font-bold' : 'bg-secondary/50 border-subtle'}`}
              >
                {s}
              </button>
            ))}
            {bills.length > 0 && (
              <button
                key="ocr-review"
                onClick={() => setOcrReviewMode(!ocrReviewMode)}
                className={`px-3 py-1.5 rounded-full text-xs border capitalize shrink-0 ${ocrReviewMode ? 'bg-primary text-white font-bold' : 'bg-secondary/50 border-subtle'}`}
              >
                <Brain className="w-3 h-3" /> OCR Review
              </button>
            )}
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/30 text-[11px] text-slate-500">
                <tr>
                  <th className="text-left p-3">Bill + Owner + Payer</th>
                  <th className="text-left p-3">Progress</th>
                  <th className="text-left p-3">Evidence</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center">
                      Loading...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      {showTest
                        ? 'No bills match filter'
                        : `No real bills — ${stats.testCount} test bills hidden. Click Show Test`}
                    </td>
                  </tr>
                ) : (
                  filtered.map(b => {
                    const total = Number(b.amount)
                    const paid = Number(b.amountPaid || 0)
                    const remaining = Math.max(0, total - paid)
                    return (
                      <tr
                        key={b.id}
                        className={`border-t border-subtle hover:bg-secondary/50 ${b.isTest ? 'bg-warning/5' : ''}`}
                      >
                        <td className="p-3 min-w-[340px]">
                          <div className="font-bold flex items-center gap-1 flex-wrap">
                            <User className="w-4 h-4 text-slate-500" />
                            {b.studentName}{' '}
                            {b.isTest && (
                              <span className="text-[9px] bg-primary text-white px-1.5 py-0.5 rounded-full font-black">
                                TEST
                              </span>
                            )}{' '}
                            <span className="text-slate-500 text-xs font-normal">({b.billId})</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {b.billType} • {b.country} • {b.school} • Ref: {b.billId}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[320px]">
                            {b.description}
                          </div>
                          <div className="mt-2 bg-secondary/30 rounded-lg p-2 border border-subtle space-y-2">
                            <div className="pb-2 border-b border-subtle">
                              <div className="text-[10px] text-warning font-bold uppercase flex items-center gap-1">
                                <Phone className="w-3 h-3" /> OWNER (Bill Creator)
                              </div>
                              {b.ownerPhone ? (
                                <div className="mt-1">
                                  <div className="flex flex-wrap gap-2 mt-1">
                                    <a
                                      href={`tel:${b.ownerPhone}`}
                                      className="text-[11px] flex items-center gap-1 text-warning bg-warning/10 border border-warning/20 px-2 py-1 rounded-full hover:bg-warning/20"
                                    >
                                      <Phone className="w-3 h-3" />
                                      {b.ownerPhone}
                                    </a>
                                    <a
                                      href={`https://wa.me/${b.ownerPhone}`}
                                      target="_blank"
                                      className="text-[11px] flex items-center gap-1 text-[#25D366] bg-[#25D366]/10 border border-[#25D366]/20 px-2 py-1 rounded-full hover:bg-[#25D366]/20"
                                    >
                                      <MessageCircle className="w-3 h-3" />
                                      WhatsApp Owner
                                    </a>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-500 mt-1">
                                  No owner phone — old bill
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400 font-bold uppercase">
                                LAST PAYER (Donor)
                              </div>
                              {b.payerPhone || b.payerEmail ? (
                                <div className="mt-1 space-y-1">
                                  {b.payerName && (
                                    <div className="text-xs font-bold text-slate-900">
                                      {b.payerName}
                                    </div>
                                  )}
                                  {b.payerPhone && (
                                    <div className="flex flex-wrap gap-2">
                                      <a
                                        href={`tel:${b.payerPhone}`}
                                        className="text-[11px] flex items-center gap-1 text-pay bg-pay/10 border border-pay/20 px-2 py-1 rounded-full"
                                      >
                                        <Phone className="w-3 h-3" />
                                        {b.payerPhone}
                                      </a>
                                      <a
                                        href={`https://wa.me/${b.payerPhone}`}
                                        target="_blank"
                                        className="text-[11px] flex items-center gap-1 text-[#25D366] bg-[#25D366]/10 border border-[#25D366]/20 px-2 py-1 rounded-full hover:bg-[#25D366]/20"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        WhatsApp Donor
                                      </a>
                                    </div>
                                  )}
                                  {b.payerEmail && (
                                    <div className="text-[11px] flex items-center gap-1 text-slate-400">
                                      <Mail className="w-3 h-3" />
                                      {b.payerEmail}
                                    </div>
                                  )}
                                  <div className="text-[10px] text-slate-500">
                                    {b.lastPaymentAt
                                      ? new Date(b.lastPaymentAt).toLocaleString()
                                      : ''}{' '}
                                    {b.lastPaymentAmount
                                      ? `• ${formatMoney(Number(b.lastPaymentAmount), b.currency)}`
                                      : ''}
                                  </div>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-500">No payer yet</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 min-w-[160px]">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span>{formatMoney(total, b.currency)}</span>
                            <span className="text-warning">
                              {remaining === 0
                                ? 'Cleared'
                                : `${formatMoney(remaining, b.currency)} left`}
                            </span>
                          </div>
                          <div className="h-2 bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-pay"
                              style={{ width: `${progressPercent(b)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                            <span>{formatMoney(paid, b.currency)} paid</span>
                            <span>{progressPercent(b)}%</span>
                          </div>
                        </td>
                        <td className="p-3">
                          {b.evidenceUrl ? (
                            <button
                              onClick={() => {
                                setSelectedEvidence(b.evidenceUrl)
                                setSelectedBill(b)
                              }}
                              className="px-2 py-1 bg-pay/10 text-pay rounded-full text-xs border border-pay/20 flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              View
                            </button>
                          ) : (
                            <span className="flex items-center gap-1 text-[11px] text-warning">
                              <AlertTriangle className="w-3 h-3" />
                              No evidence
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-1 rounded-full text-[10px] border capitalize ${b.status === 'paid' ? 'bg-primary/20 text-primary border-primary/30' : b.status === 'approved' ? 'bg-pay/20 text-pay border-pay/30' : b.status === 'pending' ? 'bg-warning/20 text-warning border-warning/30' : 'bg-error/20 text-error border-error/30'}`}
                          >
                            {b.status}
                          </span>
                          <div className="mt-1">
                            <button
                              onClick={() => toggleTest(b.id, !!b.isTest)}
                              className="text-[10px] text-slate-500 underline"
                            >
                              {b.isTest ? 'Mark as Real' : 'Mark as Test'}
                            </button>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => updateStatus(b.id, 'approved')}
                              className="w-7 h-7 bg-pay text-white rounded-full flex items-center justify-center"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteBill(b.id)}
                              className="w-7 h-7 bg-secondary/20 rounded-full flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {ocrReviewMode && (
        <div
          className="bg-surface rounded-xl border border-subtle overflow-hidden mt-6 max-h-[80vh] flex flex-col"
        >
          <div className="p-3 border-b border-subtle flex items-center justify-between">
            <div className="font-bold flex items-center gap-2">
              <Brain className="w-4 h-4 text-primary" />
              OCR Review Queue
            </div>
            <div className="text-xs text-slate-500">
              {ocrBills.length} {ocrBills.length === 1 ? 'bill' : 'bills'} with OCR data
            </div>
          </div>
          <div className="divide-y divide-subtle flex-1 overflow-y-auto">
            {ocrBills.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-sm">
                No bills with OCR data yet.
              </div>
            ) : (
              ocrBills.map(b => (
                <div
                  key={b.id}
                  className="p-3 border-b border-subtle last:border-0 group hover:bg-surface/50 transition"
                >
                  <div className="font-bold text-sm truncate max-w-xs">
                    {b.studentName}{' '}
                    {b.isTest && (
                      <span className="text-[9px] bg-primary text-white px-1.5 py-0.5 rounded-full font-black">
                        TEST
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mb-1">
                    {b.billId}
                  </div>
                  <div className="flex items-center gap-1 text-warning mb-1">
                    <DollarSign className="w-2 h-2" />
                    {formatMoney(Number(b.amount || 0), b.currency)}
                  </div>
                  <div className="text-[10px] text-slate-400 mb-1">
                    Confidence: {Math.round((b.evidenceOcr?.confidence || 0) * 10) / 10}%
                  </div>
                  <div className="text-[10px] text-slate-500 truncated max-w-xs overflow-hidden line-clamp-2">
                    {b.evidenceOcr?.extracted?.studentName ||
                    b.evidenceOcr?.text?.substring(0, 80) ||
                    'No text extracted'}
                  </div>
                  {b.evidenceUrl && (
                    <div className="mb-1">
                      <a
                        href={b.evidenceUrl}
                        target="_blank"
                        className="text-[10px] text-warning underline"
                      >
                        View Evidence
                      </a>
                    </div>
                  )}
                  <div className="flex gap-1 mt-2">
                    <button
                      onClick={() => acceptOcr(b.id, b.evidenceOcr!)}
                      className="flex-1 py-1.5 bg-primary text-white rounded-full text-xs font-bold"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => rejectOcr(b.id)}
                      className="flex-1 py-1.5 bg-error/10 text-error rounded-full text-xs border border-error/20"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {selectedEvidence && selectedBill && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedEvidence(null)}
        >
          <div
            className="bg-surface rounded-xl max-w-2xl w-full p-4 border border-subtle"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-3 gap-2">
              <div>
                <div className="font-bold flex gap-2">
                  {selectedBill.studentName}{' '}
                  {selectedBill.isTest && (
                    <span className="text-[10px] bg-primary text-white px-1.5 rounded-full">
                      TEST
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  Owner: {selectedBill.ownerPhone || '-'} • Donor:{' '}
                  {selectedBill.payerPhone || 'No payer'}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <a
                  href={selectedEvidence}
                  target="_blank"
                  className="px-3 py-1 bg-subtle rounded-full text-xs flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open
                </a>
                <button
                  onClick={() => setSelectedEvidence(null)}
                  className="w-8 h-8 bg-subtle rounded-full flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-secondary rounded-xl overflow-hidden max-h-[70vh] flex items-center justify-center">
              {selectedEvidence.endsWith('.pdf') ? (
                <iframe src={selectedEvidence} className="w-full h-[60vh]" />
              ) : (
                <img
                  src={selectedEvidence}
                  alt="Evidence"
                  className="max-w-full max-h-[70vh] object-contain"
                />
              )}
            </div>
            <div className="flex gap-2 mt-3">
              <a
                href={`tel:${selectedBill.ownerPhone}`}
                className="flex-1 py-2 bg-primary text-white rounded-full font-bold text-sm text-center flex items-center justify-center gap-1"
              >
                <Phone className="w-4 h-4" />
                Call Owner
              </a>
              <button
                onClick={() => {
                  updateStatus(selectedBill.id, 'approved')
                  setSelectedEvidence(null)
                }}
                className="flex-1 py-2 bg-pay text-white rounded-full font-bold text-sm"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
