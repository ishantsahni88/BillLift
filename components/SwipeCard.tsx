'use client'

import { useRef, useState } from 'react'
import { X, Heart, CheckCircle } from 'lucide-react'
import type { Bill } from '@/lib/types'
import { formatMoney, progressPercent, maskPhone, evidenceHref } from '@/lib/utils'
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
  const capturedRef = useRef(false)
  const startXRef = useRef(0)
  const dragXRef = useRef(0)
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

  function endDrag(commit = true) {
    if (!draggingRef.current || !isTop) return
    draggingRef.current = false
    capturedRef.current = false
    const finalX = dragXRef.current
    if (commit && Math.abs(finalX) > THRESHOLD) {
      setExiting(true)
      const dir = finalX > 0 ? 'right' : 'left'
      setTimeout(() => onSwipe(dir, bill), 250)
    } else {
      dragXRef.current = 0
      setDragX(0)
    }
  }

  return (
    <div
      role="grid"
      className={`absolute inset-0 bg-surface rounded-xl border border-subtle overflow-hidden [&_*]:[touch-action:none] ${isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
      style={{
        transform,
        transition: draggingRef.current && isTop ? 'none' : 'transform 0.3s ease-out',
        zIndex: 10 - index,
        touchAction: 'none',
        userSelect: 'none',
      }}
      onPointerDown={e => {
        if (!isTop) return
        draggingRef.current = true
        capturedRef.current = false
        dragXRef.current = 0
        startXRef.current = e.clientX
      }}
      onPointerMove={e => {
        if (!draggingRef.current || !isTop) return
        const dx = e.clientX - startXRef.current
        dragXRef.current = dx
        setDragX(dx)
        // Capture the pointer once a real drag starts so fast moves that
        // leave the card bounds still track, and pointerup is received.
        // Deferred until movement so plain button/link clicks still work.
        if (!capturedRef.current && Math.abs(dx) > 8) {
          capturedRef.current = true
          try {
            if (typeof e.currentTarget.setPointerCapture === 'function') {
              e.currentTarget.setPointerCapture(e.pointerId)
            }
          } catch {}
        }
      }}
      onPointerUp={() => endDrag(true)}
      onPointerCancel={() => endDrag(false)}
    >
      {/* LIKE / HELP badge (right drag) */}
      <div
        data-testid="help-badge"
        className="absolute top-4 left-4 z-10 -rotate-12"
        style={{ opacity: showLike ? badgeOpacity : 0 }}
      >
        <div className="bg-pay text-white font-black px-4 py-2 rounded-xl border-4 border-pay flex items-center gap-1">
          <Heart className="w-6 h-6" /> HELP
        </div>
      </div>
      {/* NOPE / PASS badge (left drag) */}
      <div
        data-testid="pass-badge"
        className="absolute top-4 right-4 z-10 rotate-12"
        style={{ opacity: showNope ? badgeOpacity : 0 }}
      >
        <div className="bg-pass text-white font-black px-4 py-2 rounded-xl border-4 border-pass flex items-center gap-1">
          <X className="w-6 h-6" /> PASS
        </div>
      </div>

      <div className="p-6 space-y-4 h-full flex flex-col">
        <div className="flex justify-between items-start">
          <span className="text-[10px] bg-secondary text-warning border border-warning/20 px-2 py-1 rounded-full">
            {bill.billType}
          </span>
          <div className="flex items-center gap-2">
            {getContributedBillIds().includes(bill.id) && (
              <span className="text-[10px] bg-pay/10 text-pay border border-pay/20 px-2 py-1 rounded-full">
                YOU HELPED
              </span>
            )}
            <span className="text-[10px] text-slate-500 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Verified
            </span>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">{bill.studentName}</h1>
          <p className="text-sm text-slate-400">
            {bill.school} • {bill.billId}
          </p>
        </div>

        <p className="text-sm text-slate-700 line-clamp-3">{bill.description}</p>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Total: {formatMoney(bill.amount, bill.currency)}</span>
            <span className="text-warning font-bold">
              {left === 0 ? 'Cleared!' : `${bill.currency} ${left.toLocaleString()} left`}
            </span>
          </div>
          <div className="h-3 bg-secondary rounded-full overflow-hidden">
            <div className="h-full bg-pay transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between text-[11px] text-slate-500">
            <span>
              {bill.currency} {paid.toLocaleString()} paid
            </span>
            <span>{pct}%</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] bg-secondary/30 rounded-full px-3 py-2 border border-subtle">
          <span className="text-slate-700">Owner: {maskPhone(bill.ownerPhone)}</span>
        </div>

        {bill.evidenceUrl && (
          <a
            href={evidenceHref(bill.evidenceUrl) ?? undefined}
            target="_blank"
            className="flex items-center gap-1 text-warning underline"
          >
            View Evidence
          </a>
        )}

        <div className="mt-auto pt-4 border-t border-subtle flex gap-3">
          <button
            onClick={() => isTop && onSwipe('left', bill)}
            disabled={!isTop}
            className="flex-1 bg-pass/10 text-pass border border-pass/30 font-bold py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-pass/20 disabled:opacity-50"
          >
            <X className="w-5 h-5" /> Pass
          </button>
          <button
            onClick={() => isTop && onSwipe('right', bill)}
            disabled={!isTop}
            className="flex-1 bg-pay text-white font-black py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-pay/90 disabled:opacity-50"
          >
            <Heart className="w-5 h-5" /> Help
          </button>
        </div>
      </div>
    </div>
  )
}
