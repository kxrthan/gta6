import { NextResponse } from 'next/server'
import path from 'path'
import crypto from 'crypto'
import { getSupabaseAdmin } from '@/lib/supabase'
import { uploadMedia, deleteMedia } from '@/lib/storage'
import { requireAdmin } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

const ALLOWED_MIME_TYPES = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/avif': ['.avif'],
}

const FORBIDDEN_EXTENSIONS = [
  '.php', '.phtml', '.php3', '.php4', '.php5', '.phps',
  '.exe', '.sh', '.bat', '.cmd', '.com', '.vbs', '.js', '.mjs',
  '.html', '.htm', '.svg', '.xml', '.cgi', '.pl', '.py',
]

// Verify file magic bytes against actual content to prevent disguised executables
function verifyImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }

  // WebP: RIFF .... WEBP
  const riff = buffer.toString('ascii', 0, 4)
  const webp = buffer.toString('ascii', 8, 12)
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp'
  }

  // AVIF: .... ftyp avif / avis / mif1
  const ftyp = buffer.toString('ascii', 4, 8)
  const brand = buffer.toString('ascii', 8, 12)
  if (ftyp === 'ftyp' && (brand === 'avif' || brand === 'avis' || brand === 'mif1')) {
    return 'image/avif'
  }

  return null
}

export async function POST(req) {
  try {
    const auth = requireAdmin(req)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const formData = await req.formData()
    const file = formData.get('file')

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const rawExt = path.extname(file.name || '').toLowerCase()

    // 1. Block executable and forbidden extensions
    if (FORBIDDEN_EXTENSIONS.includes(rawExt)) {
      return NextResponse.json(
        { error: 'Security alert: Executable and script file uploads are strictly forbidden.' },
        { status: 403 }
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())

    // 2. Enforce file size limit
    if (buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File size exceeds the 5 MB limit (Received ${(buffer.length / 1024 / 1024).toFixed(2)} MB)` },
        { status: 400 }
      )
    }

    // 3. Inspect magic bytes for true content type
    const detectedMime = verifyImageMagicBytes(buffer)
    if (!detectedMime || !ALLOWED_MIME_TYPES[detectedMime]) {
      return NextResponse.json(
        { error: 'Invalid file format. Only verified JPEG, PNG, WebP, and AVIF images are permitted.' },
        { status: 400 }
      )
    }

    // 4. Generate unique, collision-proof filename (prevents overwrites)
    const ext =
      rawExt && ALLOWED_MIME_TYPES[detectedMime].includes(rawExt)
        ? rawExt
        : ALLOWED_MIME_TYPES[detectedMime][0]

    const originalName = file.name || 'image'
    const cleanBase = path
      .basename(originalName, path.extname(originalName))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 30)

    const randomSuffix = crypto.randomBytes(8).toString('hex')
    const fileName = `${Date.now()}-${randomSuffix}-${cleanBase || 'upload'}${ext}`

    // 5. Upload via Supabase Storage ('blog-media') or configured fallback
    let uploadResult
    try {
      uploadResult = await uploadMedia({
        buffer,
        fileName,
        mimeType: detectedMime,
      })
    } catch (storageErr) {
      if (storageErr.code === 'STORAGE_NOT_CONFIGURED') {
        return NextResponse.json(
          {
            error: 'Persistent storage not configured.',
            message: storageErr.message,
          },
          { status: 503 }
        )
      }
      return NextResponse.json(
        { error: `Storage upload failed: ${storageErr.message}` },
        { status: 502 }
      )
    }

    const publicUrl = uploadResult.url

    // 6. Record media asset in Supabase database using privileged server client
    const supabase = getSupabaseAdmin()
    if (supabase) {
      try {
        await supabase.from('media').insert({
          filename: fileName,
          url: publicUrl,
          file_size: buffer.length,
          mime_type: detectedMime,
        })
      } catch (dbErr) {
        console.warn('Supabase media log warning:', dbErr.message)
      }
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName,
      fileSize: buffer.length,
      mimeType: detectedMime,
      provider: uploadResult.provider,
    })
  } catch (error) {
    console.error('File upload error:', error)
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 })
  }
}

export async function DELETE(req) {
  try {
    const auth = requireAdmin(req)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { searchParams } = new URL(req.url)
    let fileName = searchParams.get('fileName') || searchParams.get('filename')
    if (!fileName) {
      const body = await req.json().catch(() => ({}))
      fileName = body.fileName || body.filename
    }

    if (!fileName || typeof fileName !== 'string') {
      return NextResponse.json({ error: 'fileName is required' }, { status: 400 })
    }

    const cleanName = path.basename(fileName.trim())
    if (cleanName !== fileName.trim() || cleanName.includes('..') || !/^[a-zA-Z0-9._-]+$/.test(cleanName)) {
      return NextResponse.json({ error: 'Invalid fileName format' }, { status: 400 })
    }

    // Verify media record exists in DB before deleting (prevents arbitrary object deletions)
    const supabase = getSupabaseAdmin()
    if (supabase) {
      const { data: existingMedia, error: lookupErr } = await supabase
        .from('media')
        .select('id, filename')
        .eq('filename', cleanName)
        .maybeSingle()

      if (lookupErr) {
        return NextResponse.json({ error: 'Media lookup failed' }, { status: 500 })
      }
      if (!existingMedia) {
        return NextResponse.json({ error: 'Media asset not found' }, { status: 404 })
      }
    }

    let deleteResult
    try {
      deleteResult = await deleteMedia(cleanName)
    } catch (storageErr) {
      if (storageErr.code === 'STORAGE_NOT_CONFIGURED') {
        return NextResponse.json(
          { error: 'Persistent storage not configured.', message: storageErr.message },
          { status: 503 }
        )
      }
      return NextResponse.json({ error: `Storage delete failed: ${storageErr.message}` }, { status: 502 })
    }

    if (supabase) {
      await supabase.from('media').delete().eq('filename', cleanName)
    }

    return NextResponse.json({
      success: true,
      ...deleteResult,
    })
  } catch (error) {
    console.error('File delete error:', error)
    return NextResponse.json({ error: error.message || 'Delete failed' }, { status: 500 })
  }
}
