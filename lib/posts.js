import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import readingTime from 'reading-time'
import { getSupabase } from '@/lib/supabase'

const postsDirectory = path.join(process.cwd(), 'content', 'posts')

// Helper: Read posts from local filesystem (fallback and static build seed)
export function getPostsFromDisk(includeDrafts = false) {
  if (!fs.existsSync(postsDirectory)) return []

  const fileNames = fs.readdirSync(postsDirectory).filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))

  const posts = fileNames.map((fileName) => {
    const slug = fileName.replace(/\.(mdx|md)$/, '')
    const fullPath = path.join(postsDirectory, fileName)
    const fileContents = fs.readFileSync(fullPath, 'utf8')
    const { data, content } = matter(fileContents)
    const rt = readingTime(content)

    const createdIso = data.date ? new Date(data.date).toISOString() : null
    const updatedIso = data.updatedAt ? new Date(data.updatedAt).toISOString() : createdIso

    return {
      slug,
      content,
      ...data,
      status: data.status || 'Published',
      readingTime: data.readingTime || rt.text,
      date: data.date ? String(data.date) : null,
      publishedAt: createdIso,
      updatedAt: updatedIso,
    }
  })

  const filtered = includeDrafts
    ? posts
    : posts.filter((p) => (p.status || 'Published').toLowerCase() === 'published')

  return filtered.sort((a, b) => new Date(b.date) - new Date(a.date))
}

export function getPostBySlugFromDisk(slug, includeDrafts = false) {
  const fullPath = path.join(postsDirectory, `${slug}.mdx`)
  const mdPath = path.join(postsDirectory, `${slug}.md`)

  let filePath = null
  if (fs.existsSync(fullPath)) filePath = fullPath
  else if (fs.existsSync(mdPath)) filePath = mdPath
  else return null

  const fileContents = fs.readFileSync(filePath, 'utf8')
  const { data, content } = matter(fileContents)
  const rt = readingTime(content)
  const status = data.status || 'Published'

  if (!includeDrafts && status.toLowerCase() !== 'published') {
    return null
  }

  const createdIso = data.date ? new Date(data.date).toISOString() : null
  const updatedIso = data.updatedAt ? new Date(data.updatedAt).toISOString() : createdIso

  return {
    slug,
    content,
    ...data,
    status,
    readingTime: data.readingTime || rt.text,
    date: data.date ? String(data.date) : null,
    publishedAt: createdIso,
    updatedAt: updatedIso,
  }
}

// -------------------------------------------------------------
// DATABASE SINGLE SOURCE OF TRUTH (SUPABASE POSTGRES)
// -------------------------------------------------------------

function formatDbPost(row) {
  const content = row.content || ''
  const rt = row.reading_time || readingTime(content).text

  let tagsArray = []
  if (Array.isArray(row.tags)) {
    tagsArray = row.tags
  } else if (typeof row.tags === 'string' && row.tags.trim()) {
    tagsArray = row.tags.split(',').map((t) => t.trim()).filter(Boolean)
  }

  const createdIso = row.created_at ? new Date(row.created_at).toISOString() : null
  const updatedIso = row.updated_at ? new Date(row.updated_at).toISOString() : createdIso

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt || '',
    content,
    category: row.category || 'News',
    tags: tagsArray,
    coverImage: row.cover_image || '/images/posts/map-coords.jpg',
    coverMainCaption: row.cover_main_caption || '',
    coverSubCaption: row.cover_sub_caption || '',
    author: row.author || 'Vice City Reporter',
    readingTime: rt,
    featured: Boolean(row.featured),
    status: row.status || 'Published',
    date: createdIso ? createdIso.split('T')[0] : null,
    publishedAt: createdIso,
    updatedAt: updatedIso,
  }
}

export async function getPublishedPosts(includeDrafts = false) {
  const supabase = getSupabase()
  if (supabase) {
    try {
      let query = supabase.from('posts').select('*').order('id', { ascending: false })
      if (!includeDrafts) {
        query = query.ilike('status', 'published')
      }
      const { data, error } = await query
      if (!error && data && data.length > 0) {
        const filteredRows = includeDrafts
          ? data
          : data.filter((row) => String(row.status || '').toLowerCase() === 'published')
        return filteredRows.map(formatDbPost)
      }
      if (error) {
        console.warn('Supabase posts query warning:', error.message)
      }
    } catch (err) {
      console.warn('Supabase posts query failed, falling back to disk:', err.message)
    }
  }

  return getPostsFromDisk(includeDrafts)
}

export async function getPostBySlug(slug, includeDrafts = false) {
  if (!slug) return null

  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data, error } = await supabase.from('posts').select('*').eq('slug', slug).maybeSingle()
      if (!error && data) {
        const post = formatDbPost(data)
        if (!includeDrafts && post.status.toLowerCase() !== 'published') {
          return null
        }
        return post
      }
      if (error) {
        console.warn('Supabase getPostBySlug warning:', error.message)
      }
    } catch (err) {
      console.warn('Supabase getPostBySlug failed, falling back to disk:', err.message)
    }
  }

  return getPostBySlugFromDisk(slug, includeDrafts)
}

export async function getFeaturedPost() {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .ilike('status', 'published')
        .eq('featured', true)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!error && data) {
        return formatDbPost(data)
      }

      const { data: anyPost, error: anyErr } = await supabase
        .from('posts')
        .select('*')
        .ilike('status', 'published')
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!anyErr && anyPost) {
        return formatDbPost(anyPost)
      }
    } catch (err) {
      console.warn('Supabase getFeaturedPost failed, falling back to disk:', err.message)
    }
  }

  const posts = getPostsFromDisk(false)
  return posts.find((p) => p.featured) || posts[0] || null
}

export async function getPostsByCategory(category) {
  const posts = await getPublishedPosts()
  return posts.filter((p) => p.category?.toLowerCase() === category.toLowerCase())
}

export async function getAllCategories() {
  const posts = await getPublishedPosts()
  const cats = [...new Set(posts.map((p) => p.category).filter(Boolean))]
  return cats
}

export async function getAllTags() {
  const posts = await getPublishedPosts()
  const tags = posts.flatMap((p) => p.tags || [])
  return [...new Set(tags)]
}

// Synchronous wrapper maintained for backwards compatibility
export function getAllPosts(includeDrafts = false) {
  return getPostsFromDisk(includeDrafts)
}
