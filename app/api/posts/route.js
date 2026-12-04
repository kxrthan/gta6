import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase, getSupabaseAdmin } from '@/lib/supabase'
import { getPostsFromDisk } from '@/lib/posts'
import { requireAdmin, sanitizeText } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const postsDirectory = path.join(process.cwd(), 'content', 'posts')
const ALLOWED_STATUSES = new Set(['Published', 'Draft'])

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const rawStatusFilter = searchParams.get('status') // 'Published', 'Draft', or null
    const auth = requireAdmin(request)

    // Unauthenticated callers may only view Published posts
    if (!auth.ok && rawStatusFilter && rawStatusFilter.toLowerCase() !== 'published') {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const effectiveStatusFilter = auth.ok ? rawStatusFilter : 'Published'
    const supabase = auth.ok ? getSupabaseAdmin() : getSupabase()

    if (supabase) {
      try {
        let query = supabase.from('posts').select('*').order('id', { ascending: false })
        if (effectiveStatusFilter) {
          query = query.ilike('status', effectiveStatusFilter)
        }

        const { data: rows, error } = await query
        if (!error && Array.isArray(rows)) {
          const posts = rows.map((r) => ({
            id: r.id,
            slug: r.slug,
            title: r.title,
            excerpt: r.excerpt || '',
            content: r.content || '',
            category: r.category || 'News',
            tags: r.tags
              ? Array.isArray(r.tags)
                ? r.tags
                : r.tags.split(',').map((t) => t.trim()).filter(Boolean)
              : [],
            coverImage: r.cover_image || '/images/posts/map-coords.jpg',
            coverMainCaption: r.cover_main_caption || '',
            coverSubCaption: r.cover_sub_caption || '',
            author: r.author || 'Vice City Reporter',
            readingTime: r.reading_time || '4 min read',
            featured: Boolean(r.featured),
            status: r.status || 'Published',
            views: '1,500',
            date: r.created_at
              ? new Date(r.created_at).toISOString().split('T')[0]
              : new Date().toISOString().split('T')[0],
          }))
          return NextResponse.json({ success: true, posts })
        }
      } catch (dbErr) {
        console.warn('Supabase posts fetch warning, using disk fallback:', dbErr.message)
      }
    }

    // Disk fallback only if Supabase is unconfigured or errored
    const diskPosts = getPostsFromDisk(auth.ok)
    const filtered = effectiveStatusFilter
      ? diskPosts.filter((p) => (p.status || 'Published').toLowerCase() === effectiveStatusFilter.toLowerCase())
      : diskPosts

    return NextResponse.json({ success: true, posts: filtered })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const {
      title,
      slug: customSlug,
      category = 'News',
      author = 'Vice City Reporter',
      excerpt = '',
      content = '',
      coverImage = '/images/posts/map-coords.jpg',
      coverMainCaption = '',
      coverSubCaption = '',
      tags = ['GTA 6', 'Vice City'],
      date = new Date().toISOString().split('T')[0],
      featured = false,
      readingTime = '4 min read',
      status = 'Published',
    } = body

    if (typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    const cleanTitle = sanitizeText(title, 200)
    const slugSource = typeof customSlug === 'string' && customSlug.trim() ? customSlug : cleanTitle
    const slug = slugSource
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 120)

    if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json({ error: 'Valid slug could not be generated from title' }, { status: 400 })
    }

    const normalizedStatus =
      typeof status === 'string' && status.trim().toLowerCase() === 'draft' ? 'Draft' : 'Published'
    if (!ALLOWED_STATUSES.has(normalizedStatus)) {
      return NextResponse.json({ error: 'Invalid post status' }, { status: 400 })
    }

    const cleanCategory = sanitizeText(String(category || 'News'), 60) || 'News'
    const cleanAuthor = sanitizeText(String(author || 'Vice City Reporter'), 100) || 'Vice City Reporter'
    const cleanExcerpt = sanitizeText(String(excerpt || ''), 500)
    const cleanContent = typeof content === 'string' ? content.slice(0, 200000) : ''
    const cleanCoverImage =
      typeof coverImage === 'string' && coverImage.trim()
        ? coverImage.trim().slice(0, 500)
        : '/images/posts/map-coords.jpg'
    const cleanMainCap = sanitizeText(String(coverMainCaption || ''), 200)
    const cleanSubCap = sanitizeText(String(coverSubCaption || ''), 200)
    const cleanReadingTime = sanitizeText(String(readingTime || '4 min read'), 40) || '4 min read'

    const tagArray = Array.isArray(tags)
      ? tags.map((t) => sanitizeText(String(t), 40)).filter(Boolean)
      : typeof tags === 'string'
        ? tags.split(',').map((t) => sanitizeText(t, 40)).filter(Boolean)
        : []
    const tagStr = tagArray.join(', ')

    // 1. SUPABASE IS THE PRIMARY SINGLE SOURCE OF TRUTH
    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const { error } = await supabase.from('posts').upsert(
          {
            slug,
            title: cleanTitle,
            excerpt: cleanExcerpt,
            content: cleanContent,
            category: cleanCategory,
            tags: tagStr,
            cover_image: cleanCoverImage,
            cover_main_caption: cleanMainCap,
            cover_sub_caption: cleanSubCap,
            author: cleanAuthor,
            reading_time: cleanReadingTime,
            featured: Boolean(featured),
            status: normalizedStatus,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'slug' }
        )

        if (!error) {
          dbSuccess = true
        } else {
          console.warn('Supabase posts save error:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase posts save error:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database write operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    // 2. Safe local file mirror (only in writable local development environment)
    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      try {
        if (!fs.existsSync(postsDirectory)) {
          fs.mkdirSync(postsDirectory, { recursive: true })
        }
        const frontmatter = {
          title: cleanTitle,
          date,
          excerpt: cleanExcerpt,
          category: cleanCategory,
          tags: tagArray,
          coverImage: cleanCoverImage,
          coverMainCaption: cleanMainCap,
          coverSubCaption: cleanSubCap,
          author: cleanAuthor,
          featured: Boolean(featured),
          readingTime: cleanReadingTime,
          status: normalizedStatus,
        }
        const fileContent = matter.stringify(cleanContent, frontmatter)
        const filePath = path.join(postsDirectory, `${slug}.mdx`)
        fs.writeFileSync(filePath, fileContent, 'utf8')
      } catch (fsErr) {
        console.warn('Filesystem sync skipped (environment is read-only):', fsErr.message)
      }
    }

    const savedPost = {
      slug,
      title: cleanTitle,
      excerpt: cleanExcerpt,
      content: cleanContent,
      category: cleanCategory,
      tags: tagArray,
      coverImage: cleanCoverImage,
      coverMainCaption: cleanMainCap,
      coverSubCaption: cleanSubCap,
      author: cleanAuthor,
      featured: Boolean(featured),
      readingTime: cleanReadingTime,
      status: normalizedStatus,
      date,
      persistedToDb: dbSuccess,
    }

    try {
      revalidatePath('/')
      revalidatePath('/blog')
      revalidatePath(`/blog/${slug}`)
      revalidatePath('/news')
      revalidatePath('/guides')
      revalidatePath('/sitemap.xml')
      revalidatePath('/rss.xml')
    } catch (e) {}

    return NextResponse.json({
      success: true,
      slug,
      post: savedPost,
    })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { searchParams } = new URL(request.url)
    const slug = (searchParams.get('slug') || '').trim()

    if (!slug) {
      return NextResponse.json({ error: 'Slug is required' }, { status: 400 })
    }

    if (!/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json({ error: 'Invalid slug format' }, { status: 400 })
    }

    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const { error } = await supabase.from('posts').delete().eq('slug', slug)
        if (!error) {
          dbSuccess = true
        } else {
          console.warn('Supabase posts delete warning:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase posts delete warning:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database delete operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      try {
        const mdxPath = path.join(postsDirectory, `${slug}.mdx`)
        const mdPath = path.join(postsDirectory, `${slug}.md`)
        if (fs.existsSync(mdxPath)) fs.unlinkSync(mdxPath)
        else if (fs.existsSync(mdPath)) fs.unlinkSync(mdPath)
      } catch (fsErr) {
        console.warn('Filesystem unlink skipped:', fsErr.message)
      }
    }

    try {
      revalidatePath('/')
      revalidatePath('/blog')
      revalidatePath(`/blog/${slug}`)
      revalidatePath('/news')
      revalidatePath('/guides')
      revalidatePath('/sitemap.xml')
      revalidatePath('/rss.xml')
    } catch (e) {}

    return NextResponse.json({ success: true, slug })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
