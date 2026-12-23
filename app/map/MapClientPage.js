'use client'
import { Navigation, ShieldCheck, MapPin, Compass } from 'lucide-react'
import Link from 'next/link'
import LeonidaTacticalMap from '@/components/map/LeonidaTacticalMap'

const leonidaRegionsData = [
  {
    name: 'VICE CITY',
    region: 'Southeast Coastline',
    category: 'Urban Metropolis & Neon Beachfront',
    status: 'Official Region (Rockstar Games)',
    desc: 'The urban heart of Leonida inspired by Miami and Miami Beach. Known for pastel Art Deco beachfront hotels, downtown skyline, coastal causeways, nightlife venues, and cultural neighborhoods.',
    highlights: {
      setting: 'Beaches, Downtown & Nightlife',
      inspiration: 'Miami & Miami Beach, FL',
      notes: 'Official headline city',
    },
    color: 'border-gta-pink/60 text-gta-pink bg-gta-pink/10 shadow-[0_0_20px_rgba(255,46,136,0.2)]',
    landmarks: ['Ocean Beach Strip', 'Downtown Skyline', 'Causeway Bridges', 'Vice City Metro'],
  },
  {
    name: 'LEONIDA KEYS',
    region: 'Southern Island Chain',
    category: 'Tropical Archipelago & Overseas Bridges',
    status: 'Official Region (Rockstar Games)',
    desc: 'A southern chain of tropical islands linked by long coastal bridges evocative of Florida’s Overseas Highway. Built around marinas, shallow turquoise channels, and small island communities.',
    highlights: {
      setting: 'Coral Islands & Coastal Highways',
      inspiration: 'Florida Keys, FL',
      notes: 'Official region',
    },
    color: 'border-cyan-400/60 text-cyan-400 bg-cyan-400/10 shadow-[0_0_20px_rgba(6,182,212,0.2)]',
    landmarks: ['Overseas Causeways', 'Island Marinas', 'Key Lento (Community Listing)', 'Coastal Channels'],
  },
  {
    name: 'GRASSRIVERS',
    region: 'Wetlands Interior',
    category: 'Sawgrass Marshes & Mangroves',
    status: 'Official Region (Rockstar Games)',
    desc: 'Expansive subtropical wetlands inspired by Everglades National Park. Characterized by shallow waterways, mangrove canopies, sawgrass flats, airboat travel, and regional wildlife.',
    highlights: {
      setting: 'Marshes, Mangroves & Waterways',
      inspiration: 'Everglades National Park, FL',
      notes: 'Official region',
    },
    color: 'border-green-400/60 text-green-400 bg-green-400/10 shadow-[0_0_20px_rgba(74,222,128,0.2)]',
    landmarks: ['Sawgrass Channels', 'Mangrove Bayous', 'Airboat Trails', 'Remote Outposts'],
  },
  {
    name: 'PORT GELLHORN',
    region: 'Forgotten Coast',
    category: 'Coastal Town, Motels & Industry',
    status: 'Official Region (Rockstar Games)',
    desc: 'A weathered coastal town often contrasted with Vice City’s neon skyline, featuring faded motels, strip malls, industrial yards, and local road networks.',
    highlights: {
      setting: 'Working-Class Coast & Motels',
      inspiration: 'Florida Gulf Coast / Panhandle',
      notes: 'Official region (composite)',
    },
    color: 'border-gta-orange/60 text-gta-orange bg-gta-orange/10 shadow-[0_0_20px_rgba(255,138,61,0.2)]',
    landmarks: ['Coastal Highway Strip', 'Industrial Docks', 'Motel Corridors', 'Regional Roads'],
  },
  {
    name: 'AMBROSIA',
    region: 'Inland Heartland',
    category: 'Agricultural & Sugar-Refining Belt',
    status: 'Official Region (Rockstar Games)',
    desc: 'Inland industrial and agricultural heartland anchored by large sugar-refining facilities and rural highways inspired by Florida’s Lake Okeechobee region.',
    highlights: {
      setting: 'Refineries, Rail & Farmland',
      inspiration: 'Lake Okeechobee / Clewiston area',
      notes: 'Official region',
    },
    color: 'border-blue-400/60 text-blue-400 bg-blue-400/10 shadow-[0_0_20px_rgba(96,165,250,0.2)]',
    landmarks: ['Allied Crystal Sugar Refinery', 'Agricultural Highways', 'Small-Town Corridors', 'Inland Waterways'],
  },
  {
    name: 'MOUNT KALAGA NATIONAL PARK',
    region: 'Northern Border',
    category: 'Forested Highlands, Rivers & Trails',
    status: 'Official Region (Rockstar Games)',
    desc: 'Wilderness park along Leonida’s northern border featuring dense backwoods, hiking and off-road trails, canyons, and rivers suited for backcountry exploration.',
    highlights: {
      setting: 'Forests, Canyons & Rivers',
      inspiration: 'Northern FL / Southern Hills (interpretive)',
      notes: 'Official region (no bunker confirmed)',
    },
    color: 'border-purple-400/60 text-purple-400 bg-purple-400/10 shadow-[0_0_20px_rgba(192,132,252,0.2)]',
    landmarks: ['Backcountry Trails', 'Forest Rivers', 'Northern Highlands', 'Scenic Overlooks'],
  },
]

