'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { BadgeCheck, Code2, Filter, Hammer, Play, Star, Users, X } from 'lucide-react'
import { money } from '@/lib/money'
import { useIndia } from '@/hooks/useIndia'
import { Pagination, usePage, type SortKey } from './CatalogControls'
import StudioFilters, { type IconName } from './StudioFilters'
import { LENGTHS, shelfOf, shelvesOf } from '@/lib/studio-shelves'
import type { LmsCourseCard } from '@/lib/lms'
import PromoPlayer from './PromoPlayer'
import { OfferRibbon } from './Offer'
import { EMPTY_CUSTOM, mergedOptions, type CustomTaxonomy } from '@/lib/lms-taxonomy'

const SHELF_ICON: Record<IconName, typeof BadgeCheck> = { cert: BadgeCheck, project: Hammer, business: Users, builder: Code2 }
/** A multiple of four: four cards to a row. Large enough that today's shelves are all on one page. */
const PAGE = 24
const NONE = { shelf: 'all', company: 'all', level: 'all', topic: 'all', length: 'all', q: '' }
type Choices = typeof NONE
/** A topic that only repeats the shelf ("Exam Prep", "Claude Exam") helps nobody choose. */
const usefulTopic = (t: string) => !/\bexam\b/i.test(t)

export default function LabsCatalog({ courses, custom = EMPTY_CUSTOM }: { courses: LmsCourseCard[]; custom?: CustomTaxonomy }) {
  // built-in options plus the ones the admin created
  const opt = useMemo(() => mergedOptions(custom), [custom])
  const KIND_LABEL: Record<string, string> = Object.fromEntries(opt.kinds.map(k => [k.id, k.label]))
  const india = useIndia()
  const [f, setF] = useState<Choices>(NONE)
  const [sort, setSort] = useState<SortKey>('default')
  const set = (k: keyof Choices) => (v: string) => setF(was => ({ ...was, [k]: v }))
  // Slug of the card playing its preview in place. One at a time.
  const [preview, setPreview] = useState<string | null>(null)

  const shelves = useMemo(() => shelvesOf(courses, opt.vendors), [courses, opt])
  const inOrder = (order: readonly string[], have: string[]) => { const h = [...new Set(have.filter(Boolean))]; return [...order.filter(o => h.includes(o)), ...h.filter(x => !order.includes(x))] }
  const lists = useMemo(() => ({
    company: inOrder(opt.vendors, courses.map(c => c.vendor)),
    level: inOrder(opt.levels, courses.map(c => c.level)),
    topic: inOrder(opt.topics, courses.flatMap(c => c.topics)).filter(usefulTopic),
  }), [courses, opt])

  // The choices live in the address too: /studio?company=Claude (linked from the Claude page) opens with that company,
  // and the Back button from a course brings the same list back. What the address says is used only when it is one of
  // our own choices.
  const ready = useRef(false)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const pick = (key: string, list: readonly string[]) => list.find(x => x.toLowerCase() === (p.get(key) || '').toLowerCase()) ?? 'all'
    setF({
      shelf: pick('shelf', shelves.map(s => s.id)), company: pick('company', lists.company), level: pick('level', lists.level),
      topic: pick('topic', lists.topic), length: pick('length', LENGTHS.map(l => l.id)), q: (p.get('q') || '').slice(0, 60),
    })
    const s = p.get('sort')
    if (s === 'alpha' || s === 'date') setSort(s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    // Not on the first pass: the address has not been read into the choices yet
    if (!ready.current) { ready.current = true; return }
    const url = new URL(window.location.href)
    for (const [k, v] of Object.entries({ ...f, q: f.q.trim(), sort: sort === 'default' ? '' : sort })) {
      if (v && v !== 'all') url.searchParams.set(k, v)
      else url.searchParams.delete(k)
    }
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
  }, [f, sort])

  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean)
  const tests: Record<keyof Choices, (c: LmsCourseCard, v: string) => boolean> = {
    shelf: (c, v) => shelfOf(c).id === v,
    company: (c, v) => c.vendor === v,
    level: (c, v) => c.level === v,
    topic: (c, v) => c.topics.includes(v),
    length: (c, v) => !!LENGTHS.find(l => l.id === v)?.has(c.hours || 0),
    q: c => { const text = [c.title, c.code, c.subtitle, c.vendor, ...c.topics].join(' ').toLowerCase(); return words.every(w => text.includes(w)) },
  }
  const keys = Object.keys(NONE) as (keyof Choices)[]
  /** The courses that pass every choice, except the one named. */
  const passing = (except?: keyof Choices) => courses.filter(c => keys.every(k => k === except || f[k] === NONE[k] || tests[k](c, f[k])))
  /** The choices of one filter with the number of courses each gives now; one that gives none is left out, unless it is the one chosen. */
  const choices = (k: keyof Choices, list: { id: string; label: string }[]) => {
    const pool = passing(k)
    return list.map(o => ({ ...o, count: pool.filter(c => tests[k](c, o.id)).length })).filter(o => o.count > 0 || f[k] === o.id)
  }
  const same = (xs: string[]) => xs.map(x => ({ id: x, label: x === 'Vendor-neutral' ? 'Not one company' : x }))
  const filtered = passing()
  const activeCount = keys.filter(k => f[k].trim() !== NONE[k]).length
  const reset = () => setF(NONE)

  // Featured: shelf by shelf. A to Z and newest first are one list across all shelves.
  const byShelf = sort === 'default'
  const ordered = byShelf ? shelves.flatMap(s => filtered.filter(c => shelfOf(c).id === s.id)) : [...filtered].sort((x, y) => sort === 'alpha' ? x.title.localeCompare(y.title) : (y.updatedAt || '').localeCompare(x.updatedAt || ''))
  const pg = usePage(`${JSON.stringify(f)}|${sort}`, ordered.length, PAGE)
  const pageItems = ordered.slice(pg.start, pg.end)
  // A preview stops when its card leaves the page, so it never comes back playing with sound.
  const previewShown = pageItems.some(c => c.slug === preview)
  useEffect(() => { if (preview && !previewShown) setPreview(null) }, [preview, previewShown])
  const grouped = byShelf
    ? shelves.map(s => ({ ...s, items: pageItems.filter(c => shelfOf(c).id === s.id), count: filtered.filter(c => shelfOf(c).id === s.id).length })).filter(g => g.items.length > 0)
    : [{ id: 'list', label: '', line: '', icon: 'cert' as IconName, items: pageItems, count: filtered.length }]

  return (
    <section className="section-padding relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6 sm:mb-10">
          <h2 className="font-heading text-3xl lg:text-4xl font-extrabold tracking-tight text-gray-900 mb-3">Available Courses</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            {courses.length} video courses: certification prep, hands-on projects, and AI for leaders, teams and engineers.
          </p>
        </div>

        <div id="catalog-top" className="scroll-mt-24 lg:scroll-mt-14" />
        <StudioFilters
          shelves={choices('shelf', shelves)}
          shelf={f.shelf}
          total={passing('shelf').length}
          onShelf={set('shelf')}
          query={f.q}
          onQuery={set('q')}
          sort={sort}
          onSort={setSort}
          activeCount={activeCount}
          onReset={reset}
          dropdowns={[
            { key: 'company', label: 'Company', allLabel: 'All companies', value: f.company, onChange: set('company'), options: choices('company', same(lists.company)) },
            { key: 'level', label: 'Level', allLabel: 'All levels', value: f.level, onChange: set('level'), options: choices('level', same(lists.level)) },
            { key: 'topic', label: 'Topic', allLabel: 'All topics', value: f.topic, onChange: set('topic'), options: choices('topic', same(lists.topic)) },
            { key: 'length', label: 'Length', allLabel: 'Any length', value: f.length, onChange: set('length'), options: choices('length', LENGTHS.map(l => ({ id: l.id, label: l.label }))) },
          ]}
        />

        <div role="status" className="max-w-6xl mx-auto mb-4 sm:mb-6 text-[13px] sm:text-sm text-gray-600 text-center">
          {filtered.length === courses.length ? `${courses.length} courses` : `${filtered.length} of ${courses.length} courses match`}{ordered.length > PAGE ? `, showing ${pg.start + 1}-${Math.min(pg.end, ordered.length)}` : ''}
        </div>

        {filtered.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-10">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
              <Filter className="w-6 h-6 text-gray-400" />
            </div>
            <p className="text-gray-700 font-semibold mb-2">
              No courses match these filters
            </p>
            <p className="text-sm text-gray-500 mb-5">Try removing a filter, or show everything.</p>
            <button type="button" onClick={reset} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl text-primary-600 bg-primary-50 hover:bg-primary-100 transition-colors">
              <X className="w-4 h-4" />
              Clear filters
            </button>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto space-y-8 sm:space-y-12">
            {grouped.map((group, gi) => {
              const Icon = SHELF_ICON[group.icon]
              return (
              <div key={group.id}>
                {group.label && (
                  <div className="flex items-center gap-3 mb-3 sm:mb-5">
                    <span className="st-ico" style={{ ['--s' as string]: '32px' }} aria-hidden="true">
                      <Icon fill="none" stroke="currentColor" strokeWidth={1.9} />
                    </span>
                    <div>
                      <h3 className="font-heading text-lg font-bold text-gray-900">{group.label}</h3>
                      <p className="text-xs text-gray-600">{group.line} · {group.count} course{group.count > 1 ? 's' : ''}</p>
                    </div>
                  </div>
                )}
                {/* Phones: one course per row, picture left. From 640 wide: a grid of short cards, four in a row from 1280. */}
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((c, i) => {
                    const playing = preview === c.slug && !!c.promoUrl
                    // The first row of the first group on the first page loads at once; every other picture when it comes near.
                    const firstRow = pg.page === 1 && gi === 0 && i < 4
                    const meta = [sort === 'default' ? '' : KIND_LABEL[c.kind] || c.kind, c.level, `${c.lectures} lessons`, c.hours ? `${c.hours} h` : ''].filter(Boolean)
                    return (
                      <div
                        key={c.slug}
                        className={`group relative bg-raised rounded-xl sm:rounded-2xl overflow-hidden border border-gray-200 flex transition duration-300 hover:shadow-[0_14px_32px_-16px_rgba(15,24,36,.35)] sm:hover:-translate-y-0.5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-600 ${
                          playing ? 'flex-col' : 'flex-row sm:flex-col'
                        }`}
                      >
                        <div className={`relative shrink-0 ${playing ? 'w-full' : 'w-[40%] p-2 pr-0 sm:p-0 sm:w-full'}`}>
                          <div className={`relative aspect-video bg-[#0f1824] overflow-hidden ${playing ? '' : 'rounded-lg sm:rounded-none'}`}>
                            {playing ? (
                              // Above the card's stretched link, so clicks reach the player. The video loads only now.
                              <div className="relative z-10">
                                <PromoPlayer src={c.promoUrl!} poster={c.thumbnailUrl} startMuted={false} framed={false} />
                              </div>
                            ) : (
                              <>
                                {c.thumbnailUrl ? (
                                  <Image
                                    src={c.thumbnailUrl}
                                    alt=""
                                    fill
                                    sizes="(max-width: 639px) 40vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 290px"
                                    loading={firstRow ? 'eager' : 'lazy'}
                                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-white/80 text-lg sm:text-2xl font-bold tracking-tight">{c.code}</div>
                                )}
                                <span className="hidden sm:inline absolute left-2.5 top-2.5 rounded-full bg-black/55 backdrop-blur px-2.5 py-0.5 text-[11.5px] font-medium text-white">{c.vendor}</span>
                                {c.offer && <OfferRibbon percent={c.offer.percent} compact />}
                                {c.promoUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPreview(c.slug)}
                                    aria-label={`Watch the preview of ${c.title}`}
                                    title="Watch the preview"
                                    className="st-play st-play-foot !z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                  >
                                    <Play className="fill-current" aria-hidden="true" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        <div className={`min-w-0 flex flex-col flex-1 ${playing ? 'p-4 sm:p-5' : 'px-3 py-2 sm:p-4'}`}>
                          {playing && (
                            <button
                              type="button"
                              onClick={() => setPreview(null)}
                              className="relative z-10 -mt-1 mb-2 self-start min-h-11 inline-flex items-center gap-1.5 rounded-full px-3 -ml-3 text-[13.5px] font-semibold text-gray-800 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                            >
                              <X className="w-4 h-4" aria-hidden="true" /> Close preview
                            </button>
                          )}
                          <h4 className="font-heading font-bold text-[15px] sm:text-[16.5px] leading-[1.3] tracking-[-0.01em] text-gray-900 line-clamp-2">
                            {/* The description is on the course page; here it is what a screen reader hears after the title */}
                            <Link href={`/studio/${c.slug}`} aria-describedby={`d-${c.slug}`} className="after:absolute after:inset-0 after:z-[1] focus:outline-none">{c.title}</Link>
                          </h4>
                          <span id={`d-${c.slug}`} className="sr-only">{c.subtitle}</span>
                          <p className="mt-1 text-[12.5px] sm:text-[13px] text-gray-600 truncate tabular-nums">{meta.join(' · ')}</p>
                          {/* What it costs, and what can be watched before paying */}
                          <div className="mt-auto pt-1.5 sm:pt-3 flex items-center justify-between gap-x-2 gap-y-1 flex-wrap">
                            {c.priceUsd ? (
                              <span className="flex items-baseline gap-1.5 sm:gap-2">
                                {/* One currency, by where the visitor is; nothing until the browser has said (src/lib/money.ts) */}
                                <span className="text-[16px] sm:text-[18px] font-bold tracking-tight text-gray-900 tabular-nums">{india === null ? '\u00a0' : india && c.priceInr ? money(c.priceInr, 'INR') : money(c.priceUsd, 'USD')}</span>
                                {c.offer && india !== null && <s className="text-[12.5px] sm:text-[13.5px] text-gray-500 tabular-nums">{india && c.offer.regularInr ? money(c.offer.regularInr, 'INR') : money(c.offer.regularUsd, 'USD')}</s>}
                              </span>
                            ) : (
                              <span className="text-[14px] sm:text-[15px] font-semibold text-emerald-700">Included</span>
                            )}
                            <span className="flex items-center gap-2 text-[12px] text-gray-600">
                              {c.rating && (
                                <span className="inline-flex items-center gap-0.5 tabular-nums" aria-label={`Rated ${c.rating.average.toFixed(1)} out of 5 by ${c.rating.count}`}>
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                  <span className="font-semibold text-gray-900">{c.rating.average.toFixed(1)}</span>
                                  <span>({c.rating.count})</span>
                                </span>
                              )}
                              {c.priceUsd && c.previews ? (
                                <span className="hidden sm:inline-flex items-center gap-1 font-semibold text-primary-700 whitespace-nowrap">
                                  <Play className="w-3 h-3 fill-current" aria-hidden="true" /> {c.previews} previews<span className="sr-only"> lessons to watch before buying</span>
                                </span>
                              ) : null}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              )
            })}
            <Pagination page={pg.page} pages={pg.pages} onPage={pg.setPage} />
          </div>
        )}
      </div>
    </section>
  )
}
