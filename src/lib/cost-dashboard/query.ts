// Builds the bodies sent to the Azure Cost Management Query and Forecast APIs (api-version 2023-03-01).
// Pure: the same input always gives the same body, so it is easy to test and to use as a cache key.

import type { DateRange } from './range'

export const API_VERSION = '2023-03-01'
export const BUDGET_API_VERSION = '2023-05-01'
export const ARM = 'https://management.azure.com'

export type Granularity = 'daily' | 'monthly'
export type Dimension = 'ServiceName' | 'ResourceGroupName' | 'ResourceId'

export interface CostFilter { service?: string; resourceGroup?: string }

export interface QueryOptions {
  range: DateRange
  /** Leave out for one total per group over the whole period. */
  granularity?: Granularity
  /** At most two (a limit of the API). */
  groupBy?: Dimension[]
  filter?: CostFilter
}

type DimFilter = { dimensions: { name: Dimension; operator: 'In'; values: string[] } }
export type QueryFilter = DimFilter | { and: DimFilter[] }

/** Names of services and resource groups as Azure writes them: letters, digits, spaces and a few marks. */
const NAME_RE = /^[\w .()\-/&+,']{1,120}$/u
export function isSafeName(s: string): boolean { return NAME_RE.test(s) }

export function buildFilter(f: CostFilter | undefined): QueryFilter | undefined {
  const parts: DimFilter[] = []
  if (f?.service) parts.push({ dimensions: { name: 'ServiceName', operator: 'In', values: [f.service] } })
  if (f?.resourceGroup) parts.push({ dimensions: { name: 'ResourceGroupName', operator: 'In', values: [f.resourceGroup] } })
  if (parts.length === 0) return undefined
  return parts.length === 1 ? parts[0] : { and: parts }
}

/** Whole days in UTC, as Cost Management counts them: from 00:00:00 to 23:59:59. */
export function timePeriod(range: DateRange) {
  return { from: `${range.from}T00:00:00Z`, to: `${range.to}T23:59:59Z` }
}

export function buildQueryBody(o: QueryOptions) {
  const groupBy = o.groupBy || []
  if (groupBy.length > 2) throw new Error('Cost Management groups by at most two dimensions.')
  const filter = buildFilter(o.filter)
  return {
    type: 'ActualCost',
    timeframe: 'Custom',
    timePeriod: timePeriod(o.range),
    dataset: {
      ...(o.granularity ? { granularity: o.granularity === 'daily' ? 'Daily' : 'Monthly' } : {}),
      aggregation: { totalCost: { name: 'Cost', function: 'Sum' } },
      ...(groupBy.length ? { grouping: groupBy.map(name => ({ type: 'Dimension', name })) } : {}),
      ...(filter ? { filter } : {}),
    },
  }
}

/** Forecast for a whole period, with the actual cost of the days already past included (marked "Actual"). */
export function buildForecastBody(range: DateRange) {
  return {
    type: 'ActualCost',
    timeframe: 'Custom',
    timePeriod: timePeriod(range),
    dataset: { granularity: 'Daily', aggregation: { totalCost: { name: 'Cost', function: 'Sum' } } },
    includeActualCost: true,
    includeFreshPartialCost: false,
  }
}

const SUB_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function isSubscriptionId(s: string): boolean { return SUB_RE.test(s) }

export function queryUrl(subscriptionId: string): string {
  if (!isSubscriptionId(subscriptionId)) throw new Error('Not a subscription id.')
  return `${ARM}/subscriptions/${subscriptionId}/providers/Microsoft.CostManagement/query?api-version=${API_VERSION}`
}
export function forecastUrl(subscriptionId: string): string {
  if (!isSubscriptionId(subscriptionId)) throw new Error('Not a subscription id.')
  return `${ARM}/subscriptions/${subscriptionId}/providers/Microsoft.CostManagement/forecast?api-version=${API_VERSION}`
}
export function budgetUrl(subscriptionId: string, budgetName: string): string {
  if (!isSubscriptionId(subscriptionId)) throw new Error('Not a subscription id.')
  if (!/^[\w.-]{1,63}$/.test(budgetName)) throw new Error('Not a budget name.')
  return `${ARM}/subscriptions/${subscriptionId}/providers/Microsoft.Consumption/budgets/${encodeURIComponent(budgetName)}?api-version=${BUDGET_API_VERSION}`
}

/** A stable text for a body, used as its cache key. */
export function keyOf(...parts: unknown[]): string {
  return parts.map(p => (typeof p === 'string' ? p : JSON.stringify(p))).join('|')
}
