'use client'

import { useState, useEffect, useRef } from 'react'
import { RotateCcw, Undo2 } from 'lucide-react'
import type { Bill } from '@/lib/types'
import { SwipeCard } from './SwipeCard'
import { ClearedCelebration } from './ClearedCelebration'
import { getSwipedBillIds, addSwipedBillId, clearSwipedBillIds, removeSwipedBillId } from '@/lib/storage'

interface SwipeDeckProps {
  bills: Bill[]
  onHelp: (bill: Bill) => void
  onPass: (bill: Bill) => void
}

export function SwipeDeck({ bills, onHelp, onPass }: SwipeDeckProps) {
  const [queue, setQueue] = useState<Bill[]>(() =>
    bills.filter(b => !getSwipedBillIds().includes(b.id))
  )
  const [deckKey, setDeckKey] = useState(0)
  const [celebrating, setCelebrating] = useState(false)
  const [clearedBill, setClearedBill] = useState<Bill | null>(null)
  const [lastPassed, setLastPassed] = useState<Bill | null>(null)

  // Sync queue when the parent's filtered/searched bill set changes
  // (search text, category filter, sort). Without this the deck keeps
  // showing its stale initial queue no matter what the user searches.
  const billsKey = bills.map(b => b.id).join(',')
  const prevBillsKeyRef = useRef(billsKey)
  useEffect(() => {
    if (prevBillsKeyRef.current !== billsKey) {
      prevBillsKeyRef.current = billsKey
      setQueue(bills.filter(b => !getSwipedBillIds().includes(b.id)))
    }
  }, [billsKey, bills])

  const top = queue[0] ?? null
  const topRemaining = top ? Math.max(0, Number(top.amount) - Number(top.amountPaid || 0)) : 0
  const isCleared = !!top && topRemaining === 0

  useEffect(() => {
    if (isCleared && top && clearedBill?.id !== top.id) {
      setClearedBill(top)
      setCelebrating(true)
    }
    if (!isCleared && celebrating) {
      setCelebrating(false)
      setClearedBill(null)
    }
  }, [isCleared, top, celebrating, clearedBill])

  function handleSwipe(direction: 'left' | 'right', bill: Bill) {
    addSwipedBillId(bill.id)
    setQueue(prev => {
      const next = prev.filter(b => b.id !== bill.id)
      return next
    })
    if (direction === 'right') {
      setLastPassed(null)
      onHelp(bill)
    } else {
      setLastPassed(bill)
      onPass(bill)
    }
  }

  function undoPass() {
    if (!lastPassed) return
    removeSwipedBillId(lastPassed.id)
    setQueue(prev => (prev.some(b => b.id === lastPassed.id) ? prev : [lastPassed, ...prev]))
    setLastPassed(null)
    setDeckKey(k => k + 1)
  }

  function restart() {
    clearSwipedBillIds()
    setQueue(bills)
    setDeckKey(k => k + 1)
  }

  function closeCelebration() {
    setCelebrating(false)
    setClearedBill(null)
  }

  if (queue.length === 0) {
    return (
      <div className="relative h-[min(620px,max(460px,calc(100dvh-190px)))] flex flex-col items-center justify-center text-center gap-4">
        <div className="text-5xl">🎉</div>
        <h2 className="text-2xl font-bold">All caught up</h2>
        <p className="text-sm text-slate-500">You reviewed every available bill.</p>
        {lastPassed && (
          <button
            onClick={undoPass}
            className="px-6 py-3 bg-surface border border-subtle text-slate-700 font-bold rounded-full flex items-center gap-2"
          >
            <Undo2 className="w-4 h-4" /> Undo last pass
          </button>
        )}
        <button
          onClick={restart}
          className="px-6 py-3 bg-primary text-white font-bold rounded-full flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> Review Again
        </button>
      </div>
    )
  }

  const under1 = queue[1]
  const under2 = queue[2]

  return (
    <>
      <div className="relative h-[min(620px,max(460px,calc(100dvh-190px)))] w-full max-w-[480px] mx-auto select-none">
        {under2 && (
          <SwipeCard
            key={`${under2.id}-${deckKey}`}
            bill={under2}
            onSwipe={handleSwipe}
            isTop={false}
            index={2}
          />
        )}
        {under1 && (
          <SwipeCard
            key={`${under1.id}-${deckKey}`}
            bill={under1}
            onSwipe={handleSwipe}
            isTop={false}
            index={1}
          />
        )}
        {top && (
          <SwipeCard
            key={`${top.id}-${deckKey}`}
            bill={top}
            onSwipe={handleSwipe}
            isTop
            index={0}
          />
        )}
      </div>

      {lastPassed && (
        <div className="max-w-[480px] mx-auto mt-3 flex justify-center">
          <button
            onClick={undoPass}
            className="px-5 py-2.5 bg-surface border border-subtle text-slate-700 font-bold rounded-full text-sm flex items-center gap-2 shadow-sm"
          >
            <Undo2 className="w-4 h-4" /> Undo pass
          </button>
        </div>
      )}

      {isCleared && (
        <ClearedCelebration
          open={celebrating}
          title={top!.studentName}
          amount={Number(top!.amountPaid || 0)}
          currency={top!.currency}
          onClose={closeCelebration}
        />
      )}
    </>
  )
}
