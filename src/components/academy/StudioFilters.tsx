'use client'

import { Search, X } from 'lucide-react'
import { SORT_LABEL, type SortKey } from './CatalogControls'

export type IconName = 'cert' | 'project' | 'business' | 'builder'
export interface Choice { id: string; label: string; count: number }
export interface Dropdown { key: string; label: string; allLabel: string; value: string; options: Choice[]; onChange: (v: string) => void }

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600'
const field = 'w-full min-h-11 sm:min-h-10 text-[14px] rounded-xl px-3 bg-raised border border-gray-300 text-gray-900 focus:outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-600/30'

/**
 * The filters of the Learning Studio page, always in view (owner, 16 December 2026: "keep More Filters always
 * visible"): the shelves as chips, then search, the dropdowns and the sort. Every choice says how many courses it
 * gives with the other choices as they are, and a choice that gives none is not offered.
 */
export default function StudioFilters({ shelves, shelf, total, onShelf, query, onQuery, dropdowns, sort, onSort, activeCount, onReset }: {
  shelves: Choice[]
  shelf: string
  total: number
  onShelf: (id: string) => void
  query: string
  onQuery: (q: string) => void
  dropdowns: Dropdown[]
  sort: SortKey
  onSort: (s: SortKey) => void
  activeCount: number
  onReset: () => void
}) {
  return (
    <div className="max-w-6xl mx-auto mb-5 rounded-2xl bg-raised ring-1 ring-gray-200 p-3 sm:p-5">
      <div className="flex sm:flex-wrap gap-2 overflow-x-auto overscroll-x-contain -mx-3 px-3 sm:mx-0 sm:px-0 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Kind of course">
        {[{ id: 'all', label: 'All courses', count: total }, ...shelves].map(s => {
          const on = shelf === s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onShelf(s.id)}
              aria-pressed={on}
              className={`shrink-0 min-h-11 sm:min-h-9 px-4 sm:px-3.5 inline-flex items-center gap-1.5 text-[13px] font-semibold rounded-full whitespace-nowrap transition-colors ${focus} ${
                on ? 'bg-primary-600 text-white' : 'bg-surface text-gray-700 ring-1 ring-gray-200 hover:ring-primary-300 hover:text-primary-700'
              }`}
            >
              {s.label} <span className={`tabular-nums font-medium ${on ? 'text-white' : 'text-gray-600'}`}>{s.count}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(5,minmax(0,1fr))] gap-2.5 sm:gap-3">
        <label className="block min-w-0">
          <span className="block text-[12.5px] font-semibold text-gray-600 mb-1">Search</span>
          <span className="relative block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" aria-hidden="true" />
            <input type="search" value={query} maxLength={60} onChange={e => onQuery(e.target.value)} placeholder="Name or code" className={`${field} !pl-9`} />
          </span>
        </label>
        {dropdowns.map(d => (
          <label key={d.key} className="block min-w-0">
            <span className="block text-[12.5px] font-semibold text-gray-600 mb-1">{d.label}</span>
            <select value={d.value} onChange={e => d.onChange(e.target.value)} className={`${field} cursor-pointer ${d.value !== 'all' ? '!border-primary-600 !pr-7' : ''}`}>
              <option value="all">{d.allLabel}</option>
              {d.options.map(o => <option key={o.id} value={o.id}>{o.label} ({o.count})</option>)}
            </select>
          </label>
        ))}
        <label className="block min-w-0">
          <span className="block text-[12.5px] font-semibold text-gray-600 mb-1">Sort</span>
          <select value={sort} onChange={e => onSort(e.target.value as SortKey)} className={`${field} cursor-pointer`}>
            {(Object.keys(SORT_LABEL) as SortKey[]).map(s => <option key={s} value={s}>{s === 'date' ? 'Newest first' : s === 'alpha' ? 'A to Z' : SORT_LABEL[s]}</option>)}
          </select>
        </label>
      </div>

      {activeCount > 0 && (
        <button type="button" onClick={onReset} className={`mt-2 min-h-11 sm:min-h-9 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:text-primary-700 rounded-full ${focus}`}>
          <X className="w-4 h-4" aria-hidden="true" /> Clear all filters
        </button>
      )}
    </div>
  )
}
