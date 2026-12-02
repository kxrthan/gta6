/**
 * Supabase Database Adapter (Replaces legacy MySQL pool)
 */
export { getSupabase, testConnection } from '@/lib/supabase'
import { getSupabase } from '@/lib/supabase'

export function getDbPool() {
  return getSupabase()
}

export async function testDb() {
  const { testConnection } = await import('@/lib/supabase')
  return testConnection()
}

/**
 * Backward-compatibility fallback for legacy MySQL query callers
 */
export async function query() {
  console.warn('Legacy query() called on db adapter. Use Supabase client via getSupabase().')
  return []
}
