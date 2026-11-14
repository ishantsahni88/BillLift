'use client'

import { useState, useEffect, useMemo } from 'react'
import { Check, X, Eye, Trash2, Search, ExternalLink, DollarSign, Clock, AlertTriangle, Phone, Mail, MessageCircle, User, FlaskConical, Lock, ArrowLeft } from 'lucide-react'
import type { Bill } from '@/lib/types'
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
      const res = await fetch('/api/bills')
      const data = await res.json()
      setBills(data.bills ?? [])
    } catch {
      setBills([])
    }
    setLoading(false)
  }

  useEffect(() => { if (isAuthed && !checkingAuth) fetchBills() }, [isAuthed, checkingAuth])

  const stats = useMemo(() => {
    const realBills = bills.filter((b) => !b.isTest)
    const testBills = bills.filter((b) => b.isTest)
    const total = realBills.length
    const pending = realBills.filter((b) => b.status === 'pending').length
    const approved = realBills.filter((b) => b.status === 'approved').length
    const paid = realBills.filter((b) => b.status === 'paid').length
    const totalAmount = realBills.reduce((s, b) => s + Number(b.amount), 0)
    const totalPaid = realBills.reduce((s, b) => s + Number(b.amountPaid || 0), 0)
    return { total, pending, approved, paid, totalAmount, totalPaid, testCount: testBills.length, allCount: bills.length }
  }, [bills])

  const filtered = useMemo(() => {
    return bills.filter((b) => {
      if (!showTest && b.isTest) return false
      if (filter !== 'all' && b.status !== filter) return false
      if (search) {
        const haystack = `${b.studentName} ${b.billId} ${b.school} ${b.description} ${b.ownerPhone} ${b.payerName} ${b.payerEmail} ${b.payerPhone}`.toLowerCase()
        if (!haystack.includes(search.toLowerCase())) return false
      }
      return true
    })
  }, [bills, filter, search, showTest])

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
    setBills((b) => b.filter((x) => x.id !== id))
  }

  async function deleteAllTest() {
    if (!confirm(`Delete ALL ${stats.testCount} test bills permanently?`)) return
    await Promise.all(bills.filter((b) => b.isTest).map((b) => fetch(`/api/bills/${b.id}`, { method: 'DELETE' })))
    fetchBills()
  }

  if (checkingAuth) {
    return <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center"><div className="text-slate-500">Checking auth...</div></div>
  }

  if (!isAuthed) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center p-4">
        <div className="w-full max-w-[360px] space-y-4">
          <a href="/" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition">
            <ArrowLeft className="w-4 h-4" /> Back to Homepage
          </a>
          <form onSubmit={handleLogin} className="bg-[#141e33] border border-white/10 rounded-[20px] p-8 w-full space-y-4">
            <div className="w-12 h-12 bg-amber-400 rounded-full flex items-center justify-center mx-auto"><Lock className="w-6 h-6 text-black" /></div>
            <h1 className="text-center font-black text-xl text-white">Admin Login</h1>
            <p className="text-center text-xs text-slate-400">Enter password to access SwipeDebt Admin</p>
            <input type="password" value={passInput} onChange={(e) => setPassInput(e.target.value)} placeholder="Password" className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-sm text-white" />
            {passError && <div className="text-xs text-rose-400 text-center">{passError}</div>}
            <button type="submit" className="w-full bg-amber-400 text-black font-black py-3 rounded-xl">Unlock Admin</button>
            <a href="/" className="block text-center text-[11px] text-slate-500 hover:text-slate-300 underline mt-2">Cancel and return to homepage</a>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <h1 className="text-2xl font-black flex items-center gap-2">
            Admin — SwipeDebt
            <span className="text-[11px] font-normal text-slate-400">({stats.allCount} total • {stats.testCount} test hidden)</span>
          </h1>
          <div className="flex gap-2 items-center flex-wrap">
            <a href="/" className="px-3 py-1.5 bg-white/10 rounded-full text-sm flex items-center gap-1 hover:bg-white/20"><ArrowLeft className="w-3 h-3" />Home</a>
            <button onClick={handleLogout} className="px-3 py-1.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full text-xs">Logout</button>
            <button onClick={() => setShowTest(!showTest)} className={`px-3 py-1.5 rounded-full text-xs border flex items-center gap-1 ${showTest ? 'bg-amber-400 text-black font-bold border-amber-400' : 'bg-white/10 border-white/10'}`}>
              <FlaskConical className="w-3 h-3" />{showTest ? `Hide Test (${stats.testCount})` : `Show Test (${stats.testCount})`}
            </button>
            {stats.testCount > 0 && (
              <button onClick={deleteAllTest} className="px-3 py-1.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full text-xs">Delete Test Data</button>
            )}
            <button onClick={fetchBills} className="px-3 py-1.5 bg-amber-400 text-black rounded-full text-sm font-bold">Refresh</button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="bg-[#141e33] rounded-xl p-3 border border-white/10"><div className="text-[11px] text-slate-400">Real Bills</div><div className="text-xl font-bold">{stats.total}</div><div className="text-[10px] text-slate-500">{formatMoney(stats.totalAmount, 'GHS')} total</div></div>
          <div className="bg-amber-500/10 rounded-xl p-3 border border-amber-500/20"><div className="text-[11px] text-amber-300 flex items-center gap-1"><Clock className="w-3 h-3" />Pending</div><div className="text-xl font-bold">{stats.pending}</div></div>
          <div className="bg-emerald-500/10 rounded-xl p-3 border border-emerald-500/20"><div className="text-[11px] text-emerald-300">Approved</div><div className="text-xl font-bold">{stats.approved}</div></div>
          <div className="bg-blue-500/10 rounded-xl p-3 border border-blue-500/20"><div className="text-[11px] text-blue-300 flex items-center gap-1"><DollarSign className="w-3 h-3" />Cleared</div><div className="text-xl font-bold">{stats.paid}</div><div className="text-[10px] text-slate-500">{formatMoney(stats.totalPaid, 'GHS')} paid</div></div>
          <div className="bg-[#141e33] rounded-xl p-3 border border-white/10"><div className="text-[11px] text-slate-400">Remaining</div><div className="text-xl font-bold">{formatMoney(stats.totalAmount - stats.totalPaid, 'GHS')}</div></div>
          <div className="bg-amber-500/5 rounded-xl p-3 border border-amber-500/20"><div className="text-[11px] text-amber-300 flex items-center gap-1"><FlaskConical className="w-3 h-3" />Test Bills</div><div className="text-xl font-bold">{stats.testCount}</div><div className="text-[10px] text-slate-500">hidden from home</div></div>
        </div>

        <div className="flex gap-2 bg-[#141e33] p-3 rounded-xl border border-white/10">
          <div className="relative flex-1"><Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, owner phone, payer phone, bill ID..." className="w-full bg-black/30 border border-white/10 rounded-full pl-9 pr-3 py-2 text-sm" /></div>
          <div className="flex gap-1.5 overflow-x-auto">
            {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map((s) => (
              <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-full text-xs border capitalize shrink-0 ${filter === s ? 'bg-amber-400 text-black font-bold' : 'bg-white/5 border-white/10'}`}>{s}</button>
            ))}
          </div>
        </div>

        <div className="bg-[#141e33] rounded-xl border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-black/30 text-[11px] text-slate-400"><tr><th className="text-left p-3">Bill + Owner + Payer</th><th className="text-left p-3">Progress</th><th className="text-left p-3">Evidence</th><th className="text-left p-3">Status</th><th className="text-right p-3">Actions</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={5} className="p-6 text-center">Loading...</td></tr> :
                filtered.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-slate-500">{showTest ? 'No bills match filter' : `No real bills — ${stats.testCount} test bills hidden. Click Show Test`}</td></tr> :
                filtered.map((b) => {
                  const total = Number(b.amount)
                  const paid = Number(b.amountPaid || 0)
                  const remaining = Math.max(0, total - paid)
                  return (
                    <tr key={b.id} className={`border-t border-white/5 hover:bg-white/[0.03] ${b.isTest ? 'bg-amber-500/5' : ''}`}>
                      <td className="p-3 min-w-[340px]">
                        <div className="font-bold flex items-center gap-1 flex-wrap"><User className="w-4 h-4 text-slate-500" />{b.studentName} {b.isTest && <span className="text-[9px] bg-amber-400 text-black px-1.5 py-0.5 rounded-full font-black">TEST</span>} <span className="text-slate-500 text-xs font-normal">({b.billId})</span></div>
                        <div className="text-[11px] text-slate-400">{b.billType} • {b.country} • {b.school} • Ref: {b.billId}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[320px]">{b.description}</div>
                        <div className="mt-2 bg-black/40 rounded-lg p-2 border border-white/5 space-y-2">
                          <div className="pb-2 border-b border-white/10">
                            <div className="text-[10px] text-amber-300 font-bold uppercase flex items-center gap-1"><Phone className="w-3 h-3" /> OWNER (Bill Creator)</div>
                            {b.ownerPhone ? (
                              <div className="mt-1"><div className="flex flex-wrap gap-2 mt-1">
                                <a href={`tel:${b.ownerPhone}`} className="text-[11px] flex items-center gap-1 text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-full hover:bg-amber-500/20"><Phone className="w-3 h-3" />{b.ownerPhone}</a>
                                <a href={`https://wa.me/${b.ownerPhone}`} target="_blank" className="text-[11px] flex items-center gap-1 text-[#25D366] bg-[#25D366]/10 border border-[#25D366]/20 px-2 py-1 rounded-full hover:bg-[#25D366]/20"><MessageCircle className="w-3 h-3" />WhatsApp Owner</a>
                              </div></div>
                            ) : <div className="text-[11px] text-slate-500 mt-1">No owner phone — old bill</div>}
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400 font-bold uppercase">LAST PAYER (Donor)</div>
                            {b.payerPhone || b.payerEmail ? (
                              <div className="mt-1 space-y-1">
                                {b.payerName && <div className="text-xs font-bold text-white">{b.payerName}</div>}
                                {b.payerPhone && (
                                  <div className="flex flex-wrap gap-2">
                                    <a href={`tel:${b.payerPhone}`} className="text-[11px] flex items-center gap-1 text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-full"><Phone className="w-3 h-3" />{b.payerPhone}</a>
                                    <a href={`https://wa.me/${b.payerPhone}`} target="_blank" className="text-[11px] flex items-center gap-1 text-[#25D366] bg-[#25D366]/10 border border-[#25D366]/20 px-2 py-1 rounded-full hover:bg-[#25D366]/20"><MessageCircle className="w-3 h-3" />WhatsApp Donor</a>
                                  </div>
                                )}
                                {b.payerEmail && <div className="text-[11px] flex items-center gap-1 text-slate-400"><Mail className="w-3 h-3" />{b.payerEmail}</div>}
                                <div className="text-[10px] text-slate-500">{b.lastPaymentAt ? new Date(b.lastPaymentAt).toLocaleString() : ''} {b.lastPaymentAmount ? `• ${formatMoney(Number(b.lastPaymentAmount), b.currency)}` : ''}</div>
                              </div>
                            ) : <div className="text-[11px] text-slate-500">No payer yet</div>}
                          </div>
                        </div>
                      </td>
                      <td className="p-3 min-w-[160px]">
                        <div className="flex justify-between text-[11px] mb-1"><span>{formatMoney(total, b.currency)}</span><span className="text-amber-300">{remaining === 0 ? 'Cleared' : `${formatMoney(remaining, b.currency)} left`}</span></div>
                        <div className="h-2 bg-black/40 rounded-full overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${progressPercent(b)}%` }} /></div>
                        <div className="flex justify-between text-[10px] text-slate-500 mt-1"><span>{formatMoney(paid, b.currency)} paid</span><span>{progressPercent(b)}%</span></div>
                      </td>
                      <td className="p-3">{b.evidenceUrl ? <button onClick={() => { setSelectedEvidence(b.evidenceUrl); setSelectedBill(b) }} className="px-2 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs border border-emerald-500/30 flex items-center gap-1"><Eye className="w-3 h-3" />View</button> : <span className="flex items-center gap-1 text-[11px] text-amber-300"><AlertTriangle className="w-3 h-3" />No evidence</span>}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] border capitalize ${b.status === 'paid' ? 'bg-blue-500/20 text-blue-300 border-blue-500/30' : b.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : b.status === 'pending' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'}`}>{b.status}</span>
                        <div className="mt-1"><button onClick={() => toggleTest(b.id, !!b.isTest)} className="text-[10px] text-slate-500 underline">{b.isTest ? 'Mark as Real' : 'Mark as Test'}</button></div>
                      </td>
                      <td className="p-3"><div className="flex gap-1 justify-end"><button onClick={() => updateStatus(b.id, 'approved')} className="w-7 h-7 bg-emerald-500 text-black rounded-full flex items-center justify-center"><Check className="w-4 h-4" /></button><button onClick={() => deleteBill(b.id)} className="w-7 h-7 bg-white/5 rounded-full flex items-center justify-center"><Trash2 className="w-4 h-4" /></button></div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selectedEvidence && selectedBill && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur flex items-center justify-center p-4 z-50" onClick={() => setSelectedEvidence(null)}>
          <div className="bg-[#141e33] rounded-xl max-w-2xl w-full p-4 border border-white/10" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-3 gap-2">
              <div>
                <div className="font-bold flex gap-2">{selectedBill.studentName} {selectedBill.isTest && <span className="text-[10px] bg-amber-400 text-black px-1.5 rounded-full">TEST</span>}</div>
                <div className="text-xs text-slate-400">Owner: {selectedBill.ownerPhone || '-'} • Donor: {selectedBill.payerPhone || 'No payer'}</div>
              </div>
              <div className="flex gap-2 shrink-0"><a href={selectedEvidence} target="_blank" className="px-3 py-1 bg-white/10 rounded-full text-xs flex items-center gap-1"><ExternalLink className="w-3 h-3" />Open</a><button onClick={() => setSelectedEvidence(null)} className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center"><X className="w-4 h-4" /></button></div>
            </div>
            <div className="bg-black/50 rounded-xl overflow-hidden max-h-[70vh] flex items-center justify-center">{selectedEvidence.endsWith('.pdf') ? <iframe src={selectedEvidence} className="w-full h-[60vh]" /> : <img src={selectedEvidence} alt="Evidence" className="max-w-full max-h-[70vh] object-contain" />}</div>
            <div className="flex gap-2 mt-3">
              <a href={`tel:${selectedBill.ownerPhone}`} className="flex-1 py-2 bg-amber-400 text-black rounded-full font-bold text-sm text-center flex items-center justify-center gap-1"><Phone className="w-4 h-4" />Call Owner</a>
              <button onClick={() => { updateStatus(selectedBill.id, 'approved'); setSelectedEvidence(null) }} className="flex-1 py-2 bg-emerald-500 text-black rounded-full font-bold text-sm">Approve</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}