'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Clock,
  Phone,
  CheckCircle,
  AlertTriangle,
  DollarSign,
  Share2,
  ExternalLink,
} from 'lucide-react'
import { formatMoney, progressPercent, maskPhone, normalizeCanadaPhone, evidenceHref } from '@/lib/utils'
import { addContribution } from '@/lib/storage'
import { ClearedCelebration } from '@/components/ClearedCelebration'
import { TaxNote } from '@/components/TaxNote'
import { PaidStamp } from '@/components/PaidStamp'
import { provinceName } from '@/lib/regions'
import type { Bill } from '@/lib/types'

export default function PayPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: Record<string, string>
}) {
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
  const [success, setSuccess] = useState<{ open: boolean; amount: number; currency: string }>({ open: false, amount: 0, currency: 'CAD' })

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' })
        if (!res.ok) {
          setBill(null)
          setLoading(false)
          return
        }
        const data = await res.json()
        setBill(data.bill ?? null)
      } catch {
        setBill(null)
      }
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
    if (!amt || amt <= 0) {
      setError('Enter amount to contribute')
      return
    }
    const left = Math.max(0, Number(bill.amount) - Number(bill.amountPaid || 0))
    if (amt > left) {
      setError(`Amount exceeds remaining balance (${formatMoney(left, bill.currency)})`)
      return
    }
    const cleanPhone = normalizeCanadaPhone(payerPhone)
    if (cleanPhone && (cleanPhone.length !== 11 || !cleanPhone.startsWith('1'))) {
      setError('Enter valid Canada phone')
      return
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
          sessionStorage.setItem('bl_pending_' + bill.id, String(amt))
          sessionStorage.setItem('bl_initial_paid_' + bill.id, String(left))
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
      // D2: the "Bill Cleared" celebration is only for bills actually cleared;
      // partial gifts keep just the inline thank-you above.
      if (Number(data.bill.amountPaid || 0) >= Number(data.bill.amount)) {
        setSuccess({ open: true, amount: amt, currency: bill.currency })
      }
      setAmount(0)
      setPayerName('')
      setPayerPhone('')
      setPayerEmail('')
    } catch (err: any) {
      setError(err.message)
    }
    setContributing(false)
  }

  // Handle Stripe redirect success — poll for updated bill amount
  useEffect(() => {
    const checkoutParam = searchParams?.checkout
    if (checkoutParam === 'success') {
      // Read the pending payment recorded before redirecting to Stripe
      const pendingAmt = Number(sessionStorage.getItem('bl_pending_' + id) || 0)
      const storedInitial = sessionStorage.getItem('bl_initial_paid_' + id)
      const initialPaid = storedInitial === null ? null : Number(storedInitial)
      // Poll for up to 30 seconds to let webhook update amountPaid
      let attempts = 0
      const poll = setInterval(async () => {
        attempts++
        try {
          const res = await fetch(`/api/bills/${id}`, { cache: 'no-store' })
          const data = await res.json()
          if (data.bill) {
            const currentPaid = Number(data.bill.amountPaid || 0)
            const grew = initialPaid === null ? currentPaid > 0 : currentPaid > initialPaid
            if (grew) {
              setBill(data.bill)
              setMessage('Payment received! Thank you for your contribution.')
              const shown = pendingAmt > 0 ? pendingAmt : currentPaid - (initialPaid ?? 0)
              // D2: celebrate only when the bill is actually cleared
              if (currentPaid >= Number(data.bill.amount)) {
                setSuccess({
                  open: true,
                  amount: shown,
                  currency: data.bill.currency || 'CAD',
                })
              }
              sessionStorage.removeItem('bl_pending_' + id)
              sessionStorage.removeItem('bl_initial_paid_' + id)
              clearInterval(poll)
              router.replace(`/pay/${id}`, { scroll: false })
            } else if (attempts > 30) {
              clearInterval(poll)
              setError('Payment recorded but bill not updated yet. Please refresh.')
            }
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
    return (
      <div className="min-h-screen bg-background text-slate-900 p-4">
        <div className="max-w-2xl mx-auto py-20 text-center text-slate-400">Loading bill...</div>
      </div>
    )
  }
  if (!bill) {
    return (
      <div className="min-h-screen bg-background text-slate-900 p-4">
        <div className="max-w-2xl mx-auto py-20 text-center text-slate-400">Bill not found</div>
      </div>
    )
  }

  const total = Number(bill.amount)
  const paid = Number(bill.amountPaid || 0)
  const left = Math.max(0, total - paid)
  const pct = progressPercent(bill)

  return (
    <div className="min-h-screen bg-background text-slate-900 p-4">
      <div className="max-w-2xl mx-auto py-6 space-y-6">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <a href="/" className="flex items-center gap-1 hover:text-primary">
            <ArrowLeft className="w-4 h-4" />
            Back to bills
          </a>
        </div>

        <div className="bg-surface rounded-[24px] border border-subtle overflow-hidden">
          <div className="p-6 space-y-4">
            <div className="flex justify-between items-start">
              <span className="text-[10px] bg-secondary text-warning border border-warning/20 px-2 py-1 rounded-full">
                {bill.billType}
              </span>
              <span className="text-[10px] text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(bill.createdAt).toLocaleDateString()}
              </span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{bill.studentName}</h1>
              <p className="text-sm text-slate-400">
                {bill.school} • {bill.billId}
              </p>
              {(bill.province || bill.city || bill.dueDate || bill.householdSize) && (
                <p className="text-[11px] text-slate-500 mt-1">
                  {[bill.city, bill.province ? `${provinceName(bill.province) ?? bill.province} (${bill.province})` : null]
                    .filter(Boolean)
                    .join(' • ')}
                  {bill.dueDate && ` • Due ${new Date(bill.dueDate).toLocaleDateString()}`}
                  {bill.householdSize ? ` • Household of ${bill.householdSize}` : ''}
                </p>
              )}
            </div>
            <p className="text-sm text-slate-700">{bill.description}</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">
                  Total: {formatMoney(bill.amount, bill.currency)}
                </span>
                <span className="text-warning font-bold">
                  {left === 0 ? 'Cleared!' : `$${bill.currency} ${left.toLocaleString()} left`}
                </span>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div
                  className="h-full bg-pay transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>
                  {bill.currency} {paid.toLocaleString()} paid
                </span>
                <span>{pct}%</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] bg-secondary/30 rounded-full px-3 py-2 border border-subtle">
              <Phone className="w-3 h-3 text-slate-700" />
              <span className="text-slate-700">Owner: {maskPhone(bill.ownerPhone)}</span>
              <span className="ml-auto text-[10px] bg-pay/10 text-pay border border-pay/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                Verified
              </span>
            </div>
            {bill.evidenceUrl && (
              <a
                href={evidenceHref(bill.evidenceUrl) ?? undefined}
                target="_blank"
                className="flex items-center gap-1 text-warning underline"
              >
                <AlertTriangle className="w-3 h-3" />
                View Evidence
              </a>
            )}
            {bill.fundraiserUrl && (
              <a
                href={bill.fundraiserUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-primary underline text-sm"
              >
                <ExternalLink className="w-3 h-3" />
                External fundraiser
              </a>
            )}
            {left === 0 && <PaidStamp />}
          </div>

          <div className="p-6 border-t border-subtle space-y-3">
            <h2 className="text-sm font-bold">Support this bill</h2>
            {left === 0 ? (
              <div className="bg-pay/10 border border-pay/20 rounded-xl p-4 text-center text-pay font-bold">
                This bill is fully cleared. Thank you!
              </div>
            ) : (
              <>
                <button
                  onClick={() => setAmount(left)}
                  className="w-full py-3 rounded-xl text-sm font-black bg-pay/10 text-pay border border-pay/30"
                >
                  Pay it off — {formatMoney(left, bill.currency)} remaining
                </button>
                <div className="grid grid-cols-3 gap-2">
                  {[50, 100, 250].map(amt => (
                    <button
                      key={amt}
                      onClick={() => setAmount(amt)}
                      disabled={amt > left}
                      className={`py-3 rounded-xl text-sm font-bold border ${amount === amt ? 'bg-primary text-white border-primary' : 'bg-secondary/50 border-subtle'} disabled:opacity-30 disabled:cursor-not-allowed`}
                    >
                      {bill.currency} {amt}
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-slate-500">Amount ({bill.currency}) *</label>
                    <input
                      type="number"
                      value={amount || ''}
                      onChange={e => setAmount(Number(e.target.value))}
                      placeholder={`Max ${left}`}
                      min={1}
                      className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Your Name</label>
                    <input
                      value={payerName}
                      onChange={e => setPayerName(e.target.value)}
                      placeholder="Your name (optional)"
                      className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Your Phone (for follow-up)</label>
                    <input
                      value={payerPhone}
                      onChange={e => setPayerPhone(e.target.value)}
                      placeholder="0551234567 (optional)"
                      className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Email</label>
                    <input
                      value={payerEmail}
                      onChange={e => setPayerEmail(e.target.value)}
                      placeholder="you@email.com (optional)"
                      className="w-full mt-1 bg-surface border border-subtle rounded-xl px-3 py-3 text-sm text-slate-900"
                    />
                  </div>
                </div>
                {error && (
                  <div className="bg-error/10 border border-error/20 text-error text-xs rounded-xl p-3">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="bg-pay/10 border border-pay/20 text-pay text-xs rounded-xl p-3">
                    {message}
                  </div>
                )}
                <button
                  onClick={handleContribute}
                  disabled={contributing || !amount || amount <= 0}
                  className="w-full bg-primary text-white font-black py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <DollarSign className="w-5 h-5" />
                  {contributing
                    ? 'Processing...'
                    : `Contribute ${amount > 0 ? formatMoney(amount, bill.currency) : ''}`}
                </button>
                <TaxNote className="text-center" />
                {stripeEnabled && (
                  <div className="text-[10px] text-slate-500 text-center flex items-center justify-center gap-1">
                    <ExternalLink className="w-3 h-3" />
                    Payments via Stripe
                  </div>
                )}
              </>
            )}
            {success.open && (
              <ClearedCelebration
                open={success.open}
                title={bill?.studentName || 'Bill'}
                amount={success.amount}
                currency={success.currency}
                onClose={() => setSuccess({ open: false, amount: 0, currency: 'CAD' })}
              />
            )}
            <div className="flex gap-2">
              <a
                href="/"
                className="flex-1 bg-subtle/50 py-3 rounded-xl text-sm text-slate-500 flex items-center justify-center"
              >
                Cancel
              </a>
              <button
                onClick={() => {
                  const url = `${window.location.origin}/pay/${bill.id}`
                  if (navigator.share) {
                    navigator.share({ title: bill.studentName, text: bill.description, url })
                  } else {
                    navigator.clipboard.writeText(url)
                  }
                }}
                className="flex-1 bg-subtle/50 py-3 rounded-xl text-sm text-slate-500 flex items-center justify-center gap-1"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Help clear this bill: ${bill.description}`)}&url=${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : ''}/pay/${bill.id}`)}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-subtle/50 py-3 rounded-xl text-sm text-slate-500 flex items-center justify-center"
              >
                Share to X
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
