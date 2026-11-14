'use client'

import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { Bill } from '@/lib/types'
import { SwipeCard } from './SwipeCard'

interface SwipeDeckProps {
  bills: Bill[]
  onHelp: (bill: Bill) => void
  onPass: (bill: Bill) => void
}

export function SwipeDeck({ bills, onHelp, onPass }: SwipeDeckProps) {
  const [queue, setQueue] = useState<Bill[]>(bills)
  const [deckKey, setDeckKey] = useState(0)

  function handleSwipe(direction: 'left' | 'right', bill: Bill) {
    setQueue((prev) => {
      const next = prev.filter((b) => b.id !== bill.id)
      return next
    })
    if (direction === 'right') onHelp(bill)
    else onPass(bill)
  }

  function restart() {
    setQueue(bills)
    setDeckKey((k) => k + 1)
  }

  if (queue.length === 0) {
    return (
      <div className="relative h-[620px] flex flex-col items-center justify-center text-center gap-4">
        <div className="text-5xl">🎉</div>
        <h2 className="text-2xl font-bold">All caught up</h2>
        <p className="text-sm text-slate-400">You reviewed every available bill.</p>
        <button
          onClick={restart}
          className="px-6 py-3 bg-amber-400 text-black font-bold rounded-full flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> Review Again
        </button>
      </div>
    )
  }

  const top = queue[0]
  const under1 = queue[1]
  const under2 = queue[2]

  return (
    <div className="relative h-[620px] w-full max-w-[480px] mx-auto select-none">
      {under2 && <SwipeCard key={`${under2.id}-${deckKey}`} bill={under2} onSwipe={handleSwipe} isTop={false} index={2} />}
      {under1 && <SwipeCard key={`${under1.id}-${deckKey}`} bill={under1} onSwipe={handleSwipe} isTop={false} index={1} />}
      {top && <SwipeCard key={`${top.id}-${deckKey}`} bill={top} onSwipe={handleSwipe} isTop index={0} />}
    </div>
  )
}