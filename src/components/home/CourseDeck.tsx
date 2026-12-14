'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Mark } from '@/components/stage/Ring'
import type { DeckCard } from '@/data/home-course-deck'

/** The foot of every card: the logo, small and quiet, and where the card is in the deck. */
function Foot({ n, of }: { n: number; of: number }) {
  return (
    <div className="mt-auto pt-5 flex items-center justify-between gap-3 text-[12px] st-deck-quiet">
      <span className="inline-flex items-center gap-1.5 font-semibold tracking-[-0.005em]">
        <Mark size={18} glow={false} />
        Gennoor Tech
      </span>
      <span className="tabular-nums" aria-hidden="true">{n} / {of}</span>
    </div>
  )
}

function Body({ card }: { card: DeckCard }) {
  switch (card.kind) {
    case 'text':
      return <p className="mt-4 text-[15px] leading-[1.5]">{card.body}</p>
    case 'steps':
      return (
        <ol className="mt-4 relative space-y-[7px] pl-[18px] before:content-[''] before:absolute before:left-[3px] before:top-[6px] before:bottom-[6px] before:w-px before:bg-[var(--deck-line)]">
          {card.items.map(s => (
            <li key={s} className="relative flex items-center gap-3 text-[14.5px] leading-snug">
              <span className="st-deck-dot absolute -left-[18px]" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ol>
      )
    case 'numbers':
      return (
        <dl className="mt-4 space-y-1.5">
          {card.items.map(([num, what]) => (
            <div key={what} className="flex items-baseline gap-3">
              <dt className="st-deck-ink w-9 shrink-0 font-heading text-[22px] font-bold leading-none tabular-nums">{num}</dt>
              <dd className="text-[14.5px] leading-snug">{what}</dd>
            </div>
          ))}
        </dl>
      )
    case 'list':
      return (
        <ul className="mt-4 space-y-2.5">
          {card.items.map(s => (
            <li key={s} className="flex items-baseline gap-3 text-[14.5px] leading-snug">
              <span className="st-deck-sq relative top-[-2px]" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ul>
      )
    default:
      return null
  }
}

/**
 * The course carousel at the top of the home page: the cards of the course's LinkedIn carousel, as real
 * cards in a row that slides sideways (swipe on a phone, the arrows or the keyboard on a desktop). Every
 * card opens the course page. Nothing moves by itself.
 */
export default function CourseDeck({ title, line, href, cards }: { title: string; line: string; href: string; cards: DeckCard[] }) {
  const row = useRef<HTMLUListElement>(null)
  const [edge, setEdge] = useState<{ start: boolean; end: boolean }>({ start: true, end: false })

  const measure = useCallback(() => {
    const el = row.current
    if (!el) return
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    measure()
    const el = row.current
    if (!el) return
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => { el.removeEventListener('scroll', measure); window.removeEventListener('resize', measure) }
  }, [measure])

  const go = (dir: 1 | -1) => {
    const el = row.current
    if (!el) return
    const card = el.querySelector('li')
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth * 0.8
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * step, behavior: calm ? 'auto' : 'smooth' })
  }

  const arrow = 'hidden md:inline-flex w-10 h-10 items-center justify-center rounded-full bg-raised border border-gray-200 text-gray-700 hover:border-primary-600 hover:text-primary-600 disabled:opacity-40 disabled:pointer-events-none transition-colors'

  return (
    <section className="px-4 sm:px-6 pt-8 pb-4 lg:pt-11 lg:pb-6" aria-labelledby="course-deck">
      <div className="max-w-[1180px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 mb-6">
          <div className="max-w-[680px]">
            <p className="st-chip text-[13px] !min-h-[28px] !py-1 !px-3" style={{ '--dot': 'rgb(var(--primary-600))' } as React.CSSProperties}><i />New course</p>
            <h2 id="course-deck" className="font-heading mt-3 text-[clamp(22px,2.4vw,30px)] font-bold leading-[1.15] tracking-[-0.02em] text-gray-900">{title}</h2>
            <p className="mt-2 text-[15.5px] sm:text-[16.5px] leading-[1.5] text-gray-600">{line}</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label="Previous cards" aria-controls="course-deck-row" className={arrow}><ChevronLeft className="w-5 h-5" /></button>
            <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label="Next cards" aria-controls="course-deck-row" className={arrow}><ChevronRight className="w-5 h-5" /></button>
            <Link href={href} className="st-pill st-sm md:ml-2">View the course</Link>
          </div>
        </div>

        <div role="region" aria-roledescription="carousel" aria-label={`${title}, ${cards.length} cards`}>
          <ul
            id="course-deck-row"
            ref={row}
            tabIndex={0}
            aria-label="Swipe or use the arrow keys to see every card"
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory overscroll-x-contain pt-1 pb-4 -mx-4 px-4 sm:-mx-1 sm:px-1 scroll-px-4 sm:scroll-px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 rounded-[20px]"
          >
            {cards.map((c, i) => {
              const last = i === cards.length - 1
              return (
                <li
                  key={c.heading}
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${cards.length}`}
                  className="snap-start shrink-0 w-[80%] max-w-[300px] sm:w-[290px] lg:w-[calc((100%_-_48px)/4)] lg:max-w-none"
                >
                  {/* Every card opens the course. Only the last is a stop for the keyboard, so Tab does not walk through eight links to the same page. */}
                  <Link href={href} tabIndex={last ? 0 : -1} className="st-deck min-h-[372px] px-5 pt-7 pb-4 sm:px-6">
                    {'label' in c ? (
                      <div className="flex items-center gap-3">
                        <span className="st-deck-num" aria-hidden="true">{c.n}</span>
                        <span className="st-deck-label">{c.label}</span>
                      </div>
                    ) : null}
                    <h3 className={`font-heading st-deck-head font-bold tracking-[-0.015em] leading-[1.18] ${'label' in c ? 'mt-4 text-[21px]' : 'mt-3 text-[26px]'}`}>{c.heading}</h3>
                    <span className="st-deck-rule mt-4" aria-hidden="true" />
                    {c.kind === 'close' ? (
                      <>
                        <p className="mt-4 text-[15px] leading-[1.5] st-deck-quiet">{c.body}</p>
                        <span className="st-pill st-sm mt-5 self-start">{c.button} <ArrowRight className="w-4 h-4" aria-hidden="true" /></span>
                      </>
                    ) : c.kind === 'hook' ? (
                      <p className="mt-4 text-[15.5px] leading-[1.5] st-deck-quiet">{c.body}</p>
                    ) : (
                      <Body card={c} />
                    )}
                    <Foot n={i + 1} of={cards.length} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
