// Turns the answers of Cost Management and of the Consumption budget API into the figures the page draws.
// Pure functions: the answer goes in, plain numbers come out.

import { addDays } from './range'

export interface QueryProperties {
  columns?: { name: string; type?: string }[]
  rows?: unknown[][]
  nextLink?: string | null
}

export type CostRecord = Record<string, string | number | null>

/** The rows of an answer as objects named by its columns. */
export function toRecords(p: QueryProperties | undefined): CostRecord[] {
  const cols = (p?.columns || []).map(c => c.name)
  return (p?.rows || []).map(r => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? null) as string | number | null])))
}

/** The day a row is for: `UsageDate` 20261201 (daily) or `BillingMonth` "2026-11-01T00:00:00" (monthly). */
export function dateOf(r: CostRecord): string | null {
  const u = r.UsageDate
  if (u != null && u !== '') {
    const s = String(u)
    if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  }
  const m = r.BillingMonth ?? r.UsageMonth
  if (m != null && /^\d{4}-\d{2}-\d{2}/.test(String(m))) return String(m).slice(0, 10)
  return null
}

const costOf = (r: CostRecord) => { const n = Number(r.Cost ?? r.PreTaxCost ?? 0); return Number.isFinite(n) ? n : 0 }
const nameOf = (v: unknown, fallback: string) => { const s = v == null ? '' : String(v).trim(); return s || fallback }

export interface NamedCost { name: string; cost: number }
export interface SeriesPoint { date: string; total: number; parts: Record<string, number> }

export interface Breakdown {
  currency: string
  total: number
  /** One point per day or month, with the cost of each shown service; the rest is under OTHER. */
  series: SeriesPoint[]
  /** The services drawn in the stacked chart, largest first, then OTHER if anything was folded in. */
  stackKeys: string[]
  byService: NamedCost[]
  byResourceGroup: NamedCost[]
}

export const OTHER = 'Other services'
export const NO_GROUP = '(no resource group)'
export const UNKNOWN_SERVICE = '(unnamed service)'

const sortDesc = (m: Map<string, number>): NamedCost[] =>
  [...m.entries()].map(([name, cost]) => ({ name, cost })).sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name))

/**
 * Rows grouped by ServiceName and ResourceGroupName, one per day or month, made into the stacked series and the
 * two splits. `stackLimit` services keep their own colour; smaller ones are added up as OTHER. `serviceOrder`
 * (largest first, from the period without filters) keeps each service on the same colour when a filter is set.
 */
export function parseBreakdown(records: CostRecord[], opts: { stackLimit?: number; serviceOrder?: string[]; fillDays?: { from: string; to: string } } = {}): Breakdown {
  const limit = opts.stackLimit ?? 7
  const byService = new Map<string, number>()
  const byGroup = new Map<string, number>()
  const byDate = new Map<string, Map<string, number>>()
  let total = 0
  let currency = ''
  for (const r of records) {
    const date = dateOf(r)
    const cost = costOf(r)
    const service = nameOf(r.ServiceName, UNKNOWN_SERVICE)
    const group = nameOf(r.ResourceGroupName, NO_GROUP)
    if (!currency && r.Currency) currency = String(r.Currency)
    total += cost
    byService.set(service, (byService.get(service) || 0) + cost)
    byGroup.set(group, (byGroup.get(group) || 0) + cost)
    if (date) {
      const d = byDate.get(date) || new Map<string, number>()
      d.set(service, (d.get(service) || 0) + cost)
      byDate.set(date, d)
    }
  }
  const services = sortDesc(byService)
  const order = opts.serviceOrder?.length ? opts.serviceOrder : services.map(s => s.name)
  const present = new Set(services.filter(s => s.cost !== 0).map(s => s.name))
  const shown = order.filter(n => present.has(n)).slice(0, limit)
  for (const s of services) if (shown.length < limit && !shown.includes(s.name) && s.cost !== 0) shown.push(s.name)
  const shownSet = new Set(shown)
  const folded = services.some(s => !shownSet.has(s.name) && s.cost !== 0)

  if (opts.fillDays) {
    for (let d = opts.fillDays.from; d <= opts.fillDays.to; d = addDays(d, 1)) if (!byDate.has(d)) byDate.set(d, new Map())
  }
  const series: SeriesPoint[] = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, m]) => {
    const parts: Record<string, number> = {}
    let t = 0
    for (const [svc, c] of m) {
      const k = shownSet.has(svc) ? svc : OTHER
      parts[k] = (parts[k] || 0) + c
      t += c
    }
    return { date, total: t, parts }
  })
  return { currency, total, series, stackKeys: folded ? [...shown, OTHER] : shown, byService: services, byResourceGroup: sortDesc(byGroup) }
}

