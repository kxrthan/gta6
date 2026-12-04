import Link from 'next/link'
import { Cookie, Lock, BarChart3, ExternalLink } from 'lucide-react'
import CookieSettingsButton from '@/components/analytics/CookieSettingsButton'
import { SITE_NAME, SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site'

const baseUrl = SITE_URL

export const metadata = {
  title: 'Cookie Policy',
  description:
    `Cookie Policy for ${SITE_NAME}: details on essential storage, optional Google Analytics 4 cookies, Google Consent Mode v2, and how to withdraw or update consent.`,
  alternates: {
    canonical: `${baseUrl}/cookie-policy`,
  },
  openGraph: {
    title: `Cookie Policy | ${SITE_NAME}`,
    description:
      `Review essential storage and optional Google Analytics 4 cookies on ${SITE_NAME} and manage your preferences.`,
    url: `${baseUrl}/cookie-policy`,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} Cookie Policy`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Cookie Policy | ${SITE_NAME}`,
    description:
      `Review essential storage and optional Google Analytics 4 cookies on ${SITE_NAME} and manage your preferences.`,
    images: [DEFAULT_OG_IMAGE],
  },
}

const storageItems = [
  {
    name: 'gta6nexa_cookie_consent',
    type: 'First-party localStorage',
    category: 'Essential',
    purpose:
      'Saves your consent choice (accepted, rejected, or customized), analytics preference, timestamp, and policy version without storing personal information.',
  },
  {
    name: 'gta_admin_session',
    type: 'First-party HttpOnly cookie',
    category: 'Essential (Admin only)',
    purpose: 'Authenticates signed-in administrators on /admin. Not set for ordinary public visitors.',
  },
  {
    name: 'Google Analytics 4 cookies (_ga, _ga_*)',
    type: 'First-party analytics cookies (via gtag.js)',
    category: 'Analytics (Optional — Default OFF)',
    purpose:
      'Used by Google Analytics 4 (G-DE10S64YR9) to distinguish visitors and measure page views only if you explicitly enable Analytics.',
  },
]

export default function CookiePolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <header className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-gta-pink/40 bg-gta-pink/10 text-gta-pink text-xs font-heading tracking-[0.25em] mb-4">
          <Cookie size={14} />
          STORAGE &amp; CONSENT CONTROLS
        </div>
        <h1 className="font-heading text-5xl sm:text-7xl text-white tracking-wide mb-4">
          COOKIE <span className="gradient-text">POLICY</span>
        </h1>
        <p className="text-gray-400 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-body">
          How GTA 6 Nexa uses essential browser storage and optional Google Analytics 4 cookies, and how you can manage
          or withdraw your consent at any time.
        </p>
      </header>

      <article className="card-gta p-6 sm:p-10 space-y-8 text-gray-300 font-body leading-relaxed">
        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3 flex items-center gap-2">
            <Lock size={20} className="text-gta-teal" />
            1. ESSENTIAL STORAGE (ALWAYS ENABLED)
          </h2>
          <p className="text-sm sm:text-base text-gray-300">
            Essential storage supports core website operation, including remembering whether you have accepted or rejected
            optional analytics and securing administrator sessions. Essential storage does not require opt-in consent and
            cannot be disabled in the preferences panel.
          </p>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3 flex items-center gap-2">
            <BarChart3 size={20} className="text-gta-pink" />
            2. OPTIONAL ANALYTICS (GOOGLE ANALYTICS 4)
          </h2>
          <p className="text-sm sm:text-base text-gray-300 mb-3">
            Google Analytics 4 (<code className="text-gray-200">G-DE10S64YR9</code>) is <strong>optional</strong> and
            disabled by default. Using Google Consent Mode v2, <code className="text-gray-200">analytics_storage</code>{' '}
            and all advertising consent signals (<code className="text-gray-200">ad_storage</code>,{' '}
            <code className="text-gray-200">ad_user_data</code>,{' '}
            <code className="text-gray-200">ad_personalization</code>) start as{' '}
            <code className="text-gray-200">denied</code>.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
            <li>If you reject optional cookies or have not yet made a choice, the GA4 script is not loaded.</li>
            <li>
              If you accept analytics, <code className="text-gray-200">analytics_storage</code> updates to{' '}
              <code className="text-gray-200">granted</code> (advertising signals stay{' '}
              <code className="text-gray-200">denied</code>) and GA4 measures public page views.
            </li>
            <li>
              <code className="text-gray-200">/admin</code> is always excluded from GA4 tracking.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3">
            3. STORAGE &amp; COOKIE INVENTORY
          </h2>
          <div className="space-y-3">
            {storageItems.map((item) => (
              <div key={item.name} className="p-4 rounded-xl bg-gta-dark/70 border border-gta-border">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <code className="text-sm font-semibold text-white">{item.name}</code>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-gta-card border border-gta-border text-gta-teal">
                    {item.category}
                  </span>
                </div>
                <div className="text-xs text-gray-400 mb-1.5">{item.type}</div>
                <p className="text-xs sm:text-sm text-gray-300">{item.purpose}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3">
            4. HOW TO REJECT, CHANGE, OR WITHDRAW CONSENT
          </h2>
          <p className="text-sm sm:text-base text-gray-300 mb-4">
            You can change your choice or withdraw previously granted analytics consent at any time by clicking{' '}
            <strong>Cookie Settings</strong> in the website footer or using the button below. Withdrawing consent sets{' '}
            <code className="text-gray-200">analytics_storage</code> back to <code className="text-gray-200">denied</code>{' '}
            and activates <code className="text-gray-200">ga-disable-G-DE10S64YR9</code> to stop subsequent analytics
            collection.
          </p>
          <CookieSettingsButton className="px-5 py-2.5 rounded-lg border border-gta-teal/80 bg-gta-teal/15 text-white text-sm font-medium hover:bg-gta-teal/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal" />
        </section>

        <section className="flex flex-wrap items-center gap-4 pt-2 border-t border-gta-border/60 text-xs sm:text-sm">
          <Link href="/privacy-policy" className="text-gta-teal underline underline-offset-4 hover:text-white">
            Read Privacy Policy
          </Link>
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-gta-teal underline underline-offset-4 hover:text-white"
          >
            <span>Google Privacy Policy</span>
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        </section>
      </article>
    </div>
  )
}
