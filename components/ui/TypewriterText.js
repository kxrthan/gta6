'use client'
import { useState, useEffect } from 'react'

export default function TypewriterText({ texts, className = '' }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [displayed, setDisplayed] = useState(() => (texts && texts[0] ? texts[0] : ''))
  const [isDeleting, setIsDeleting] = useState(false)
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!texts || texts.length === 0) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduced) return

    const updateActivity = () => setActive(!document.hidden)
    updateActivity()
    document.addEventListener('visibilitychange', updateActivity)
    return () => document.removeEventListener('visibilitychange', updateActivity)
  }, [texts])

  useEffect(() => {
    if (!active || !texts || texts.length === 0) return

    const current = texts[currentIndex]
    let pauseTimer
    const stepTimer = setTimeout(() => {
      if (!isDeleting) {
        if (displayed.length < current.length) {
          setDisplayed(current.slice(0, displayed.length + 1))
        } else {
          pauseTimer = setTimeout(() => setIsDeleting(true), 2400)
        }
      } else if (displayed.length > 0) {
        setDisplayed(current.slice(0, displayed.length - 1))
      } else {
        setIsDeleting(false)
        setCurrentIndex((prev) => (prev + 1) % texts.length)
      }
    }, isDeleting ? 45 : 90)

    return () => {
      clearTimeout(stepTimer)
      if (pauseTimer) clearTimeout(pauseTimer)
    }
  }, [active, displayed, isDeleting, currentIndex, texts])

  return (
    <span className={`inline-block ${className}`}>
      {displayed}
      <span className="animate-flicker text-gta-pink font-bold ml-0.5" aria-hidden="true">_</span>
    </span>
  )
}
