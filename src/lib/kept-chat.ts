'use client'

import { useCallback, useEffect, useRef } from 'react'

/**
 * Keeps the chat of a course in this browser, by the rule of the website's own assistant (owner, 15 December 2026): the
 * conversation goes on in the next lesson, after a reload and in another tab, until the learner presses the cross. A chat
 * left alone for two hours is dropped: on a shared computer the next person must not find it. Every touch of the storage
 * is guarded, because a browser may refuse it.
 */
const KEEP_MS = 2 * 60 * 60_000
interface Kept<M> { msgs: M[]; open: boolean; at: number }

function read<M>(key: string): Kept<M> | null {
  try {
    const was = JSON.parse(localStorage.getItem(key) || 'null')
    if (!was || !Array.isArray(was.msgs)) return null
    const msgs = was.msgs.filter((m: { id?: unknown; role?: unknown; text?: unknown } | null) => m && typeof m.id === 'string' && typeof m.role === 'string' && typeof m.text === 'string')
    if (!msgs.length) return null
    if (!(Date.now() - Number(was.at) < KEEP_MS)) { localStorage.removeItem(key); return null }
    return { msgs, open: !!was.open, at: Number(was.at) }
  } catch { return null }
}

export function useKeptChat<M>({ course, msgs, open, busy, onFound, onEnded }: {
  course: string
  msgs: M[]
  open: boolean
  busy: boolean
  /** A kept chat was found: when the page opens (`first`), or because another tab went on with it. */
  onFound: (msgs: M[], open: boolean, first: boolean) => void
  /** The chat was ended with the cross in another tab. */
  onEnded: () => void
}) {
  const key = `gcourse.chat.${course}`
  const fromOther = useRef(false)
  const live = useRef({ busy, onFound, onEnded })
  useEffect(() => { live.current = { busy, onFound, onEnded } })

  useEffect(() => {
    const was = read<M>(key)
    if (was) live.current.onFound(was.msgs, was.open && window.matchMedia('(min-width: 1024px)').matches, true)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key && e.key !== null) return
      const now = read<M>(key)
      if (!now) live.current.onEnded()
      else if (!live.current.busy) { fromOther.current = true; live.current.onFound(now.msgs, now.open, false) }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])

  useEffect(() => {
    if (fromOther.current) { fromOther.current = false; return }
    if (!msgs.length) return
    try { localStorage.setItem(key, JSON.stringify({ msgs: msgs.slice(-40), open, at: Date.now() })) } catch { /* no storage: the chat lasts for this page */ }
  }, [key, msgs, open])

  return useCallback(() => { try { localStorage.removeItem(key) } catch { /* nothing was kept */ } }, [key])
}
