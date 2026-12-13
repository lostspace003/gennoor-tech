'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Send, SkipForward, RotateCcw, Pencil, Check, ExternalLink } from 'lucide-react'
import { AdminPage, Loading, Notice, Pill, PowerSwitch, btn, btnPrimary, field, small } from '@/components/admin/ui'

interface Item { id: string; date: string; time: string; code: string; course: string; topic: string; title: string; text: string; comment?: string; url: string; skip: boolean; edited: boolean }
interface Run { status: 'done' | 'failed' | 'missed'; at: string; attempts: number; urn?: string; error?: string }
interface Data {
  enabled: boolean; items: Item[]; runs: Record<string, Partial<Record<'organization' | 'member', Run>>>; log: { at: string; msg: string }[]; lastTick?: string
  health: { member: { connected: boolean; days: number | null }; organization: { connected: boolean; days: number | null } }
}

const TARGET = { organization: 'Company page', member: 'Profile' } as const
const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
const fmtDate = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function VideoSeriesPage() {
  const [data, setData] = useState<Data | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [showPast, setShowPast] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/video-series')
    if (r.ok) setData(await r.json())
    else setError('Could not load the series.')
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t) }, [load])

  async function call(method: 'POST' | 'PATCH', body: object, key: string) {
    setBusy(key); setError('')
    const r = await fetch('/api/admin/video-series', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok || j.ok === false) setError(j.error || (j.errors || []).join(' · ') || 'Something went wrong.')
    await load()
  }

  if (!data) return <AdminPage title="Claude cert video series" description="One narrated flow video a day at 10:00 India time, on the company page and the profile."><Notice tone="error">{error}</Notice>{!error && <Loading rows={5} />}</AdminPage>

  const today = todayIST()
  const list = data.items.filter(i => showPast || i.date >= today || !isPosted(data, i.id))
  const done = data.items.filter(i => isPosted(data, i.id)).length

  return (
    <AdminPage title="Claude cert video series" description="One narrated flow video a day at 10:00 India time, on the company page and the profile."
      meta={<>
        <span>{done} of {data.items.length} posted</span>
        {(['organization', 'member'] as const).map(t => {
          const h = data.health[t]
          const bad = !h.connected || (h.days ?? 0) < 1
          return <Pill key={t} tone={bad ? 'bad' : (h.days ?? 99) < 14 ? 'warn' : 'neutral'}>{TARGET[t]}: {h.connected ? `sign-in good for ${h.days} more days` : 'not connected'}</Pill>
        })}
        {data.lastTick && <span>Last checked {new Date(data.lastTick).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>}
      </>}
      actions={<PowerSwitch what="Video series" on={data.enabled} busy={busy === 'power'} onChange={on => call('PATCH', { enabled: on }, 'power')} onLabel="Posting" />}>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 className="text-sm font-semibold tracking-normal text-gray-900">{showPast ? 'Every video' : 'Coming up'}</h2>
        <label className="inline-flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" className="rounded border-gray-300" checked={showPast} onChange={e => setShowPast(e.target.checked)} />Show posted</label>
      </div>

      <div className="rounded-xl border border-gray-200 bg-raised divide-y divide-gray-200">
        {list.map(i => {
          const runs = data.runs[i.id] || {}
          const isOpen = open === i.id
          return (
            <div key={i.id} className={`px-4 py-3 ${i.skip ? 'opacity-50' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`w-24 shrink-0 font-medium ${i.date === today ? 'text-primary-700' : 'text-gray-900'}`}>{i.date === today ? 'Today' : fmtDate(i.date)}</span>
                <Pill>{i.code}</Pill>
                <button onClick={() => setOpen(isOpen ? null : i.id)} aria-expanded={isOpen} className="font-medium text-gray-900 text-left hover:underline min-w-0 truncate">{i.topic}</button>
                {i.edited && <span className="text-xs text-gray-500">edited</span>}
                <span className="ml-auto flex flex-wrap items-center gap-1.5">
                  {(['organization', 'member'] as const).map(t => {
                    const r = runs[t]
                    const tone = !r ? 'bg-gray-100 text-gray-600' : r.status === 'done' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                    const label = !r ? 'scheduled' : r.status === 'done' ? 'posted' : r.status
                    return r?.urn
                      ? <a key={t} href={`https://www.linkedin.com/feed/update/${r.urn}`} target="_blank" rel="noreferrer" className={`px-2 py-0.5 rounded-full text-xs inline-flex items-center gap-1 ${tone}`}>{TARGET[t]} {label}<ExternalLink className="w-3 h-3" /></a>
                      : <span key={t} title={r?.error} className={`px-2 py-0.5 rounded-full text-xs ${tone}`}>{TARGET[t]} {label}</span>
                  })}
                  {!isPosted(data, i.id) && <>
                    <button title="Post now" onClick={() => call('POST', { id: i.id, action: 'post-now' }, 'now' + i.id)} aria-label="Post now" className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900">{busy === 'now' + i.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
                    <button title={i.skip ? 'Put back' : 'Skip'} onClick={() => call('POST', { id: i.id, action: i.skip ? 'unskip' : 'skip' }, 'skip' + i.id)} aria-label={i.skip ? 'Put back' : 'Skip'} className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900">{i.skip ? <RotateCcw className="w-4 h-4" /> : <SkipForward className="w-4 h-4" />}</button>
                    <button title="Edit post" onClick={() => { setOpen(i.id); setEdit({ id: i.id, text: i.text }) }} aria-label="Edit post" className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900"><Pencil className="w-4 h-4" /></button>
                  </>}
                </span>
              </div>
              {isOpen && (
                <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
                  <video src={`/media/cert-flows/${i.id}.mp4`} controls muted playsInline preload="metadata" className="w-full rounded-lg border border-gray-200" />
                  {edit?.id === i.id ? (
                    <div>
                      <textarea value={edit.text} onChange={e => setEdit({ id: i.id, text: e.target.value })} rows={14} className={`${field} font-mono`} />
                      <div className="mt-2 flex gap-2">
                        <button onClick={async () => { await call('POST', { id: i.id, action: 'text', text: edit.text }, 'text' + i.id); setEdit(null) }} className={`${btnPrimary} ${small}`}>{busy === 'text' + i.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}Save</button>
                        <button onClick={() => setEdit(null)} className={`${btn} ${small}`}>Cancel</button>
                      </div>
                    </div>
                  ) : <div><pre className="whitespace-pre-wrap break-words text-sm text-gray-800 font-sans max-h-80 overflow-auto">{i.text}</pre>{i.comment && <div className="mt-2 text-xs text-gray-600 break-words"><span className="font-semibold">First comment:</span> {i.comment}</div>}</div>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {data.log.length > 0 && (
        <details className="mt-4 rounded-xl border border-gray-200 bg-raised px-4 py-3 text-xs text-gray-600">
          <summary className="cursor-pointer text-sm font-medium text-gray-900">Activity</summary>
          <ul className="mt-2 space-y-1">{data.log.map((l, k) => <li key={k}><span className="text-gray-500">{new Date(l.at).toLocaleString('en-GB')}</span> {l.msg}</li>)}</ul>
        </details>
      )}
    </AdminPage>
  )
}

function isPosted(d: Data, id: string) { const r = d.runs[id] || {}; return r.organization?.status === 'done' && r.member?.status === 'done' }
