import { NextRequest, NextResponse } from 'next/server'
import { getPageViewsInRange, getEnquiries, getEvents, getVisitorFirstSeen } from '@/lib/azure-storage'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { previousRange, rangeFromParams, rangeIST, inRange } from '@/lib/ist-range'
import { realEnquiries, ENQUIRY_LABEL } from '@/lib/admin-figures'
import { trafficFigures, trafficTotals } from './figures'

/**
 * The figures of the admin Overview and Traffic pages (audit 2026-12-14).
 *   body: { days: 7 } (the last 7 India days, today included) or { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }
 * Every day is an India day; "7 days" is seven days. The previous period of the same length is read too, for the
 * change shown on each tile. A source that cannot be read is named in `errors` and its figures are null, never 0.
 */
export async function POST(request: NextRequest) {
  const { authorized } = await verifyAdmin(request)
  if (!authorized) return unauthorizedResponse()

  let body: Record<string, unknown> = {}
  try { body = await request.json() } catch { /* defaults */ }
  const range = rangeFromParams(body, 7)
  const prev = previousRange(range)
  const both = rangeIST(prev.from, range.to)
  const errors: string[] = []
  const readAt = new Date().toISOString()

  const fail = <T,>(what: string, fallback: T) => (err: unknown): T => { console.error(`Admin analytics: ${what}`, err); errors.push(what); return fallback }
  const [rows, enquiriesRaw, events, firstSeen] = await Promise.all([
    getPageViewsInRange(both).catch(fail('page views', null as Array<Record<string, any>> | null)),
    // Enquiries carry their own createdAt: read enough days back to cover both periods, then cut by India day
    getEnquiries(undefined, both.days + 2).catch(fail('enquiries', null as Array<Record<string, any>> | null)),
    getEvents(range.days + 1).catch(fail('behaviour events', null as Array<{ type: string; page: string; visitorId: string; meta: Record<string, any>; date: string }> | null)),
    getVisitorFirstSeen().catch(fail('visitor profiles', new Map<string, string>())),
  ])

  const traffic = rows ? trafficFigures(rows, range, firstSeen) : null
  const previous = rows ? trafficTotals(rows, prev) : null

  // Enquiries: real enquiry types only, staff and test accounts left out (src/lib/admin-figures.ts)
  const enquiries = enquiriesRaw ? realEnquiries(enquiriesRaw as any[], range) : null
  const enquiriesPrev = enquiriesRaw ? realEnquiries(enquiriesRaw as any[], prev).length : null
  const enquiryByType: Record<string, number> = {}
  for (const e of enquiries || []) {
    const label = ENQUIRY_LABEL[e.type || e.partitionKey] || String(e.type || e.partitionKey)
    enquiryByType[label] = (enquiryByType[label] || 0) + 1
  }
  const enquiriesByDate: Record<string, number> = {}
  for (const e of enquiries || []) {
    const d = String(e.createdAt || '')
    if (!d) continue
    const day = new Date(Date.parse(d) + 5.5 * 3_600_000).toISOString().slice(0, 10)
    enquiriesByDate[day] = (enquiriesByDate[day] || 0) + 1
  }

  // Behaviour events are partitioned by UTC date and carry no time of their own: they are cut by that date
  const inEvents = (events || []).filter(ev => ev.date >= range.startIso.slice(0, 10) && ev.date <= range.to)
  const ctaClicks: Record<string, number> = {}
  const scrollReach: Record<string, Set<string>> = { '25': new Set(), '50': new Set(), '75': new Set(), '100': new Set() }
  const abandonedFields: Record<string, number> = {}
  for (const ev of inEvents) {
    if (ev.type === 'cta_click') { const l = String(ev.meta.label || 'unknown'); ctaClicks[l] = (ctaClicks[l] || 0) + 1 }
    else if (ev.type === 'scroll_depth') scrollReach[String(ev.meta.depth)]?.add(`${ev.visitorId}|${ev.page}`)
    else if (ev.type === 'form_abandon') { const f = String(ev.meta.last_field || 'unknown'); abandonedFields[f] = (abandonedFields[f] || 0) + 1 }
  }
  const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10)

  // Funnel: distinct visitors; an enquiry counts by its stitched visitor id, or by email for older ones
  const enquirers = new Set<string>((enquiries || []).map((e: any) => e.visitorId || (e.email ? `email:${String(e.email).toLowerCase()}` : '')).filter(Boolean))
  const funnel = traffic ? [
    { step: 'All visitors', users: traffic.funnelSets.all },
    { step: 'Viewed services', users: traffic.funnelSets.services },
    { step: 'Viewed calendar', users: traffic.funnelSets.calendar },
    { step: 'Sent an enquiry', users: enquiries ? Math.min(enquirers.size, traffic.funnelSets.all) : null },
  ] : null

  return NextResponse.json({
    range: { from: range.from, to: range.to, days: range.days },
    previousRange: { from: prev.from, to: prev.to },
    readAt,
    errors,
    traffic,
    previous,
    enquiries: enquiries ? {
      total: enquiries.length,
      previous: enquiriesPrev,
      byType: enquiryByType,
      byDate: enquiriesByDate,
      recent: enquiries
        .filter(e => inRange(e.createdAt, range))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 20)
        .map(e => ({ type: ENQUIRY_LABEL[e.type || e.partitionKey] || e.type, name: e.name || e.fullName || '', email: e.email || '', createdAt: e.createdAt, course: e.course || e.program || '' })),
    } : null,
    funnel,
    behavior: events ? {
      topCtas: top(ctaClicks),
      scrollDepth: Object.entries(scrollReach).map(([depth, s]) => ({ depth: Number(depth), readers: s.size })),
      abandonedFields: top(abandonedFields),
    } : null,
  }, { headers: { 'Cache-Control': 'no-store' } })
}
