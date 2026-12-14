import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCostDashboard, resetCostCache } from '../index'

const SUB = '2f55ca6d-7f38-4220-919c-591a66eb1a2b'
const NOW = new Date('2026-12-14T06:00:00Z')
const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** A made-up Azure: answers each kind of question by what is in the body. */
function fakeAzure(opts: { forecastFails?: boolean; noBudget?: boolean } = {}) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const body = init?.body ? JSON.parse(String(init.body)) : null
    if (url.includes('/budgets/')) {
      return opts.noBudget ? res({ error: { message: 'not found' } }, 404) : res({
        name: 'budget-check-monthly',
        properties: { amount: 12000, timeGrain: 'BillingMonth', currentSpend: { amount: 9800, unit: 'INR' }, timePeriod: { startDate: '2025-10-13T00:00:00Z' },
          notifications: { a: { enabled: true, threshold: 80 }, b: { enabled: true, threshold: 90 } } },
      })
    }
    if (url.includes('/forecast')) {
      if (opts.forecastFails) return res({ error: { message: 'no' } }, 500)
      return res({ properties: { columns: [{ name: 'Cost' }, { name: 'UsageDate' }, { name: 'CostStatus' }, { name: 'Currency' }], rows: [[1400, 20261201, 'Actual', 'INR'], [1700, 20261220, 'Forecast', 'INR']] } })
    }
    const groups: string[] = (body.dataset.grouping || []).map((g: { name: string }) => g.name)
    if (groups.includes('ResourceId')) {
      return res({ properties: { columns: [{ name: 'Cost' }, { name: 'ResourceId' }, { name: 'ResourceGroupName' }, { name: 'Currency' }], rows: [[900, '/subscriptions/x/resourceGroups/rg-web/providers/Microsoft.Web/sites/gennoor-tech', 'rg-web', 'INR']] } })
    }
    if (groups.includes('ServiceName')) {
      const rows = [[1000, 20261201, 'Azure App Service', 'rg-web', 'INR'], [400, 20261202, 'Storage', 'rg-lms', 'INR']]
      const f = body.dataset.filter
      return res({ properties: { columns: [{ name: 'Cost' }, { name: 'UsageDate' }, { name: 'ServiceName' }, { name: 'ResourceGroupName' }, { name: 'Currency' }], rows: f ? rows.filter(r => r[2] === f.dimensions.values[0]) : rows } })
    }
    // month totals: last month and this month, daily, no grouping
    return res({ properties: { columns: [{ name: 'Cost' }, { name: 'UsageDate' }, { name: 'Currency' }], rows: [[2000, 20261115, 'INR'], [1400, 20261205, 'INR']] } })
  })
}

describe('getCostDashboard', () => {
  beforeEach(() => { resetCostCache(); delete process.env.AZURE_COST_SUBSCRIPTIONS })

  it('makes the whole page from a few questions', async () => {
    const fetch = fakeAzure()
    const d = await getCostDashboard({ preset: 'this-month', granularity: 'daily', filter: {}, now: NOW, deps: { fetch, token: async () => 't' } })
    expect(d.subscription).toEqual({ id: SUB, name: 'Visual Studio Subscription' })
    expect(d.currency).toBe('INR')
    expect(d.range).toEqual({ preset: 'this-month', from: '2026-12-01', to: '2026-12-14', days: 14 })
    expect(d.total).toBe(1400)
    expect(d.series).toHaveLength(14)
    expect(d.kpis).toMatchObject({ monthToDate: 1400, lastMonth: 2000, lastMonthLabel: 'November 2026', forecast: 3100, forecastSource: 'azure' })
    expect(d.kpis.budget).toMatchObject({ amount: 12000, currentSpend: 9800, thresholds: [80, 90], periodFrom: '2026-12-13' })
    expect(d.topResources[0]).toMatchObject({ name: 'gennoor-tech', cost: 900 })
    expect(d.options).toEqual({ services: ['Azure App Service', 'Storage'], resourceGroups: ['rg-lms', 'rg-web'] })
    expect(d.problems).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(5)
  })

  it('asks Azure nothing more while the answers are fresh', async () => {
    const fetch = fakeAzure()
    const args = { preset: 'this-month' as const, granularity: 'daily' as const, filter: {}, now: NOW, deps: { fetch, token: async () => 't' } }
    await getCostDashboard(args)
    await getCostDashboard(args)
    expect(fetch).toHaveBeenCalledTimes(5)
    await getCostDashboard({ ...args, force: true })
    expect(fetch).toHaveBeenCalledTimes(10)
  })

  it('narrows the charts with a filter but keeps the tiles whole', async () => {
    const fetch = fakeAzure()
    const d = await getCostDashboard({ preset: 'this-month', granularity: 'daily', filter: { service: 'Storage' }, now: NOW, deps: { fetch, token: async () => 't' } })
    expect(d.total).toBe(400)
    expect(d.byService).toEqual([{ name: 'Storage', cost: 400 }])
    expect(d.serviceOrder).toEqual(['Azure App Service', 'Storage'])
    expect(d.kpis.monthToDate).toBe(1400)
    expect(d.filter).toEqual({ service: 'Storage', resourceGroup: '' })
  })

  it('estimates the forecast when Azure has none, and explains a missing budget', async () => {
    const fetch = fakeAzure({ forecastFails: true, noBudget: true })
    const d = await getCostDashboard({ preset: 'this-month', granularity: 'daily', filter: {}, now: NOW, deps: { fetch, token: async () => 't' } })
    expect(d.kpis.forecastSource).toBe('estimate')
    expect(d.kpis.forecast).toBeCloseTo((1400 / 14) * 31)
    expect(d.kpis.budget).toBeNull()
    expect(d.kpis.budgetNote).toMatch(/no budget called "budget-check-monthly"/)
    expect(d.problems).toEqual([])
  })

  it('refuses a subscription that is not configured', async () => {
    await expect(getCostDashboard({ subscriptionId: '11111111-2222-3333-4444-555555555555', preset: 'this-month', granularity: 'daily', filter: {}, now: NOW, deps: { fetch: fakeAzure(), token: async () => 't' } }))
      .rejects.toThrow(/not on the list/)
  })
})
