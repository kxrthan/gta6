'use client'

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

export const GA_MEASUREMENT_ID = 'G-DE10S64YR9'
export const CANONICAL_ANALYTICS_HOSTNAME = 'gta6nexa.com'
export const CONSENT_STORAGE_KEY = 'gta6nexa_cookie_consent'
export const CONSENT_POLICY_VERSION = '1.0'

export function isCanonicalProductionHost() {
  if (process.env.NODE_ENV !== 'production' || typeof window === 'undefined') {
    return false
  }
  return window.location.hostname === CANONICAL_ANALYTICS_HOSTNAME
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

const ConsentContext = createContext(null)

function pushGtag() {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // Push Arguments objects to match Google tag specification
      window.dataLayer.push(arguments)
    }
  }
  window.gtag.apply(null, arguments)
}

function ensureConsentDefaults() {
  if (typeof window === 'undefined') return
  if (!window.__gaConsentDefaultInitialized) {
    pushGtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    window.__gaConsentDefaultInitialized = true
  }
}

function applyGoogleConsentState(analyticsGranted, isAdminRoute, canonicalHostAllowed = isCanonicalProductionHost()) {
  if (typeof window === 'undefined') return
  ensureConsentDefaults()

  const shouldEnableAnalytics = Boolean(canonicalHostAllowed && analyticsGranted && !isAdminRoute)
  window[`ga-disable-${GA_MEASUREMENT_ID}`] = !shouldEnableAnalytics

  pushGtag('consent', 'update', {
    analytics_storage: shouldEnableAnalytics ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
}

function readStoredConsent() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.analytics !== 'boolean' ||
      !['accepted', 'rejected', 'customized'].includes(parsed.choice) ||
      typeof parsed.timestamp !== 'string' ||
      parsed.version !== CONSENT_POLICY_VERSION
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeStoredConsent(choice, analytics) {
  const record = {
    choice,
    analytics: Boolean(analytics),
    timestamp: new Date().toISOString(),
    version: CONSENT_POLICY_VERSION,
  }
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Ignore storage quota / private mode write failures cleanly
  }
  return record
}

export function ConsentProvider({ children }) {
  const pathname = usePathname()
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'))

  const [hydrated, setHydrated] = useState(false)
  const [isCanonicalHost, setIsCanonicalHost] = useState(false)
  const [consent, setConsent] = useState(null)
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false)

  // Hydrate persisted first-party consent preference once on mount
  useIsomorphicLayoutEffect(() => {
    ensureConsentDefaults()
    const allowedHost = isCanonicalProductionHost()
    setIsCanonicalHost(allowedHost)
    const stored = readStoredConsent()
    setConsent(stored)
    setHydrated(true)
  }, [])

  // Keep Google Consent Mode & ga-disable flag synchronized with route, host & consent changes
  useIsomorphicLayoutEffect(() => {
    if (!hydrated) return
    applyGoogleConsentState(Boolean(consent?.analytics), isAdminRoute, isCanonicalHost)
  }, [hydrated, consent, isAdminRoute, isCanonicalHost])

  const acceptAll = useCallback(() => {
    const next = writeStoredConsent('accepted', true)
    setConsent(next)
    applyGoogleConsentState(true, isAdminRoute, isCanonicalHost)
    setIsPreferencesOpen(false)
  }, [isAdminRoute, isCanonicalHost])

  const rejectOptional = useCallback(() => {
    const next = writeStoredConsent('rejected', false)
    setConsent(next)
    applyGoogleConsentState(false, isAdminRoute, isCanonicalHost)
    setIsPreferencesOpen(false)
  }, [isAdminRoute, isCanonicalHost])

  const savePreferences = useCallback(
    (analyticsEnabled) => {
      const enabled = Boolean(analyticsEnabled)
      const next = writeStoredConsent('customized', enabled)
      setConsent(next)
      applyGoogleConsentState(enabled, isAdminRoute, isCanonicalHost)
      setIsPreferencesOpen(false)
    },
    [isAdminRoute, isCanonicalHost]
  )

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true)
  }, [])

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false)
  }, [])

  const analyticsGranted = Boolean(hydrated && !isAdminRoute && consent?.analytics === true)
  const shouldLoadAnalytics = Boolean(analyticsGranted && isCanonicalHost)
  const isBannerVisible = Boolean(hydrated && !isAdminRoute && consent === null && !isPreferencesOpen)

  return (
    <ConsentContext.Provider
      value={{
        hydrated,
        consent,
        analyticsGranted,
        isCanonicalHost,
        shouldLoadAnalytics,
        isAdminRoute,
        isBannerVisible,
        isPreferencesOpen,
        acceptAll,
        rejectOptional,
        savePreferences,
        openPreferences,
        closePreferences,
      }}
    >
      {children}
    </ConsentContext.Provider>
  )
}

export function useConsent() {
  const ctx = useContext(ConsentContext)
  if (!ctx) {
    throw new Error('useConsent must be used within a ConsentProvider')
  }
  return ctx
}
