/**
 * The admin centre's chart colours: ONE palette, used by every chart (docs/DESIGN.md, section 9, "Charts").
 *
 * - `SERIES`: a single measure (views, enquiries, enrolments, cost per day).
 * - `ORDERED`: states in order (finished / in progress / not started), and funnels.
 * - `CATEGORICAL`: up to six categories (channels, enquiry types, cost services), then "Other" in `OTHER`.
 *   Never red or green: those say "failed" and "done" and are kept for status.
 *
 * Every colour has at least 3:1 contrast (WCAG 2.2, 1.4.11, graphical objects) against the card (`bg-raised`) and
 * against the hover grey (gray-100) in the light look, and against gray-900 and gray-800 in the dark look:
 *   light on #fff / #f3f4f6: blue 4.42/4.01, teal 4.50/4.09, amber 4.14/3.76, violet 4.85/4.41, rose 4.09/3.71, slate 4.36/3.97
 *   dark on #111827 / #1f2937: blue 5.67/4.70, teal 6.42/5.31, amber 6.02/4.98, violet 5.67/4.69, rose 5.82/4.81, slate 5.99/4.95
 * (The audit's first proposal had amber #c98a12 at 2.95:1 and teal #1a9e8f at 3.01:1 on light; both were darkened.)
 *
 * Pick the set with `useDarkLook()`: chartColors(dark).
 */

export const CATEGORICAL_LIGHT = ['#2a78d6', '#14857a', '#a87208', '#7a5cd6', '#d0517a', '#6b7a90'] as const
export const CATEGORICAL_DARK = ['#4d94e8', '#1fae9d', '#c98a12', '#9a82e6', '#e0708f', '#8a97aa'] as const

export interface ChartColors {
  series: string
  ordered: readonly [string, string, string]
  categorical: readonly string[]
  other: string
  grid: string
  axis: string
}

export const LIGHT: ChartColors = {
  series: '#2a78d6',
  ordered: ['#1c5cab', '#5996e0', '#a8b0be'],
  categorical: CATEGORICAL_LIGHT,
  other: '#a8b0be',
  grid: '#e5e7eb',
  axis: '#6b7280',
}

export const DARK: ChartColors = {
  series: '#4d94e8',
  ordered: ['#8ab8f0', '#4d94e8', '#5b6474'],
  categorical: CATEGORICAL_DARK,
  other: '#5b6474',
  grid: '#374151',
  axis: '#9ca3af',
}

export const chartColors = (dark: boolean): ChartColors => (dark ? DARK : LIGHT)

/** The colour of the i-th category; past the sixth, everything is "Other". */
export function categoryColor(i: number, dark = false): string {
  const c = chartColors(dark)
  return i >= 0 && i < c.categorical.length ? c.categorical[i] : c.other
}

/**
 * Keep the five (or `max`) largest slices of a breakdown and fold the rest into "Other", for pies and stacked
 * bars. A long tail belongs in a ranked bar list instead.
 */
export function topWithOther<T extends { name: string; value: number }>(rows: readonly T[], max = 5): Array<{ name: string; value: number }> {
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  if (sorted.length <= max + 1) return sorted.map(r => ({ name: r.name, value: r.value }))
  const head = sorted.slice(0, max).map(r => ({ name: r.name, value: r.value }))
  const rest = sorted.slice(max).reduce((n, r) => n + r.value, 0)
  return rest > 0 ? [...head, { name: 'Other', value: rest }] : head
}
