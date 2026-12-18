import MapClientPage from './MapClientPage'
import { getPostBySlug } from '@/lib/posts'
import { SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata = {
  title: {
    absolute: 'GTA 6 Interactive Map – Leonida & Vice City Satellite Radar',
  },
  description:
    'Explore the full GTA 6 map of Leonida and Vice City. Interactive tactical GPS radar with confirmed landmarks, airports, precincts, and coordinate intel.',
  alternates: {
    canonical: `${SITE_URL}/map`,
  },
  openGraph: {
    title: 'GTA 6 Interactive Map – Leonida & Vice City Satellite Radar',
    description:
      'Explore the full GTA 6 map of Leonida and Vice City. Interactive tactical GPS radar with confirmed landmarks, airports, precincts, and coordinate intel.',
    url: `${SITE_URL}/map`,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/images/gta6-leonida-map.jpg',
        width: 1200,
        height: 630,
        alt: 'GTA 6 Interactive Map of Leonida and Vice City',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GTA 6 Interactive Map – Leonida & Vice City Satellite Radar',
    description:
      'Explore the full GTA 6 map of Leonida and Vice City. Interactive tactical GPS radar with confirmed landmarks, airports, precincts, and coordinate intel.',
    images: ['/images/gta6-leonida-map.jpg'],
  },
}

export const revalidate = 60

export default async function MapPage() {
  const mapLocationsArticle = await getPostBySlug('gta-6-map-locations', false)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/map#webpage`,
        url: `${SITE_URL}/map`,
        name: 'GTA 6 Interactive Map – Leonida & Vice City Satellite Radar',
        description:
          'Explore the full GTA 6 map of Leonida and Vice City. Interactive tactical GPS radar with confirmed landmarks, airports, precincts, and coordinate intel.',
        isPartOf: {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#website`,
          name: SITE_NAME,
          url: SITE_URL,
        },
        breadcrumb: {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: SITE_URL,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Interactive Map',
              item: `${SITE_URL}/map`,
            },
          ],
        },
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MapClientPage mapLocationsArticle={mapLocationsArticle} />
    </>
  )
}
