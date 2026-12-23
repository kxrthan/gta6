'use client'

import { GoogleAnalytics } from '@next/third-parties/google'
import { GA_MEASUREMENT_ID, useConsent } from '@/components/analytics/ConsentContext'

/**
 * Conservative Consent Mode v2 gate for GA4:
 * - Never loads the GA4 script or sends events before explicit opt-in.
 * - Only loads on production builds served from the canonical gta6nexa.com host.
 * - Excludes localhost, 127.0.0.1, preview deployments, and /admin routes.
 * - Keeps analytics_storage denied and ga-disable synchronized when consent is withdrawn.
 */
export default function GoogleAnalyticsGate() {
  const { shouldLoadAnalytics, isAdminRoute } = useConsent()

  if (isAdminRoute || !shouldLoadAnalytics) {
    return null
  }

  return <GoogleAnalytics gaId={GA_MEASUREMENT_ID} />
}
