// High-performance rate limiter with Upstash Redis REST support and in-memory fallback

const globalForLimiter = globalThis

if (!globalForLimiter._rateLimitStore) {
  globalForLimiter._rateLimitStore = new Map()
}

const store = globalForLimiter._rateLimitStore

export function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  const realIp = request.headers.get('x-real-ip')
  if (realIp) {
    return realIp.trim()
  }
  return '127.0.0.1'
}

/**
 * In-memory sliding window fallback limiter
 */
function checkMemoryRateLimit(ip, endpoint, maxRequests, windowMs) {
  const key = `${endpoint}:${ip}`
  const now = Date.now()

  let timestamps = store.get(key) || []
  const windowStart = now - windowMs

  // Filter out timestamps outside current window
  timestamps = timestamps.filter((t) => t > windowStart)

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0]
    const resetSeconds = Math.ceil((oldest + windowMs - now) / 1000)
    store.set(key, timestamps)
    return {
      allowed: false,
      remaining: 0,
      resetSeconds: Math.max(1, resetSeconds),
    }
  }

  timestamps.push(now)
  store.set(key, timestamps)

  // Periodic cleanup if store grows large
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      const valid = v.filter((t) => t > now - windowMs)
      if (valid.length === 0) store.delete(k)
      else store.set(k, valid)
    }
  }

  return {
    allowed: true,
    remaining: maxRequests - timestamps.length,
    resetSeconds: Math.ceil(windowMs / 1000),
  }
}

