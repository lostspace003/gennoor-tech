'use client'

/**
 * The way into the Learning Studio, on the home page, just above the chat button (owner, 15 December 2026, in place
 * of the Claude certification button): the logo's ring of dots with a play sign in it, 42 pixels, three quarters of the
 * old one. It does not turn: it comes onto the screen, stays a while, and goes again. While it is away it cannot be
 * pressed. It stays while it is pointed at, and for a person who asked their device for less movement.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

const KEY = 'studio-button-dismissed'
const DOTS = Array.from({ length: 14 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 14
  return [(24 + 18 * Math.cos(a)).toFixed(2), (24 + 18 * Math.sin(a)).toFixed(2)]
})

export default function StudioButton() {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) return
    } catch { /* storage unavailable: still show */ }
    const t = setTimeout(() => setShown(true), 1600)
    return () => clearTimeout(t)
  }, [])

  if (!shown) return null

  return (
    <div className="studio-btn group fixed bottom-[76px] right-[23px] z-40">
      <style>{`
        @keyframes studio-come { 0%, 100% { opacity: 0; transform: translateX(14px); visibility: hidden } 6%, 64% { opacity: 1; transform: none; visibility: visible } 70% { opacity: 0; transform: translateX(14px); visibility: hidden } }
        .studio-btn { animation: studio-come 12s ease-in-out infinite both }
        .studio-btn:hover, .studio-btn:focus-within { animation-play-state: paused }
        @media (prefers-reduced-motion: reduce) { .studio-btn { animation: none } }
      `}</style>
      <button
        type="button"
        aria-label="Hide the Learning Studio button"
        onClick={() => {
          try { sessionStorage.setItem(KEY, '1') } catch { /* ignore */ }
          setShown(false)
        }}
        className="absolute -left-2 -top-2 z-10 hidden h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-raised text-gray-600 shadow-sm hover:text-gray-900 group-focus-within:flex group-hover:flex"
      >
        <X className="h-3 w-3" aria-hidden />
      </button>
      <Link href="/studio" aria-label="Open the Learning Studio" className="flex items-center rounded-full border border-gray-200 bg-raised shadow-lg">
        <span className="order-2 block h-[40px] w-[40px] shrink-0">
          <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
            {DOTS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" fill="#3d94ff" />)}
            <path d="M20.2 16.9v14.2a1.6 1.6 0 0 0 2.45 1.36l11.2-7.1a1.6 1.6 0 0 0 0-2.72l-11.2-7.1a1.6 1.6 0 0 0-2.45 1.36Z" fill="#ffb02e" />
          </svg>
        </span>
        <span className="order-1 max-w-0 overflow-hidden whitespace-nowrap text-[13px] font-semibold text-gray-900 transition-all duration-300 group-focus-within:max-w-[150px] group-hover:max-w-[150px]">
          <span className="pl-4 pr-1">Learning Studio</span>
        </span>
      </Link>
    </div>
  )
}
