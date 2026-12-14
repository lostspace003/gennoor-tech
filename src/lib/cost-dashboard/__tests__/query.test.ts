import { describe, expect, it } from 'vitest'
import { budgetUrl, buildFilter, buildForecastBody, buildQueryBody, forecastUrl, isSafeName, keyOf, queryUrl } from '../query'
import { resolveRange, todayIST } from '../range'
import { parseSubscriptions } from '../config'

const SUB = '2f55ca6d-7f38-4220-919c-591a66eb1a2b'

describe('resolveRange', () => {
  const today = '2026-12-14'
  it('works out each preset', () => {
    expect(resolveRange('this-month', today)).toEqual({ from: '2026-12-01', to: '2026-12-14' })
    expect(resolveRange('last-month', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(resolveRange('last-7', today)).toEqual({ from: '2026-12-08', to: '2026-12-14' })
    expect(resolveRange('last-30', today)).toEqual({ from: '2026-11-15', to: '2026-12-14' })
    expect(resolveRange('last-90', today)).toEqual({ from: '2026-09-16', to: '2026-12-14' })
  })
  it('handles January and leap years for last month', () => {
    expect(resolveRange('last-month', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(resolveRange('last-month', '2028-03-01')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
  it('checks custom dates', () => {
    expect(resolveRange('custom', today, { from: '2026-10-01', to: '2026-10-31' })).toEqual({ from: '2026-10-01', to: '2026-10-31' })
    expect(() => resolveRange('custom', today, { from: '2026-10-31', to: '2026-10-01' })).toThrow(/on or before/)
    expect(() => resolveRange('custom', today, { from: '2026-12-01', to: '2026-12-15' })).toThrow(/future/)
    expect(() => resolveRange('custom', today, { from: '2025-01-01', to: '2026-12-01' })).toThrow(/one year/)
    expect(() => resolveRange('custom', today, { from: '2026-02-30', to: '2026-03-01' })).toThrow(/Choose/)
  })
  it('takes the day in India', () => {
    // 20:00 UTC on 14 Dec is 01:30 on 15 Dec in India
    expect(todayIST(new Date('2026-12-14T20:00:00Z'))).toBe('2026-12-15')
    expect(todayIST(new Date('2026-12-14T10:00:00Z'))).toBe('2026-12-14')
  })
})

describe('buildQueryBody', () => {
  const range = { from: '2026-12-01', to: '2026-12-14' }
  it('builds a daily query grouped by service and resource group', () => {
    expect(buildQueryBody({ range, granularity: 'daily', groupBy: ['ServiceName', 'ResourceGroupName'] })).toEqual({
      type: 'ActualCost',
      timeframe: 'Custom',
      timePeriod: { from: '2026-12-01T00:00:00Z', to: '2026-12-14T23:59:59Z' },
      dataset: {
        granularity: 'Daily',
        aggregation: { totalCost: { name: 'Cost', function: 'Sum' } },
        grouping: [{ type: 'Dimension', name: 'ServiceName' }, { type: 'Dimension', name: 'ResourceGroupName' }],
      },
    })
  })
  it('uses Monthly, and no granularity for totals', () => {
    expect(buildQueryBody({ range, granularity: 'monthly' }).dataset).toMatchObject({ granularity: 'Monthly' })
    const totals = buildQueryBody({ range, groupBy: ['ResourceId'] }).dataset
    expect(totals).not.toHaveProperty('granularity')
    expect(totals).not.toHaveProperty('filter')
  })
  it('adds one filter, or two joined with and', () => {
    expect(buildFilter({})).toBeUndefined()
    expect(buildFilter({ service: 'Storage' })).toEqual({ dimensions: { name: 'ServiceName', operator: 'In', values: ['Storage'] } })
    expect(buildQueryBody({ range, filter: { service: 'Storage', resourceGroup: 'rg-web' } }).dataset.filter).toEqual({
      and: [
        { dimensions: { name: 'ServiceName', operator: 'In', values: ['Storage'] } },
        { dimensions: { name: 'ResourceGroupName', operator: 'In', values: ['rg-web'] } },
      ],
    })
  })
  it('refuses more than two groupings', () => {
    expect(() => buildQueryBody({ range, groupBy: ['ServiceName', 'ResourceGroupName', 'ResourceId'] })).toThrow()
  })
  it('builds a forecast that includes actual cost', () => {
    expect(buildForecastBody({ from: '2026-12-01', to: '2026-12-31' })).toMatchObject({
      timePeriod: { from: '2026-12-01T00:00:00Z', to: '2026-12-31T23:59:59Z' }, includeActualCost: true, dataset: { granularity: 'Daily' },
    })
  })
})

describe('urls and names', () => {
  it('builds the three Azure addresses with the right api-versions', () => {
    expect(queryUrl(SUB)).toBe(`https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.CostManagement/query?api-version=2023-03-01`)
    expect(forecastUrl(SUB)).toContain('/forecast?api-version=2023-03-01')
    expect(budgetUrl(SUB, 'budget-check-monthly')).toBe(`https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Consumption/budgets/budget-check-monthly?api-version=2023-05-01`)
  })
  it('refuses anything that is not a subscription id or a budget name', () => {
    expect(() => queryUrl('../../x')).toThrow()
    expect(() => budgetUrl(SUB, 'a/b')).toThrow()
  })
  it('accepts Azure names and refuses odd ones', () => {
    expect(isSafeName('Azure App Service')).toBe(true)
    expect(isSafeName('rg-gennoor-tech')).toBe(true)
    expect(isSafeName('Foundry Models (Azure OpenAI)')).toBe(true)
    expect(isSafeName('<script>')).toBe(false)
    expect(isSafeName('a"b')).toBe(false)
    expect(isSafeName('x'.repeat(121))).toBe(false)
  })
  it('makes the same key for the same body', () => {
    const b = buildQueryBody({ range: { from: '2026-12-01', to: '2026-12-02' }, granularity: 'daily' })
    expect(keyOf(SUB, 'q', b)).toBe(keyOf(SUB, 'q', JSON.parse(JSON.stringify(b))))
  })
})

describe('parseSubscriptions', () => {
  it('reads id=name pairs and keeps the first as default', () => {
    expect(parseSubscriptions(`${SUB}=Visual Studio Subscription; 11111111-2222-3333-4444-555555555555=Other`)).toEqual([
      { id: SUB, name: 'Visual Studio Subscription' },
      { id: '11111111-2222-3333-4444-555555555555', name: 'Other' },
    ])
  })
  it('skips bad entries and falls back', () => {
    expect(parseSubscriptions('nonsense=Bad')).toEqual([{ id: SUB, name: 'Visual Studio Subscription' }])
    expect(parseSubscriptions(undefined, '11111111-2222-3333-4444-555555555555')).toEqual([{ id: '11111111-2222-3333-4444-555555555555', name: '11111111-2222-3333-4444-555555555555' }])
  })
})
