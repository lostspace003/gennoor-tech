'use client'

import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Sparkles, ImagePlus } from 'lucide-react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import { AdminPage, EmptyState, Loading, Notice, Pill, Section, Segmented, ask, btn, btnGhost, btnPrimary, field, label, small } from '@/components/admin/ui'

interface Kind { id: string; label: string; hint: string }
interface Ev {
  id: string; kind: string; title: string; description: string; startsAt: string; durationMinutes: number; capacity?: number
  teamsJoinUrl?: string; linkedinEventId?: string; hasImage?: boolean; cancelled?: boolean; url: string; registrations: { name: string; email: string; company?: string; at: string }[]
}


export default function EventsPage() {
  const [events, setEvents] = useState<Ev[] | null>(null)
  const [kinds, setKinds] = useState<Kind[]>([])
  const [graph, setGraph] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState('')
  const [at, setAt] = useState('')
  const [cover, setCover] = useState<File | null>(null)
  // Most events are still ahead, so the choice is upcoming or past rather than the last week or month
  const [whenShown, setWhenShown] = useState<'upcoming' | 'past' | 'all'>('all')
  const shown = (events ?? []).filter(e => whenShown === 'all' || (whenShown === 'upcoming' ? Date.parse(e.startsAt) >= Date.now() : Date.parse(e.startsAt) < Date.now()))
  const v = useListView(shown, { text: e => `${e.title} ${e.kind} ${e.description} ${e.registrations.map(r => `${r.name} ${r.email} ${r.company || ''}`).join(' ')}`, pageSize: 15 })
  async function uploadCover(id: string, file: File) {
    const fd = new FormData(); fd.append('id', id); fd.append('file', file)
    const r = await fetch('/api/admin/events/image', { method: 'POST', body: fd })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { setError(j.error || 'Image upload failed.'); return false }
    return true
  }
  const when = () => (at ? { at: new Date(at).toISOString() } : {})
  const [f, setF] = useState({ kind: 'webinar', idea: '', title: '', description: '', startsAt: '', durationMinutes: 60, capacity: '' })

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/events').catch(() => null)
    if (!r?.ok) { setError(`Could not load (${r?.status ?? 'offline'})`); return }
    const j = await r.json()
    setEvents(j.events); setKinds(j.kinds); setGraph(j.graph)
  }, [])
  useEffect(() => { load() }, [load])

  async function call(action: string, extra: Record<string, unknown> = {}, label = action) {
    setBusy(label); setError(''); setNotice('')
    const r = await fetch('/api/admin/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) { setError(j.error || 'Failed'); return null }
    return j
  }

  async function draft() {
    const j = await call('draft', { idea: f.idea, kind: f.kind })
    if (j) setF({ ...f, title: j.title, description: j.description })
  }
  async function create() {
    const j = await call('create', { ...f, startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : '', capacity: f.capacity ? Number(f.capacity) : undefined })
    if (j && cover) { const ok = await uploadCover(j.event.id, cover); if (!ok) setNotice('Event created, but the cover image did not upload. Add it from Details.') }
    if (j) { setCover(null); if (!cover) setNotice(j.note || 'Event created with a Teams link. Publish it to LinkedIn next.'); setF({ ...f, idea: '', title: '', description: '' }); load() }
  }

  const upcoming = (events ?? []).filter(e => !e.cancelled && Date.parse(e.startsAt) >= Date.now()).length
  return (
    <AdminPage title="Events" width="form"
      description="Create a webinar or workshop with a Microsoft Teams link, then publish it as a LinkedIn Event and announce it."
      info="Visitors register on a public page and get the Teams link by email."
      meta={events && <span>{upcoming} upcoming · {events.length} in all</span>}>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {!graph && <Notice tone="warning">Microsoft Graph is not set up, so Teams links cannot be created.</Notice>}

      <Section title="New event" className="mb-5">
        <div className="space-y-3">
          <div>
            <span className={label}>Kind</span>
            <Segmented ariaLabel="Kind of event" value={f.kind} onChange={k => setF({ ...f, kind: k })} options={kinds.map(k => ({ key: k.id, label: <span title={k.hint}>{k.label}</span> }))} />
          </div>
          <div>
            <label className={label} htmlFor="ev-idea">Start from a line (optional)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input id="ev-idea" className={field} placeholder="For example: hands-on Copilot Studio agents for HR teams" value={f.idea} onChange={e => setF({ ...f, idea: e.target.value })} />
              <button disabled={!!busy || !f.idea} onClick={draft} className={btn}><Sparkles className="w-3.5 h-3.5" />{busy === 'draft' ? 'Writing…' : 'Write it for me'}</button>
            </div>
          </div>
          <div>
            <label className={label} htmlFor="ev-title">Title</label>
            <input id="ev-title" className={field} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="ev-desc">Description</label>
            <textarea id="ev-desc" className={field} rows={5} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label className={label} htmlFor="ev-start">Starts</label><input id="ev-start" type="datetime-local" className={field} value={f.startsAt} onChange={e => setF({ ...f, startsAt: e.target.value })} /></div>
            <div><label className={label} htmlFor="ev-mins">Minutes</label><input id="ev-mins" type="number" min={15} className={field} value={f.durationMinutes} onChange={e => setF({ ...f, durationMinutes: Number(e.target.value) })} /></div>
            <div><label className={label} htmlFor="ev-seats">Seats (optional)</label><input id="ev-seats" type="number" min={1} className={field} value={f.capacity} onChange={e => setF({ ...f, capacity: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className={`${btn} cursor-pointer`}><ImagePlus className="w-3.5 h-3.5" /><span className="truncate max-w-[16rem]">{cover ? `Cover: ${cover.name}` : 'Add a cover image (optional)'}</span><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => setCover(e.target.files?.[0] || null)} /></label>
            <button disabled={!!busy || !f.title || !f.startsAt} onClick={create} className={btnPrimary}>{busy === 'create' ? 'Creating…' : 'Create event with a Teams link'}</button>
          </div>
        </div>
      </Section>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-gray-600">
        <span>Post to LinkedIn</span>
        <input type="datetime-local" aria-label="When the LinkedIn buttons post" className={`${field} !w-auto !py-1.5 !text-xs`} value={at} onChange={e => setAt(e.target.value)} />
        <span className="text-gray-500">{at ? 'at that time' : 'now, or pick a time'}</span>
        {at && <button className={`${btnGhost} ${small}`} onClick={() => setAt('')}>Post now instead</button>}
      </div>
      {!events ? <Loading rows={3} label="Loading the events" /> : (
        <>
        <ListToolbar v={v} noun="event">
          <Segmented ariaLabel="When" value={whenShown} onChange={setWhenShown} options={[{ key: 'all', label: 'All' }, { key: 'upcoming', label: 'Upcoming' }, { key: 'past', label: 'Past' }]} />
        </ListToolbar>
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-raised">
          {v.rows.length === 0 && <li>{events.length ? <EmptyState title="No event matches that search." /> : <EmptyState icon={CalendarDays} title="No events yet." hint="Create the first one above." />}</li>}
          {v.rows.map(e => (
            <li key={e.id} className="px-4 py-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-900 flex flex-wrap items-center gap-2"><span className="break-words">{e.title}</span>{e.cancelled && <Pill tone="bad">Cancelled</Pill>}{e.linkedinEventId && <Pill tone="accent">On LinkedIn</Pill>}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{new Date(e.startsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {e.kind} · {e.registrations.length}{e.capacity ? ` of ${e.capacity}` : ''} registered{e.teamsJoinUrl ? ' · Teams link ✓' : ''}{e.hasImage ? ' · cover ✓' : ''}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button className={`${btn} ${small}`} disabled={!!busy || !!e.linkedinEventId || e.cancelled} onClick={async () => { if (await call('linkedin', { id: e.id, ...when() }, `li-${e.id}`)) { setNotice(at ? 'Scheduled. It goes out at that time.' : 'Published as a LinkedIn Event.'); load() } }}>{busy === `li-${e.id}` ? 'Publishing…' : 'LinkedIn event'}</button>
                  <button className={`${btn} ${small}`} disabled={!!busy || e.cancelled} onClick={async () => { const j = await call('announce', { id: e.id, as: 'organization', ...when() }, `an-${e.id}`); if (j) setNotice(at ? 'Announcement scheduled.' : 'Announcement posted to the page.') }}>{busy === `an-${e.id}` ? 'Posting…' : 'Announce'}</button>
                  <button className={`${btnGhost} ${small}`} aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? '' : e.id)}>{open === e.id ? 'Hide' : 'Details'}</button>
                </div>
              </div>
              {open === e.id && (
                <div className="mt-3 rounded-lg bg-gray-50 p-3 text-xs space-y-1.5 text-gray-700">
                  <div>Registration page: <a className="text-primary-700 underline break-all" href={e.url} target="_blank" rel="noreferrer">{e.url}</a></div>
                  {e.teamsJoinUrl && <div>Teams link: <a className="text-primary-700 underline" href={e.teamsJoinUrl} target="_blank" rel="noreferrer">open</a></div>}
                  <div className="font-medium text-gray-900 pt-1">{e.registrations.length ? `Registered (${e.registrations.length})` : 'Nobody has registered yet.'}</div>
                  {e.registrations.length > 0 && <div className="max-h-40 overflow-auto space-y-0.5">{e.registrations.map(r => <div key={r.email} className="break-words">{r.name} · {r.email}{r.company ? ` · ${r.company}` : ''}</div>)}</div>}
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    <label className={`${btn} ${small} cursor-pointer`}>{e.hasImage ? 'Replace cover' : 'Upload cover'}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async ev => { const f2 = ev.target.files?.[0]; ev.target.value = ''; if (f2 && await uploadCover(e.id, f2)) { setNotice('Cover image saved. It is used on the registration page and in LinkedIn posts you publish from now on.'); load() } }} /></label>
                    {!e.cancelled && <button className={`${btn} ${small}`} onClick={async () => { if (await ask({ title: `Cancel "${e.title}"?`, body: 'The event is marked cancelled. Its page and registrations stay.', yes: 'Cancel event', no: 'Keep it' }) && await call('cancel', { id: e.id })) load() }}>Cancel event</button>}
                    <button className={`${btn} ${small} hover:!border-red-300 hover:!text-red-700`} onClick={async () => { if (await ask({ title: `Delete "${e.title}"?`, body: 'The event and its registrations are removed for good.', yes: 'Delete', danger: true }) && await call('delete', { id: e.id })) load() }}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
        <Pager v={v} />
        </>
      )}
    </AdminPage>
  )
}
