'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BarChart3, Bell, BookOpen, Megaphone, MessageCircle, MessageSquare, Sparkles } from 'lucide-react'
import type { BellItem, BellKind } from '@/lib/bell'

const ICON: Record<BellKind, typeof Bell> = { course: BookOpen, reply: MessageCircle, announcement: Megaphone, vote: BarChart3, topic: MessageSquare, update: Sparkles }
const ago = (iso: string) => {
  const s = (Date.now() - Date.parse(iso)) / 1000
  return s < 3600 ? `${Math.max(1, Math.floor(s / 60))} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`
}

/**
 * The bell beside a signed-in learner's name: a red number for what they have not seen, and a list when it is pressed.
 * Opening the list marks it as seen; what was new stays marked until the list is closed. It asks again when the person
 * comes back to the tab, at most once a minute. If it cannot be read, the bell is simply without a number.
 */
export default function StudioBell({ dark = false }: { dark?: boolean }) {
  const [data, setData] = useState<{ items: BellItem[]; unread: number; at: string } | null>(null)
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const last = useRef(0)

  const load = useCallback(async () => {
    if (Date.now() - last.current < 60_000) return
    last.current = Date.now()
    const r = await fetch('/api/lms/bell', { cache: 'no-store' }).catch(() => null)
    if (r?.ok) setData(await r.json())
  }, [])
  useEffect(() => {
    load()
    const back = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', back)
    const t = setInterval(back, 5 * 60_000)
    return () => { document.removeEventListener('visibilitychange', back); clearInterval(t) }
  }, [load])

  const close = useCallback(() => { setOpen(false); setData(d => d && { ...d, items: d.items.map(i => ({ ...i, unread: false })) }) }, [])
  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key) }
  }, [open, close])

  const press = () => {
    if (open) return close()
    setOpen(true)
    if (data?.unread) {
      fetch('/api/lms/bell', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ at: data.at }) }).catch(() => {})
      setData({ ...data, unread: 0 })
    }
  }
  const n = data?.unread || 0

  return (
    <div ref={wrap} className="relative">
      <button type="button" onClick={press} aria-expanded={open} aria-label={n ? `Notifications, ${n} unread` : 'Notifications'}
        className={`relative w-9 h-9 inline-flex items-center justify-center rounded-full transition-colors ${dark ? 'text-white/80 hover:bg-white/10' : 'text-gray-700 bg-surface ring-1 ring-gray-200 hover:bg-gray-50'}`}>
        <Bell className="w-[18px] h-[18px]" strokeWidth={1.8} />
        {n > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] leading-[18px] font-bold text-center" style={{ background: '#dc2626', color: '#fff' }}>{n > 9 ? '9+' : n}</span>}
      </button>
      {open && (
        <div className="fixed left-3 right-3 sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+8px)] mt-2 sm:mt-0 sm:w-[360px] bg-raised rounded-2xl shadow-2xl ring-1 ring-black/5 overflow-hidden z-50 animate-fade-in">
          <p className="px-4 py-3 border-b border-gray-100 text-[14px] font-semibold text-gray-900">Notifications</p>
          {data?.items.length ? (
            <ul className="max-h-[60vh] overflow-y-auto divide-y divide-gray-100">
              {data.items.map(i => {
                const Icon = ICON[i.kind]
                return (
                  <li key={i.id}>
                    <Link href={i.href} onClick={close} className={`flex gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors ${i.unread ? 'bg-primary-50' : ''}`}>
                      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-primary-600" strokeWidth={1.8} />
                      <span className="min-w-0">
                        <span className={`block text-[13.5px] leading-snug text-gray-900 break-words ${i.unread ? 'font-semibold' : ''}`}>{i.title}</span>
                        {i.text && <span className="block text-[12.5px] text-gray-600 line-clamp-2 break-words">{i.text}</span>}
                        <span className="block text-[12px] text-gray-500 mt-0.5">{ago(i.at)}{i.unread ? ' · new' : ''}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : <p className="px-4 py-6 text-[13.5px] text-gray-600">Nothing new yet. New courses, replies and announcements will show here.</p>}
        </div>
      )}
    </div>
  )
}
