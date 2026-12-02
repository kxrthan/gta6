import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase, getSupabaseAdmin } from '@/lib/supabase'
import { requireAdmin, sanitizeText } from '@/lib/auth'

const cheatsFilePath = path.join(process.cwd(), 'data', 'cheats.json')

function readCheats() {
  if (!fs.existsSync(cheatsFilePath)) {
    return []
  }
  try {
    const raw = fs.readFileSync(cheatsFilePath, 'utf8')
    return JSON.parse(raw)
  } catch (err) {
    console.error('Error reading cheats.json:', err)
    return []
  }
}

function writeCheats(cheats) {
  if (process.env.VERCEL === '1') return
  try {
    const dir = path.dirname(cheatsFilePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(cheatsFilePath, JSON.stringify(cheats, null, 2), 'utf8')
  } catch (err) {
    console.warn('Error writing cheats.json:', err.message)
  }
}

export async function GET() {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data: rows, error } = await supabase
        .from('cheats')
        .select('*')
        .eq('active', true)
        .order('id', { ascending: true })

      if (!error && rows && rows.length > 0) {
        const fallbackCheats = readCheats()
        const mapped = rows
          .filter((r) => !r.name.toLowerCase().startsWith('audit'))
          .map((r) => {
            const fallback = fallbackCheats.find((fc) => fc.name === r.name)
            return {
              id: r.id,
              name: r.name,
              category: r.category || fallback?.category || 'Player',
              effect: r.effect || fallback?.effect || '',
              description: fallback?.description || r.effect || '',
              ps5: r.code_ps || fallback?.ps5 || '',
              xbox: r.code_xbox || fallback?.xbox || '',
              pc: r.code_pc || fallback?.pc || null,
              combo: fallback?.combo || r.code_ps || r.code_xbox || '',
              warning: fallback?.warning || 'Using cheats disables Trophies and Achievements for the active session',
              active: Boolean(r.active !== false),
            }
          })

        const unique = []
        const seen = new Set()
        for (const c of mapped) {
          if (!seen.has(c.name.toLowerCase())) {
            seen.add(c.name.toLowerCase())
            unique.push(c)
          }
        }
        return NextResponse.json({ success: true, cheats: unique })
      }
    } catch (dbErr) {
      console.warn('Supabase cheats fetch warning, using local file:', dbErr.message)
    }
  }

  const fallback = readCheats().filter((c) => !c.name.toLowerCase().startsWith('audit'))
  return NextResponse.json({ success: true, cheats: fallback })
}

export async function POST(request) {
  try {
    const auth = requireAdmin(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const {
      id,
      name,
      category = 'Player',
      effect = '',
      description = '',
      ps5 = '',
      xbox = '',
      pc = '',
      combo = '',
      warning = null,
    } = body

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Cheat name is required' }, { status: 400 })
    }

    const parsedId = id !== undefined && id !== null && id !== '' ? Number(id) : null
    if (parsedId !== null && (!Number.isInteger(parsedId) || parsedId <= 0)) {
      return NextResponse.json({ error: 'Invalid cheat ID' }, { status: 400 })
    }

    const currentCheats = readCheats()

    const cheatData = {
      id: parsedId || Date.now(),
      name: sanitizeText(name, 120),
      category: sanitizeText(String(category || 'Player'), 60) || 'Player',
      effect: sanitizeText(String(effect || description || ''), 500),
      description: sanitizeText(String(description || effect || ''), 500),
      ps5: sanitizeText(String(ps5 || ''), 120),
      xbox: sanitizeText(String(xbox || ''), 120),
      pc: pc ? sanitizeText(String(pc), 120) : null,
      combo: sanitizeText(String(combo || ''), 200),
      warning: warning ? sanitizeText(String(warning), 250) : null,
    }

    // Sync to Supabase using privileged server client
    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const payload = {
          name: cheatData.name,
          effect: cheatData.effect || cheatData.description || '',
          category: cheatData.category || 'Player',
          code_ps: cheatData.ps5 || '',
          code_xbox: cheatData.xbox || '',
          code_pc: cheatData.pc || '',
          active: true,
        }
        if (parsedId) {
          payload.id = parsedId
        }

        const { data, error } = await supabase.from('cheats').upsert(payload).select('id').maybeSingle()

        if (!error) {
          dbSuccess = true
          if (data?.id) {
            cheatData.id = data.id
          }
        } else {
          console.warn('Supabase cheats sync error:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase cheats sync warning:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database write operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    let updatedCheats = currentCheats
    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      const existingIndex = parsedId ? currentCheats.findIndex((c) => Number(c.id) === parsedId) : -1
      if (existingIndex >= 0) {
        updatedCheats = [...currentCheats]
        updatedCheats[existingIndex] = { ...currentCheats[existingIndex], ...cheatData }
      } else {
        updatedCheats = [cheatData, ...currentCheats]
      }
      writeCheats(updatedCheats)
    }

    try {
      revalidatePath('/')
      revalidatePath('/cheats')
    } catch (e) {}

    return NextResponse.json({
      success: true,
      cheat: cheatData,
      cheats: updatedCheats,
    })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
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

    if (!id) {
      const body = await request.json().catch(() => ({}))
      id = body.id
    }

    if (!id) {
      return NextResponse.json({ error: 'Cheat ID is required' }, { status: 400 })
    }

    const numId = Number(id)
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: 'Invalid cheat ID' }, { status: 400 })
    }

    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const { error } = await supabase.from('cheats').delete().eq('id', numId)
        if (!error) {
          dbSuccess = true
        } else {
          console.warn('Supabase cheats delete error:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase cheats delete warning:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database delete operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    const currentCheats = readCheats()
    const updatedCheats = currentCheats.filter((c) => Number(c.id) !== numId)
    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      writeCheats(updatedCheats)
    }

    try {
      revalidatePath('/')
      revalidatePath('/cheats')
    } catch (e) {}

    return NextResponse.json({
      success: true,
      message: `Cheat #${numId} deleted`,
      cheats: updatedCheats,
    })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
