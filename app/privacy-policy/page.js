import Link from 'next/link'
import { Shield, Lock, BarChart3, Database, ExternalLink } from 'lucide-react'
import CookieSettingsButton from '@/components/analytics/CookieSettingsButton'
import { SITE_NAME, SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site'

const baseUrl = SITE_URL

export const metadata = {
  title: 'Privacy Policy',
  description:
    `Privacy Policy for ${SITE_NAME}: details on optional Google Analytics 4 usage, contact and newsletter submissions, essential storage, and third-party infrastructure providers.`,
  alternates: {
    canonical: `${baseUrl}/privacy-policy`,
  },
  openGraph: {
    title: `Privacy Policy | ${SITE_NAME}`,
    description:
      `Learn how ${SITE_NAME} handles optional analytics consent, contact form submissions, newsletter subscriptions, and essential storage.`,
    url: `${baseUrl}/privacy-policy`,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} Privacy Policy`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Privacy Policy | ${SITE_NAME}`,
    description:
      `Learn how ${SITE_NAME} handles optional analytics consent, contact form submissions, newsletter subscriptions, and essential storage.`,
    images: [DEFAULT_OG_IMAGE],
  },
}

const thirdPartyProviders = [
  {
    name: 'Google Analytics 4 (Measurement ID: G-DE10S64YR9)',
    purpose: 'Optional public page-view and website usage measurement. Loaded only after explicit opt-in consent.',
    url: 'https://policies.google.com/privacy',
    extraUrl: 'https://policies.google.com/technologies/partner-sites',
    extraLabel: 'How Google uses data when you use partner sites',
  },
  {
    name: 'Supabase (PostgreSQL & Storage)',
    purpose: 'Stores published site content, uploaded media assets, contact form submissions, and newsletter subscriber records.',
    url: 'https://supabase.com/privacy',
  },
  {
    name: 'Upstash (Redis REST)',
    purpose: 'Enforces IP-based rate limiting on login, contact form, and newsletter subscription API endpoints.',
    url: 'https://upstash.com/trust/privacy.pdf',
  },
  {
    name: 'Vercel',
    purpose: 'Hosts and serves the Next.js web application and API routes.',
    url: 'https://vercel.com/legal/privacy-policy',
  },
]

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <header className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-gta-teal/40 bg-gta-teal/10 text-gta-teal text-xs font-heading tracking-[0.25em] mb-4">
          <Shield size={14} />
          TRANSPARENCY &amp; DATA NOTICE
        </div>
        <h1 className="font-heading text-5xl sm:text-7xl text-white tracking-wide mb-4">
          PRIVACY <span className="gradient-text">POLICY</span>
        </h1>
        <p className="text-gray-400 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto font-body">
          This notice describes the data, storage mechanisms, and third-party services used by GTA 6 Nexa based on the
          live website implementation.
        </p>
      </header>

      <article className="card-gta p-6 sm:p-10 space-y-8 text-gray-300 font-body leading-relaxed">
        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3 flex items-center gap-2">
            <BarChart3 size={20} className="text-gta-pink" />
            1. OPTIONAL ANALYTICS (GOOGLE ANALYTICS 4)
          </h2>
          <p className="text-sm sm:text-base text-gray-300 mb-3">
            GTA 6 Nexa uses Google Analytics 4 (<code className="text-gray-200">G-DE10S64YR9</code>) to measure
            aggregate website usage and public page views so we can understand which guides, news dispatches, and tools
            are helpful to visitors.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
            <li>
              <strong>Opt-in by default:</strong> Google Consent Mode v2 initializes{' '}
              <code className="text-gray-200">analytics_storage</code>, <code className="text-gray-200">ad_storage</code>,{' '}
              <code className="text-gray-200">ad_user_data</code>, and{' '}
              <code className="text-gray-200">ad_personalization</code> to <code className="text-gray-200">denied</code>.
              No GA4 script is loaded and no analytics requests are sent unless you explicitly opt in.
            </li>
            <li>
              <strong>No advertising tracking:</strong> Advertising and marketing storage remain denied even when you
              enable analytics.
            </li>
            <li>
              <strong>Admin exclusion:</strong> The <code className="text-gray-200">/admin</code> route is excluded from
              Google Analytics tracking.
            </li>
            <li>
              <strong>Reject, change, or withdraw consent:</strong> You can choose <em>Reject optional</em> or{' '}
              <em>Customize</em> on the consent banner, or reopen{' '}
              <CookieSettingsButton className="underline underline-offset-4 text-gta-teal hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded" />{' '}
              at any time to withdraw consent.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3 flex items-center gap-2">
            <Database size={20} className="text-gta-teal" />
            2. INFORMATION YOU SUBMIT DIRECTLY
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300">
            <li>
              <strong>Contact Form (<code className="text-gray-200">/contact</code>):</strong> When you submit a message,
              your name, email address, category, optional subject, and message are sent to{' '}
              <code className="text-gray-200">/api/contact</code> and stored in the Supabase{' '}
              <code className="text-gray-200">contact_submissions</code> table (and email/source is synced to{' '}
              <code className="text-gray-200">subscribers</code>).
            </li>
            <li>
              <strong>Newsletter Subscription:</strong> When you subscribe via the newsletter form, your email address
              and submission source are sent to <code className="text-gray-200">/api/subscribers</code> and stored in the
              Supabase <code className="text-gray-200">subscribers</code> table.
            </li>
            <li>
              <strong>Abuse Prevention &amp; Rate Limiting:</strong> Requests to{' '}
              <code className="text-gray-200">/api/contact</code>,{' '}
              <code className="text-gray-200">/api/subscribers</code>, and{' '}
              <code className="text-gray-200">/api/auth/login</code> check your request IP address against temporary,
              expiring Upstash Redis rate-limit counters.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3 flex items-center gap-2">
            <Lock size={20} className="text-gta-purple" />
            3. ESSENTIAL BROWSER STORAGE &amp; COOKIES
          </h2>
          <p className="text-sm text-gray-300 mb-3">
            The website uses essential first-party browser storage required for core functionality and saving your
            consent preference. For full technical details, see our{' '}
            <Link
              href="/cookie-policy"
              className="text-gta-teal underline underline-offset-4 hover:text-white"
            >
              Cookie Policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="font-heading text-2xl text-white tracking-wide mb-3">
            4. THIRD-PARTY INFRASTRUCTURE PROVIDERS
          </h2>
          <div className="space-y-3">
            {thirdPartyProviders.map((provider) => (
              <div key={provider.name} className="p-4 rounded-xl bg-gta-dark/70 border border-gta-border">
                <div className="font-semibold text-white text-sm mb-1">{provider.name}</div>
                <p className="text-xs sm:text-sm text-gray-300 mb-2">{provider.purpose}</p>
                <div className="flex flex-wrap gap-4 text-xs">
                  <a
                    href={provider.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-gta-teal hover:underline"
                  >
                    <span>Official Privacy Policy</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                  {provider.extraUrl && (
                    <a
                      href={provider.extraUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-gta-teal hover:underline"
                    >
                      <span>{provider.extraLabel}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="p-4 rounded-xl bg-gta-card/60 border border-gta-border/80 text-xs sm:text-sm text-gray-300">
          <h2 className="font-heading text-lg text-yellow-400 tracking-wide mb-1.5">
            5. OWNER DETAILS &amp; RETENTION CONFIRMATION
          </h2>
          <p>
            Data retention periods, legal operator contact details, and jurisdiction-specific rights procedures are
            determined by the website owner and should be confirmed directly with the site operator via the{' '}
            <Link href="/contact" className="text-gta-teal underline underline-offset-4 hover:text-white">
              Contact page
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  )
}
