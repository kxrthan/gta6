import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { sanitizeText, isValidEmail } from '@/lib/auth'
import { checkRateLimit } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    // Rate limiting: 5 contact transmissions per hour per IP
    const rate = await checkRateLimit(request, 'contact', 5, 60 * 60 * 1000)
    if (rate.misconfigured) {
      return NextResponse.json(
        { error: rate.error || 'Rate limiting service unavailable.' },
        { status: 503 }
      )
    }
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit reached. Please wait before transmitting another message.' },
        { status: 429, headers: { 'Retry-After': String(rate.resetSeconds) } }
      )
    }

    const body = await request.json()
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const { name, email, category = 'News Tip', subject = '', message = '' } = body

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required.' }, { status: 400 })
    }

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const cleanName = sanitizeText(name, 100)
    const cleanEmail = email.trim().toLowerCase()
    const cleanCategory = sanitizeText(category, 50) || 'News Tip'
    const cleanSubject = sanitizeText(subject, 150)
    const cleanMessage = sanitizeText(message, 3000)

    if (!cleanName || !cleanMessage) {
      return NextResponse.json({ error: 'Valid name and message are required.' }, { status: 400 })
    }

    const supabase = getSupabaseAdmin()
    if (!supabase) {
      if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
        return NextResponse.json(
          { error: 'Contact dispatch service unavailable. Server database not configured.' },
          { status: 503 }
        )
      }
      return NextResponse.json({
        success: true,
        message: 'Encrypted dispatch transmitted to Vice City Headquarters.',
      })
    }

    // Persist full submission in public.contact_submissions (protected by deny-anon RLS)
    const { error: insertErr } = await supabase.from('contact_submissions').insert({
      name: cleanName,
      email: cleanEmail,
      category: cleanCategory,
      subject: cleanSubject,
      message: cleanMessage,
    })

    if (insertErr) {
      console.error('Contact submission DB insert warning:', insertErr.message)
      return NextResponse.json({ error: 'Failed to store encrypted message.' }, { status: 500 })
    }

    // Preserve existing lead registration in subscribers
    try {
      await supabase.from('subscribers').upsert(
        {
          email: cleanEmail,
          source: `Contact: ${cleanCategory || 'Inquiry'}`,
          status: 'Active',
        },
        { onConflict: 'email' }
      )
    } catch (e) {
      // Non-fatal if subscriber lead sync fails
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Contact Wire] Message persisted for category: ${cleanCategory}`)
    }

    return NextResponse.json({
      success: true,
      message: 'Encrypted dispatch transmitted to Vice City Headquarters.',
    })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to transmit encrypted message.' }, { status: 500 })
  }
}
