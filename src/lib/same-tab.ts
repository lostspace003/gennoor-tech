import { isChromelessRoute, isEvaluateRoute } from '@/lib/chrome'

/**
 * Links on the public website open in the same tab (owner, 16 December 2026: "any link i click on website it opens in
 * new tab, this should not happen ... only open link in new tab in main chatbot"). This takes back the rule of the day
 * before. The one exception is Buzz, the website's assistant: its links are marked data-new-tab.
 *
 * Does this page follow the rule? Not the admin centre, the CRM and the lesson players: they keep what each link says.
 */
export function linksStayHere(pathname: string): boolean {
  return !isChromelessRoute(pathname) || isEvaluateRoute(pathname)
}

/** An address that is a file or an action, not a page: the browser must open it itself, not the page transition. */
export function isFileAddress(pathname: string): boolean {
  return pathname.startsWith('/api/') || /\.[a-z0-9]{2,5}$/i.test(pathname)
}
