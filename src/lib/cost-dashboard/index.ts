// The Azure costs page's figures: a few Cost Management questions, each kept for an hour, made into one answer.
// Server only. Sign-in to Azure is the same as the Cost centre's (`credential()` in src/lib/azure-costs.ts):
// the App Service's managed identity in production, `az login` on a laptop.

import { credential } from '@/lib/azure-costs'
import { TtlCache, type Cached } from './cache'
import { budgetName, cacheMs, subscriptions } from './config'
import { armQueryAll, armRequest, CostApiError, type FetchDeps } from './http'
import { currencyOf, parseBreakdown, parseBudget, parseForecast, parseTopResources, toRecords, totalsByMonth, type Budget, type QueryProperties } from './parse'
import { budgetUrl, buildForecastBody, buildQueryBody, forecastUrl, keyOf, queryUrl, type CostFilter, type Granularity } from './query'
import { daysBetween, monthEnd, monthStart, previousMonth, resolveRange, todayIST, type DateRange, type RangePreset } from './range'
import type { CostDashboard } from './types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

let cache: TtlCache<unknown> | undefined
function store() { return (cache ||= new TtlCache<unknown>(cacheMs())) }
/** For tests. */
export function resetCostCache() { cache = undefined }

export interface DashboardRequest {
  subscriptionId?: string
  preset: RangePreset
  from?: string
  to?: string
  granularity: Granularity
  filter: CostFilter
  /** Ask Azure again even if a fresh answer is held. */
  force?: boolean
  now?: Date
  deps?: FetchDeps & { token?: () => Promise<string> }
}

async function azureToken(): Promise<string> {
  const t = await credential().getToken('https://management.azure.com/.default')
  if (!t?.token) throw new CostApiError('The website could not sign in to Azure to read costs.', 401)
  return t.token
}

