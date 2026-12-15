import { isChromelessRoute, isEvaluateRoute } from '@/lib/chrome'

/**
 * Does this link open a new tab? On the public website every link to another page does (owner, 15 December 2026: "when
 * they click on any hyperlink, it should open up in a new tab ... For anything on the website"), so the page a visitor
 * was reading, and the chat on it, stay where they were.
 *
 * Not: a place on the same page or the same page with another filter, a mail address or a phone number, a download, an
 * address that does something (/api/...), a link marked data-same-tab. Not inside the admin centre, the CRM and the
 * lesson players either: those are programs a person works in, where the next lesson belongs in the same window.
 */
export function opensNewTab(href: string, here: string, marks: { target?: string | null; download?: boolean; sameTab?: boolean } = {}): boolean {
  if (marks.target || marks.download || marks.sameTab) return false
  let to: URL, at: URL
  try { at = new URL(here); to = new URL(href, at) } catch { return false }
  if (isChromelessRoute(at.pathname) && !isEvaluateRoute(at.pathname)) return false
  if (to.protocol !== 'https:' && to.protocol !== 'http:') return false
  if (to.origin !== at.origin) return true
  return to.pathname !== at.pathname && !to.pathname.startsWith('/api/')
}
