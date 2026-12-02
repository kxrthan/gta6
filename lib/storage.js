import path from 'path'
import fs from 'fs/promises'
import crypto from 'crypto'
import { getSupabaseAdmin } from '@/lib/supabase'

export const SUPABASE_MEDIA_BUCKET = 'blog-media'

/**
 * Storage provider abstraction for GTA 6 Fan Hub.
 * Supports:
 * 1. Supabase Storage ('blog-media' bucket via privileged server-side service_role client)
 * 2. Cloudinary REST API (when CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET are set)
 * 3. Remote Bluehost endpoint (when BLUEHOST_UPLOAD_ENDPOINT is set)
 * 4. Vercel Blob REST API (when BLOB_READ_WRITE_TOKEN is set)
 * 5. Local filesystem (ONLY in local development when VERCEL != '1' and NODE_ENV != 'production')
 */

export async function uploadMedia({ buffer, fileName, mimeType }) {
  const isProductionOrVercel = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production'

  // Provider 1: Supabase Storage (requires SUPABASE_SERVICE_ROLE_KEY on server)
  const hasServiceRole = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY.trim() &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.toLowerCase().includes('your_supabase')
  )

  if (hasServiceRole) {
    const supabaseAdmin = getSupabaseAdmin()
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .upload(fileName, buffer, {
          contentType: mimeType,
          cacheControl: '31536000',
          upsert: false, // Never overwrite existing objects
        })

      if (error) {
        console.error('Supabase Storage upload error:', error.message)
        throw new Error(`Supabase Storage upload failed: ${error.message}`)
      }

      const { data: publicData } = supabaseAdmin.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .getPublicUrl(data?.path || fileName)

      if (!publicData?.publicUrl) {
        throw new Error('Supabase Storage did not return a public URL')
      }

      return {
        url: publicData.publicUrl,
        provider: 'supabase_storage',
        bucket: SUPABASE_MEDIA_BUCKET,
        path: data?.path || fileName,
      }
    }
  }

  // Provider 2: Cloudinary REST Upload (optional alternative)
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (cloudName && apiKey && apiSecret) {
    try {
      const timestamp = Math.floor(Date.now() / 1000)
      const folder = process.env.CLOUDINARY_FOLDER || 'gta6-media'
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`
      const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex')

      const formData = new FormData()
      formData.append('file', `data:${mimeType};base64,${buffer.toString('base64')}`)
      formData.append('api_key', apiKey)
      formData.append('timestamp', String(timestamp))
      formData.append('folder', folder)
      formData.append('signature', signature)

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.error?.message || `Cloudinary upload failed with HTTP ${response.status}`)
      }

      const data = await response.json()
      return {
        url: data.secure_url || data.url,
        provider: 'cloudinary',
        publicId: data.public_id,
      }
    } catch (err) {
      console.error('Cloudinary upload error:', err.message)
      throw new Error(`Cloudinary storage failed: ${err.message}`)
    }
  }

  // Provider 3: Remote Bluehost Upload Endpoint (optional alternative)
  const remoteUploadEndpoint = process.env.BLUEHOST_UPLOAD_ENDPOINT
  const storageSecret = process.env.STORAGE_SECRET

  if (remoteUploadEndpoint) {
    try {
      const remoteForm = new FormData()
      remoteForm.append('file', new Blob([buffer], { type: mimeType }), fileName)
      if (storageSecret) {
        remoteForm.append('secret', storageSecret)
      }

      const remoteRes = await fetch(remoteUploadEndpoint, {
        method: 'POST',
        body: remoteForm,
      })

      if (!remoteRes.ok) {
        throw new Error(`Remote upload endpoint returned HTTP ${remoteRes.status}`)
      }

      const remoteData = await remoteRes.json()
      if (remoteData.url) {
        return {
          url: remoteData.url,
          provider: 'bluehost_endpoint',
        }
      }
      throw new Error('Remote endpoint did not return a valid media URL')
    } catch (err) {
      console.error('Remote storage endpoint error:', err.message)
      throw new Error(`Remote storage failed: ${err.message}`)
    }
  }

  // Provider 4: Vercel Blob REST API (optional alternative)
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN
  if (blobToken) {
    try {
      const blobRes = await fetch(`https://blob.vercel-storage.com/${fileName}`, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${blobToken}`,
          'x-content-type': mimeType,
        },
        body: buffer,
      })

      if (!blobRes.ok) {
        throw new Error(`Vercel Blob returned HTTP ${blobRes.status}`)
      }

      const blobData = await blobRes.json()
      return {
        url: blobData.url,
        provider: 'vercel_blob',
      }
    } catch (err) {
      console.error('Vercel Blob storage error:', err.message)
      throw new Error(`Vercel Blob failed: ${err.message}`)
    }
  }

  // Environment Check: Production / Vercel requires persistent remote storage
  if (isProductionOrVercel) {
    const error = new Error(
      'Persistent remote storage is not configured for production. ' +
        'Set SUPABASE_SERVICE_ROLE_KEY with the "blog-media" Supabase Storage bucket, ' +
        'or configure Cloudinary / Vercel Blob.'
    )
    error.code = 'STORAGE_NOT_CONFIGURED'
    throw error
  }

  // Local Development Fallback ONLY: Local filesystem
  try {
    const uploadDir = path.join(process.cwd(), 'public', 'images', 'posts')
    await fs.mkdir(uploadDir, { recursive: true })
    const filePath = path.join(uploadDir, fileName)
    await fs.writeFile(filePath, buffer)

    return {
      url: `/images/posts/${fileName}`,
      provider: 'local_filesystem',
    }
  } catch (fsErr) {
    console.error('Local filesystem write error:', fsErr.message)
    throw new Error(`Local storage failed: ${fsErr.message}`)
  }
}

/**
 * Delete a media file from Supabase Storage (or local dev disk fallback).
 * Only called after admin authorization and strict filename validation.
 */
export async function deleteMedia(fileName) {
  const cleanName = path.basename(fileName || '')
  if (!cleanName || cleanName !== fileName || cleanName.includes('..') || !/^[a-zA-Z0-9._-]+$/.test(cleanName)) {
    throw new Error('Invalid filename for deletion')
  }

  const hasServiceRole = Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY.trim() &&
      !process.env.SUPABASE_SERVICE_ROLE_KEY.toLowerCase().includes('your_supabase')
  )

  if (hasServiceRole) {
    const supabaseAdmin = getSupabaseAdmin()
    if (!supabaseAdmin) {
      const err = new Error('Supabase Storage admin client unavailable.')
      err.code = 'STORAGE_NOT_CONFIGURED'
      throw err
    }

    const { error } = await supabaseAdmin.storage.from(SUPABASE_MEDIA_BUCKET).remove([cleanName])
    if (error) {
      throw new Error(`Supabase Storage delete failed: ${error.message}`)
    }
    return { deleted: true, provider: 'supabase_storage', fileName: cleanName }
  }

  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
    const err = new Error('Supabase Storage delete requires SUPABASE_SERVICE_ROLE_KEY in production.')
    err.code = 'STORAGE_NOT_CONFIGURED'
    throw err
  }

  // Local dev disk cleanup if present
  const localPath = path.join(process.cwd(), 'public', 'images', 'posts', cleanName)
  await fs.unlink(localPath).catch(() => {})
  return { deleted: true, provider: 'local_filesystem', fileName: cleanName }
}
