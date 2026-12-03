'use client'

import { useEffect, useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'
import { GoogleAnalytics } from '@next/third-parties/google'

const GA_MEASUREMENT_ID = 'G-DE10S64YR9'
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

/**
 * Loads Google Analytics 4 across public routes while excluding /admin
 * so admin dashboard and login activity are never tracked.
 */
export default function GoogleAnalyticsGate() {
  const pathname = usePathname()
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'))

  useIsomorphicLayoutEffect(() => {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = isAdminRoute
  }, [isAdminRoute])

  if (isAdminRoute) {
    return null
  }

  return <GoogleAnalytics gaId={GA_MEASUREMENT_ID} />
}
