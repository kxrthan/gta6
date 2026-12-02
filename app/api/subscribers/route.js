import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { isValidEmail, sanitizeText, requireAdmin } from '@/lib/auth'
import { checkRateLimit } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const supabase = getSupabaseAdmin()
    if (!supabase) {
      return NextResponse.json({ success: true, subscribers: [] })
    }

    const { data: rows, error } = await supabase
      .from('subscribers')
      .select('id, email, source, status, created_at')
      .order('id', { ascending: false })

    if (error) {
      return NextResponse.json({ error: 'Failed to retrieve subscribers: ' + error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      subscribers: (rows || []).map((r) => ({
        id: r.id,
        email: r.email,
        source: r.source || 'Website Footer',
        status: r.status || 'Active',
        date: new Date(r.created_at || Date.now()).toISOString().split('T')[0],
      })),
    })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to retrieve subscribers.' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const rate = await checkRateLimit(request, 'newsletter_sub', 10, 60 * 60 * 1000)
    if (rate.misconfigured) {
      return NextResponse.json(
        { error: rate.error || 'Rate limiting service unavailable.' },
        { status: 503 }
      )
    }
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many subscription attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.resetSeconds) } }
      )
    }

    const body = await request.json()
    const { email, source = 'Website Footer', status = 'Active' } = body

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const cleanEmail = email.trim().toLowerCase()
    const cleanSource = sanitizeText(source, 100)
    const cleanStatus = sanitizeText(status, 50) || 'Active'

    const supabase = getSupabaseAdmin()
    if (!supabase) {
      if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
        return NextResponse.json(
          { error: 'Subscription service unavailable. Server database credentials not configured.' },
          { status: 503 }
        )
      }
      return NextResponse.json({
        success: true,
        id: Date.now(),
        subscriber: {
          id: Date.now(),
          email: cleanEmail,
          source: cleanSource,
          status: cleanStatus,
          date: new Date().toISOString().split('T')[0],
        },
      })
    }

    // Check if already subscribed
    const { data: existing } = await supabase
      .from('subscribers')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({
        success: true,
        message: 'Already registered in Vice City Intelligence Safehouse.',
        id: existing.id,
      })
    }

    const { data: result, error } = await supabase
      .from('subscribers')
      .insert({
        email: cleanEmail,
        source: cleanSource,
        status: cleanStatus,
      })
      .select('id')
      .single()

    if (error) {
      return NextResponse.json({ error: 'Subscription failed: ' + error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      id: result?.id,
      subscriber: {
        id: result?.id,
        email: cleanEmail,
        source: cleanSource,
        status: cleanStatus,
        date: new Date().toISOString().split('T')[0],
      },
    })
  } catch (error) {
    return NextResponse.json({ error: 'Subscription failed. Database unavailable.' }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { searchParams } = new URL(request.url)
    let id = searchParams.get('id')
    let email = searchParams.get('email')

    if (!id && !email) {
      const body = await request.json().catch(() => ({}))
      id = body.id
      email = body.email
    }

    if (!id && !email) {
      return NextResponse.json({ error: 'ID or email is required' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    if (supabase) {
      if (id) {
        const numId = Number(id)
        if (!Number.isInteger(numId) || numId <= 0) {
          return NextResponse.json({ error: 'Invalid subscriber ID' }, { status: 400 })
        }
        await supabase.from('subscribers').delete().eq('id', numId)
      } else if (email) {
        await supabase.from('subscribers').delete().eq('email', String(email).trim().toLowerCase())
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete subscriber.' }, { status: 500 })
  }
}
