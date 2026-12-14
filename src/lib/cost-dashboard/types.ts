// What /api/admin/azure-costs answers. Shared by the server and the page; no server code here.

import type { Budget, NamedCost, ResourceCost, SeriesPoint } from './parse'
import type { Granularity } from './query'
import type { RangePreset } from './range'

export type { Budget, NamedCost, ResourceCost, SeriesPoint, Granularity, RangePreset }

export interface CostDashboard {
  subscription: { id: string; name: string }
  subscriptions: { id: string; name: string }[]
  currency: string
  range: { preset: RangePreset; from: string; to: string; days: number }
  granularity: Granularity
  filter: { service: string; resourceGroup: string }
  /** Whole subscription, not narrowed by the service or resource group filter. */
  kpis: {
    monthToDate: number | null
    monthFrom: string
    lastMonth: number | null
    lastMonthLabel: string
    forecast: number | null
    /** "azure" when Cost Management's forecast answered; "estimate" when it is this month's daily average times the days. */
    forecastSource: 'azure' | 'estimate' | null
    budget: Budget | null
    /** Why the budget is not shown, in plain words, when it is not. */
    budgetNote: string
  }
  total: number
  series: SeriesPoint[]
  stackKeys: string[]
  byService: NamedCost[]
  byResourceGroup: NamedCost[]
  topResources: ResourceCost[]
  /** Every service and resource group in the period (for the filter lists). */
  options: { services: string[]; resourceGroups: string[] }
  /** Services of the period without filters, largest first: a service keeps its colour when a filter is set. */
  serviceOrder: string[]
  /** Parts that could not be read; the rest of the page still shows. */
  problems: string[]
  fetchedAt: string
  /** True when Azure could not be asked again and an older answer is shown. */
  stale: boolean
  cacheMinutes: number
}
