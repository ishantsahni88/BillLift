'use client'

import { useRef, useState } from 'react'
import { X, Heart, CheckCircle } from 'lucide-react'
import type { Bill } from '@/lib/types'
import { formatMoney, progressPercent, maskPhone } from '@/lib/utils'
import { getContributedBillIds } from '@/lib/storage'

interface SwipeCardProps {
  bill: Bill
  onSwipe: (direction: 'left' | 'right', bill: Bill) => void
  isTop: boolean
  index: number
}

const THRESHOLD = 100

export function SwipeCard({ bill, onSwipe, isTop, index }: SwipeCardProps) {
  const draggingRef = useRef(false)
  const startXRef = useRef(0)
  const [dragX, setDragX] = useState(0)
  const [exiting, setExiting] = useState(false)

  const total = Number(bill.amount)
  const paid = Number(bill.amountPaid || 0)
  const left = Math.max(0, total - paid)
  const pct = progressPercent(bill)

  const badgeOpacity = Math.min(Math.abs(dragX) / THRESHOLD, 1)
  const showLike = dragX > 20
  const showNope = dragX < -20

  const direction = dragX > 0 ? 1 : -1
  const transform = isTop
    ? `translateX(${exiting ? direction * 400 : dragX}px) rotate(${dragX / 12}deg)`
    : `scale(${0.94 - index * 0.02}) translateY(-${index * 8}px)`

  function endDrag() {
    if (!draggingRef.current || !isTop) return
    draggingRef.current = false
    if (Math.abs(dragX) > THRESHOLD) {
      setExiting(true)
      const dir = dragX > 0 ? 'right' : 'left'
      setTimeout(() => onSwipe(dir, bill), 250)
    } else {
      setDragX(0)
    }
  }

  return (
    <div
      className={`absolute inset-0 bg-[#141e33] rounded-[24px] border border-white/10 overflow-hidden ${isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
      style={{
        transform,
        transition: draggingRef.current && isTop ? 'none' : 'transform 0.3s ease-out',
        zIndex: 10 - index,
        touchAction: 'none',
        userSelect: 'none',
      }}
      onPointerDown={(e) => {
        if (!isTop) return
        draggingRef.current = true
        startXRef.current = e.clientX
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || !isTop) return
        setDragX(e.clientX - startXRef.current)
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={endDrag}
    >
      {/* LIKE / HELP badge (right drag) */}
      <div className="absolute top-4 left-4 z-10 -rotate-12" style={{ opacity: showLike ? badgeOpacity : 0 }}>
        <div className="bg-emerald-400 text-black font-black px-4 py-2 rounded-xl border-4 border-emerald-400 flex items-center gap-1">
          <Heart className="w-6 h-6" /> HELP
        </div>
      </div>
      {/* NOPE / PASS badge (left drag) */}
      <div className="absolute top-4 right-4 z-10 rotate-12" style={{ opacity: showNope ? badgeOpacity : 0 }}>
        <div className="bg-rose-400 text-black font-black px-4 py-2 rounded-xl border-4 border-rose-400 flex items-center gap-1">
          <X className="w-6 h-6" /> PASS
        </div>
      </div>

      <div className="p-6 space-y-4 h-full flex flex-col">
        <div className="flex justify-between items-start">
          <span className="text-[10px] bg-amber-400/10 text-amber-300 border border-amber-400/20 px-2 py-1 rounded-full">{bill.billType}</span>
          <div className="flex items-center gap-2">
            {getContributedBillIds().includes(bill.id) && (
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 px-2 py-1 rounded-full">YOU HELPED</span>
            )}
            <span className="text-[10px] text-slate-500 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Verified
            </span>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold">{bill.studentName}</h1>
          <p className="text-sm text-slate-400">{bill.school} • {bill.billId}</p>
        </div>

        <p className="text-sm text-slate-300 line-clamp-3">{bill.description}</p>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Total: {formatMoney(bill.amount, bill.currency)}</span>
            <span className="text-amber-300 font-bold">{left === 0 ? 'Cleared!' : `${bill.currency} ${left.toLocaleString()} left`}</span>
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
          <span className="text-slate-300">Owner: {maskPhone(bill.ownerPhone)}</span>
        </div>

        {bill.evidenceUrl && (
          <a href={bill.evidenceUrl} target="_blank" className="flex items-center gap-1 text-[11px] text-amber-300 underline">
            View Evidence
          </a>
        )}

        <div className="mt-auto pt-4 border-t border-white/5 flex gap-3">
          <button
            onClick={() => isTop && onSwipe('left', bill)}
            disabled={!isTop}
            className="flex-1 bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-rose-500/30 disabled:opacity-50"
          >
            <X className="w-5 h-5" /> Pass
          </button>
          <button
            onClick={() => isTop && onSwipe('right', bill)}
            disabled={!isTop}
            className="flex-1 bg-emerald-500 text-black font-black py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Heart className="w-5 h-5" /> Help
          </button>
        </div>
      </div>
    </div>
  )
}