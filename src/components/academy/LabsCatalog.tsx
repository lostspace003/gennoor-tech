'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Filter, Layers, Play, Star, X } from 'lucide-react'
import { money } from '@/lib/money'
import { useIndia } from '@/hooks/useIndia'
import { FilterBar, Pagination, usePage, type SortKey } from './CatalogControls'
import type { LmsCourseCard } from '@/lib/lms'
import PromoPlayer from './PromoPlayer'
import { OfferRibbon } from './Offer'
import { EMPTY_CUSTOM, TRACKS, mergedOptions, type CustomTaxonomy } from '@/lib/lms-taxonomy'

export default function LabsCatalog({ courses, custom = EMPTY_CUSTOM }: { courses: LmsCourseCard[]; custom?: CustomTaxonomy }) {
  // built-in options plus the ones the admin created
  const opt = useMemo(() => mergedOptions(custom), [custom])
  const KINDS = opt.kinds
  const KIND_LABEL: Record<string, string> = Object.fromEntries(KINDS.map(k => [k.id, k.label]))
  const india = useIndia()
  const [vendor, setVendor] = useState('all')
  const [kind, setKind] = useState('all')
  const [area, setArea] = useState('all')
  const [level, setLevel] = useState('all')
  const [topic, setTopic] = useState('all')
  const [domain, setDomain] = useState('all')
  const [sort, setSort] = useState<SortKey>('default')
  const [desc, setDesc] = useState(false)
  // Slug of the card playing its preview in place. One at a time.
  const [preview, setPreview] = useState<string | null>(null)

  // /studio?company=Claude (linked from the Claude page) opens with that company selected
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('company')
    if (c) setVendor(c)
  }, [])

  // Only offer what exists: a chip never leads to an empty page.
  const inOrder = (order: readonly string[], have: string[]) => [...order.filter(o => have.includes(o)), ...have.filter(h => h && !order.includes(h))]
  const uniq = (xs: string[]) => Array.from(new Set(xs))
  const vendors = useMemo(() => inOrder(opt.vendors, uniq(courses.map(c => c.vendor))), [courses, opt])
  const levels = useMemo(() => inOrder(opt.levels, uniq(courses.map(c => c.level))), [courses, opt])
  const topics = useMemo(() => opt.topics.filter(t => courses.some(c => c.topics.includes(t))), [courses, opt])
  const domains = useMemo(() => opt.domains.filter(d => courses.some(c => c.domains.includes(d))), [courses, opt])
  const kinds = useMemo(() => KINDS.filter(k => courses.some(c => c.kind === k.id)), [courses, KINDS])
  const areas = useMemo(() => TRACKS.filter(t => courses.some(c => c.track === t.id)), [courses])

  const filtered = courses.filter(c =>
    (vendor === 'all' || c.vendor === vendor) &&
    (kind === 'all' || c.kind === kind) &&
    (area === 'all' || c.track === area) &&
    (level === 'all' || c.level === level) &&
    (topic === 'all' || c.topics.includes(topic)) &&
    (domain === 'all' || c.domains.includes(domain)),
  )
  const activeCount = [vendor, kind, area, level, topic, domain].filter(v => v !== 'all').length
  const reset = () => { setVendor('all'); setKind('all'); setArea('all'); setLevel('all'); setTopic('all'); setDomain('all') }

  // Default order: certification prep, then projects, then use cases. Alphabetical / date sorts run across all types.
  const ordered = useMemo(() => {
    const list = sort === 'default' ? KINDS.flatMap(k => filtered.filter(c => c.kind === k.id)) : [...filtered]
    if (sort === 'alpha') list.sort((x, y) => x.title.localeCompare(y.title))
    if (sort === 'date') list.sort((x, y) => (x.updatedAt || '').localeCompare(y.updatedAt || ''))
    if (sort !== 'default' && desc) list.reverse()
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendor, kind, area, level, topic, domain, courses, sort, desc, KINDS])
  const pg = usePage(`${vendor}|${kind}|${area}|${level}|${topic}|${domain}|${sort}|${desc}`, ordered.length, 12)
  const pageItems = ordered.slice(pg.start, pg.end)
  // A preview stops when its card leaves the page, so it never comes back playing with sound.
  const previewShown = pageItems.some(c => c.slug === preview)
  useEffect(() => { if (preview && !previewShown) setPreview(null) }, [preview, previewShown])
  const grouped = useMemo(
    () => KINDS.map(k => ({ id: k.id as string, label: k.label as string, items: pageItems.filter(c => c.kind === k.id) })).filter(g => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ordered, pg.page],
  )
  const KIND_LINE: Record<string, string> = {
    certification: 'Prepare for the exam and build the real thing',
    project: 'Build one real project from start to finish',
    course: 'One business problem, taught end to end',
  }

  return (
    <section className="section-padding relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6 sm:mb-10">
          <h2 className="font-heading text-3xl lg:text-4xl font-extrabold tracking-tight text-gray-900 mb-3">Available Courses</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            {courses.length} video courses: certification prep, projects and use cases. Filter by type, company, level or topic.
          </p>
        </div>

        <div id="catalog-top" />
        <FilterBar
          quickKey="kind"
          activeCount={activeCount}
          onReset={reset}
          sort={sort}
          desc={desc}
          onSort={s => { setSort(s); setDesc(s === 'date') }}
          onDirection={() => setDesc(d => !d)}
          phoneSheet
          resultCount={filtered.length}
          groups={[
            { key: 'kind', label: 'Type', allLabel: 'All types', value: kind, onChange: setKind, options: kinds.map(k => ({ id: k.id, label: k.label })) },
            ...(areas.length > 0 ? [{ key: 'area', label: 'Area', allLabel: 'All areas', value: area, onChange: setArea, options: areas.map(t => ({ id: t.id as string, label: t.label as string })) }] : []),
            ...(vendors.length > 1 ? [{ key: 'vendor', label: 'Company', allLabel: 'All companies', value: vendor, onChange: setVendor, options: vendors.map(v => ({ id: v, label: v })) }] : []),
            ...(levels.length > 1 ? [{ key: 'level', label: 'Level', allLabel: 'All levels', value: level, onChange: setLevel, options: levels.map(l => ({ id: l, label: l })) }] : []),
            ...(topics.length > 0 ? [{ key: 'topic', label: 'Topic', allLabel: 'All topics', value: topic, onChange: setTopic, options: topics.map(t => ({ id: t as string, label: t as string })) }] : []),
            ...(domains.length > 0 ? [{ key: 'domain', label: 'Industry', allLabel: 'All industries', value: domain, onChange: setDomain, options: domains.map(d => ({ id: d as string, label: d as string })) }] : []),
          ]}
        />

        <div className="max-w-6xl mx-auto -mt-3 sm:mt-0 mb-4 sm:mb-6 text-[13px] sm:text-sm text-gray-600 text-center">
          {filtered.length === courses.length ? `${courses.length} courses` : `${filtered.length} of ${courses.length} courses match`}{ordered.length > 12 ? `, showing ${pg.start + 1}-${Math.min(pg.end, ordered.length)}` : ''}
        </div>

        {filtered.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-10">
            <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
              <Filter className="w-6 h-6 text-gray-400" />
            </div>
            <p className="text-gray-700 font-semibold mb-2">
              {vendor !== 'all' && courses.every(c => c.vendor === vendor ? false : true) ? `${vendor} courses are coming soon` : 'No courses match these filters'}
            </p>
            <p className="text-sm text-gray-500 mb-5">Try removing a filter, or show everything.</p>
            <button type="button" onClick={reset} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl text-primary-600 bg-primary-50 hover:bg-primary-100 transition-colors">
              <X className="w-4 h-4" />
              Clear filters
            </button>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto space-y-8 sm:space-y-12">
            {grouped.map((group, gi) => (
              <div key={group.id}>
                <div className="flex items-center gap-3 mb-3 sm:mb-6">
                  <span className="st-ico" style={{ ['--s' as string]: '32px' }} aria-hidden="true">
                    <Layers fill="none" stroke="currentColor" strokeWidth={1.9} />
                  </span>
                  <div>
                    <h3 className="font-heading text-lg font-bold text-gray-900">{group.label}</h3>
                    <p className="text-xs text-gray-600">{KIND_LINE[group.id]} · {group.items.length} course{group.items.length > 1 ? 's' : ''}</p>
                  </div>
                </div>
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
            ))}
            <Pagination page={pg.page} pages={pg.pages} onPage={pg.setPage} />
          </div>
        )}
      </div>
    </section>
  )
}
