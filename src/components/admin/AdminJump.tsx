'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CornerDownLeft, Search } from 'lucide-react'

export interface JumpItem { href: string; label: string; group: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }

/**
 * "Go to": a small window that finds any page of the admin centre, or any section of the dashboard, by typing
 * a few letters. Opened from the search button in the frame or with Ctrl K (⌘ K on a Mac). Up and down move,
 * Enter opens, Escape closes. It only moves between pages: it never changes anything.
 */
export default function AdminJump({ items, open, onClose }: { items: JumpItem[]; open: boolean; onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => { if (open) { setQ(''); setAt(0); setTimeout(() => input.current?.focus(), 0) } }, [open])

  const found = useMemo(() => {
    const n = q.trim().toLowerCase()
    if (!n) return items
    const words = n.split(/\s+/)
    return items
      .map(i => { const hay = `${i.label} ${i.group}`.toLowerCase(); return { i, ok: words.every(w => hay.includes(w)), first: i.label.toLowerCase().startsWith(n) } })
      .filter(x => x.ok)
      .sort((a, b) => Number(b.first) - Number(a.first))
      .map(x => x.i)
  }, [q, items])
  useEffect(() => { setAt(0) }, [q])
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${at}"]`)?.scrollIntoView({ block: 'nearest' }) }, [at])

  if (!open) return null
  const go = (i: JumpItem | undefined) => {
    if (!i) return
    onClose()
    if (i.href.startsWith('/admin?tab=') && window.location.pathname === '/admin') {
      // Already on the dashboard: switch its section in place, as its own tabs do
      const key = i.href.split('=')[1]
      try { const u = new URL(window.location.href); u.searchParams.set('tab', key); window.history.replaceState(null, '', u) } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent('admin:select-tab', { detail: key }))
      window.dispatchEvent(new CustomEvent('admin:tab', { detail: key }))
      return
    }
    router.push(i.href)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt(a => Math.min(found.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(a => Math.max(0, a - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(found[at]) }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Go to a page">
      <div className="absolute inset-0 bg-gray-900/25 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-gray-200 bg-raised shadow-2xl" onKeyDown={onKey}>
        <div className="flex items-center gap-2.5 border-b border-gray-200 px-4">
          <Search className="w-4 h-4 shrink-0 text-gray-400" aria-hidden="true" />
          <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="Go to a page, for example payments or blog"
            aria-label="Page name" aria-controls="admin-jump-list" aria-activedescendant={found[at] ? `admin-jump-${at}` : undefined}
            className="h-12 w-full bg-transparent text-[15px] text-gray-900 placeholder:text-gray-400 focus:outline-none" />
          <kbd className="hidden sm:inline rounded border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-500">Esc</kbd>
        </div>
        <ul ref={list} id="admin-jump-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {found.length === 0 && <li className="px-3 py-6 text-center text-sm text-gray-500">No page has that name.</li>}
          {found.map((i, n) => (
            <li key={i.href} id={`admin-jump-${n}`} data-i={n} role="option" aria-selected={n === at}
              onMouseMove={() => setAt(n)} onClick={() => go(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${n === at ? 'bg-primary-50 text-primary-700' : 'text-gray-800'}`}>
              <i.icon className={`w-4 h-4 shrink-0 ${n === at ? 'text-primary-600' : 'text-gray-400'}`} strokeWidth={1.75} />
              <span className="min-w-0 flex-1 truncate">{i.label}</span>
              <span className="shrink-0 text-xs text-gray-500">{i.group}</span>
              {n === at && <CornerDownLeft className="w-3.5 h-3.5 shrink-0 text-primary-600" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
