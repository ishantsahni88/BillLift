import type { Metadata } from 'next'
import './globals.css'
import { OnboardingOverlay } from '@/components/OnboardingOverlay'

export const metadata: Metadata = {
  title: 'BillionaireSwipe',
  description: 'One bill. One helping hand.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'BillionaireSwipe' },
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
