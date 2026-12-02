import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getSupabase, getSupabaseAdmin } from '@/lib/supabase'
import { requireAdmin, sanitizeText } from '@/lib/auth'

const vehiclesFilePath = path.join(process.cwd(), 'data', 'vehicles.json')

function readLocalVehicles() {
  if (!fs.existsSync(vehiclesFilePath)) return []
  try {
    return JSON.parse(fs.readFileSync(vehiclesFilePath, 'utf8'))
  } catch (err) {
    return []
  }
}

function writeLocalVehicles(vehicles) {
  if (process.env.VERCEL === '1') return
  try {
    const dir = path.dirname(vehiclesFilePath)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(vehiclesFilePath, JSON.stringify(vehicles, null, 2), 'utf8')
  } catch (err) {
    console.warn('Error writing local vehicles cache:', err.message)
  }
}

function formatVehicleFromDb(row) {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    class: row.category,
    category: row.category,
    topSpeed: Number(row.top_speed) || row.top_speed || 200,
    top_speed: row.top_speed,
    acceleration: Number(row.acceleration) || row.acceleration || 3.0,
    handling: Number(row.handling) || 8.0,
    armor: Number(row.armor) || 7.0,
    price: row.price || '$1,000,000',
    location: row.spawn_location || 'Vice City Dealership',
    spawn_location: row.spawn_location,
    desc: row.description || '',
    description: row.description,
    coverText: row.cover_subtitle || `${row.brand?.toUpperCase()} MOTOR DIVISION`,
    cover_subtitle: row.cover_subtitle,
    badge: row.badge || 'CONFIRMED',
    color: row.color || 'from-gta-teal to-blue-500',
    audioEngine: row.audio_preset || 'v8',
    audio_preset: row.audio_preset,
    custom_audio_url: row.custom_audio_url || null,
  }
}

