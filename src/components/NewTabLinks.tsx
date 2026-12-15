'use client'

import { useEffect } from 'react'
import { opensNewTab } from '@/lib/new-tab'

/**
 * Gives a link its new tab at the moment it is pressed (the rule: src/lib/new-tab.ts). One place for the whole site, so
 * a new page or an article written tomorrow follows it without being told. It listens on the window, on the way down:
 * before the loading bar, the page transition and Next's own link handler, all of which leave a "_blank" link alone.
 * The browser opens the tab itself, so no pop-up blocker is in the way.
 */
export default function NewTabLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || !opensNewTab(a.href, window.location.href, { target: a.getAttribute('target'), download: a.hasAttribute('download'), sameTab: a.hasAttribute('data-same-tab') })) return
      a.target = '_blank'
      a.relList.add('noopener')
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [])
  return null
}
