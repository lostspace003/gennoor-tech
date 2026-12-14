'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { OTHER } from '@/lib/cost-dashboard/parse'
import type { NamedCost, SeriesPoint } from '@/lib/cost-dashboard/types'

// Categorical colours of the dataviz skill's validated palette, in fixed order (light, and the same hues stepped
// for the dark look). "Other services" is always grey. A service keeps its colour when a filter is set: the order
// comes from the period without filters (serviceOrder), never from the rank on screen.
const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
const GREY = { light: '#a8b0be', dark: '#6b7a99' }
/** The one blue of a single series (docs/DESIGN.md). */
export const SERIES = { light: '#2a78d6', dark: '#5aa9f3' }

export function colourFor(name: string, order: string[], dark: boolean): string {
  if (name === OTHER) return dark ? GREY.dark : GREY.light
  const p = dark ? DARK : LIGHT
  const i = order.indexOf(name)
  return p[i < 0 ? p.length - 1 : Math.min(i, p.length - 1)]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function dateLabel(date: string, monthly: boolean): string {
  const m = MONTHS[Number(date.slice(5, 7)) - 1]
  return monthly ? `${m} ${date.slice(0, 4)}` : `${Number(date.slice(8, 10))} ${m}`
}

/** Cost over time, one column per day (or month), stacked by service. */
export function StackedCostChart({ series, keys, order, monthly, dark, money }: {
  series: SeriesPoint[]
  keys: string[]
  order: string[]
  monthly: boolean
  dark: boolean
  money: (n: number) => string
}) {
  const data = series.map(p => ({ label: dateLabel(p.date, monthly), total: p.total, ...p.parts }))
  const short = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 })}k` : n.toLocaleString('en-IN', { maximumFractionDigits: 0 }))
  return (
    <div>
      <div className="h-72" role="img" aria-label={`Cost per ${monthly ? 'month' : 'day'}, split by service. The same numbers are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} interval="preserveStartEnd" minTickGap={12} fontSize={11} />
            <YAxis tickFormatter={short} tickLine={false} axisLine={false} width={44} fontSize={11} />
            <Tooltip
              cursor={{ fill: dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const rows = [...payload].filter(p => Number(p.value) > 0).reverse()
                const total = Number((payload[0]?.payload as { total?: number })?.total || 0)
                return (
                  <div className="rounded-lg border border-gray-200 bg-raised px-3 py-2 text-xs shadow-md">
                    <div className="font-semibold text-gray-900 mb-1">{label} · {money(total)}</div>
                    {rows.map(p => (
                      <div key={String(p.dataKey)} className="flex items-center justify-between gap-4 text-gray-700">
                        <span className="inline-flex items-center gap-1.5"><i className="inline-block w-2 h-2 rounded-sm" style={{ background: String(p.color) }} />{String(p.dataKey)}</span>
                        <span className="tabular-nums">{money(Number(p.value))}</span>
                      </div>
                    ))}
                  </div>
                )
              }}
            />
            {keys.map((k, i) => (
              <Bar key={k} dataKey={k} stackId="cost" maxBarSize={24} fill={colourFor(k, order, dark)}
                stroke={dark ? '#0b1530' : '#ffffff'} strokeWidth={1}
                radius={i === keys.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {keys.length > 1 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-gray-600" aria-label="Services in the chart">
          {keys.map(k => <li key={k} className="inline-flex items-center gap-1.5"><i className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: colourFor(k, order, dark) }} aria-hidden="true" />{k}</li>)}
        </ul>
      )}
    </div>
  )
}

/**
 * A ranked list drawn as bars: the name, the cost and its share on one line, a thin bar under it. Plain HTML,
 * not the chart library, so long names stay readable and every row can be read by pointing or tabbing to it.
 */
export function RankedBars({ items, total, money, colour, limit = 12, emptyText }: {
  items: NamedCost[]
  total: number
  money: (n: number) => string
  colour: (name: string) => string
  limit?: number
  emptyText: string
}) {
  if (!items.length) return <p className="text-sm text-gray-500 py-6 text-center">{emptyText}</p>
  const shown = items.slice(0, limit)
  const rest = items.slice(limit)
  const rows = rest.length ? [...shown, { name: `${rest.length} more`, cost: rest.reduce((n, r) => n + r.cost, 0) }] : shown
  const most = Math.max(...rows.map(r => r.cost), 0.0001)
  const share = (v: number) => (total > 0 ? `${Math.round((v / total) * 100)}%` : '')
  return (
    <ul className="space-y-2">
      {rows.map(r => (
        <li key={r.name} tabIndex={0} title={`${r.name}: ${money(r.cost)} (${share(r.cost)})`} className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
          <div className="flex justify-between gap-3 text-[13px]">
            <span className="truncate text-gray-800">{r.name}</span>
            <span className="shrink-0 tabular-nums text-gray-900 font-medium">{money(r.cost)} <span className="text-gray-500 font-normal">{share(r.cost)}</span></span>
          </div>
          <div className="h-1.5 rounded bg-gray-100 mt-1"><div className="h-1.5 rounded" style={{ width: `${Math.max(1, (r.cost / most) * 100)}%`, background: colour(r.name) }} /></div>
        </li>
      ))}
    </ul>
  )
}
