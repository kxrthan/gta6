'use client'

import Link from 'next/link'
import { ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { useConsent } from '@/components/analytics/ConsentContext'

export default function CookieConsentBanner() {
  const { isBannerVisible, acceptAll, rejectOptional, openPreferences } = useConsent()

  if (!isBannerVisible) {
    return null
  }

  return (
    <section
      role="region"
      aria-label="Cookie consent"
      aria-describedby="cookie-banner-description"
      className="fixed bottom-4 left-4 right-4 z-[90] max-w-5xl mx-auto"
    >
      <div className="bg-gta-navy/95 backdrop-blur-xl border border-gta-border rounded-2xl shadow-2xl shadow-black/80 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-gta-teal font-heading text-sm tracking-widest uppercase">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Privacy &amp; Cookie Preferences</span>
            </div>
            <p id="cookie-banner-description" className="text-sm text-gray-200 font-body leading-relaxed">
              We use essential storage to operate this website. With your permission, Google Analytics helps us
              understand how visitors use the website so we can improve it.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 font-body pt-0.5">
              <Link
                href="/privacy-policy"
                className="underline underline-offset-4 hover:text-gta-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded"
              >
                Privacy Policy
              </Link>
              <Link
                href="/cookie-policy"
                className="underline underline-offset-4 hover:text-gta-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded"
              >
                Cookie Policy
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={rejectOptional}
              className="px-4 py-2.5 rounded-lg border border-gray-500/70 bg-gta-card text-white text-sm font-medium hover:border-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy"
            >
              Reject optional
            </button>
            <button
              type="button"
              onClick={openPreferences}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-gray-500/70 bg-gta-card text-white text-sm font-medium hover:border-gta-teal hover:text-gta-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy"
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              <span>Customize</span>
            </button>
            <button
              type="button"
              onClick={acceptAll}
              className="px-4 py-2.5 rounded-lg border border-gta-teal/80 bg-gta-teal/15 text-white text-sm font-medium hover:bg-gta-teal/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy"
            >
              Accept all
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
