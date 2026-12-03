'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Lock, BarChart3, X } from 'lucide-react'
import { useConsent } from '@/components/analytics/ConsentContext'

export default function CookiePreferencesModal() {
  const {
    consent,
    isPreferencesOpen,
    closePreferences,
    acceptAll,
    rejectOptional,
    savePreferences,
  } = useConsent()

  const [analyticsDraft, setAnalyticsDraft] = useState(false)
  const closeBtnRef = useRef(null)

  useEffect(() => {
    if (isPreferencesOpen) {
      setAnalyticsDraft(Boolean(consent?.analytics === true))
      closeBtnRef.current?.focus()
    }
  }, [isPreferencesOpen, consent])

  useEffect(() => {
    if (!isPreferencesOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closePreferences()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPreferencesOpen, closePreferences])

  if (!isPreferencesOpen) {
    return null
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePreferences()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-prefs-title"
        aria-describedby="cookie-prefs-desc"
        className="w-full max-w-xl bg-gta-navy border border-gta-border rounded-2xl shadow-2xl shadow-black overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-gta-border/70">
          <div>
            <h2 id="cookie-prefs-title" className="font-heading text-2xl text-white tracking-wide">
              COOKIE PREFERENCES
            </h2>
            <p id="cookie-prefs-desc" className="text-xs sm:text-sm text-gray-300 font-body mt-1">
              Manage your privacy choices for GTA 6 Nexa. Optional analytics stays disabled unless you opt in.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closePreferences}
            aria-label="Close cookie preferences"
            className="p-2 rounded-lg border border-gta-border bg-gta-card text-gray-300 hover:text-white hover:border-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {/* Essential Storage */}
          <div className="p-4 rounded-xl bg-gta-card/80 border border-gta-border">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <Lock size={16} className="text-gta-teal flex-shrink-0" aria-hidden="true" />
                <h3 className="font-heading text-lg text-white tracking-wide">Essential Storage</h3>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gta-teal/15 text-gta-teal border border-gta-teal/40">
                Always enabled
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-300 font-body leading-relaxed">
              Supports core website functionality such as saving your consent preferences, splash screen session state,
              and secure admin authentication cookies. Essential storage cannot be disabled.
            </p>
          </div>

          {/* Analytics */}
          <div className="p-4 rounded-xl bg-gta-card/80 border border-gta-border">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-gta-pink flex-shrink-0" aria-hidden="true" />
                <h3 id="analytics-toggle-label" className="font-heading text-lg text-white tracking-wide">
                  Analytics
                </h3>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={analyticsDraft}
                aria-labelledby="analytics-toggle-label"
                onClick={() => setAnalyticsDraft((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy ${
                  analyticsDraft
                    ? 'bg-gta-teal/30 border-gta-teal'
                    : 'bg-gta-dark border-gray-500'
                }`}
              >
                <span className="sr-only">Enable Google Analytics 4</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                    analyticsDraft ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-gray-300 font-body leading-relaxed">
              Optional. Google Analytics 4 (<code className="text-gray-200">G-DE10S64YR9</code>) measures website usage
              and public page views to help us improve content and site performance. Disabled by default.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 font-body pt-1">
            <Link
              href="/privacy-policy"
              onClick={closePreferences}
              className="underline underline-offset-4 hover:text-gta-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded"
            >
              Privacy Policy
            </Link>
            <Link
              href="/cookie-policy"
              onClick={closePreferences}
              className="underline underline-offset-4 hover:text-gta-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded"
            >
              Cookie Policy
            </Link>
          </div>
        </div>

        <div className="p-5 sm:p-6 border-t border-gta-border/70 bg-gta-dark/60 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={rejectOptional}
            className="px-4 py-2.5 rounded-lg border border-gray-500/70 bg-gta-card text-white text-sm font-medium hover:border-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy"
          >
            Reject optional
          </button>
          <button
            type="button"
            onClick={() => savePreferences(analyticsDraft)}
            className="px-4 py-2.5 rounded-lg border border-gray-500/70 bg-gta-card text-white text-sm font-medium hover:border-gta-teal hover:text-gta-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal focus-visible:ring-offset-2 focus-visible:ring-offset-gta-navy"
          >
            Save preferences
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
  )
}