export async function getCostDashboard(req: DashboardRequest): Promise<CostDashboard> {
  const subs = subscriptions()
  const sub = req.subscriptionId ? subs.find(s => s.id === req.subscriptionId!.toLowerCase()) : subs[0]
  if (!sub) throw new CostApiError('That subscription is not on the list this page may read.', 400)
  const today = todayIST(req.now)
  const range = resolveRange(req.preset, today, { from: req.from, to: req.to })
  const c = store()
  const getToken = req.deps?.token || azureToken
  let token: string | undefined
  const tok = async () => (token ||= await getToken())
  let stale = false
  let oldest = Date.now()
  const note = <T,>(r: Cached<T>) => { if (r.stale) stale = true; oldest = Math.min(oldest, r.at); return r.value }

  // Questions are asked one after another, not all at once: Cost Management allows only a few a minute.
  const query = async (body: ReturnType<typeof buildQueryBody>) => note(await c.getOrLoad(keyOf(sub.id, 'q', body), async () => armQueryAll(queryUrl(sub.id), await tok(), body, req.deps), req.force)) as QueryProperties

  const fillDays = req.granularity === 'daily' ? range : undefined
  const all = toRecords(await query(buildQueryBody({ range, granularity: req.granularity, groupBy: ['ServiceName', 'ResourceGroupName'] })))
  const allBreakdown = parseBreakdown(all, { fillDays })
  const hasFilter = !!(req.filter.service || req.filter.resourceGroup)
  const breakdown = hasFilter
    ? parseBreakdown(toRecords(await query(buildQueryBody({ range, granularity: req.granularity, groupBy: ['ServiceName', 'ResourceGroupName'], filter: req.filter }))), { fillDays, serviceOrder: allBreakdown.byService.map(s => s.name) })
    : allBreakdown

  const problems: string[] = []
  const soft = async <T,>(what: string, f: () => Promise<T>): Promise<T | null> => {
    try { return await f() } catch (e) {
      problems.push(`${what}: ${e instanceof Error ? e.message : 'could not be read.'}`)
      return null
    }
  }

  const topResources = (await soft('Top resources', async () => parseTopResources(toRecords(await query(buildQueryBody({ range, groupBy: ['ResourceId', 'ResourceGroupName'], filter: req.filter }))), 10))) || []

  // The tiles: this calendar month so far and last month, for the whole subscription.
  const last = previousMonth(today)
  const thisMonth: DateRange = { from: monthStart(today), to: today }
  const months = await soft('Month totals', async () => {
    const recs = toRecords(await query(buildQueryBody({ range: { from: last.from, to: today }, granularity: 'daily' })))
    return { totals: totalsByMonth(recs), currency: currencyOf(recs) }
  })
  // When the chart shows this month without filters, the tile takes the chart's own total so the two always agree
  // (two questions asked a moment apart can differ by the cost Azure added in between).
  const sameAsChart = !hasFilter && range.from === thisMonth.from && range.to === thisMonth.to
  const monthToDate = sameAsChart ? allBreakdown.total : months ? months.totals[today.slice(0, 7)] || 0 : null
  const lastMonth = months ? months.totals[last.from.slice(0, 7)] || 0 : null

  let forecast: number | null = null
  let forecastSource: 'azure' | 'estimate' | null = null
  let fcError = ''
  const fc = await (async () => {
    try {
      const body = buildForecastBody({ from: thisMonth.from, to: monthEnd(today) })
      const p = note(await c.getOrLoad(keyOf(sub.id, 'f', body), async () => armQueryAll(forecastUrl(sub.id), await tok(), body, req.deps), req.force)) as QueryProperties
      return parseForecast(toRecords(p))
    } catch (e) { fcError = e instanceof Error ? e.message : 'could not be read.'; return null }
  })()
  if (fc && fc.forecast > 0) { forecast = fc.total; forecastSource = 'azure' }
  else if (monthToDate != null) {
    // No forecast from Azure (too few days of data, or it failed): this month's daily average times its days.
    const elapsed = daysBetween(thisMonth.from, today)
    forecast = (monthToDate / Math.max(1, elapsed)) * daysBetween(thisMonth.from, monthEnd(today))
    forecastSource = 'estimate'
  } else if (fcError) problems.push(`Forecast: ${fcError}`)

  let budget: Budget | null = null
  let budgetNote = ''
  const name = budgetName()
  try {
    const j = note(await c.getOrLoad(keyOf(sub.id, 'b', name), async () => armRequest(budgetUrl(sub.id, name), await tok(), { method: 'GET' }, req.deps), req.force))
    budget = parseBudget(j, today)
    if (!budget) budgetNote = `The budget "${name}" has no amount set.`
  } catch (e) {
    budgetNote = e instanceof CostApiError && e.status === 404
      ? `There is no budget called "${name}" on this subscription.`
      : `The budget could not be read. ${e instanceof Error ? e.message : ''}`.trim()
  }

  const lm = new Date(`${last.from}T00:00:00Z`)
  return {
    subscription: sub,
    subscriptions: subs,
    currency: breakdown.currency || allBreakdown.currency || months?.currency || budget?.currency || '',
    range: { preset: req.preset, ...range, days: daysBetween(range.from, range.to) },
    granularity: req.granularity,
    filter: { service: req.filter.service || '', resourceGroup: req.filter.resourceGroup || '' },
    kpis: { monthToDate, monthFrom: thisMonth.from, lastMonth, lastMonthLabel: `${MONTHS[lm.getUTCMonth()]} ${lm.getUTCFullYear()}`, forecast, forecastSource, budget, budgetNote },
    total: breakdown.total,
    series: breakdown.series,
    stackKeys: breakdown.stackKeys,
    byService: breakdown.byService.filter(s => s.cost !== 0),
    byResourceGroup: breakdown.byResourceGroup.filter(s => s.cost !== 0),
    topResources,
    options: {
      services: allBreakdown.byService.map(s => s.name).sort((a, b) => a.localeCompare(b)),
      resourceGroups: allBreakdown.byResourceGroup.map(s => s.name).sort((a, b) => a.localeCompare(b)),
    },
    serviceOrder: allBreakdown.byService.filter(s => s.cost !== 0).map(s => s.name),
    problems,
    fetchedAt: new Date(oldest).toISOString(),
    stale,
    cacheMinutes: Math.round(cacheMs() / 60000),
  }
}
