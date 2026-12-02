import { NextResponse } from 'next/server'
import { testConnection } from '@/lib/supabase'
import { requireAdmin } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  // Security hardening: in production, require authenticated admin session to prevent internal reconnaissance
  if (process.env.NODE_ENV === 'production') {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      )
    }
  }

  const result = await testConnection()
  if (!result.success) {
    return NextResponse.json(result, { status: 500 })
  }
  return NextResponse.json(result)
}
