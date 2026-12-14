/** The answer of POST /api/admin/analytics (see src/app/api/admin/analytics/route.ts). */
export interface TrafficData {
  range: { from: string; to: string; days: number }
  previousRange: { from: string; to: string }
  readAt: string
  errors: string[]
  traffic: null | {
    totals: { views: number; visitors: number; sessions: number }
    viewsByDate: Record<string, number>
    visitorsByDate: Record<string, number>
    sessionsByDate: Record<string, number>
    topPages: [string, number][]
    topCountries: [string, number][]
    viewsWithCountry: number
    topReferrers: [string, number][]
    referrerCount: number
    hourlyTraffic: Array<{ hour: number; views: number }>
    avgPagesPerSession: number
    avgSessionDuration: number
    bounceRate: number
    topLandingPages: [string, number][]
    topExitPages: [string, number][]
    pagePerformance: Array<{ page: string; views: number; avgTime: number }>
    newVisitors: number
    returningVisitors: number
    channels: [string, number][]
  }
  previous: null | { views: number; visitors: number; sessions: number }
  enquiries: null | {
    total: number
    previous: number | null
    byType: Record<string, number>
    byDate: Record<string, number>
    recent: Array<{ type: string; name: string; email: string; createdAt: string; course: string }>
  }
  funnel: null | Array<{ step: string; users: number | null }>
  behavior: null | { topCtas: [string, number][]; scrollDepth: Array<{ depth: number; readers: number }>; abandonedFields: [string, number][] }
}

/** The values of a by-day record, in day order, for a sparkline. */
export const series = (o: Record<string, number> | null | undefined): number[] =>
  Object.entries(o || {}).sort((a, b) => a[0].localeCompare(b[0])).map(([, v]) => v)

/** "IN" -> "India", in English; an unknown code stays as it is. */
export function countryName(code: string): string {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code } catch { return code }
}