export async function GET() {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data: rows, error } = await supabase.from('vehicles').select('*').order('id', { ascending: true })
      if (!error && rows && rows.length > 0) {
        const fallback = readLocalVehicles()
        const vehicles = rows.map((row) => {
          const fb = fallback.find((f) => f.name === row.name || String(f.id) === String(row.id))
          const formatted = formatVehicleFromDb(row)
          return {
            ...formatted,
            badge: fb?.badge || formatted.badge,
            desc: fb?.desc || formatted.desc,
            description: fb?.desc || formatted.description,
            location: fb?.location || formatted.location,
            spawn_location: fb?.location || formatted.spawn_location,
            price: fb?.price || formatted.price,
          }
        })
        return NextResponse.json({ success: true, vehicles })
      }
    } catch (dbErr) {
      console.warn('Supabase vehicles fetch warning, falling back to local file:', dbErr.message)
    }
  }

  const fallback = readLocalVehicles()
  return NextResponse.json({ success: true, vehicles: fallback })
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
      brand = 'Grotti',
      category,
      class: vehClass,
      topSpeed,
      top_speed,
      acceleration = 3.0,
      handling = 8.0,
      armor = 7.0,
      price = '$1,000,000',
      desc,
      description,
      location,
      spawn_location,
      coverText,
      cover_subtitle,
      badge = 'CONFIRMED',
      color = 'from-gta-teal to-blue-500',
      audioEngine,
      audio_preset,
      custom_audio_url = null,
    } = body

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Vehicle name is required' }, { status: 400 })
    }

    const cleanName = sanitizeText(name, 120)
    const cleanBrand = sanitizeText(String(brand || 'Grotti'), 80) || 'Grotti'
    const vehId = String(id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    if (!vehId) {
      return NextResponse.json({ error: 'Invalid vehicle ID' }, { status: 400 })
    }

    const finalCategory = sanitizeText(String(category || vehClass || 'Super'), 60) || 'Super'
    const finalTopSpeed = sanitizeText(String(top_speed || topSpeed || '200'), 30) || '200'
    const numAccel = Math.min(30, Math.max(0.5, Number(acceleration) || 3.0))
    const numHandling = Math.min(10, Math.max(0, Number(handling) || 8.0))
    const numArmor = Math.min(10, Math.max(0, Number(armor) || 7.0))
    const cleanPrice = sanitizeText(String(price || '$1,000,000'), 40)
    const finalDesc = sanitizeText(String(description || desc || ''), 1000)
    const finalLocation = sanitizeText(String(spawn_location || location || 'Vice City Dealership'), 150)
    const finalCover = sanitizeText(String(cover_subtitle || coverText || `${cleanBrand.toUpperCase()} MOTOR DIVISION`), 120)
    const cleanBadge = sanitizeText(String(badge || 'CONFIRMED'), 60)
    const cleanColor = sanitizeText(String(color || 'from-gta-teal to-blue-500'), 80)
    const finalAudio = sanitizeText(String(audio_preset || audioEngine || 'v8'), 40)

    // Persist to Supabase using privileged server client
    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const { error } = await supabase.from('vehicles').upsert(
          {
            id: vehId,
            name: cleanName,
            brand: cleanBrand,
            category: finalCategory,
            top_speed: finalTopSpeed,
            acceleration: numAccel,
            handling: numHandling,
            armor: numArmor,
            price: cleanPrice,
            description: finalDesc,
            spawn_location: finalLocation,
            cover_subtitle: finalCover,
            badge: cleanBadge,
            color: cleanColor,
            audio_preset: finalAudio,
            custom_audio_url,
          },
          { onConflict: 'id' }
        )

        if (!error) {
          dbSuccess = true
        } else {
          console.warn('Supabase vehicle save error:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase vehicle save error:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database write operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    const formatted = {
      id: vehId,
      name: cleanName,
      brand: cleanBrand,
      class: finalCategory,
      category: finalCategory,
      topSpeed: Number(finalTopSpeed) || 200,
      top_speed: finalTopSpeed,
      acceleration: numAccel,
      handling: numHandling,
      armor: numArmor,
      price: cleanPrice,
      location: finalLocation,
      spawn_location: finalLocation,
      desc: finalDesc,
      description: finalDesc,
      coverText: finalCover,
      cover_subtitle: finalCover,
      badge: cleanBadge,
      color: cleanColor,
      audioEngine: finalAudio,
      audio_preset: finalAudio,
      custom_audio_url,
    }

    // Sync to local file cache in dev only
    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      const current = readLocalVehicles()
      const idx = current.findIndex((v) => String(v.id) === String(vehId))
      const updated = idx >= 0
        ? current.map((v, i) => (i === idx ? { ...v, ...formatted } : v))
        : [formatted, ...current]
      writeLocalVehicles(updated)
    }

    try {
      revalidatePath('/')
      revalidatePath('/vehicles')
    } catch (e) {}

    return NextResponse.json({ success: true, vehicle: formatted })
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
      return NextResponse.json({ error: 'Vehicle ID is required' }, { status: 400 })
    }

    const vehId = String(id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    if (!vehId) {
      return NextResponse.json({ error: 'Invalid vehicle ID' }, { status: 400 })
    }

    let dbSuccess = false
    const supabase = getSupabaseAdmin()

    if (supabase) {
      try {
        const { error } = await supabase.from('vehicles').delete().eq('id', vehId)
        if (!error) {
          dbSuccess = true
        } else {
          console.warn('Supabase vehicle delete error:', error.message)
        }
      } catch (dbErr) {
        console.warn('Supabase vehicle delete error:', dbErr.message)
      }
    }

    if ((process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') && !dbSuccess) {
      return NextResponse.json(
        { error: 'Database delete operation failed. Supabase admin client unavailable.' },
        { status: 503 }
      )
    }

    if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
      const current = readLocalVehicles()
      const updated = current.filter((v) => String(v.id) !== vehId)
      writeLocalVehicles(updated)
    }

    try {
      revalidatePath('/')
      revalidatePath('/vehicles')
    } catch (e) {}

    return NextResponse.json({ success: true, id: vehId })
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
