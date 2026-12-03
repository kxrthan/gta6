import crypto from 'crypto'
import { getSupabaseAdmin } from '@/lib/supabase'

function getJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SECURITY FATAL: ADMIN_JWT_SECRET environment variable is missing in production deployment. Define a strong secret key.'
      )
    }
    console.warn(
      '⚠️ SECURITY WARNING: ADMIN_JWT_SECRET is unset. Running with development fallback. Set ADMIN_JWT_SECRET before deploying to production.'
    )
    return 'gta6_vice_city_dev_temporary_secret_key_change_in_production'
  }
  return secret
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || typeof password !== 'string' || !storedHash || !password) {
    return false
  }
  try {
    const parts = storedHash.split(':')
    if (parts.length !== 2) return false
    const [salt, key] = parts
    if (!salt || !key || !/^[0-9a-f]+$/i.test(key)) return false
    const keyBuffer = Buffer.from(key, 'hex')
    if (keyBuffer.length !== 64) return false
    const hashBuffer = crypto.scryptSync(password, salt, 64)
    return crypto.timingSafeEqual(hashBuffer, keyBuffer)
  } catch (err) {
    console.error('Password verification error:', err)
    return false
  }
}

// Lightweight HMAC-SHA256 session token
export function createSessionToken(user) {
  const secret = getJwtSecret()
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role || 'superadmin',
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days expiration
    })
  ).toString('base64url')

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url')

  return `${header}.${payload}.${signature}`
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const secret = getJwtSecret()
  const [header, payload, signature] = parts
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url')

  // Timing safe signature comparison
  const sigBuffer = Buffer.from(signature)
  const expBuffer = Buffer.from(expectedSig)
  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    return null
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) {
      return null // Expired
    }
    return data
  } catch (e) {
    return null
  }
}

export async function findAdminUser(username) {
  const supabase = getSupabaseAdmin()
  if (!supabase) return null
  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .ilike('username', username)
      .maybeSingle()
    if (error) {
      console.error('Error fetching admin user from Supabase:', error.message)
      return null
    }
    return data || null
  } catch (err) {
    console.error('Error fetching admin user from Supabase:', err.message)
    return null
  }
}

export async function updateAdminLastLogin(userId) {
  const supabase = getSupabaseAdmin()
  if (!supabase) return
  try {
    await supabase
      .from('admin_users')
      .update({ last_login: new Date().toISOString() })
      .eq('id', userId)
  } catch (err) {
    console.error('Error updating last_login in Supabase:', err.message)
  }
}

const ALLOWED_ADMIN_ROLES = new Set(['superadmin', 'admin', 'editor'])

/**
 * Extract the admin session token from HttpOnly cookie or Bearer header.
 */
export function extractSessionToken(request) {
  const cookie = request.cookies?.get('gta_admin_session')?.value
  const authHeader = request.headers?.get('authorization')
  return cookie || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null)
}

/**
 * Centralized server-side admin authentication & role authorization guard.
 * Returns { ok: true, session } or { ok: false, status: 401 | 403, error }.
 */
export function requireAdmin(request, allowedRoles = ALLOWED_ADMIN_ROLES) {
  const token = extractSessionToken(request)
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Unauthorized: Admin authentication required.',
    }
  }

  const session = verifySessionToken(token)
  if (!session || !session.username) {
    return {
      ok: false,
      status: 401,
      error: 'Unauthorized: Invalid or expired admin session.',
    }
  }

  const role = String(session.role || '').toLowerCase()
  if (!allowedRoles.has(role)) {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: Insufficient administrative permissions.',
    }
  }

  return { ok: true, session }
}

// Security sanitization utilities
export function sanitizeText(str, maxLength = 500) {
  if (typeof str !== 'string') return ''
  return str
    .replace(/<[^>]*>/g, '') // Strip HTML tags
    .trim()
    .slice(0, maxLength)
}

export function isValidEmail(email) {
  if (typeof email !== 'string') return false
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email.trim()) && email.length <= 150
}
