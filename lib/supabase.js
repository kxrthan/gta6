import { createClient } from '@supabase/supabase-js'

const globalForSupabase = globalThis

function isPlaceholderOrEmpty(val) {
  if (!val || typeof val !== 'string') return true
  const lower = val.toLowerCase()
  return (
    lower.includes('your-project-id') ||
    lower.includes('your_supabase') ||
    lower.includes('example') ||
    lower.trim() === ''
  )
}

/**
 * Returns a public Supabase client (anon key) for read-only public content queries.
 * Respects Supabase Row Level Security (RLS) policies for anonymous users.
 * Returns null if credentials are not configured or still placeholders.
 */
export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

  if (isPlaceholderOrEmpty(url) || isPlaceholderOrEmpty(anonKey)) {
    return null
  }

  if (!globalForSupabase._supabasePublicClient) {
    globalForSupabase._supabasePublicClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  }

  return globalForSupabase._supabasePublicClient
}

/**
 * Returns a privileged server-side Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * MUST ONLY be invoked inside server-side API routes or auth helpers after
 * application-level authorization checks. Never expose to browser/client bundles.
 */
export function getSupabaseAdmin() {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: getSupabaseAdmin() cannot be called in browser context.')
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (isPlaceholderOrEmpty(url)) {
    return null
  }

  if (isPlaceholderOrEmpty(serviceKey)) {
    if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
      console.error('SECURITY ERROR: SUPABASE_SERVICE_ROLE_KEY is required for privileged server operations in production.')
      return null
    }
    if (!globalForSupabase._hasWarnedMissingServiceRole) {
      console.warn(
        '⚠️ SECURITY WARNING: SUPABASE_SERVICE_ROLE_KEY is unset. Falling back to anon key in local development only.'
      )
      globalForSupabase._hasWarnedMissingServiceRole = true
    }
    return getSupabase()
  }

  if (!globalForSupabase._supabaseAdminClient) {
    globalForSupabase._supabaseAdminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  }

  return globalForSupabase._supabaseAdminClient
}

/**
 * Diagnostic health check for Supabase connectivity.
 */
export async function testConnection() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

  if (isPlaceholderOrEmpty(url) || isPlaceholderOrEmpty(key)) {
    return {
      success: false,
      configured: false,
      message: 'Supabase credentials need to be set in .env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)',
      provider: 'supabase',
    }
  }

  const hasServiceRole = !isPlaceholderOrEmpty(process.env.SUPABASE_SERVICE_ROLE_KEY)
  const supabase = (hasServiceRole ? getSupabaseAdmin() : null) || getSupabase()
  if (!supabase) {
    return {
      success: false,
      configured: false,
      message: 'Supabase client could not be initialized.',
      provider: 'supabase',
    }
  }

  try {
    // Timeout probe query after 4 seconds to prevent long hanging requests
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Supabase probe request timed out after 4000ms')), 4000)
    )

    // Probe public posts table when using anon, or admin_users when service role is active
    const probePromise = hasServiceRole
      ? supabase.from('admin_users').select('id').limit(1)
      : supabase.from('posts').select('id').limit(1)

    const { error } = await Promise.race([probePromise, timeoutPromise])

    if (error && error.code !== 'PGRST116') {
      return {
        success: false,
        configured: true,
        serviceRoleConfigured: hasServiceRole,
        error: error.message,
        code: error.code,
        details: error.details || error.hint,
        provider: 'supabase',
      }
    }

    return {
      success: true,
      configured: true,
      serviceRoleConfigured: hasServiceRole,
      provider: 'supabase',
      message: 'Successfully connected to Supabase Database!',
      url: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
      serverTime: new Date().toISOString(),
    }
  } catch (err) {
    return {
      success: false,
      configured: true,
      serviceRoleConfigured: hasServiceRole,
      error: err.message,
      provider: 'supabase',
    }
  }
}
