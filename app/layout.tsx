import type { Metadata, Viewport } from 'next'
import { Inter, Noto_Sans_KR, Nanum_Myeongjo } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import SheetSyncManager from '@/components/sheet-sync-manager'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const notoSansKr = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-noto-sans-kr',
  display: 'swap',
})

const nanumMyeongjo = Nanum_Myeongjo({
  subsets: ['latin'],
  weight: ['400', '700', '800'],
  variable: '--font-nanum',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Franklin Planner - Liquid Glass',
  description: 'Your daily productivity companion, reimagined with Apple Liquid Glass design',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#e8e4f0',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko">
      <body className={`${inter.variable} ${notoSansKr.variable} ${nanumMyeongjo.variable} font-sans antialiased`}>
        {children}
        <SheetSyncManager />
        <Analytics />
      </body>
    </html>
  )
}
