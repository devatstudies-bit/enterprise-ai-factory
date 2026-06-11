import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI Factory Dashboard',
  description: 'AI project orchestration and governance platform',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50">
        {children}
      </body>
    </html>
  )
}
