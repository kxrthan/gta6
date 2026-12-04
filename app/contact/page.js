import ContactClientPage from './ContactClientPage'
import { SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata = {
  title: {
    absolute: `Contact ${SITE_NAME} – Submit News Tips & Feedback`,
  },
  description:
    `Contact the ${SITE_NAME} editorial team. Submit verified GTA 6 news tips, cheat code corrections, partnership inquiries, or general feedback.`,
  alternates: {
    canonical: `${SITE_URL}/contact`,
  },
  openGraph: {
    title: `Contact ${SITE_NAME} – Submit News Tips & Feedback`,
    description:
      `Contact the ${SITE_NAME} editorial team. Submit verified GTA 6 news tips, cheat code corrections, partnership inquiries, or general feedback.`,
    url: `${SITE_URL}/contact`,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/images/gta6-hero.jpg',
        width: 1200,
        height: 630,
        alt: `Contact ${SITE_NAME} Editorial Office`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Contact ${SITE_NAME} – Submit News Tips & Feedback`,
    description:
      `Contact the ${SITE_NAME} editorial team. Submit verified GTA 6 news tips, cheat code corrections, partnership inquiries, or general feedback.`,
    images: ['/images/gta6-hero.jpg'],
  },
}

export const revalidate = 60

export default function ContactPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ContactPage',
        '@id': `${SITE_URL}/contact#webpage`,
        url: `${SITE_URL}/contact`,
        name: `Contact ${SITE_NAME} – Submit News Tips & Feedback`,
        description:
          `Contact the ${SITE_NAME} editorial team. Submit verified GTA 6 news tips, cheat code corrections, partnership inquiries, or general feedback.`,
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
              name: 'Contact',
              item: `${SITE_URL}/contact`,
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
      <ContactClientPage />
    </>
  )
}