export interface ResourceCost { id: string; name: string; type: string; resourceGroup: string; cost: number }

/** "/subscriptions/x/resourcegroups/rg/providers/microsoft.web/sites/app" -> name "app", type "microsoft.web/sites". */
export function describeResourceId(id: string): { name: string; type: string } {
  const parts = id.split('/').filter(Boolean)
  const p = parts.findIndex(x => x.toLowerCase() === 'providers')
  if (p < 0 || p + 1 >= parts.length) return { name: parts[parts.length - 1] || id || '(not a resource)', type: '' }
  const ns = parts[p + 1]
  const rest = parts.slice(p + 2)
  const types: string[] = []
  for (let i = 0; i < rest.length; i += 2) types.push(rest[i])
  return { name: rest[rest.length - 1] || id, type: [ns, ...types].join('/') }
}

/** Rows grouped by ResourceId (and ResourceGroupName), largest first, the first `limit`. */
export function parseTopResources(records: CostRecord[], limit = 10): ResourceCost[] {
  const m = new Map<string, ResourceCost>()
  for (const r of records) {
    const id = nameOf(r.ResourceId, '')
    const key = id.toLowerCase() || '(no resource)'
    const cur = m.get(key) || { id, ...(id ? describeResourceId(id) : { name: '(charges not tied to a resource)', type: '' }), resourceGroup: nameOf(r.ResourceGroupName, NO_GROUP), cost: 0 }
    cur.cost += costOf(r)
    m.set(key, cur)
  }
  return [...m.values()].filter(r => r.cost !== 0).sort((a, b) => b.cost - a.cost).slice(0, limit)
}

/** Sum of a plain (ungrouped) answer, by month "YYYY-MM". */
export function totalsByMonth(records: CostRecord[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const r of records) {
    const d = dateOf(r)
    if (!d) continue
    const k = d.slice(0, 7)
    out[k] = (out[k] || 0) + costOf(r)
  }
  return out
}

export function currencyOf(records: CostRecord[]): string {
  for (const r of records) if (r.Currency) return String(r.Currency)
  return ''
}

export interface Forecast { actual: number; forecast: number; total: number }

/** A forecast answer with actual cost included: rows marked "Actual" and "Forecast" (column CostStatus). */
export function parseForecast(records: CostRecord[]): Forecast {
  let actual = 0, forecast = 0
  for (const r of records) {
    const c = costOf(r)
    if (String(r.CostStatus || '').toLowerCase() === 'forecast') forecast += c
    else actual += c
  }
  return { actual, forecast, total: actual + forecast }
}

export interface Budget {
  name: string
  amount: number
  currentSpend: number
  currency: string
  timeGrain: string
  /** Alert thresholds in percent, lowest first (for example 80 and 90). */
  thresholds: number[]
  /** The budget period running now, when it can be worked out (a billing month runs from the budget's start day). */
  periodFrom?: string
  periodTo?: string
}

/** The answer of GET Microsoft.Consumption/budgets/{name}. `today` places the current billing month. */
export function parseBudget(json: any, today: string): Budget | null {
  const p = json?.properties
  if (!p || p.amount == null) return null
  const thresholds = Object.values(p.notifications || {})
    .filter((n: any) => n && n.enabled !== false)
    .map((n: any) => Number(n.threshold))
    .filter(n => Number.isFinite(n))
  const uniq = [...new Set(thresholds)].sort((a, b) => a - b)
  const start = String(p.timePeriod?.startDate || '').slice(0, 10)
  let periodFrom: string | undefined, periodTo: string | undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(start) && /month/i.test(String(p.timeGrain || ''))) {
    const day = Number(start.slice(8, 10))
    const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1, d = Number(today.slice(8, 10))
    const from = d >= day ? new Date(Date.UTC(y, m, day)) : new Date(Date.UTC(y, m - 1, day))
    const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, day))
    periodFrom = from.toISOString().slice(0, 10)
    periodTo = addDays(next.toISOString().slice(0, 10), -1)
  }
  return {
    name: String(json.name || ''),
    amount: Number(p.amount) || 0,
    currentSpend: Number(p.currentSpend?.amount) || 0,
    currency: String(p.currentSpend?.unit || ''),
    timeGrain: String(p.timeGrain || ''),
    thresholds: uniq,
    periodFrom,
    periodTo,
  }
}
