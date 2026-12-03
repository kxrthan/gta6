'use client'

import { useConsent } from '@/components/analytics/ConsentContext'

export default function CookieSettingsButton({ className = '' }) {
  const { openPreferences } = useConsent()

  return (
    <button
      type="button"
      onClick={openPreferences}
      className={
        className ||
        'text-gray-400 hover:text-gta-teal transition-colors text-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gta-teal rounded'
      }
    >
      Cookie Settings
    </button>
  )
}
