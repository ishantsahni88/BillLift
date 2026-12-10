'use client'

import { useEffect } from 'react'
import { PartyPopper, X } from 'lucide-react'
import { formatMoney } from '@/lib/utils'

interface ClearedCelebrationProps {
  open: boolean
  title: string
  amount: number
  currency: string
  onClose: () => void
}

export function ClearedCelebration({
  open,
  title,
  amount,
  currency,
  onClose,
}: ClearedCelebrationProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur z-[60] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-[24px] border border-pay/30 max-w-[420px] w-full p-8 text-center space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="mx-auto w-20 h-20 bg-pay rounded-full flex items-center justify-center">
          <PartyPopper className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-2xl font-black text-pay">Bill Cleared!</h2>
        <p className="text-sm text-slate-700">
          You helped reach{' '}
          <span className="text-slate-900 font-bold">{formatMoney(amount, currency)}</span> for{' '}
          <span className="text-slate-900 font-bold">{title}</span>.
        </p>
        <p className="text-xs text-slate-500">
          The community came together. The goal was exceeded together.
        </p>
        <button
          onClick={onClose}
          className="w-full bg-pay text-white font-black py-3 rounded-xl"
        >
          Awesome!
        </button>
      </div>
    </div>
  )
}
