import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Billionaire-Swipe',
  description: 'Swipe through extraordinary fortunes and fortunes worth meeting.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
