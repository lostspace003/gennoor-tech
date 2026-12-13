'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ExternalLink, Loader2, Megaphone, Pencil, RotateCcw, Send, SkipForward, Undo2 } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, PowerSwitch, Segmented, Tile, btn, btnPrimary, field, label as fieldLabel, small } from '@/components/admin/ui'

/**
 * Admin -> Film campaign: the LinkedIn posts that go out with the two films.
 * Each one is posted from the founder's profile, then reposted by the company page with a short
 * line of its own. Everything here is read from /api/admin/campaign; the plan and the words are in
 * src/lib/promo-campaign.ts and src/data/linkedin-campaign-*.ts.
 */

type Target = 'member' | 'organization'
interface Run { status: 'done' | 'failed' | 'missed'; at: string; attempts: number; urn?: string; error?: string; commentError?: string }
interface Item {
  key: string; id: string; film: 'weekend' | 'overview'; shape: 'tall' | 'wide'; date: string; time: string
  slot: 'morning' | 'afternoon' | 'evening'; weekendDay: boolean; text: string; share: string
  preview: string; sharePreview: string; link: string; skip: boolean; edited: boolean
}
interface Data {
  enabled: boolean; today: string; start: string; cycle: number; cycleStart: string; nextCycleStart: string; cycleDays: number
  items: Item[]; runs: Record<string, Partial<Record<Target, Run>>>; log: { at: string; msg: string }[]; lastTick?: string
  health: Record<Target, { connected: boolean; days: number | null }>
}

const FILM = { weekend: 'AI Weekend film', overview: 'What we do film' } as const
const WHO = { member: 'Profile', organization: 'Company page' } as const
const VIDEO: Record<Item['film'], Record<Item['shape'], string>> = {
  weekend: { wide: '/videos/gennoor-ai-weekend.mp4', tall: '/media/videos/gennoor-ai-weekend-reel.mp4' },
  overview: { wide: '/videos/gennoor-what-we-do.mp4', tall: '/media/videos/gennoor-what-we-do-reel.mp4' },
}
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const hook = (text: string) => text.split('\n')[0].replace(/\*\*/g, '')
/** The post as LinkedIn shows it, near enough: the bold marks taken off, since this page cannot show LinkedIn's bold letters. */
const shown = (text: string) => text.replace(/\*\*/g, '')

