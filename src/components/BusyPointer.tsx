'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * A small turning circle beside the pointer while something a person pressed is still working (owner,
 * 14 November 2026: "can we have that mouse click and then a circle button when something is processing ...
 * nicely animated in short, in simple"). It says "wait, this is working", so nobody presses twice or leaves
 * the screen in the middle of a send.
 *
 * It watches the requests the page makes to its own server. Only requests that begin just after a click or a
 * key are shown: the checks the page makes by itself in the background (the mailbox, every few minutes) are
 * not. It appears after a short moment, so a quick answer does not flicker. On a touch screen, where there is
 * no pointer, the circle sits at the top right instead.
 *
 * While a CHANGE is being made (a send, a save, a delete: anything that is not just reading), the page is held:
 * nothing else can be pressed until it has finished (owner: "when there is a refresh, that means some action
 * is being taken ... let that action complete, and we should be holding on to that action"). Reading is never
 * held, so a slow list does not lock the screen. The hold lets go by itself after HOLD_AT_MOST_MS, so a
 * request that never answers cannot freeze the page.
 * One circle only: the browser's own "busy" pointer is not switched on as well.
 *
 * The hold lasts until the page SHOWS the change, not only until the server has taken it (owner, 14 November
 * 2026, moving a lead from New to Emailed: "it should lock the screen until it is shifted from one option to
 * another. That is not there"). A page saves, then reads its list again; the hold used to let go between the
 * two, so for a few seconds the old step was on screen and everything could be pressed. Now the reading that
 * follows a change is held too (for FOLLOW_AT_MOST_MS at the longest).
 * Choosing from a drop-down list counts as an action as well: a browser's own list sends no pointer event to
 * the page, so a choice made slowly was not seen as something a person did, and nothing was held at all.
 *
 * Never two circles, and never a circle on a page that is already there (owner, 19 November 2026: "i see two
 * refresh circles many a times when i click on buttons" and "the page has already been loaded and i still see
 * circle rotating"). So:
 *  - the hold does not switch on the browser's own busy pointer (on Windows that is a second turning circle);
 *  - when the button that was pressed already turns its own circle, this one stays away;
 *  - opening another page is shown by the thin bar at the top (RouteProgress), not here: the readings the new
 *    page makes while it arrives do not count as something the person pressed;
 *  - a READING shows the circle for READ_AT_MOST_MS at the longest: by then the page shows what it has, and a
 *    slow background reading must not spin on beside it. A change (a send, a save) shows it until it is done.
 */
// (13 December 2026, owner: "i see circles when i click in admin on buttons and that doesnt go even when i click
// anywhere". A change that took long, an AI draft or a "Check now", kept the circle by the pointer for minutes and
// the hold swallowed every click for 20 s; the dashboard's figures, read with POST, counted as changes too.)
// So: the hold lets go after HOLD_AT_MOST_MS; the circle of a change goes after CHANGE_AT_MOST_MS, by which time
// the page shows its own word or spinner for a long job; a POST that only reads says so with the header
// "X-Gn-Read: 1" and is treated as a reading; and Escape lets go of everything at once.
const HOLD_AT_MOST_MS = 6_000
const CHANGE_AT_MOST_MS = 10_000
const FOLLOW_AT_MOST_MS = 10_000
const FOLLOW_WITHIN_MS = 300
const SHOW_AFTER_MS = 250
const CLICK_WINDOW_MS = 4000
const READ_AT_MOST_MS = 6000

/** Is some other turning circle on screen already (a button's own, a "Refreshing" icon)? */
function otherSpinnerShowing(mine: Element | null): boolean {
  const all = document.querySelectorAll('.animate-spin')
  for (const el of Array.from(all)) {
    if (mine && mine.contains(el)) continue
    const r = (el as HTMLElement).getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return true
  }
  return false
}

export default function BusyPointer() {
  const [busy, setBusy] = useState(false)
  const [held, setHeld] = useState(false)
  const [quiet, setQuiet] = useState(false) // another circle is already turning: do not add a second
  const dot = useRef<HTMLDivElement>(null)
  const at = useRef({ x: -100, y: -100, seen: false })

  useEffect(() => {
    let active = 0
    let writes = 0
    let letGo: ReturnType<typeof setTimeout> | null = null
    let lastAct = 0
    const hold = () => { writes++; setHeld(true); if (letGo) clearTimeout(letGo); letGo = setTimeout(() => { writes = 0; setHeld(false) }, HOLD_AT_MOST_MS) }
    const release = () => { writes = Math.max(0, writes - 1); if (writes === 0) { if (letGo) { clearTimeout(letGo); letGo = null } setHeld(false) } }
    let timer: ReturnType<typeof setTimeout> | null = null
    const place = () => { if (dot.current && at.current.seen) dot.current.style.transform = `translate(${at.current.x + 14}px, ${at.current.y + 14}px)` }
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { at.current = { x: e.clientX, y: e.clientY, seen: true }; place() } }
    const acted = () => { lastAct = Date.now() }
    // A press that opens another page: the bar at the top shows that wait, and what the new page reads as it
    // arrives is not something the person pressed
    const onRoute = (e: Event) => { if ((e as CustomEvent).detail) lastAct = 0 }
    const start = () => { active++; if (!timer) timer = setTimeout(() => { timer = null; if (active > 0) { setBusy(true); requestAnimationFrame(place) } }, SHOW_AFTER_MS) }
    const end = () => { active = Math.max(0, active - 1); if (active === 0) { if (timer) { clearTimeout(timer); timer = null } setBusy(false) } }

    const real = window.fetch
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const url = typeof args[0] === 'string' ? args[0] : args[0] instanceof URL ? args[0].pathname : (args[0] as Request).url
      const ours = /^\/api\/|^https?:\/\/[^/]+\/api\//.test(url) && !/\/api\/auth\//.test(url)
      // A request made while a change is being held belongs to that change: the page reading its list again
      const follows = ours && writes > 0
      const shown = ours && (follows || Date.now() - lastAct < CLICK_WINDOW_MS)
      if (!shown) return real(...args)
      const method = String((args[1] as RequestInit | undefined)?.method || (args[0] instanceof Request ? args[0].method : 'GET')).toUpperCase()
      const readHeader = (() => { try { return new Headers((args[1] as RequestInit | undefined)?.headers || (args[0] instanceof Request ? args[0].headers : undefined)).get('x-gn-read') === '1' } catch { return false } })()
      const change = method !== 'GET' && method !== 'HEAD' && !readHeader
      start()
      if (change) {
        hold()
        // Let go a moment after the answer, so the reading the page starts next is caught by the hold
        let ended = false
        const stop = () => { if (!ended) { ended = true; end() } }
        const cap = setTimeout(stop, CHANGE_AT_MOST_MS)
        try { return await real(...args) } finally { clearTimeout(cap); stop(); setTimeout(release, FOLLOW_WITHIN_MS) }
      }
      if (follows) {
        hold()
        let over = false
        const off = () => { if (!over) { over = true; release() } }
        const cap = setTimeout(off, FOLLOW_AT_MOST_MS)
        try { return await real(...args) } finally { end(); clearTimeout(cap); off() }
      }
      // A reading: the circle goes after READ_AT_MOST_MS even if the answer is slow
      let ended = false
      const stop = () => { if (!ended) { ended = true; end() } }
      const cap = setTimeout(stop, READ_AT_MOST_MS)
      try { return await real(...args) } finally { clearTimeout(cap); stop() }
    }
    window.addEventListener('route:pending', onRoute)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', acted, true)
    window.addEventListener('keydown', acted, true)
    window.addEventListener('change', acted, true)
    // Escape: the person wants the screen back. The request goes on; only the circle and the hold go.
    const letGoAll = (e: KeyboardEvent) => { if (e.key === 'Escape') { writes = 0; active = 0; if (timer) { clearTimeout(timer); timer = null } if (letGo) { clearTimeout(letGo); letGo = null } setHeld(false); setBusy(false) } }
    window.addEventListener('keydown', letGoAll)
    return () => {
      window.removeEventListener('keydown', letGoAll)
      window.fetch = real
      window.removeEventListener('route:pending', onRoute)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', acted, true)
      window.removeEventListener('keydown', acted, true)
      window.removeEventListener('change', acted, true)
      if (timer) clearTimeout(timer)
      if (letGo) clearTimeout(letGo)
    }
  }, [])

  // While busy, look a few times a second whether the page shows its own circle; if it does, this one hides
  useEffect(() => {
    if (!busy) { setQuiet(false); return }
    const look = () => setQuiet(otherSpinnerShowing(dot.current))
    look()
    const id = setInterval(look, 200)
    return () => clearInterval(id)
  }, [busy])

  if (!busy && !held) return null
  return (
    <>
    {held && <div className="fixed inset-0 z-[190]" aria-hidden="true" onClickCapture={(e) => { e.preventDefault(); e.stopPropagation() }} />}
    {busy && <div ref={dot} style={quiet ? { visibility: 'hidden' } : undefined} role="status" aria-label="Working" className={`pointer-events-none fixed z-[200] ${at.current.seen ? 'left-0 top-0' : 'right-4 top-16'}`}>
      <span className="block h-5 w-5 rounded-full border-2 border-gray-300 border-t-primary-600 animate-spin motion-reduce:animate-none bg-raised/80 shadow-sm" />
    </div>}
    </>
  )
}
