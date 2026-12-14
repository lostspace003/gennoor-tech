'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CloudOff, RefreshCw } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Section, Segmented, Tile, btn, card } from '@/components/admin/ui'
import BillingCycles from '@/components/admin/azure-costs/BillingCycles'
import { CostFilters, type CostFilterValue } from '@/components/admin/azure-costs/CostFilters'
import { RankedBars, SERIES, StackedCostChart, colourFor, dateLabel } from '@/components/admin/azure-costs/CostCharts'
import { useDarkLook } from '@/hooks/useDarkLook'
import { OTHER } from '@/lib/cost-dashboard/parse'
import { todayIST } from '@/lib/cost-dashboard/range'
import type { Budget, CostDashboard } from '@/lib/cost-dashboard/types'

function moneyIn(currency: string) {
  return (n: number) => {
    const digits = Math.abs(n) < 100 ? 2 : 0
    const v = n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return currency === 'INR' ? `₹${v}` : currency ? `${currency} ${v}` : v
  }
}
const nice = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Budget used, as a bar with a mark at each alert line (80% and 90%). */
function BudgetTile({ budget, note, money }: { budget: Budget | null; note: string; money: (n: number) => string }) {
  if (!budget) return <Tile label="Budget used" value="–" note={note || 'No budget to show.'} />
  const pct = budget.amount > 0 ? (budget.currentSpend / budget.amount) * 100 : 0
  const crossed = budget.thresholds.filter(t => pct >= t)
  const bar = crossed.length ? (crossed[crossed.length - 1] >= 90 ? 'bg-red-600' : 'bg-amber-500') : 'bg-primary-600'
  const period = budget.periodFrom && budget.periodTo ? `${nice(budget.periodFrom)} to ${nice(budget.periodTo)}` : budget.timeGrain
  return (
    <div className={`${card} px-4 py-3 min-w-0`}>
      <div className="text-xs text-gray-500">Budget used</div>
      <div className="mt-0.5 text-2xl font-semibold tracking-tight text-gray-900">{pct.toFixed(pct < 10 ? 1 : 0)}%</div>
      <div className="relative mt-2 mb-1 h-2 rounded-full bg-gray-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
        aria-label={`Budget used: ${Math.round(pct)}% of ${money(budget.amount)}. Alerts at ${budget.thresholds.join('% and ')}%.`}>
        <div className={`h-2 rounded-full ${bar}`} style={{ width: `${Math.min(100, pct)}%` }} />
        {budget.thresholds.filter(t => t > 0 && t < 100).map(t => (
          <span key={t} className="absolute -top-1 h-4 w-0.5 bg-gray-500" style={{ left: `${t}%` }} title={`Alert at ${t}%`} aria-hidden="true" />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-gray-500 tabular-nums">
        <span>{money(budget.currentSpend)} of {money(budget.amount)}</span>
        <span>alerts {budget.thresholds.map(t => `${t}%`).join(' · ')}</span>
      </div>
      <div className="mt-0.5 text-xs text-gray-500">{budget.name}, {period}{crossed.length ? `. Past the ${crossed[crossed.length - 1]}% alert.` : ''}</div>
    </div>
  )
}

export default function AzureCostsPage() {
  const dark = useDarkLook()
  const today = useMemo(() => todayIST(), [])
  const [applied, setApplied] = useState<CostFilterValue>({ sub: '', preset: 'this-month', from: '', to: '', granularity: 'daily', service: '', rg: '' })
  const [data, setData] = useState<CostDashboard | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  // The old Cost centre (/admin/costs) lives on as the Billing cycles view (14 December 2026: one cost page).
  const [view, setView] = useState<'now' | 'cycles'>('now')

  const load = useCallback(async (f: CostFilterValue, refresh = false) => {
    const mine = ++seq.current
    setLoading(true); setError('')
    const q = new URLSearchParams({ preset: f.preset, granularity: f.granularity })
    if (f.sub) q.set('sub', f.sub)
    if (f.preset === 'custom') { q.set('from', f.from); q.set('to', f.to) }
    if (f.service) q.set('service', f.service)
    if (f.rg) q.set('rg', f.rg)
    if (refresh) q.set('refresh', '1')
    try {
      const r = await fetch(`/api/admin/azure-costs?${q}`)
      const j = await r.json().catch(() => ({}))
      if (mine !== seq.current) return
      if (!r.ok) {
        setError(r.status === 401 ? 'Your sign-in has ended. Sign in again to see costs.' : j.error || 'Azure costs could not be read just now.')
        return
      }
      setData(j as CostDashboard)
    } catch {
      if (mine === seq.current) setError('The website could not be reached. Check the connection and try again.')
    } finally {
      if (mine === seq.current) setLoading(false)
    }
  }, [])

  useEffect(() => { load(applied) }, [applied, load])

  const money = useMemo(() => moneyIn(data?.currency || ''), [data?.currency])
  const order = data?.serviceOrder || []
  // What the filter row shows as applied: the request, with the subscription and dates the server worked out.
  const value = useMemo<CostFilterValue>(() => (data
    ? { ...applied, sub: applied.sub || data.subscription.id, from: applied.from || data.range.from, to: applied.to || data.range.to }
    : applied), [applied, data])
  const monthly = data?.granularity === 'monthly'
  const k = data?.kpis
  const vsLast = k && k.forecast != null && k.lastMonth ? ((k.forecast - k.lastMonth) / k.lastMonth) * 100 : null

  return (
    <AdminPage
      title="Azure costs"
      description="What Azure charges, from Azure Cost Management: this month, the forecast, the budget, and where the money goes."
      info="Actual cost as Azure bills it, in the currency Azure returns. The tiles are for the whole subscription; the charts and tables follow the filters. Figures are kept for an hour because Azure allows only a few cost questions a minute; Refresh asks again."
      meta={data ? <>{data.subscription.name} · read {new Date(data.fetchedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}{data.stale ? ' (older figures: Azure could not be asked again just now)' : ''}</> : undefined}
      actions={view === 'now' ? <button onClick={() => load(applied, true)} disabled={loading} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh</button> : undefined}
    >
      <Segmented className="mb-4" ariaLabel="Cost views" value={view} onChange={setView}
        options={[{ key: 'now', label: 'This month and budget' }, { key: 'cycles', label: 'Billing cycles' }]} />
      {view === 'cycles' ? <BillingCycles /> : (<>
      <CostFilters
        value={value}
        today={today}
        subscriptions={data?.subscriptions || []}
        services={data?.options.services || []}
        resourceGroups={data?.options.resourceGroups || []}
        busy={loading}
        onApply={setApplied}
      />

      <Notice tone="error" className="mb-4" onClose={() => setError('')}>{error}</Notice>
      {data && data.problems.length > 0 && <Notice tone="warning" className="mb-4">Some figures could not be read: {data.problems.join(' ')}</Notice>}

      {loading && !data && <Loading tiles={4} rows={3} label="Reading Azure costs" />}
      {!loading && !data && error && (
        <div className={card}><EmptyState icon={CloudOff} title="No cost figures to show" hint="Azure did not answer. The reason is above. Press Refresh to try again." /></div>
      )}

      {data && k && (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
            <Tile label="This month so far" value={k.monthToDate == null ? '–' : money(k.monthToDate)} note={`${nice(k.monthFrom)} to ${nice(today)}, whole subscription`} />
            <Tile label="Forecast for the month" value={k.forecast == null ? '–' : money(k.forecast)}
              note={k.forecast == null ? 'Not available yet.' : `${k.forecastSource === 'azure' ? 'Azure forecast' : 'Estimate: daily average so far × days in the month'}${vsLast != null ? `, ${vsLast >= 0 ? '+' : ''}${vsLast.toFixed(0)}% on last month` : ''}`} />
            <BudgetTile budget={k.budget} note={k.budgetNote} money={money} />
            <Tile label="Last month" value={k.lastMonth == null ? '–' : money(k.lastMonth)} note={k.lastMonthLabel} />
          </div>

          <Section className="mb-4" title={`Cost per ${monthly ? 'month' : 'day'}, by service`}
            description={`${nice(data.range.from)} to ${nice(data.range.to)}: ${money(data.total)} in all${data.filter.service ? `, ${data.filter.service} only` : ''}${data.filter.resourceGroup ? `, resource group ${data.filter.resourceGroup}` : ''}.`}>
            {data.total === 0 && data.series.every(p => p.total === 0)
              ? <EmptyState title="No cost in this period" hint="Azure recorded no charges for these filters. Try a longer period or clear the service and resource group filters." />
              : <StackedCostChart series={data.series} keys={data.stackKeys} order={order} monthly={monthly} dark={dark} money={money} />}
          </Section>

          <div className="grid lg:grid-cols-2 gap-4 mb-4">
            <Section title="By service" description="Largest first.">
              <RankedBars items={data.byService} total={data.total} money={money} colour={n => colourFor(data.stackKeys.includes(n) ? n : OTHER, order, dark)} emptyText="No service had a cost in this period." />
            </Section>
            <Section title="By resource group" description="Largest first.">
              <RankedBars items={data.byResourceGroup} total={data.total} money={money} colour={() => (dark ? SERIES.dark : SERIES.light)} emptyText="No resource group had a cost in this period." />
            </Section>
          </div>

          <Section className="mb-4" flush title="Top 10 resources" description="The single resources that cost the most in this period.">
            {data.topResources.length === 0
              ? <p className="text-sm text-gray-500 px-4 py-6 text-center">No resource had a cost in this period.</p>
              : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="bg-gray-50 text-gray-600 text-xs"><tr>
                      <th className="text-left px-4 py-2 font-medium">Resource</th>
                      <th className="text-left px-3 py-2 font-medium">Type</th>
                      <th className="text-left px-3 py-2 font-medium">Resource group</th>
                      <th className="text-right px-4 py-2 font-medium">Cost</th>
                      <th className="text-right px-4 py-2 font-medium">Share</th>
                    </tr></thead>
                    <tbody>
                      {data.topResources.map(r => (
                        <tr key={r.id || r.name} className="border-t border-gray-200 hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-900 max-w-[280px] truncate" title={r.id}>{r.name}</td>
                          <td className="px-3 py-2 text-gray-600">{r.type || '–'}</td>
                          <td className="px-3 py-2 text-gray-600">{r.resourceGroup}</td>
                          <td className="px-4 py-2 text-right font-medium tabular-nums text-gray-900">{money(r.cost)}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-600">{data.total > 0 ? `${Math.round((r.cost / data.total) * 100)}%` : '–'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </Section>

          {data.series.length > 0 && (
            <details className={`${card} mb-4`}>
              <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gray-900">The chart as a table</summary>
              <div className="max-h-96 overflow-auto border-t border-gray-200">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-gray-50 text-gray-600 text-xs"><tr><th className="text-left px-4 py-1.5 font-medium">{monthly ? 'Month' : 'Day'}</th><th className="text-right px-4 py-1.5 font-medium">Cost</th></tr></thead>
                  <tbody>
                    {[...data.series].reverse().map(p => (
                      <tr key={p.date} className="border-t border-gray-200"><td className="px-4 py-1.5 text-gray-800">{monthly ? dateLabel(p.date, true) : nice(p.date)}</td><td className="px-4 py-1.5 text-right tabular-nums text-gray-900">{money(p.total)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          <ul className="text-xs text-gray-500 space-y-1 list-disc pl-5">
            <li>Source: Azure Cost Management, actual cost, in the currency Azure returns ({data.currency || 'not stated'}). The last day or two can still grow as Azure catches up.</li>
            <li>The four tiles are for the whole subscription and calendar months; the filters change only the charts and tables.</li>
            <li>The budget is Azure&apos;s own figure for its billing month{k.budget?.periodFrom ? ` (${nice(k.budget.periodFrom)} to ${k.budget.periodTo ? nice(k.budget.periodTo) : ''})` : ''}, so it can differ from &quot;This month so far&quot;.</li>
            <li>By month, Azure files each charge under its billing month, so a month can differ a little from its days added up.</li>
            <li>The forecast is Azure&apos;s own when it has one; otherwise it is an estimate and says so.</li>
            <li>Figures are kept for {data.cacheMinutes} minutes. Refresh asks Azure again.</li>
          </ul>
        </div>
      )}
      </>)}
    </AdminPage>
  )
}
