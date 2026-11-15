'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Heart, MapPin, Phone, CheckCircle, DollarSign, ArrowLeft, Trash2 } from 'lucide-react'
import type { Bill } from '@/lib/types'
import { formatMoney, progressPercent, maskPhone } from '@/lib/utils'
import { readContributions, getContributedBillIds, clearContributions } from '@/lib/storage'

export default function MatchesPage() {
  const [bills, setBills] = useState<Bill[]>([])
  const [contributions, setContributions] = useState<ReturnType<typeof readContributions>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const ids = getContributedBillIds()
        const res = await fetch('/api/bills')
        const data = await res.json()
        const all = (data.bills ?? []) as Bill[]
        setBills(all.filter((b) => ids.includes(b.id)))
        setContributions(readContributions())
      } catch {
        setBills([])
      }
      setLoading(false)
    }
    load()
  }, [])

  const totalContributed = contributions.reduce((s, c) => s + c.amount, 0)

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft className="w-4 h-4" />Back to bills</Link>
          <h1 className="text-2xl font-black">Your Contributions</h1>
        </div>

        {contributions.length > 0 && (
          <div className="mb-6 bg-[#141e33] rounded-xl border border-white/10 p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-400">Total contributed</div>
              <div className="text-xl font-bold text-emerald-300">$CAD {totalContributed.toLocaleString()}</div>
            </div>
            <button
              onClick={() => { if (confirm('Clear your contribution history?')) { clearContributions(); setContributions([]); setBills([]) } }}
              className="px-3 py-2 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full text-xs flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Clear History
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 text-slate-500">Loading...</div>
        ) : bills.length === 0 ? (
          <div className="text-center py-20">
            <Heart className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h2 className="text-xl font-bold">No contributions yet</h2>
            <p className="text-sm text-slate-500 mt-2">Start swiping to help clear verified bills.</p>
            <Link href="/" className="inline-block mt-4 px-6 py-3 bg-amber-400 text-black font-bold rounded-full">Start Swiping</Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bills.map((bill) => {
              const total = Number(bill.amount)
              const paid = Number(bill.amountPaid || 0)
              const left = Math.max(0, total - paid)
              const pct = progressPercent(bill)
              const myContributions = contributions.filter((c) => c.billId === bill.id)
              const myTotal = myContributions.reduce((s, c) => s + c.amount, 0)
              return (
                <div key={bill.id} className="bg-[#141e33] rounded-[20px] border border-white/10 overflow-hidden flex flex-col">
                  <div className="p-4 flex-1 space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] bg-amber-400/10 text-amber-300 border border-amber-400/20 px-2 py-1 rounded-full">{bill.billType}</span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3" />{bill.country}</span>
                    </div>
                    <div>
                      <div className="font-bold text-[15px]">{bill.studentName}</div>
                      <div className="text-[11px] text-slate-400">{bill.school} • {bill.billId}</div>
                    </div>
                    <div className="text-[13px] text-slate-300 line-clamp-3">{bill.description}</div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs"><span className="text-slate-400">Total: {formatMoney(bill.amount, bill.currency)}</span><span className="text-amber-300 font-bold">{left === 0 ? 'Cleared!' : `${bill.currency} ${left.toLocaleString()} left`}</span></div>
                      <div className="h-2 bg-black/40 rounded-full overflow-hidden"><div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} /></div>
                      <div className="flex justify-between text-[10px] text-slate-500"><span>{bill.currency} {paid.toLocaleString()} paid</span><span>{pct}%</span></div>
                    </div>
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-2 flex justify-between items-center">
                      <span className="text-[11px] text-emerald-300">You contributed</span>
                      <span className="text-[11px] font-bold text-emerald-300">{formatMoney(myTotal, bill.currency)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] bg-black/30 rounded-full px-3 py-2 border border-white/5">
                      <Phone className="w-3 h-3 text-slate-500" />
                      <span className="text-slate-300">Owner: {maskPhone(bill.ownerPhone)}</span>
                      <span className="ml-auto text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1"><CheckCircle className="w-3 h-3" />Verified</span>
                    </div>
                  </div>
                  <div className="p-3 bg-black/20 border-t border-white/5 flex gap-2">
                    <Link href={`/pay/${bill.id}`} className="flex-1 bg-amber-400 text-black font-bold py-3 rounded-full text-center text-sm flex items-center justify-center gap-1"><DollarSign className="w-4 h-4" />Contribute More</Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}