'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Lightweight GPU-composited top-down car cruise decoration.
 * - Uses CSS transform keyframes (no layout-thrashing left/top JS loops).
 * - Removes expensive SVG feGaussianBlur filters.
 * - Automatically pauses when tab is hidden or outside viewport.
 * - Disabled on small screens and prefers-reduced-motion.
 */
export default function CarCruiseAnimation() {
  const containerRef = useRef(null)
  const [paused, setPaused] = useState(true)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let inView = false
    const update = () => setPaused(document.hidden || !inView)

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false
        update()
      },
      { threshold: 0.01 }
    )
    observer.observe(el)
    document.addEventListener('visibilitychange', update)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  const animClass = paused ? 'gta-anim-paused' : ''

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-20 bg-transparent select-none"
    >
      {/* 1. Getaway GT */}
      <div
        className={`fixed top-28 left-4 pointer-events-none gta-cruise-car ${animClass}`}
        style={{ width: '48px', height: '96px' }}
      >
        <div className="w-full h-full relative flex items-center justify-center">
          <div className="absolute -bottom-3 left-[15px] w-2 h-5 bg-gradient-to-b from-gta-teal via-blue-500 to-transparent rounded-full opacity-85" />
          <div className="absolute -bottom-3 right-[15px] w-2 h-5 bg-gradient-to-b from-gta-teal via-blue-500 to-transparent rounded-full opacity-85" />
          <svg
            width="48"
            height="96"
            viewBox="0 0 70 140"
            fill="none"
            className="drop-shadow-[0_0_10px_rgba(255,46,136,0.55)]"
          >
            <defs>
              <linearGradient id="topCarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FF2E88" />
                <stop offset="50%" stopColor="#7B2FF7" />
                <stop offset="100%" stopColor="#FF8A3D" />
              </linearGradient>
            </defs>
            <rect x="6" y="24" width="7" height="22" rx="3.5" fill="#0A0A12" stroke="#00E5FF" strokeWidth="0.8" />
            <rect x="57" y="24" width="7" height="22" rx="3.5" fill="#0A0A12" stroke="#00E5FF" strokeWidth="0.8" />
            <rect x="4" y="88" width="9" height="26" rx="4" fill="#0A0A12" stroke="#FF2E88" strokeWidth="0.8" />
            <rect x="57" y="88" width="9" height="26" rx="4" fill="#0A0A12" stroke="#FF2E88" strokeWidth="0.8" />
            <path
              d="M35 10 C27 10 21 14 17 22 C13 30 14 44 15 54 C15 62 14 74 12 84 C10 94 11 110 16 122 C20 128 27 129 35 129 C43 129 50 128 54 122 C59 110 60 94 58 84 C56 74 55 62 55 54 C56 44 57 30 53 22 C49 14 43 10 35 10 Z"
              fill="url(#topCarGrad)"
              stroke="#FF2E88"
              strokeWidth="0.8"
            />
            <path d="M18 52 C27 47 43 47 52 52 L48 68 C40 65 30 65 22 68 Z" fill="#06060C" stroke="#00E5FF" strokeWidth="1" />
            <path d="M22 68 L48 68 L46 90 L24 90 Z" fill="#12121E" stroke="#FF2E88" strokeWidth="0.6" />
            <rect x="12" y="118" width="46" height="5" rx="2" fill="#06060C" stroke="#FF2E88" strokeWidth="1" />
            <rect x="18" y="125" width="34" height="2.5" rx="1" fill="#FF2E88" />
          </svg>
        </div>
      </div>

      {/* 2. VCPD Pursuit Interceptor */}
      <div
        className={`fixed top-28 left-4 pointer-events-none gta-cruise-car gta-cruise-police ${animClass}`}
        style={{ width: '50px', height: '100px' }}
      >
        <div className="w-full h-full relative flex items-center justify-center">
          <svg
            width="50"
            height="100"
            viewBox="0 0 74 144"
            fill="none"
            className="drop-shadow-[0_0_10px_rgba(59,130,246,0.55)]"
          >
            <rect x="6" y="26" width="7" height="22" rx="3.5" fill="#020617" stroke="#94A3B8" strokeWidth="0.8" />
            <rect x="61" y="26" width="7" height="22" rx="3.5" fill="#020617" stroke="#94A3B8" strokeWidth="0.8" />
            <rect x="5" y="90" width="8" height="24" rx="3.5" fill="#020617" stroke="#94A3B8" strokeWidth="0.8" />
            <rect x="61" y="90" width="8" height="24" rx="3.5" fill="#020617" stroke="#94A3B8" strokeWidth="0.8" />
            <rect x="22" y="6" width="30" height="4" rx="1" fill="#475569" stroke="#94A3B8" strokeWidth="0.8" />
            <path
              d="M37 12 C29 12 23 15 19 23 C15 31 16 46 16 56 C16 64 15 76 14 86 C12 96 13 112 18 124 C22 130 30 131 37 131 C44 131 52 130 56 124 C61 112 62 96 60 86 C59 76 58 64 58 56 C58 46 59 31 55 23 C51 15 45 12 37 12 Z"
              fill="#0F172A"
              stroke="#38BDF8"
              strokeWidth="0.8"
            />
            <path d="M22 28 L52 28 L49 46 L25 46 Z" fill="#F8FAFC" />
            <path d="M20 50 C29 45 45 45 54 50 L50 66 C42 63 32 63 24 66 Z" fill="#1E293B" stroke="#64748B" strokeWidth="0.8" />
            <path d="M24 66 L50 66 L48 88 L26 88 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.5" />
            <rect x="20" y="128" width="10" height="2" fill="#EF4444" />
            <rect x="44" y="128" width="10" height="2" fill="#EF4444" />
          </svg>
          <div className="absolute top-[45px] left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-black/90 p-0.5 rounded-full border border-gray-600">
            <span className={`w-2.5 h-2.5 rounded-full bg-red-500 gta-strobe-red ${animClass}`} />
            <span className={`w-2.5 h-2.5 rounded-full bg-blue-500 gta-strobe-blue ${animClass}`} />
          </div>
        </div>
      </div>
    </div>
  )
}
