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

/**
 * Check if a request exceeds rate limits.
 * Uses Upstash Redis REST API when configured (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN).
 * Falls back safely to in-memory sliding window when unconfigured or unreachable.
 *
 * @param {Request} request Next.js request object
 * @param {string} endpoint Unique endpoint identifier
 * @param {number} maxRequests Maximum allowed requests in the window
 * @param {number} windowMs Time window in milliseconds
 * @returns {Promise<{ allowed: boolean, remaining: number, resetSeconds: number }>}
 */
export async function checkRateLimit(request, endpoint, maxRequests = 10, windowMs = 60000) {
  const ip = getClientIp(request)
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN

  // Distributed rate limiting via Upstash Redis REST
  if (redisUrl && redisToken) {
    try {
      const windowSec = Math.ceil(windowMs / 1000)
      const redisKey = `gta6:ratelimit:${endpoint}:${ip}`

      const res = await fetch(`${redisUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', redisKey],
          ['TTL', redisKey],
        ]),
        // 2-second timeout to avoid latency bottlenecks
        signal: AbortSignal.timeout ? AbortSignal.timeout(2000) : undefined,
      })

      if (res.ok) {
        const results = await res.json()
        const count = results[0]?.result || 1
        let ttl = results[1]?.result

        // If key was just created, set expiration
        if (typeof ttl !== 'number' || ttl < 0) {
          fetch(`${redisUrl}/expire/${encodeURIComponent(redisKey)}/${windowSec}`, {
            headers: { Authorization: `Bearer ${redisToken}` },
          }).catch(() => {})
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
    } catch (redisErr) {
      console.warn('Upstash Redis rate limit warning, falling back to memory store:', redisErr.message)
    }
  }

  // Diagnostic log in development / preview when running in-memory
  if (!globalForLimiter._hasLoggedUpstashNotice) {
    if (process.env.NODE_ENV !== 'production' || process.env.VERCEL === '1') {
      console.info('[RateLimit] Upstash Redis credentials not detected. Utilizing in-memory sliding window rate limiter.')
    }
    globalForLimiter._hasLoggedUpstashNotice = true
  }

  // Memory fallback
  return checkMemoryRateLimit(ip, endpoint, maxRequests, windowMs)
}