export default function MapClientPage({ mapLocationsArticle = null }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header */}
      <header className="text-center max-w-3xl mx-auto mb-10 min-h-[240px] sm:min-h-[220px]">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-gta-teal/40 bg-gta-teal/10 text-gta-teal text-xs font-heading tracking-[0.25em] mb-4 shadow-[0_0_15px_rgba(0,229,255,0.2)]">
          <Navigation size={14} />
          STATE OF LEONIDA · INTERACTIVE FAN MAP
        </div>
        <h1 className="font-heading text-5xl sm:text-7xl text-white tracking-wide mb-4 min-h-[3rem] sm:min-h-[4.5rem]">
          GTA 6 <span className="gradient-text">INTERACTIVE MAP</span>
        </h1>
        <p className="text-gray-400 text-sm sm:text-base leading-relaxed mb-4">
          Explore Vice City and the six official regions of Leonida announced by Rockstar Games: Vice City, Leonida Keys, Grassrivers, Port Gellhorn, Ambrosia, and Mount Kalaga National Park.
        </p>

        {/* Verification & Transparency Notice */}
        <div className="p-3.5 rounded-xl bg-black/60 border border-gta-teal/30 text-xs text-gray-300 flex items-center justify-center gap-2 max-w-2xl mx-auto font-body">
          <ShieldCheck size={16} className="text-gta-teal flex-shrink-0" />
          <span>
            <strong>Transparency Notice:</strong> Region names reflect official{' '}
            <a
              href="https://www.rockstargames.com/VI"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gta-teal underline underline-offset-2 hover:text-white"
            >
              Rockstar Games
            </a>{' '}
            information. Interactive pin placements, boundaries, and approximate coordinates are illustrative fan-map overlays — not official game telemetry.
          </span>
        </div>

        {mapLocationsArticle && (
          <div className="mt-4">
            <Link
              href={`/blog/${mapLocationsArticle.slug}`}
              className="inline-flex items-center gap-1.5 text-xs font-heading tracking-wider text-gta-pink hover:text-gta-teal transition-colors uppercase"
            >
              <span>EXPLORE REAL-LIFE FLORIDA INSPIRATIONS →</span>
            </Link>
          </div>
        )}
      </header>

      {/* Leonida Tactical Map Core Engine */}
      <section className="mb-14" aria-label="Interactive Tactical GPS Radar">
        <LeonidaTacticalMap />
      </section>

      {/* Leonida Official Regions Dossier Section */}
      <section className="pt-6 border-t border-gta-border/60" aria-labelledby="counties-dossier-heading">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-heading tracking-[0.25em] text-gta-pink uppercase block mb-2">
            REGIONAL OVERVIEW
          </span>
          <h2 id="counties-dossier-heading" className="font-heading text-3xl sm:text-5xl text-white tracking-wide">
            EXPLORE THE 6 <span className="gradient-text">REGIONS OF LEONIDA</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-400 mt-2 font-body">
            From Vice City’s neon beachfront to the Grassrivers wetlands, the Leonida Keys, Port Gellhorn, Ambrosia, and Mount Kalaga National Park.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {leonidaRegionsData.map((region) => (
            <article
              key={region.name}
              className={`card-gta p-6 border ${region.color} transition-all duration-300 flex flex-col justify-between hover:scale-[1.01]`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-[10px] font-heading tracking-widest px-2.5 py-0.5 rounded bg-black/60 border border-current font-bold uppercase">
                    {region.region}
                  </span>
                  <span className="text-[10px] font-mono text-gta-teal flex items-center gap-1">
                    <MapPin size={10} /> {region.status}
                  </span>
                </div>

                <h3 className="font-heading text-2xl sm:text-3xl text-white tracking-wide mb-1 leading-tight">
                  {region.name}
                </h3>
                <span className="text-xs font-heading tracking-wider text-gray-400 uppercase block mb-3">
                  {region.category}
                </span>

                <p className="text-xs text-gray-300 font-body leading-relaxed mb-4">
                  {region.desc}
                </p>

                {/* Key Features */}
                <div className="mb-4">
                  <span className="text-[10px] font-heading tracking-widest text-gray-400 uppercase block mb-1.5">
                    NOTABLE FEATURES:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {region.landmarks.map((lm) => (
                      <span
                        key={lm}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 border border-gta-border/60 text-gray-300"
                      >
                        • {lm}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Info Box */}
              <div className="p-3 rounded-xl bg-black/75 border border-white/10 text-xs font-mono space-y-1.5">
                <div className="flex justify-between gap-2 text-gray-300">
                  <span className="text-gray-400">SETTING:</span>
                  <span className="text-white text-right">{region.highlights.setting}</span>
                </div>
                <div className="flex justify-between gap-2 text-gray-300">
                  <span className="text-gray-400">INSPIRED BY:</span>
                  <span className="text-blue-300 text-right">{region.highlights.inspiration}</span>
                </div>
                <div className="flex justify-between gap-2 text-gray-300">
                  <span className="text-gray-400">STATUS:</span>
                  <span className="text-yellow-300 text-right">{region.highlights.notes}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Contextual Hub Footer */}
      <footer className="mt-16 pt-8 border-t border-gta-border/60 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <Compass size={16} className="text-gta-teal" />
          <span>Interactive fan-map layout for Grand Theft Auto VI — unofficial guide resource.</span>
        </div>
        <div className="flex items-center gap-4 font-heading tracking-wider">
          <Link href="/vehicles" className="hover:text-gta-pink transition-colors">VEHICLES LIST</Link>
          <Link href="/guides" className="hover:text-gta-orange transition-colors">STRATEGY GUIDES</Link>
          <Link href="/characters" className="hover:text-purple-400 transition-colors">CAST DOSSIERS</Link>
        </div>
      </footer>
    </div>
  )
}
