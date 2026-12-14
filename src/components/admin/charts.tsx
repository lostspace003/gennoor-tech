'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'
import { Section, EmptyState } from '@/components/admin/ui'
import { useDarkLook } from '@/hooks/useDarkLook'
import { chartColors, categoryColor, topWithOther } from '@/components/admin/palette'

/**
 * The admin centre's charts (docs/DESIGN.md, section 9, "Charts"). One chart per card, 240 px high; colours only
 * from palette.ts, chosen for the light or dark look with useDarkLook; grid, axes and tooltip are styled by the
 * `.recharts-` rules in src/styles/globals.css. Bars are at most 24 px wide with a 2 px gap.
 */

export const CHART_HEIGHT = 240

export interface Point { name: string; value: number }

function ChartLoader() {
  return <div className="admin-skeleton" style={{ height: CHART_HEIGHT }} aria-busy="true" aria-label="Loading chart" />
}

/** A card holding one chart: title, one line on what it shows, optional note under it. */
export function ChartCard({ title, description, info, actions, note, className = '', children }: {
  title: ReactNode
  description?: ReactNode
  info?: string
  actions?: ReactNode
  note?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Section title={title} description={description} info={info} actions={actions} className={className}>
      {children}
      {note && <p className="mt-2 text-xs text-gray-500">{note}</p>}
    </Section>
  )
}

/** What a chart shows when the period has nothing in it. */
export function ChartEmpty({ text = 'Nothing in this period.' }: { text?: ReactNode }) {
  return <div className="flex items-center justify-center text-[13px] text-gray-500" style={{ height: CHART_HEIGHT }}>{text}</div>
}

