import { SITE_NAME } from '@/lib/site'

export default function manifest() {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description:
      'Independent GTA 6 resource covering news, guides, reported PS5 and Xbox cheat codes, vehicles, and Leonida map info.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0A0E1A',
    theme_color: '#0A0E1A',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
