import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans_Arabic, Inter } from 'next/font/google'
import { Toaster } from '@/components/ui/toaster'
import './globals.css'

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'حِرْز | منصة الأمن السيبراني والمواطنة الرقمية',
    template: '%s | حِرْز',
  },
  description:
    'حِرْز منصة عربية متكاملة لفحص الروابط والملفات، حماية الحسابات والخصوصية، التحقق من الأخبار والشائعات، والتدريب على كشف رسائل التصيد، وألعاب تعليمية للأمن السيبراني، والاستجابة للحوادث والرفاه الرقمي.',
  applicationName: 'حِرْز HIRZ',
  keywords: ['الأمن السيبراني', 'المواطنة الرقمية', 'التحقق من الأخبار', 'التصيد', 'حِرْز', 'HIRZ', 'cybersecurity'],
  authors: [{ name: 'معاذ عاطف' }],
  creator: 'معاذ عاطف',
  publisher: 'معاذ عاطف',
  other: { copyright: 'جميع الحقوق محفوظة — معاذ عاطف' },
  icons: {
    icon: '/brand/hirz-icon.png',
    apple: '/brand/hirz-icon.png',
  },
  openGraph: {
    title: 'حِرْز | منصة الأمن السيبراني والمواطنة الرقمية',
    description: 'أدوات فحص وحماية وتوعية في مساحة عمل عربية واحدة.',
    type: 'website',
    locale: 'ar_AR',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#080B19',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`dark ${plexArabic.variable} ${inter.variable}`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
