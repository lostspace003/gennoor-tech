import { describe, expect, it } from 'vitest'
import { dateOf, describeResourceId, OTHER, parseBreakdown, parseBudget, parseForecast, parseTopResources, toRecords, totalsByMonth } from '../parse'

// Shaped like real answers of the Query API (columns + rows).
const daily = {
  columns: [{ name: 'Cost' }, { name: 'UsageDate' }, { name: 'ServiceName' }, { name: 'ResourceGroupName' }, { name: 'Currency' }],
  rows: [
    [100, 20261201, 'Azure App Service', 'rg-gennoor-tech', 'INR'],
    [40, 20261201, 'Storage', 'rg-gennoor-tech', 'INR'],
    [10, 20261201, 'Bandwidth', '', 'INR'],
    [120, 20261202, 'Azure App Service', 'rg-gennoor-tech', 'INR'],
    [5, 20261202, 'Storage', 'rg-lms', 'INR'],
  ],
}

describe('toRecords and dateOf', () => {
  it('names each value by its column', () => {
    expect(toRecords(daily)[0]).toEqual({ Cost: 100, UsageDate: 20261201, ServiceName: 'Azure App Service', ResourceGroupName: 'rg-gennoor-tech', Currency: 'INR' })
    expect(toRecords(undefined)).toEqual([])
  })
  it('reads daily and monthly dates', () => {
    expect(dateOf({ UsageDate: 20261201 })).toBe('2026-12-01')
    expect(dateOf({ BillingMonth: '2026-11-01T00:00:00' })).toBe('2026-11-01')
    expect(dateOf({ Cost: 1 })).toBeNull()
  })
})

describe('parseBreakdown', () => {
  it('adds up per day, per service and per resource group', () => {
    const b = parseBreakdown(toRecords(daily))
    expect(b.currency).toBe('INR')
    expect(b.total).toBe(275)
    expect(b.byService).toEqual([{ name: 'Azure App Service', cost: 220 }, { name: 'Storage', cost: 45 }, { name: 'Bandwidth', cost: 10 }])
    expect(b.byResourceGroup).toEqual([{ name: 'rg-gennoor-tech', cost: 260 }, { name: '(no resource group)', cost: 10 }, { name: 'rg-lms', cost: 5 }])
    expect(b.series).toEqual([
      { date: '2026-12-01', total: 150, parts: { 'Azure App Service': 100, Storage: 40, Bandwidth: 10 } },
      { date: '2026-12-02', total: 125, parts: { 'Azure App Service': 120, Storage: 5 } },
    ])
    expect(b.stackKeys).toEqual(['Azure App Service', 'Storage', 'Bandwidth'])
  })
  it('folds small services into Other beyond the limit', () => {
    const b = parseBreakdown(toRecords(daily), { stackLimit: 1 })
    expect(b.stackKeys).toEqual(['Azure App Service', OTHER])
    expect(b.series[0].parts).toEqual({ 'Azure App Service': 100, [OTHER]: 50 })
  })
  it('keeps the order of the unfiltered period', () => {
    const b = parseBreakdown(toRecords(daily), { serviceOrder: ['Storage', 'Azure App Service', 'Bandwidth'] })
    expect(b.stackKeys).toEqual(['Storage', 'Azure App Service', 'Bandwidth'])
  })
  it('fills days with no cost so the chart has no gaps', () => {
    const b = parseBreakdown(toRecords(daily), { fillDays: { from: '2026-11-30', to: '2026-12-03' } })
    expect(b.series.map(p => [p.date, p.total])).toEqual([['2026-11-30', 0], ['2026-12-01', 150], ['2026-12-02', 125], ['2026-12-03', 0]])
  })
  it('gives an empty answer for no rows', () => {
    const b = parseBreakdown([])
    expect(b).toMatchObject({ total: 0, series: [], stackKeys: [], byService: [], currency: '' })
  })
})

describe('parseTopResources', () => {
  it('names resources from their id and keeps the ten largest', () => {
    const rows = Array.from({ length: 12 }, (_, i) => [i + 1, `/subscriptions/x/resourceGroups/rg-a/providers/Microsoft.Web/sites/app${i}`, 'rg-a', 'INR'])
    rows.push([50, '', '', 'INR'])
    const top = parseTopResources(toRecords({ columns: [{ name: 'Cost' }, { name: 'ResourceId' }, { name: 'ResourceGroupName' }, { name: 'Currency' }], rows }))
    expect(top).toHaveLength(10)
    expect(top[0]).toMatchObject({ name: '(charges not tied to a resource)', cost: 50 })
    expect(top[1]).toMatchObject({ name: 'app11', type: 'Microsoft.Web/sites', resourceGroup: 'rg-a', cost: 12 })
  })
  it('reads nested resource types', () => {
    expect(describeResourceId('/subscriptions/x/resourcegroups/rg/providers/microsoft.storage/storageaccounts/st1/blobservices/default'))
      .toEqual({ name: 'default', type: 'microsoft.storage/storageaccounts/blobservices' })
  })
})

describe('months, forecast and budget', () => {
  it('adds daily rows up by month', () => {
    const recs = toRecords({ columns: [{ name: 'Cost' }, { name: 'UsageDate' }], rows: [[1, 20261130], [2, 20261201], [3, 20261214]] })
    expect(totalsByMonth(recs)).toEqual({ '2026-11': 1, '2026-12': 5 })
  })
  it('splits a forecast into actual and forecast', () => {
    const recs = toRecords({ columns: [{ name: 'Cost' }, { name: 'UsageDate' }, { name: 'CostStatus' }, { name: 'Currency' }], rows: [[100, 20261201, 'Actual', 'INR'], [50, 20261215, 'Forecast', 'INR'], [60, 20261216, 'Forecast', 'INR']] })
    expect(parseForecast(recs)).toEqual({ actual: 100, forecast: 110, total: 210 })
  })
  it('reads the budget, its alert lines and its billing month', () => {
    const json = {
      name: 'budget-check-monthly',
      properties: {
        amount: 12000, timeGrain: 'BillingMonth', currentSpend: { amount: 232.31, unit: 'INR' },
        timePeriod: { startDate: '2025-10-13T00:00:00Z', endDate: '2029-10-12T00:00:00Z' },
        notifications: {
          actual_GreaterThan_90_Percent: { enabled: true, operator: 'GreaterThan', threshold: 90 },
          actual_GreaterThan_80_Percent: { enabled: true, operator: 'GreaterThan', threshold: '80.0' },
          off: { enabled: false, threshold: 50 },
        },
      },
    }
    expect(parseBudget(json, '2026-12-14')).toEqual({
      name: 'budget-check-monthly', amount: 12000, currentSpend: 232.31, currency: 'INR', timeGrain: 'BillingMonth',
      thresholds: [80, 90], periodFrom: '2026-12-13', periodTo: '2027-01-12',
    })
    expect(parseBudget(json, '2026-12-05')).toMatchObject({ periodFrom: '2026-11-13', periodTo: '2026-12-12' })
    expect(parseBudget({}, '2026-12-14')).toBeNull()
  })
})
