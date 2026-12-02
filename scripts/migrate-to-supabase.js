import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import matter from 'gray-matter'
import { createClient } from '@supabase/supabase-js'

// Hash password utility
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

// Load .env.local
const envPath = path.join(process.cwd(), '.env.local')
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8')
  envContent.split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...vals] = trimmed.split('=')
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = vals.join('=').trim()
      }
    }
  })
}

async function migrate() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('your-project-id')) {
    console.error('❌ Please configure valid NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local')
    process.exit(1)
  }

  console.log(`Connecting to Supabase at: ${supabaseUrl}...`)
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1. Seed Admin User
  console.log('\n--- 1. Seeding Admin User ---')
  try {
    const { data: existingAdmin, error: adminErr } = await supabase
      .from('admin_users')
      .select('id, username')
      .eq('username', 'admin')
      .maybeSingle()

    if (adminErr) {
      console.warn('⚠️ Table admin_users check warning (ensure scripts/supabase-schema.sql has been run):', adminErr.message)
    } else if (!existingAdmin) {
      const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'vicecity2026'
      const hashed = hashPassword(defaultPassword)
      const { error: insertErr } = await supabase.from('admin_users').insert({
        username: 'admin',
        password_hash: hashed,
        name: 'Vice City Admin',
        role: 'superadmin',
      })
      if (!insertErr) {
        console.log(`✅ Default admin created: username="admin", password="${defaultPassword}"`)
      } else {
        console.error('❌ Failed to insert admin user:', insertErr.message)
      }
    } else {
      console.log('ℹ️ Admin user "admin" already exists.')
    }
  } catch (err) {
    console.error('Admin user seeding error:', err.message)
  }

  // 2. Seed Cheats
  console.log('\n--- 2. Seeding Cheats ---')
  try {
    const cheatsFile = path.join(process.cwd(), 'data', 'cheats.json')
    if (fs.existsSync(cheatsFile)) {
      const cheats = JSON.parse(fs.readFileSync(cheatsFile, 'utf-8'))
      let count = 0
      for (const c of cheats) {
        const { data: existing } = await supabase.from('cheats').select('id').eq('name', c.name).maybeSingle()
        if (existing?.id) {
          await supabase.from('cheats').update({
            effect: c.effect || c.description || '',
            category: c.category || 'Player',
            code_ps: c.codePS || c.ps5 || '',
            code_xbox: c.codeXbox || c.xbox || '',
            code_pc: c.codePC || c.pc || '',
            active: true,
          }).eq('id', existing.id)
          count++
        } else {
          const { error } = await supabase.from('cheats').insert({
            name: c.name,
            effect: c.effect || c.description || '',
            category: c.category || 'Player',
            code_ps: c.codePS || c.ps5 || '',
            code_xbox: c.codeXbox || c.xbox || '',
            code_pc: c.codePC || c.pc || '',
            active: true,
          })
          if (!error) count++
        }
      }
      console.log(`✅ Seeded ${count}/${cheats.length} cheats into Supabase.`)
    }
  } catch (err) {
    console.error('Cheats seeding error:', err.message)
  }

  // 3. Seed Vehicles
  console.log('\n--- 3. Seeding Vehicles ---')
  try {
    const vehiclesFile = path.join(process.cwd(), 'data', 'vehicles.json')
    if (fs.existsSync(vehiclesFile)) {
      const vehicles = JSON.parse(fs.readFileSync(vehiclesFile, 'utf-8'))
      let count = 0
      for (const v of vehicles) {
        const { error } = await supabase.from('vehicles').upsert(
          {
            id: String(v.id),
            name: v.name || 'Unknown Vehicle',
            brand: v.brand || 'VCPD / Civ',
            category: v.class || v.category || 'Super',
            top_speed: String(v.topSpeed || '180 MPH'),
            acceleration: String(v.acceleration || '3.5s'),
            handling: Number(v.handling) || 8.0,
            armor: Number(v.armor) || 6.0,
            price: v.price || '$1,000,000',
            description: v.desc || v.description || '',
            spawn_location: v.location || v.spawnLocation || 'Vice City',
            cover_subtitle: v.badge || v.coverSubtitle || '',
            audio_preset: v.audioEngine || 'v8',
            custom_audio_url: v.customAudioUrl || null,
          },
          { onConflict: 'id' }
        )
        if (!error) count++
      }
      console.log(`✅ Seeded ${count}/${vehicles.length} vehicles into Supabase.`)
    }
  } catch (err) {
    console.error('Vehicles seeding error:', err.message)
  }

  // 4. Seed Posts
  console.log('\n--- 4. Seeding Blog Posts ---')
  try {
    const postsDir = path.join(process.cwd(), 'content', 'posts')
    if (fs.existsSync(postsDir)) {
      const files = fs.readdirSync(postsDir).filter((f) => f.endsWith('.mdx') || f.endsWith('.md'))
      let count = 0
      for (const file of files) {
        const raw = fs.readFileSync(path.join(postsDir, file), 'utf-8')
        const { data, content } = matter(raw)
        const slug = file.replace(/\.mdx?$/, '')
        const tagStr = Array.isArray(data.tags) ? data.tags.join(', ') : data.tags || ''

        const { error } = await supabase.from('posts').upsert(
          {
            slug,
            title: data.title || slug,
            excerpt: data.excerpt || '',
            content,
            category: data.category || 'News',
            tags: tagStr,
            cover_image: data.coverImage || '/images/posts/map-coords.jpg',
            cover_main_caption: data.coverMainCaption || '',
            cover_sub_caption: data.coverSubCaption || '',
            author: data.author || 'Vice City Reporter',
            reading_time: data.readingTime || '3 min read',
            featured: data.featured !== false,
            status: data.status || 'Published',
          },
          { onConflict: 'slug' }
        )
        if (!error) count++
      }
      console.log(`✅ Seeded ${count}/${files.length} posts into Supabase.`)
    }
  } catch (err) {
    console.error('Posts seeding error:', err.message)
  }

  console.log('\n🎉 Supabase migration and data seeding completed successfully!')
}

migrate().catch(console.error)
