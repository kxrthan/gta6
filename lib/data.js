import fs from 'fs'
import path from 'path'
import { getSupabase } from '@/lib/supabase'

const vehiclesFilePath = path.join(process.cwd(), 'data', 'vehicles.json')
const cheatsFilePath = path.join(process.cwd(), 'data', 'cheats.json')

function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) return []
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (err) {
    return []
  }
}

export function formatVehicleRecord(row, fallback = null, defaults = {}) {
  const {
    defaultPrice = 'In-Game Economy TBD',
    defaultLocation = 'Vice City & Leonida',
    defaultBadge = 'SPOTTED IN TRAILER 1',
    defaultTopSpeed = 180,
  } = defaults

  const brand = row.brand || fallback?.brand || 'Grotti'
  const category = row.category || fallback?.class || fallback?.category || 'Super'
  const topSpeedRaw = row.top_speed || String(fallback?.topSpeed || defaultTopSpeed)
  const price = row.price || fallback?.price || defaultPrice
  const location = row.spawn_location || fallback?.location || defaultLocation
  const description = row.description || fallback?.desc || fallback?.description || ''
  const coverSubtitle = row.cover_subtitle || fallback?.coverText || `${brand.toUpperCase()} MOTOR DIVISION`
  const badge = row.badge || fallback?.badge || defaultBadge
  const color = row.color || fallback?.color || 'from-gta-teal to-blue-500'
  const audioPreset = row.audio_preset || fallback?.audioEngine || 'v8'

  return {
    id: row.id,
    name: row.name,
    brand,
    class: category,
    category,
    topSpeed: Number(topSpeedRaw) || fallback?.topSpeed || defaultTopSpeed,
    top_speed: topSpeedRaw,
    acceleration: row.acceleration != null ? Number(row.acceleration) : fallback?.acceleration ?? 3.0,
    handling: row.handling != null ? Number(row.handling) : fallback?.handling ?? 8.0,
    armor: row.armor != null ? Number(row.armor) : fallback?.armor ?? 7.0,
    price,
    location,
    spawn_location: location,
    desc: description,
    description,
    coverText: coverSubtitle,
    cover_subtitle: coverSubtitle,
    badge,
    color,
    audioEngine: audioPreset,
    audio_preset: audioPreset,
    custom_audio_url: row.custom_audio_url || null,
  }
}

export async function getVehicles() {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data: rows, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('id', { ascending: true })

      if (!error && rows && rows.length > 0) {
        const fallbackVehicles = readJsonFile(vehiclesFilePath)
        return rows.map((row) => {
          const fallback = fallbackVehicles.find((fv) => String(fv.id) === String(row.id) || fv.name === row.name)
          return formatVehicleRecord(row, fallback)
        })
      }
    } catch (err) {
      console.warn('Supabase getVehicles warning, using JSON cache:', err.message)
    }
  }

  return readJsonFile(vehiclesFilePath)
}

export async function getCheats() {
  const supabase = getSupabase()
  if (supabase) {
    try {
      const { data: rows, error } = await supabase
        .from('cheats')
        .select('*')
        .eq('active', true)
        .order('id', { ascending: true })

      if (!error && rows && rows.length > 0) {
        const fallbackCheats = readJsonFile(cheatsFilePath)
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

        // Deduplicate by name
        const unique = []
        const seenNames = new Set()
        for (const item of mapped) {
          if (!seenNames.has(item.name.toLowerCase())) {
            seenNames.add(item.name.toLowerCase())
            unique.push(item)
          }
        }
        return unique
      }
    } catch (err) {
      console.warn('Supabase getCheats warning, using JSON cache:', err.message)
    }
  }

  return readJsonFile(cheatsFilePath)
}
