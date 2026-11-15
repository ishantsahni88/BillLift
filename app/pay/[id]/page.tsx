"use client"

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Clock, Phone, CheckCircle, AlertTriangle, DollarSign, Share2, ExternalLink } from 'lucide-react'
import { formatMoney, progressPercent, maskPhone, normalizeCanadaPhone } from '@/lib/utils'
import { addContribution } from '@/lib/storage'
import type { Bill } from '@/lib/types'

export default function PayPage({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string> }) {
  const router = useRouter()
  const { id } = params
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(true)
  const [amount, setAmount] = useState(0)
  const [payerName, setPayerName] = useState('')
  const [payerPhone, setPayerPhone] = useState('')
  const [payerEmail, setPayerEmail] = useState('')
  const [contributing, setContributing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [stripeEnabled, setStripeEnabled] = useState(false)
  const [checkoutUrl, setCheckoutUrl] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' })
        if (!res.ok) { setBill(null); setLoading(false); return }
        const data = await res.json()
        setBill(data.bill ?? null)
      } catch { setBill(null) }
      setLoading(false)
    }
    load()
  }, [id])

  useEffect(() => {
    async function checkStripe() {
      try {
        const res = await fetch('/api/payments/checkout')
        const data = await res.json()
        if (data.stripeEnabled) setStripeEnabled(true)
      } catch {}
    }
    checkStripe()
  }, [])

  async function handleContribute() {
    if (!bill) return
    setError('')
    const amt = Number(amount)
    if (!amt || amt <= 0) { setError('Enter amount to contribute'); return }
    const left = Math.max(0, Number(bill.amount) - Number(bill.amountPaid || 0))
    if (amt > left) { setError(`Amount exceeds remaining balance (${formatMoney(left, bill.currency)})`); return }
    const cleanPhone = normalizeCanadaPhone(payerPhone)
    if (cleanPhone && (cleanPhone.length !== 11 || !cleanPhone.startsWith('1'))) {
      setError('Enter valid Canada phone'); return
    }
    setContributing(true)

    try {
      // Try Stripe checkout if configured
      if (stripeEnabled) {
        const checkoutRes = await fetch('/api/payments/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            billId: bill.id,
            amount: amt,
            payerName: payerName.trim() || null,
            payerPhone: cleanPhone || null,
            payerEmail: payerEmail.trim() || null,
          }),
        })
        const checkoutData = await checkoutRes.json()
        if (checkoutRes.ok && checkoutData.url) {
          window.location.href = checkoutData.url
          return
        }
        // Fall through to manual recording if checkout fails
        setError(checkoutData.error || 'Checkout failed, trying manual...')
      }

      // Manual payment recording fallback
      const res = await fetch(`/api/bills/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordPayment: amt,
          payerName: payerName.trim() || null,
          payerPhone: cleanPhone || null,
          payerEmail: payerEmail.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Payment failed')
      addContribution({
        billId: bill.id,
        amount: amt,
        currency: bill.currency,
        name: payerName.trim() || null,
        phone: cleanPhone || null,
        email: payerEmail.trim() || null,
        at: new Date().toISOString(),
      })
      setBill(data.bill)
      setMessage(`Contributed ${formatMoney(amt, bill.currency)}! Thank you.`)
      setAmount(0)
      setPayerName(''); setPayerPhone(''); setPayerEmail('')
    } catch (err: any) { setError(err.message) }
    setContributing(false)
  }

  // Handle Stripe redirect success — poll for updated bill amount
  useEffect(() => {
    const checkoutParam = searchParams?.checkout
    if (checkoutParam === 'success') {
      // Poll for up to 30 seconds to let webhook update amountPaid
      let attempts = 0
      const poll = setInterval(async () => {
        attempts++
        try {
          const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' })
          const data = await res.json()
          if (data.bill && Number(data.bill.amountPaid) > 0) {
            setBill(data.bill)
            setMessage('Payment received! Thank you for your contribution.')
            clearInterval(poll)
            router.replace(`/pay/${id}`, { scroll: false })
          } else if (attempts > 30) {
            clearInterval(poll)
            setError('Payment recorded but bill not updated yet. Please refresh.')
          }
        } catch {}
      }, 1000)
      return () => clearInterval(poll)
    }
    if (checkoutParam === 'cancel') {
      setError('Payment was canceled.')
    }
  }, [searchParams?.checkout, router, id])

  if (loading) {
    return <div className="min-h-screen bg-[#0a0f1e] text-white p-4"><div className="max-w-2xl mx-auto py-20 text-center text-slate-500">Loading bill...</div></div>
  }
  if (!bill) {
    return <div className="min-h-screen bg-[#0a0f1e] text-white p-4"><div className="max-w-2xl mx-auto py-20 text-center text-slate-500">Bill not found</div></div>
  }

  const total = Number(bill.amount)
  const paid = Number(bill.amountPaid || 0)
  const left = Math.max(0, total - paid)
  const pct = progressPercent(bill)

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white p-4">
      <div className="max-w-2xl mx-auto py-6 space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <a href="/" className="flex items-center gap-1 hover:text-white"><ArrowLeft className="w-4 h-4" />Back to bills</a>
        </div>

        <div className="bg-[#141e33] rounded-[24px] border border-white/10 overflow-hidden">
          <div className="p-6 space-y-4">
            <div className="flex justify-between items-start">
              <span className="text-[10px] bg-amber-400/10 text-amber-300 border border-amber-400/20 px-2 py-1 rounded-full">{bill.billType}</span>
              <span className="text-[10px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(bill.createdAt).toLocaleDateString()}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold">{bill.studentName}</h1>
              <p className="text-sm text-slate-400">{bill.school} • {bill.billId}</p>
            </div>
            <p className="text-sm text-slate-300">{bill.description}</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Total: {formatMoney(bill.amount, bill.currency)}</span>
                <span className="text-amber-300 font-bold">{left === 0 ? 'Cleared!' : `$${bill.currency} ${left.toLocaleString()} left`}</span>
              </div>
              <div className="h-3 bg-black/40 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>{bill.currency} {paid.toLocaleString()} paid</span>
                <span>{pct}%</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] bg-black/30 rounded-full px-3 py-2 border border-white/5">
              <Phone className="w-3 h-3 text-slate-500" />
              <span className="text-slate-300">Owner: {maskPhone(bill.ownerPhone)}</span>
              <span className="ml-auto text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />Verified
              </span>
            </div>
            {bill.evidenceUrl && (
              <a href={bill.evidenceUrl} target="_blank" className="flex items-center gap-1 text-[11px] text-amber-300 underline">
                <AlertTriangle className="w-3 h-3" />View Evidence
              </a>
            )}
          </div>

          <div className="p-6 border-t border-white/5 space-y-3">
            <h2 className="text-sm font-bold">Support this bill</h2>
            {left === 0 ? (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center text-emerald-300 font-bold">
                This bill is fully cleared. Thank you!
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {[50, 100, 250].map((amt) => (
                    <button key={amt} onClick={() => setAmount(amt)} disabled={amt > left} className={`py-3 rounded-xl text-sm font-bold border ${amount === amt ? 'bg-amber-400 text-black border-amber-400' : 'bg-white/5 border-white/10'} disabled:opacity-30 disabled:cursor-not-allowed`}>
                      {bill.currency} {amt}
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-slate-400">Amount ({bill.currency}) *</label>
                    <input type="number" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} placeholder={`Max ${left}`} min={1} className="w-full mt-1 bg-black/30 border border-white/10 rounded-xl px-3 py-3 text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Your Name</label>
                    <input value={payerName} onChange={(e) => setPayerName(e.target.value)} placeholder="Your name (optional)" className="w-full mt-1 bg-black/30 border border-white/10 rounded-xl px-3 py-3 text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Your Phone (for follow-up)</label>
                    <input value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} placeholder="0551234567 (optional)" className="w-full mt-1 bg-black/30 border border-white/10 rounded-xl px-3 py-3 text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Email</label>
                    <input value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} placeholder="you@email.com (optional)" className="w-full mt-1 bg-black/30 border border-white/10 rounded-xl px-3 py-3 text-sm" />
                  </div>
                </div>
                {error && <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs rounded-xl p-3">{error}</div>}
                {message && <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs rounded-xl p-3">{message}</div>}
                <button onClick={handleContribute} disabled={contributing || !amount || amount <= 0} className="w-full bg-amber-400 text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed">
                  <DollarSign className="w-5 h-5" />{contributing ? 'Processing...' : `Contribute ${amount > 0 ? formatMoney(amount, bill.currency) : ''}`}
                </button>
                {stripeEnabled && (
                  <div className="text-[10px] text-slate-500 text-center flex items-center justify-center gap-1"><ExternalLink className="w-3 h-3" />Payments via Stripe</div>
                )}
              </>
            )}
            <div className="flex gap-2">
              <a href="/" className="flex-1 bg-white/5 py-3 rounded-xl text-sm text-slate-400 flex items-center justify-center">Cancel</a>
              <button onClick={() => navigator.share ? navigator.share({ title: bill.studentName, text: bill.description, url: window.location.href }) : navigator.clipboard.writeText(window.location.href)} className="flex-1 bg-white/5 py-3 rounded-xl text-sm text-slate-400 flex items-center justify-center gap-1">
                <Share2 className="w-4 h-4" />Share
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}