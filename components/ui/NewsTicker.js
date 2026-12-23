'use client'
import { useEffect, useState } from 'react'

const tickerItems = [
  'GTA 6 launched November 19, 2026 on PlayStation 5 and Xbox Series X/S',
  'Explore Vice City and the state of Leonida with our interactive map guide',
  'Browse GTA 6 police cars, cruisers, SUVs, and emergency vehicles',
  'View community-reported PS5 and Xbox Series X/S cheat codes and trophy warnings',
  'Read our GTA 6 map locations guide covering real-life Florida inspirations',
  'PC release date: Not yet announced by Rockstar Games',
]

export default function NewsTicker() {
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const handleVisibility = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  const doubled = [...tickerItems, ...tickerItems]

  return (
    <div className="fixed top-0 left-0 right-0 z-[60] h-8 bg-[#be185d] overflow-hidden flex items-center">
      <div className="flex-shrink-0 bg-gta-dark px-3 h-full flex items-center border-r border-white/20">
        <span className="font-heading text-xs tracking-widest text-gta-teal whitespace-nowrap">UPDATES</span>
      </div>
      <div className="flex-1 overflow-hidden relative gta-marquee-container">
        <div className={`gta-marquee-track gap-16 whitespace-nowrap ${paused ? 'gta-anim-paused' : ''}`}>
          {doubled.map((item, i) => (
            <span key={i} className="text-xs font-body text-white inline-block">
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
