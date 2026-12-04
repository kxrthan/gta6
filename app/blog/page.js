import { getPublishedPosts, getAllCategories } from '@/lib/posts'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import BlogClientPage from './BlogClientPage'

export const metadata = {
  title: {
    absolute: 'GTA 6 Blog & Daily Dispatches | News, Guides & Vice City Intel',
  },
  description:
    'Read the latest daily GTA 6 blog posts, trailer analysis, mission guides, and Vice City gameplay tips from verified sources.',
  alternates: {
    canonical: `${SITE_URL}/blog`,
  },
  openGraph: {
    title: 'GTA 6 Blog & Daily Dispatches | News, Guides & Vice City Intel',
    description:
      'Read the latest daily GTA 6 blog posts, trailer analysis, mission guides, and Vice City gameplay tips from verified sources.',
    url: `${SITE_URL}/blog`,
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/images/posts/map-coords.jpg',
        width: 1200,
        height: 630,
        alt: 'GTA 6 Blog and Daily Dispatches',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GTA 6 Blog & Daily Dispatches | News, Guides & Vice City Intel',
    description:
      'Read the latest daily GTA 6 blog posts, trailer analysis, mission guides, and Vice City gameplay tips from verified sources.',
    images: ['/images/posts/map-coords.jpg'],
  },
}

export const revalidate = 60

export default async function BlogPage() {
  const posts = await getPublishedPosts()
  const categories = ['All', ...(await getAllCategories())]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/blog#webpage`,
        url: `${SITE_URL}/blog`,
        name: 'GTA 6 Blog & Daily Dispatches | News, Guides & Vice City Intel',
        description:
          'Read the latest daily GTA 6 blog posts, trailer analysis, mission guides, and Vice City gameplay tips from verified sources.',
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
              name: 'Blog',
              item: `${SITE_URL}/blog`,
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
      <BlogClientPage posts={posts} categories={categories} />
    </>
  )
}