const RBar = dynamic(() => import('recharts').then(m => {
  const { BarChart: BC, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = m
  function Inner({ data, color, unit }: { data: Point[]; color: string; unit?: string }) {
    return (
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <BC data={data} margin={{ top: 6, right: 6, left: -14, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={44} />
          <Tooltip formatter={(v: unknown) => [`${v}${unit || ''}`, '']} separator="" />
          <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BC>
      </ResponsiveContainer>
    )
  }
  return { default: Inner }
}), { ssr: false, loading: () => <ChartLoader /> })

const RArea = dynamic(() => import('recharts').then(m => {
  const { AreaChart: AC, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } = m
  function Inner({ data, color }: { data: Point[]; color: string }) {
    return (
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <AC data={data} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={44} />
          <Tooltip formatter={(v: unknown) => [String(v), '']} separator="" />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.12} isAnimationActive={false} />
        </AC>
      </ResponsiveContainer>
    )
  }
  return { default: Inner }
}), { ssr: false, loading: () => <ChartLoader /> })

const RPie = dynamic(() => import('recharts').then(m => {
  const { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } = m
  function Inner({ data, colors }: { data: Point[]; colors: string[] }) {
    return (
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={92} innerRadius={56} isAnimationActive={false} stroke="none">
            {data.map((_, i) => <Cell key={i} fill={colors[i]} />)}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    )
  }
  return { default: Inner }
}), { ssr: false, loading: () => <ChartLoader /> })

/** Columns of one measure in the series blue. */
export function BarChart({ data, unit, empty }: { data: Point[]; unit?: string; empty?: ReactNode }) {
  const dark = useDarkLook()
  if (!data.length || data.every(d => !d.value)) return <ChartEmpty text={empty} />
  return <RBar data={data} color={chartColors(dark).series} unit={unit} />
}

/** A line with a soft fill, for one measure over days. */
export function AreaChart({ data, empty }: { data: Point[]; empty?: ReactNode }) {
  const dark = useDarkLook()
  if (!data.length || data.every(d => !d.value)) return <ChartEmpty text={empty} />
  return <RArea data={data} color={chartColors(dark).series} />
}

/**
 * A ranked list with a bar behind each count: the right chart for a long tail (pages, referrers, countries).
 * Drawn in HTML, so it reads well on a phone and every label is text.
 */
export function RankedBars({ items, max = 10, empty, format }: { items: ReadonlyArray<readonly [string, number]>; max?: number; empty?: ReactNode; format?: (n: number) => string }) {
  const dark = useDarkLook()
  const list = items.slice(0, max)
  if (!list.length) return <ChartEmpty text={empty} />
  const top = Math.max(...list.map(([, v]) => v), 1)
  const color = chartColors(dark).series
  return (
    <ol className="space-y-1.5">
      {list.map(([name, value]) => (
        <li key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
          <div className="relative min-w-0 h-7 rounded-md bg-gray-100 overflow-hidden">
            <span className="absolute inset-y-0 left-0 rounded-md opacity-25" style={{ width: `${(value / top) * 100}%`, background: color }} aria-hidden="true" />
            <span className="relative block truncate px-2 leading-7 text-gray-800" title={name}>{name}</span>
          </div>
          <span className="tabular-nums text-gray-900 font-medium">{format ? format(value) : value}</span>
        </li>
      ))}
    </ol>
  )
}

/**
 * Shares of a whole: a donut of at most five slices plus "Other", in the categorical colours, with the legend as a
 * list beside it. A long tail belongs in RankedBars.
 */
export function StackedBar({ data, empty }: { data: Point[]; empty?: ReactNode }) {
  const dark = useDarkLook()
  const rows = topWithOther(data.filter(d => d.value > 0), 5)
  if (!rows.length) return <ChartEmpty text={empty} />
  const total = rows.reduce((n, r) => n + r.value, 0)
  const colors = rows.map((r, i) => (r.name === 'Other' ? chartColors(dark).other : categoryColor(i, dark)))
  return (
    <div className="grid sm:grid-cols-2 items-center gap-4">
      <RPie data={rows} colors={colors} />
      <ul className="space-y-1.5 text-[13px]">
        {rows.map((r, i) => (
          <li key={r.name} className="flex items-center gap-2">
            <i className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: colors[i] }} aria-hidden="true" />
            <span className="flex-1 truncate text-gray-700">{r.name}</span>
            <span className="tabular-nums text-gray-900 font-medium">{r.value}</span>
            <span className="w-10 text-right tabular-nums text-gray-500">{Math.round((r.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Steps of a journey, in the ordered blues; each step says what share of the step before went on. */
export function Funnel({ steps }: { steps: ReadonlyArray<{ step: string; users: number | null }> }) {
  const dark = useDarkLook()
  const c = chartColors(dark)
  const first = Math.max(steps[0]?.users || 0, 1)
  const fill = [c.ordered[0], c.ordered[1], c.ordered[1], c.ordered[2]]
  if (!steps.length) return <EmptyState title="No visitors in this period." />
  return (
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].users : null
        const kept = s.users != null && prev ? Math.round((s.users / prev) * 100) : null
        return (
          <li key={s.step} className="grid grid-cols-[140px_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
            <span className="text-gray-700 truncate">{s.step}</span>
            <div className="h-6 rounded-md bg-gray-100 overflow-hidden">
              {s.users != null && <span className="block h-full rounded-md" style={{ width: `${Math.max(2, (s.users / first) * 100)}%`, background: fill[i] || c.ordered[2] }} aria-hidden="true" />}
            </div>
            <span className="tabular-nums text-gray-900 font-medium whitespace-nowrap">
              {s.users == null ? <span className="text-red-700 font-normal">Could not load</span> : s.users}
              {kept != null && <span className="ml-1.5 text-xs font-normal text-gray-500">{kept}%</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** "12 Dec" for a day written YYYY-MM-DD (an India day: no time zone shift). */
export function dayLabel(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) return day
  return `${Number(m[3])} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m[2]) - 1]}`
}

/** A record keyed by day, as chart points in day order. */
export function byDayPoints(o: Record<string, number> | null | undefined): Point[] {
  return Object.entries(o || {}).sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ name: dayLabel(d), value: v }))
}
