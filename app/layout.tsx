import { useState, useEffect } from 'react'
import type { Metadata } from 'next'
import './globals.css'

const FIRST_RUN = 'swipedebt_first_run'

export const metadata: Metadata = {
  title: 'Billionaire-Swipe',
  description: 'Clear verified Ghana bills together — swipe to help.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'SwipeDebt' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [isFirstRun, setIsFirstRun] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const ran = window.localStorage.getItem(FIRST_RUN)
    if (!ran) {
      window.localStorage.setItem(FIRST_RUN, '1')
      setIsFirstRun(true)
    } else {
      setIsFirstRun(false)
    }
  }, [])

  const handleOnboard = () => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(FIRST_RUN, '1')
    setIsFirstRun(false)
  }

  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {isFirstRun && (
          <div className="fixed inset-0 bg-[#0a0f1e] z-[50] flex items-center justify-center p-6">
            <div className="bg-[#141e33] rounded-[24px] border border-white/10 p-8 max-w-sm w-full text-center">
              <h1 className="text-2xl font-black text-white mb-4">Welcome to SwipeDebt</h1>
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
        )}
        {children}
      </body>
    </html>
  )
}
