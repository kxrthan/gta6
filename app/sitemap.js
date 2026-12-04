import { getPublishedPosts } from '@/lib/posts'
import { SITE_URL } from '@/lib/site'

export const revalidate = 60

function getLatestPostDate(posts) {
  let latestMs = null
  for (const post of posts) {
    const raw = post.updatedAt || post.publishedAt || post.date
    if (!raw) continue
    const ms = new Date(raw).getTime()
    if (!Number.isNaN(ms) && (latestMs === null || ms > latestMs)) {
      latestMs = ms
    }
  }
  return latestMs !== null ? new Date(latestMs) : null
}

export default async function sitemap() {
  const baseUrl = SITE_URL
  const allPosts = await getPublishedPosts(false)
  const publishedPosts = allPosts.filter(
    (post) => post.slug && String(post.status || '').toLowerCase() === 'published'
  )

  const latestBlogMod = getLatestPostDate(publishedPosts)
  const latestNewsMod = getLatestPostDate(
    publishedPosts.filter((p) => {
      const cat = p.category?.toLowerCase() || ''
      const tags = (p.tags || []).map((t) => String(t).toLowerCase().replace(/^#/, '').trim())
      return cat === 'news' || tags.includes('news') || tags.includes('new')
    })
  )
  const latestGuidesMod = getLatestPostDate(
    publishedPosts.filter((p) => {
      const cat = p.category?.toLowerCase() || ''
      const tags = (p.tags || []).map((t) => String(t).toLowerCase().replace(/^#/, '').trim())
      return cat === 'guides' || cat === 'guide' || tags.includes('guide') || tags.includes('guides')
    })
  )

  const staticRoutes = [
    {
      url: `${baseUrl}`,
      ...(latestBlogMod ? { lastModified: latestBlogMod } : {}),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog`,
      ...(latestBlogMod ? { lastModified: latestBlogMod } : {}),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/cheats`,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/vehicles`,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/news`,
      ...(latestNewsMod ? { lastModified: latestNewsMod } : {}),
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/guides`,
      ...(latestGuidesMod ? { lastModified: latestGuidesMod } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/characters`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/map`,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/about`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/contact`,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/cookie-policy`,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
  ]

  const postRoutes = publishedPosts.map((post) => {
    const rawMod = post.updatedAt || post.publishedAt || post.date
    const parsedMod = rawMod ? new Date(rawMod) : null
    const hasValidMod = parsedMod && !Number.isNaN(parsedMod.getTime())

    return {
      url: `${baseUrl}/blog/${post.slug}`,
      ...(hasValidMod ? { lastModified: parsedMod } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    }
  })

  return [...staticRoutes, ...postRoutes]
}
