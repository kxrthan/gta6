import { Bebas_Neue, Inter } from 'next/font/google'
import './globals.css'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import NewsTicker from '@/components/ui/NewsTicker'
import BackToTop from '@/components/ui/BackToTop'
import { ToastProvider } from '@/components/ui/Toast'
import { MapModalProvider } from '@/components/ui/MapModalContext'
import { ConsentProvider } from '@/components/analytics/ConsentContext'
import CookieConsentBanner from '@/components/analytics/CookieConsentBanner'
import CookiePreferencesModal from '@/components/analytics/CookiePreferencesModal'
import GoogleAnalyticsGate from '@/components/analytics/GoogleAnalyticsGate'
import { SITE_NAME, SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site'

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-bebas',
  display: 'optional',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | News, Cheats, Guides & Vice City Intel`,
    template: `%s | ${SITE_NAME}`,
  },
  description: 'Independent GTA 6 resource covering news, guides, reported PS5 and Xbox cheat codes, vehicles, and Leonida map info.',
  keywords: ['GTA 6', 'Grand Theft Auto 6', 'GTA VI', 'cheat codes', 'Vice City', 'Leonida', 'Rockstar Games', 'PS5 cheats', 'Xbox cheats', 'Lucia', 'Jason'],
  authors: [{ name: `${SITE_NAME} Team` }],
  creator: SITE_NAME,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | News, Cheats, Guides & Vice City Intel`,
    description: 'Your ultimate source for GTA 6 news, cheat codes, guides, and blog posts.',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} Vice City` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: 'Your ultimate source for GTA 6 news, cheat codes, guides, and blog posts.',
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${bebasNeue.variable} ${inter.variable} dark`} suppressHydrationWarning>
      <body className="bg-gta-dark text-white antialiased min-h-screen selection:bg-gta-pink selection:text-white">
        <ConsentProvider>
          <ToastProvider>
            <MapModalProvider>
              <NewsTicker />
              <Navbar />
              <div className="pt-24 min-h-screen flex flex-col justify-between">
                <main className="flex-grow">{children}</main>
                <Footer />
              </div>
              <BackToTop />
            </MapModalProvider>
          </ToastProvider>
          <CookieConsentBanner />
          <CookiePreferencesModal />
          <GoogleAnalyticsGate />
        </ConsentProvider>
      </body>
    </html>
  )
}
