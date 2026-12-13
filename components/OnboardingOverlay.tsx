'use client'

import { useState, useEffect } from 'react'

const FIRST_RUN = 'swipedebt_first_run'

export function OnboardingOverlay() {
  const [isFirstRun, setIsFirstRun] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    // D4: only READ the flag here. It is set in handleOnboard on dismiss, so
    // first-time visitors actually see the overlay (and returning visitors
    // never get a flash of it).
    setIsFirstRun(!window.localStorage.getItem(FIRST_RUN))
  }, [])

  const handleOnboard = () => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(FIRST_RUN, '1')
    setIsFirstRun(false)
  }

  if (!isFirstRun) return null

  return (
    <div className="fixed inset-0 bg-[#0a0f1e] z-[50] flex items-center justify-center p-6">
      <div className="bg-[#141e33] rounded-[24px] border border-white/10 p-8 max-w-sm w-full text-center">
        <h1 className="text-2xl font-black text-white mb-4">Welcome to BillionaireSwipe</h1>
        <p className="text-slate-300 text-sm mb-6">
          Post your bills and help clear them. Swipe right to help, left to pass.
        </p>
        <button
          onClick={handleOnboard}
          className="w-full bg-amber-400 text-black font-bold py-3 rounded-xl"
        >
          Get Started
        </button>
      </div>
    </div>
  )
}
