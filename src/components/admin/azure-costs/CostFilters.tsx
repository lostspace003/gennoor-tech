'use client'

import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Segmented, btn, btnPrimary, card, field, label } from '@/components/admin/ui'
import { RANGE_PRESETS, daysBetween, isValidDate, MAX_DAYS, type RangePreset } from '@/lib/cost-dashboard/range'
import type { Granularity } from '@/lib/cost-dashboard/query'

export interface CostFilterValue {
  sub: string
  preset: RangePreset
  from: string
  to: string
  granularity: Granularity
  service: string
  rg: string
}

/** A plain sentence when the chosen dates cannot be asked for, else ''. */
export function customRangeProblem(from: string, to: string, today: string): string {
  if (!isValidDate(from) || !isValidDate(to)) return 'Choose a start date and an end date.'
  if (from > to) return 'The start date must be on or before the end date.'
  if (to > today) return 'The end date cannot be in the future.'
  if (daysBetween(from, to) > MAX_DAYS) return 'Choose a period of up to one year.'
  return ''
}

const sel = `${field} !h-9 !py-0 min-w-[170px] pr-9`

/**
 * The one row of filters above the figures. Changes are a draft until Apply is pressed, so a few changes cost
 * one question to Azure, not one each (Cost Management allows only a few a minute).
 */
export function CostFilters({ value, today, subscriptions, services, resourceGroups, busy, onApply }: {
  value: CostFilterValue
  today: string
  subscriptions: { id: string; name: string }[]
  services: string[]
  resourceGroups: string[]
  busy?: boolean
  onApply: (v: CostFilterValue) => void
}) {
  const [draft, setDraft] = useState<CostFilterValue>(value)
  useEffect(() => { setDraft(value) }, [value])
  const set = <K extends keyof CostFilterValue>(k: K, v: CostFilterValue[K]) => setDraft(d => ({ ...d, [k]: v }))
  const dirty = (Object.keys(value) as (keyof CostFilterValue)[]).some(k => value[k] !== draft[k])
  const problem = draft.preset === 'custom' ? customRangeProblem(draft.from, draft.to, today) : ''
  const listOf = (items: string[], chosen: string) => (chosen && !items.includes(chosen) ? [chosen, ...items] : items)

  return (
    <form
      aria-label="Cost filters"
      className={`${card} p-3 lg:p-4 mb-4 flex flex-wrap items-end gap-3`}
      onSubmit={e => { e.preventDefault(); if (!problem && dirty) onApply(draft) }}
    >
      {subscriptions.length > 1 && (
        <label className="block"><span className={label}>Subscription</span>
          <select value={draft.sub} onChange={e => set('sub', e.target.value)} className={sel}>
            {subscriptions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
      <label className="block"><span className={label}>Period</span>
        <select value={draft.preset} onChange={e => set('preset', e.target.value as RangePreset)} className={sel}>
          {RANGE_PRESETS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </label>
      {draft.preset === 'custom' && <>
        <label className="block"><span className={label}>From</span><input type="date" value={draft.from} max={today} onChange={e => set('from', e.target.value)} className={sel} /></label>
        <label className="block"><span className={label}>To</span><input type="date" value={draft.to} max={today} onChange={e => set('to', e.target.value)} className={sel} /></label>
      </>}
      <label className="block"><span className={label}>Service</span>
        <select value={draft.service} onChange={e => set('service', e.target.value)} className={sel}>
          <option value="">All services</option>
          {listOf(services, draft.service).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <label className="block"><span className={label}>Resource group</span>
        <select value={draft.rg} onChange={e => set('rg', e.target.value)} className={sel}>
          <option value="">All resource groups</option>
          {listOf(resourceGroups, draft.rg).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <div className="block">
        <span className={label}>Show by</span>
        <Segmented ariaLabel="Granularity" value={draft.granularity} onChange={k => set('granularity', k as Granularity)}
          options={[{ key: 'daily', label: 'Day' }, { key: 'monthly', label: 'Month' }]} />
      </div>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={!dirty || !!problem || busy} className={btnPrimary}>
          {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : null}Apply
        </button>
        {dirty && <button type="button" onClick={() => setDraft(value)} className={btn}>Reset</button>}
        {problem
          ? <span role="alert" className="text-xs text-red-700">{problem}</span>
          : dirty && <span className="text-xs text-amber-700">Filters changed. Press Apply to update.</span>}
      </div>
    </form>
  )
}
