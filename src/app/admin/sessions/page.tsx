'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Sparkles, PenLine, Linkedin, ArrowUpRight, History } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Segmented, btn, small } from '@/components/admin/ui'
import { ListToolbar, useListView } from '@/components/admin/ListControls'

interface Ev { at: string; area: 'social' | 'blog' | 'linkedin'; title: string; detail: string; href?: string }
const AREAS = { social: { label: 'Social studio', icon: Sparkles, tone: 'bg-gray-100 text-gray-700' }, blog: { label: 'Blog studio', icon: PenLine, tone: 'bg-gray-100 text-gray-700' }, linkedin: { label: 'LinkedIn hub', icon: Linkedin, tone: 'bg-gray-100 text-gray-700' } } as const
const GAP_MS = 45 * 60 * 1000

interface Session { start: number; end: number; events: Ev[] }

export default function SessionsPage() {
  const [events, setEvents] = useState<Ev[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | Ev['area']>('all')

  useEffect(() => {
    fetch('/api/admin/sessions').then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) setError(j.error || `Failed (${r.status})`); else setEvents(j.events || []) }).catch(() => setError('Could not load. Check your connection and refresh.'))
  }, [])

  const byArea = useMemo(() => (events || []).filter(e => filter === 'all' || e.area === filter), [events, filter])
  const v = useListView(byArea, { date: e => e.at, text: e => `${e.title} ${e.detail}`, pageSize: 1000 })
  // A session is a run of activity with no gap longer than 45 minutes; sessions are grouped by day.
  const allDays = useMemo(() => {
    const list = v.filtered
    const sessions: Session[] = []
    for (const e of list) {
      const t = Date.parse(e.at)
      const last = sessions[sessions.length - 1]
      if (last && last.start - t <= GAP_MS) { last.events.push(e); last.start = t } else sessions.push({ start: t, end: t, events: [e] })
    }
    const byDay = new Map<string, Session[]>()
    for (const s of sessions) { const k = new Date(s.end).toDateString(); byDay.set(k, [...(byDay.get(k) || []), s]) }
    return [...byDay.entries()]
  }, [v.filtered])
  const DAYS = 5
  const [dp, setDp] = useState(0)
  useEffect(() => { setDp(0) }, [filter, v.q, v.range])
  const dpages = Math.max(1, Math.ceil(allDays.length / DAYS)), dat = Math.min(dp, dpages - 1)
  const days = allDays.slice(dat * DAYS, dat * DAYS + DAYS)

  const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <AdminPage title="Work history" description="What you did in the Social studio, Blog studio and LinkedIn hub, grouped into sittings. Press an item to pick up where you left off."
      info="A sitting is a run of activity with no gap longer than 45 minutes.">
      <div className="mb-3">
        <Segmented ariaLabel="Which studio" value={filter} onChange={setFilter}
          options={[{ key: 'all', label: 'Everything' }, ...(['social', 'blog', 'linkedin'] as const).map(k => ({ key: k, label: AREAS[k].label }))]} />
      </div>
      <ListToolbar v={v} noun="event" />
      <Notice tone="error">{error}</Notice>
      {!events && !error && <Loading rows={4} />}
      {events && allDays.length === 0 && <div className="rounded-xl border border-dashed border-gray-300 bg-raised"><EmptyState icon={History} title="Nothing here yet." hint="Work in the studios and each step shows up here." /></div>}
      <div className="space-y-6">
        {days.map(([day, sessions]) => (
          <section key={day}>
            <h2 className="text-xs font-semibold tracking-normal text-gray-500 mb-2">{new Date(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <div className="space-y-3">
              {sessions.map(s => {
                const areas = [...new Set(s.events.map(e => e.area))]
                return (
                  <div key={s.end} className="rounded-xl border border-gray-200 bg-raised overflow-hidden">
                    <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center gap-2 text-xs">
                      <span className="font-medium">{time(s.start)}{s.start !== s.end && ` – ${time(s.end)}`}</span>
                      <span className="text-gray-500">{s.events.length} item{s.events.length === 1 ? '' : 's'}</span>
                      <span className="ml-auto flex gap-1">{areas.map(a => <span key={a} className={`px-1.5 py-0.5 rounded text-xs ${AREAS[a].tone}`}>{AREAS[a].label}</span>)}</span>
                    </div>
                    <ul className="divide-y divide-gray-200 max-h-80 overflow-y-auto">
                      {s.events.map((e, i) => {
                        const A = AREAS[e.area].icon
                        const row = (
                          <div className="flex items-start gap-3 px-4 py-2.5 hover:bg-gray-50">
                            <span className={`mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center ${AREAS[e.area].tone}`}><A className="w-3.5 h-3.5" /></span>
                            <div className="min-w-0 flex-1"><div className="text-[13px] break-words">{e.title}</div><div className="text-xs text-gray-500 break-words">{time(Date.parse(e.at))} · {e.detail}</div></div>
                            {e.href && <ArrowUpRight className="w-3.5 h-3.5 text-gray-400 mt-1 shrink-0" />}
                          </div>
                        )
                        return <li key={i}>{e.href ? <Link href={e.href}>{row}</Link> : row}</li>
                      })}
                    </ul>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      {allDays.length > DAYS && (
        <div className="flex items-center justify-between pt-4 text-xs text-gray-500">
          <span>Days {dat * DAYS + 1}–{Math.min(allDays.length, dat * DAYS + DAYS)} of {allDays.length}</span>
          <div className="flex items-center gap-1.5"><button disabled={dat === 0} onClick={() => setDp(dat - 1)} className={`${btn} ${small}`}>Newer</button><span className="px-1.5">{dat + 1}/{dpages}</span><button disabled={dat >= dpages - 1} onClick={() => setDp(dat + 1)} className={`${btn} ${small}`}>Older</button></div>
        </div>
      )}
    </AdminPage>
  )
}
