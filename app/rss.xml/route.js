import RSS from 'rss'
import { getPublishedPosts } from '@/lib/posts'
import { SITE_NAME, SITE_URL, DEFAULT_OG_IMAGE } from '@/lib/site'

export async function GET() {
  const baseUrl = SITE_URL
  const posts = await getPublishedPosts()

  const feed = new RSS({
    title: `${SITE_NAME} | Daily Vice City News, Cheats & Intel`,
    description: 'Your ultimate unofficial source for daily GTA 6 news, cheats, guides, and Vice City dispatches.',
    feed_url: `${baseUrl}/rss.xml`,
    site_url: baseUrl,
    image_url: `${baseUrl}${DEFAULT_OG_IMAGE}`,
    managingEditor: `editor@gta6nexa.com (${SITE_NAME} Editorial)`,
    webMaster: 'admin@gta6nexa.com',
    copyright: `${new Date().getFullYear()} ${SITE_NAME}`,
    language: 'en-US',
    pubDate: new Date().toUTCString(),
    ttl: 60,
  })

  posts.forEach((post) => {
    feed.item({
      title: post.title,
      description: post.excerpt,
      url: `${baseUrl}/blog/${post.slug}`,
      guid: post.slug,
      categories: [post.category, ...(post.tags || [])],
      author: post.author || 'Vice City Reporter',
      date: new Date(post.date || new Date()),
    })
  })

  return new Response(feed.xml({ indent: true }), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 's-maxage=3600, stale-while-revalidate',
    },
  })
}
