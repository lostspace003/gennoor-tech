'use client'

import type { ReactNode } from 'react'

// Small pieces the two tabs of the Channels page share.

const IST = 'Asia/Kolkata'

/** A number as people read it (12,480), or – when it was not read. */
export const num = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('en-IN'))

/** "14 Dec 2026" in India time. */
export const day = (iso: string) => {
  const t = Date.parse(iso)
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: IST }) : '–'
}

/** "14 Dec 09:28" in India time. */
export const dayTime = (iso: string) => {
  const t = Date.parse(iso)
  return Number.isFinite(t) ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: IST }) : '–'
}

/** "2026-11-22" as "22 Nov". */
export const shortDay = (ymd: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  return m ? `${Number(m[3])} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1]}` : ymd
}

/** 1:02:03 or 4:05. */
export const duration = (sec: number) => {
  if (!sec) return '–'
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/** A picture from Google or Meta (the server kept only their own hosts), or a grey box when there is none. */
export function Thumb({ src, alt = '', className = 'h-9 w-16' }: { src: string; alt?: string; className?: string }) {
  if (!src) return <span className={`inline-block rounded bg-gray-100 ${className}`} aria-hidden="true" />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" className={`rounded object-cover bg-gray-100 ${className}`} />
}

/** A link that leaves the admin centre for YouTube or Instagram: a new tab, as the admin centre's outside links do. */
export function Out({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  if (!href) return <span className={className}>{children}</span>
  return <a href={href} target="_blank" rel="noopener noreferrer" className={`text-primary-700 hover:underline ${className}`}>{children}</a>
}
