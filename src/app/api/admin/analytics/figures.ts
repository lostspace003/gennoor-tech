/**
 * The traffic figures of the admin centre, worked out from page-view rows (audit 2026-12-14, fix 1 and 4).
 * Pure functions, no storage: the route reads the rows, this file counts them, and scripts/admin-figures-check.ts
 * checks the counting on made-up rows.
 *
 * Every day is an India day (src/lib/ist-range.ts): the daily bars, the hourly chart (IST hours), sessions and
 * "new visitor" all use it. Internal traffic (staff signed in, /admin, localhost) is never counted.
 */
import { dayOf, daysBetween, inRange, istHour } from '@/lib/ist-range'

export interface ViewRow {
  page?: string
  url?: string
  referrer?: string
  country?: string
  timestamp?: string
  ip?: string
  visitorId?: string
  isInternal?: boolean
  firstSource?: string
}

export interface TrafficTotals {
  views: number
  visitors: number
  sessions: number
}

const SESSION_GAP_MS = 30 * 60 * 1000

/** Rows written before visitor ids existed are keyed by IP, so history still counts. */
export const visitorOf = (v: ViewRow) => v.visitorId || `ip:${v.ip || 'unknown'}`

const top = (o: Record<string, number>, n: number): [string, number][] => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n)

/** Views, different visitors and sessions (a 30-minute gap starts a new one) of the public rows inside a range. */
export function trafficTotals(rows: readonly ViewRow[], range: { from: string; to: string }): TrafficTotals {
  const views = rows.filter(v => !v.isInternal && inRange(v.timestamp, range))
  const byVisitor = new Map<string, number[]>()
  for (const v of views) {
    const k = visitorOf(v)
    const t = Date.parse(String(v.timestamp || ''))
    if (!byVisitor.has(k)) byVisitor.set(k, [])
    byVisitor.get(k)!.push(Number.isFinite(t) ? t : 0)
  }
  let sessions = 0
  for (const ts of byVisitor.values()) {
    ts.sort((a, b) => a - b)
    sessions++
    for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > SESSION_GAP_MS) sessions++
  }
  return { views: views.length, visitors: byVisitor.size, sessions }
}