export default function CampaignPage() {
  const [data, setData] = useState<Data | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [edit, setEdit] = useState<{ key: string; text: string; share: string } | null>(null)
  const [ask, setAsk] = useState<string | null>(null)
  const [show, setShow] = useState<'next' | 'sent' | 'all'>('next')
  const [film, setFilm] = useState<'both' | 'weekend' | 'overview'>('both')

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/campaign')
    if (r.ok) setData(await r.json())
    else setError('The campaign could not be read.')
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t) }, [load])

  async function call(method: 'POST' | 'PATCH', body: object, key: string) {
    setBusy(key); setError('')
    const r = await fetch('/api/admin/campaign', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok || j.ok === false) setError(j.error || (j.errors || []).join(' · ') || 'Something went wrong.')
    await load()
  }

  const sentOf = useCallback((d: Data, key: string) => d.runs[key]?.member?.status === 'done', [])
  const list = useMemo(() => {
    if (!data) return []
    return data.items.filter((i) => {
      if (film !== 'both' && i.film !== film) return false
      if (show === 'sent') return sentOf(data, i.key)
      if (show === 'next') return !sentOf(data, i.key) && i.date >= data.today
      return true
    })
  }, [data, film, show, sentOf])

  if (!data) return <AdminPage title="Film campaign on LinkedIn"><Notice tone="error">{error}</Notice>{!error && <Loading tiles={4} rows={4} label="Reading the campaign" />}</AdminPage>

  const sent = data.items.filter((i) => sentOf(data, i.key)).length
  const reposted = data.items.filter((i) => data.runs[i.key]?.organization?.status === 'done').length
  const nextUp = data.items.find((i) => !sentOf(data, i.key) && !i.skip && i.date >= data.today)

  return (
    <AdminPage title="Film campaign on LinkedIn"
      description="Each post goes out from your profile first; about half an hour later the company page reposts it with a short line of its own. The link is added as the first comment."
      info="The AI Weekend film goes out every second day, at a different time each time (morning, afternoon, evening). The film “What we do” goes out twice a week on the other days."
      meta={<>
        {(['member', 'organization'] as const).map((t) => {
          const h = data.health[t]
          const bad = !h.connected || (h.days ?? 0) < 1
          return <Pill key={t} tone={bad ? 'bad' : (h.days ?? 99) < 14 ? 'warn' : 'neutral'}>{WHO[t]}: {h.connected ? `signed in, ${h.days} days left` : 'not connected'}</Pill>
        })}
        {data.lastTick && <span>Last looked at {new Date(data.lastTick).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>}
        {data.today < data.start && <Pill tone="accent">Starts on {day(data.start)}</Pill>}
      </>}
      actions={<PowerSwitch what="Film campaign" on={data.enabled} busy={busy === 'power'} onChange={on => call('PATCH', { enabled: on }, 'power')} onLabel="Posting" />}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 mb-5">
        <Tile label="Next to go out" value={nextUp ? `${day(nextUp.date)}, ${nextUp.time}` : 'Nothing'} note={nextUp ? FILM[nextUp.film] : 'This cycle is finished'} />
        <Tile label="Sent from the profile" value={`${sent} of ${data.items.length}`} note="in this cycle" />
        <Tile label="Reposted by the page" value={`${reposted} of ${sent}`} note="of those sent" />
        <Tile label="This cycle" value={<span className="text-base">{day(data.cycleStart)} to {day(new Date(Date.parse(`${data.nextCycleStart}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10))}</span>} note={`Then it starts again on ${day(data.nextCycleStart)}`} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Which posts" value={show} onChange={setShow} options={[{ key: 'next', label: 'Coming up' }, { key: 'sent', label: 'Sent' }, { key: 'all', label: 'Whole cycle' }]} />
        <Segmented ariaLabel="Which film" value={film} onChange={setFilm} options={[{ key: 'both', label: 'Both films' }, { key: 'weekend', label: 'AI Weekend' }, { key: 'overview', label: 'What we do' }]} />
      </div>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>

      <div className="rounded-xl border border-gray-200 bg-raised divide-y divide-gray-200 max-h-[70vh] overflow-y-auto">
        {list.length === 0 && <EmptyState icon={Megaphone} title={show === 'next' ? 'Nothing is waiting to go out.' : 'No post here.'} />}
        {list.map((i) => {
          const runs = data.runs[i.key] || {}
          const isOpen = open === i.key
          const isSent = sentOf(data, i.key)
          return (
            <div key={i.key} className={`px-4 py-3 ${i.skip ? 'opacity-50' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`w-[104px] shrink-0 font-medium ${i.date === data.today ? 'text-primary-700' : 'text-gray-900'}`}>{i.date === data.today ? 'Today' : day(i.date)}</span>
                <span className="w-[126px] shrink-0 whitespace-nowrap text-gray-600">{i.time} <span className="text-gray-500">{i.slot}</span></span>
                <Pill tone={i.film === 'weekend' ? 'warn' : 'accent'}>{FILM[i.film]}</Pill>
                {i.weekendDay && <Pill>weekend voice</Pill>}
                <button onClick={() => setOpen(isOpen ? null : i.key)} aria-expanded={isOpen} className="min-w-0 flex-1 basis-[260px] text-left font-medium text-gray-900 hover:underline break-words">{hook(i.preview)}</button>
                {i.edited && <span className="text-xs text-gray-500">edited</span>}
                {i.skip && <span className="text-xs text-gray-500">left out</span>}
                <span className="ml-auto flex flex-wrap items-center gap-1.5">
                  {(['member', 'organization'] as const).map((t) => {
                    const r = runs[t]
                    const tone = !r ? 'bg-gray-100 text-gray-600' : r.status === 'done' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    const label = !r ? (t === 'member' ? 'to post' : 'to repost') : r.status === 'done' ? (t === 'member' ? 'posted' : 'reposted') : r.status
                    return r?.urn
                      ? <a key={t} href={`https://www.linkedin.com/feed/update/${r.urn}`} target="_blank" rel="noreferrer" className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${tone}`}>{WHO[t]} {label}<ExternalLink className="w-3 h-3" /></a>
                      : <span key={t} title={r?.error} className={`px-2 py-0.5 rounded-full text-xs ${tone}`}>{WHO[t]} {label}</span>
                  })}
                  {!isSent && (
                    ask === i.key ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                        Post it now?
                        <button onClick={async () => { setAsk(null); await call('POST', { key: i.key, action: 'post-now' }, `now${i.key}`) }} className={`${btnPrimary} ${small}`}>Yes, post</button>
                        <button onClick={() => setAsk(null)} className={`${btn} ${small}`}>No</button>
                      </span>
                    ) : (
                      <>
                        <button title="Post now" aria-label="Post now" onClick={() => setAsk(i.key)} className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900">{busy === `now${i.key}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
                        <button title={i.skip ? 'Put back' : 'Leave this one out'} aria-label={i.skip ? 'Put back' : 'Leave this one out'} onClick={() => call('POST', { key: i.key, action: i.skip ? 'unskip' : 'skip' }, `skip${i.key}`)} className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900">{i.skip ? <RotateCcw className="w-4 h-4" /> : <SkipForward className="w-4 h-4" />}</button>
                        <button title="Change the words" aria-label="Change the words" onClick={() => { setOpen(i.key); setEdit({ key: i.key, text: i.text, share: i.share }) }} className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"><Pencil className="w-4 h-4" /></button>
                      </>
                    )
                  )}
                </span>
              </div>

              {isOpen && (
                <div className={`mt-3 grid gap-4 ${i.shape === 'tall' ? 'lg:grid-cols-[220px_1fr]' : 'lg:grid-cols-[minmax(0,400px)_1fr]'}`}>
                  <div>
                    <video src={VIDEO[i.film][i.shape]} controls muted playsInline preload="metadata" className="w-full rounded-lg border border-gray-200 bg-black" />
                    <div className="mt-1 text-xs text-gray-500">{i.shape === 'tall' ? 'The tall film (reads best on a phone)' : 'The wide film'}</div>
                  </div>
                  {edit?.key === i.key ? (
                    <div className="min-w-0">
                      <label className={fieldLabel}>Your post. The first line, between two pairs of stars, is the bold opening. {'{when}'} and {'{dates}'} become the next AI Weekend dates.</label>
                      <textarea value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} rows={14} className={`${field} font-mono`} />
                      <label className={`${fieldLabel} mt-3`}>The short line the company page adds when it reposts</label>
                      <textarea value={edit.share} onChange={(e) => setEdit({ ...edit, share: e.target.value })} rows={2} className={field} />
                      <p className="mt-1 text-xs text-gray-500">Changed words are kept for every time this post comes round. No price, and nothing called &ldquo;free&rdquo;.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={async () => { await call('POST', { key: i.key, action: 'text', text: edit.text, share: edit.share }, `text${i.key}`); setEdit(null) }} className={`${btnPrimary} ${small}`}>{busy === `text${i.key}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}Save</button>
                        {i.edited && <button onClick={async () => { await call('POST', { key: i.key, action: 'reset' }, `reset${i.key}`); setEdit(null) }} className={`${btn} ${small}`}><Undo2 className="w-4 h-4" />Back to the written words</button>}
                        <button onClick={() => setEdit(null)} className={`${btn} ${small}`}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="min-w-0 space-y-3">
                      <div>
                        <div className="text-xs font-semibold text-gray-500">Your post, as it goes out</div>
                        <pre className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-900 font-sans max-h-80 overflow-auto">{shown(i.preview)}</pre>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-500">First comment, from your profile</div>
                        <div className="mt-1 text-sm text-gray-800 break-all">{i.film === 'weekend' ? 'To enroll in the AI Weekend, reserve your seat here: ' : 'See it on the website: '}{i.link}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-gray-500">The company page, when it reposts</div>
                        <div className="mt-1 text-sm text-gray-800 break-words">{i.sharePreview}</div>
                      </div>
                      {(runs.member?.error || runs.organization?.error || runs.member?.commentError) && (
                        <div className="text-xs text-red-700 break-words">{[runs.member?.error && `Profile: ${runs.member.error}`, runs.member?.commentError && `Link comment: ${runs.member.commentError}`, runs.organization?.error && `Company page: ${runs.organization.error}`].filter(Boolean).join(' · ')}</div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {data.log.length > 0 && (
        <details className="mt-4 rounded-xl border border-gray-200 bg-raised px-4 py-3 text-xs text-gray-600">
          <summary className="cursor-pointer text-sm font-medium text-gray-900">What it has done</summary>
          <ul className="mt-2 space-y-1">{data.log.map((l, k) => <li key={k}><span className="text-gray-500">{new Date(l.at).toLocaleString('en-GB')}</span> {l.msg}</li>)}</ul>
        </details>
      )}
    </AdminPage>
  )
}