function stripSurroundingQuotes(val) {
  if (typeof val !== 'string') return ''
  const trimmed = val.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

function normalizeRedisUrl(rawUrl) {
  const cleaned = stripSurroundingQuotes(rawUrl).replace(/\/+$/, '')
  if (!cleaned || cleaned.toLowerCase().startsWith('your_')) return null
  try {
    const parsed = new URL(cleaned)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    return null
  }
}

function normalizeRedisToken(rawToken) {
  const cleaned = stripSurroundingQuotes(rawToken)
  if (!cleaned || cleaned.toLowerCase().startsWith('your_')) return null
  return cleaned
}

const UPSTASH_TIMEOUT_MS = 4500
const UPSTASH_MAX_ATTEMPTS = 2
const UPSTASH_RETRY_BACKOFF_MS = 150

function isTransientNetworkError(err) {
  if (!err) return false
  const name = err.name || ''
  return name === 'TimeoutError' || name === 'AbortError' || name === 'TypeError'
}

async function fetchUpstashWithRetry(url, options) {
  let lastErr = null
  for (let attempt = 1; attempt <= UPSTASH_MAX_ATTEMPTS; attempt++) {
    try {
      return await fetch(url, {
        ...options,
        signal: AbortSignal.timeout ? AbortSignal.timeout(UPSTASH_TIMEOUT_MS) : undefined,
      })
    } catch (err) {
      lastErr = err
      if (attempt < UPSTASH_MAX_ATTEMPTS && isTransientNetworkError(err)) {
        await new Promise((resolve) => setTimeout(resolve, UPSTASH_RETRY_BACKOFF_MS))
        continue
      }
      throw err
    }
  }
  throw lastErr
}

/**
 * Check if a request exceeds rate limits.
 * Uses Upstash Redis REST API when configured (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN).
 * Fails closed in production/Vercel when credentials are missing or unreachable.
 *
 * @param {Request} request Next.js request object
 * @param {string} endpoint Unique endpoint identifier
 * @param {number} maxRequests Maximum allowed requests in the window
 * @param {number} windowMs Time window in milliseconds
 * @returns {Promise<{ allowed: boolean, remaining: number, resetSeconds: number, misconfigured?: boolean, error?: string }>}
 */
export async function checkRateLimit(request, endpoint, maxRequests = 10, windowMs = 60000) {
  const ip = getClientIp(request)
  const rawUrl = process.env.UPSTASH_REDIS_REST_URL
  const rawToken = process.env.UPSTASH_REDIS_REST_TOKEN
  const redisUrl = normalizeRedisUrl(rawUrl)
  const redisToken = normalizeRedisToken(rawToken)
  const isProductionOrVercel = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const hasRedisConfig = Boolean(redisUrl && redisToken)

  // In production / Vercel, do NOT silently fall back to per-container in-memory rate limiting
  if (isProductionOrVercel && !hasRedisConfig) {
    console.error('[RateLimit] Upstash Redis configuration missing or invalid in production.', {
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
      isVercel: process.env.VERCEL === '1',
      hasUrl: Boolean(stripSurroundingQuotes(rawUrl)),
      validUrlFormat: Boolean(redisUrl),
      hasToken: Boolean(stripSurroundingQuotes(rawToken)),
      validTokenFormat: Boolean(redisToken),
      endpoint,
    })
    return {
      allowed: false,
      remaining: 0,
      resetSeconds: 60,
      misconfigured: true,
      error: 'Distributed rate limiting service is not configured for production.',
    }
  }

  // Distributed rate limiting via Upstash Redis REST
  if (hasRedisConfig) {
    try {
      const windowSec = Math.ceil(windowMs / 1000)
      const redisKey = `gta6:ratelimit:${endpoint}:${ip}`

      const res = await fetchUpstashWithRetry(`${redisUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', redisKey],
          ['TTL', redisKey],
        ]),
      })

      if (res.ok) {
        const results = await res.json()
        if (!Array.isArray(results) || results[0]?.error) {
          console.error('[RateLimit] Upstash Redis pipeline command error.', {
            endpoint,
            errorMessage: results?.[0]?.error || 'Malformed pipeline response',
          })
          if (isProductionOrVercel) {
            return {
              allowed: false,
              remaining: 0,
              resetSeconds: 60,
              misconfigured: true,
              error: 'Distributed rate limiting backend returned an error response.',
            }
          }
        } else {
          const count = Number(results[0]?.result) || 1
          let ttl = results[1]?.result

          // Ensure expiration is committed synchronously before serverless handler exits
          if (typeof ttl !== 'number' || ttl < 0) {
            const expRes = await fetchUpstashWithRetry(
              `${redisUrl}/expire/${encodeURIComponent(redisKey)}/${windowSec}`,
              {
                headers: { Authorization: `Bearer ${redisToken}` },
              }
            ).catch(() => null)
            if (!expRes || !expRes.ok) {
              console.warn('[RateLimit] Failed to commit TTL expiration on Upstash key.', { endpoint })
            }
            ttl = windowSec
          }

          const allowed = count <= maxRequests
          const remaining = Math.max(0, maxRequests - count)

          return {
            allowed,
            remaining,
            resetSeconds: Math.max(1, ttl),
          }
        }
      } else {
        console.error('[RateLimit] Upstash Redis REST request rejected.', {
          status: res.status,
          endpoint,
          environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
        })
        if (isProductionOrVercel) {
          return {
            allowed: false,
            remaining: 0,
            resetSeconds: 60,
            misconfigured: true,
            error:
              res.status === 401 || res.status === 403
                ? 'Distributed rate limiting authentication failed.'
                : 'Distributed rate limiting backend returned an invalid response.',
          }
        }
      }
    } catch (redisErr) {
      console.warn('[RateLimit] Upstash Redis request error:', {
        name: redisErr?.name || 'Error',
        message: redisErr?.message || 'Unknown error',
        causeCode: redisErr?.cause?.code || null,
        endpoint,
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
      })
      if (isProductionOrVercel) {
        return {
          allowed: false,
          remaining: 0,
          resetSeconds: 60,
          misconfigured: true,
          error: 'Distributed rate limiting service is temporarily unreachable.',
        }
      }
    }
  }

  // Local development fallback only
  if (!globalForLimiter._hasLoggedUpstashNotice) {
    console.info('[RateLimit] Upstash Redis credentials not configured. Using local dev in-memory sliding window.')
    globalForLimiter._hasLoggedUpstashNotice = true
  }

  return checkMemoryRateLimit(ip, endpoint, maxRequests, windowMs)
}