/** Every figure of the Overview and Traffic pages for one range. `firstSeen` maps a visitor id to their first visit. */
export function trafficFigures(rows: readonly ViewRow[], range: { from: string; to: string }, firstSeen: Map<string, string> = new Map()) {
  const pageViews = rows.filter(v => !v.isInternal && inRange(v.timestamp, range))
  const days = daysBetween(range.from, range.to)

  const viewsByDate: Record<string, number> = Object.fromEntries(days.map(d => [d, 0]))
  const visitorsByDay: Record<string, Set<string>> = Object.fromEntries(days.map(d => [d, new Set<string>()]))
  const viewsByPage: Record<string, number> = {}
  const viewsByCountry: Record<string, number> = {}
  const referrers: Record<string, number> = {}
  const hourly: number[] = new Array(24).fill(0)
  let withCountry = 0

  for (const v of pageViews) {
    const day = dayOf(v.timestamp)
    viewsByDate[day] = (viewsByDate[day] || 0) + 1
    ;(visitorsByDay[day] ||= new Set()).add(visitorOf(v))
    const page = v.page || v.url || 'unknown'
    viewsByPage[page] = (viewsByPage[page] || 0) + 1
    if (v.country && /^[A-Z]{2}$/.test(v.country)) { viewsByCountry[v.country] = (viewsByCountry[v.country] || 0) + 1; withCountry++ }
    if (v.referrer) {
      let host = v.referrer
      try { host = new URL(v.referrer).hostname || v.referrer } catch { /* keep as written */ }
      referrers[host] = (referrers[host] || 0) + 1
    }
    const h = istHour(v.timestamp)
    if (h >= 0) hourly[h]++
  }

  // Sessions, per visitor across the whole range
  const byVisitor: Record<string, Array<{ page: string; ts: number }>> = {}
  for (const v of pageViews) {
    const k = visitorOf(v)
    const t = Date.parse(String(v.timestamp || ''))
    ;(byVisitor[k] ||= []).push({ page: v.page || v.url || 'unknown', ts: Number.isFinite(t) ? t : 0 })
  }
  type Session = Array<{ page: string; ts: number }>
  const sessions: Session[] = []
  const sessionsByDate: Record<string, number> = Object.fromEntries(days.map(d => [d, 0]))
  const servicesVisitors = new Set<string>()
  const calendarVisitors = new Set<string>()
  let newVisitors = 0
  let returningVisitors = 0
  for (const [key, views] of Object.entries(byVisitor)) {
    for (const v of views) {
      if (v.page.startsWith('/services') || v.page.startsWith('/training')) servicesVisitors.add(key)
      if (v.page === '/resources/calendar') calendarVisitors.add(key)
    }
    const first = firstSeen.get(key)
    if (first) { if (dayOf(first) >= range.from) newVisitors++; else returningVisitors++ }
    views.sort((a, b) => a.ts - b.ts)
    let start = 0
    const close = (end: number) => {
      const s = views.slice(start, end)
      sessions.push(s)
      const d = dayOf(s[0].ts)
      sessionsByDate[d] = (sessionsByDate[d] || 0) + 1
    }
    for (let i = 1; i < views.length; i++) if (views[i].ts - views[i - 1].ts > SESSION_GAP_MS) { close(i); start = i }
    close(views.length)
  }

  let totalDuration = 0, withDuration = 0, bounces = 0
  const landing: Record<string, number> = {}
  const exits: Record<string, number> = {}
  const pageTime: Record<string, { total: number; count: number }> = {}
  for (const s of sessions) {
    if (s.length === 1) bounces++
    landing[s[0].page] = (landing[s[0].page] || 0) + 1
    exits[s[s.length - 1].page] = (exits[s[s.length - 1].page] || 0) + 1
    if (s.length > 1) { const d = (s[s.length - 1].ts - s[0].ts) / 1000; if (d > 0) { totalDuration += d; withDuration++ } }
    for (let i = 0; i < s.length - 1; i++) {
      const t = (s[i + 1].ts - s[i].ts) / 1000
      if (t > 0 && t < 1800) { const p = (pageTime[s[i].page] ||= { total: 0, count: 0 }); p.total += t; p.count++ }
    }
  }

  const channels: Record<string, number> = {}
  const seen = new Set<string>()
  for (const v of pageViews) {
    const k = visitorOf(v)
    if (seen.has(k)) continue
    seen.add(k)
    const ch = v.firstSource || 'direct / organic'
    channels[ch] = (channels[ch] || 0) + 1
  }

  return {
    totals: { views: pageViews.length, visitors: Object.keys(byVisitor).length, sessions: sessions.length },
    viewsByDate,
    visitorsByDate: Object.fromEntries(Object.entries(visitorsByDay).map(([d, s]) => [d, s.size])),
    sessionsByDate,
    topPages: top(viewsByPage, 20),
    topCountries: top(viewsByCountry, 15),
    viewsWithCountry: withCountry,
    topReferrers: top(referrers, 10),
    referrerCount: Object.keys(referrers).length,
    hourlyTraffic: hourly.map((views, hour) => ({ hour, views })),
    avgPagesPerSession: sessions.length ? Math.round((pageViews.length / sessions.length) * 10) / 10 : 0,
    avgSessionDuration: withDuration ? Math.round(totalDuration / withDuration) : 0,
    bounceRate: sessions.length ? Math.round((bounces / sessions.length) * 1000) / 10 : 0,
    topLandingPages: top(landing, 10),
    topExitPages: top(exits, 10),
    pagePerformance: top(viewsByPage, 20).map(([page, views]) => ({ page, views, avgTime: pageTime[page]?.count ? Math.round(pageTime[page].total / pageTime[page].count) : 0 })),
    newVisitors,
    returningVisitors,
    channels: top(channels, 10),
    funnelSets: { all: Object.keys(byVisitor).length, services: servicesVisitors.size, calendar: calendarVisitors.size },
  }
}
