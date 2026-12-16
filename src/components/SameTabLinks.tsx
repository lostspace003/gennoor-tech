'use client'

import { useEffect } from 'react'
import { linksStayHere } from '@/lib/same-tab'

/**
 * Takes target="_blank" off a link at the moment it is pressed (the rule: src/lib/same-tab.ts). One place for the whole
 * site, so the links inside the articles, which are written with a "_blank", follow it too. It listens on the window, on
 * the way down: before the loading bar, the page transition and Next's own link handler read the link.
 * A visitor who wants a new tab still gets one the usual way (Ctrl and click, or the middle button).
 */
export default function SameTabLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[target="_blank"]')
      if (a && !a.hasAttribute('data-new-tab') && linksStayHere(window.location.pathname)) a.removeAttribute('target')
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [])
  return null
}
