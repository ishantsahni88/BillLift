import type { Metadata } from 'next'
import './globals.css'
import { OnboardingOverlay } from '@/components/OnboardingOverlay'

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
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <OnboardingOverlay />
        {children}
      </body>
    </html>
  )
}
