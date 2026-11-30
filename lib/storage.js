import path from 'path'
import fs from 'fs/promises'
import crypto from 'crypto'

/**
 * Storage provider abstraction for GTA 6 Fan Hub.
 * Supports:
 * 1. Cloudinary REST API (when CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET are set)
 * 2. Remote Bluehost endpoint (when BLUEHOST_UPLOAD_ENDPOINT is set)
 * 3. Vercel Blob REST API (when BLOB_READ_WRITE_TOKEN is set)
 * 4. Local filesystem (ONLY in local development when VERCEL != '1')
 *
 * In Vercel serverless environment (VERCEL === '1'), writing to the local ephemeral disk
 * is blocked to prevent silent file loss. A clear 503 configuration error is returned
 * if no remote persistent storage is configured.
 */

export async function uploadMedia({ buffer, fileName, mimeType }) {
  const isVercel = process.env.VERCEL === '1'

  // Provider 1: Cloudinary REST Upload (No heavy SDK required)
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (cloudName && apiKey && apiSecret) {
    try {
      const timestamp = Math.floor(Date.now() / 1000)
      const folder = process.env.CLOUDINARY_FOLDER || 'gta6-media'
      // Signature parameters must be in alphabetical order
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

  // Provider 2: Remote Bluehost Upload Endpoint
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

  // Provider 3: Vercel Blob REST API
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

  // Environment Check: On Vercel without persistent storage
  if (isVercel) {
    const error = new Error(
      'Persistent remote storage is not configured for Vercel deployment. ' +
      'Please configure Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET), ' +
      'Vercel Blob (BLOB_READ_WRITE_TOKEN), or Bluehost Upload Endpoint (BLUEHOST_UPLOAD_ENDPOINT).'
    )
    error.code = 'STORAGE_NOT_CONFIGURED'
    throw error
  }

  // Local Development Fallback: Local filesystem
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
