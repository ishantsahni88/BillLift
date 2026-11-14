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

export function ClearedCelebration({ open, title, amount, currency, onClose }: ClearedCelebrationProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#141e33] rounded-[24px] border border-emerald-400/30 max-w-[420px] w-full p-8 text-center space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto w-20 h-20 bg-emerald-400 rounded-full flex items-center justify-center">
          <PartyPopper className="w-10 h-10 text-black" />
        </div>
        <h2 className="text-2xl font-black text-emerald-300">Bill Cleared!</h2>
        <p className="text-sm text-slate-300">
          You helped reach <span className="text-white font-bold">{formatMoney(amount, currency)}</span> for <span className="text-white font-bold">{title}</span>.
        </p>
        <p className="text-xs text-slate-400">The community came together. The goal was exceeded together.</p>
        <button onClick={onClose} className="w-full bg-emerald-400 text-black font-black py-3 rounded-xl">Awesome!</button>
      </div>
    </div>
  )
}
