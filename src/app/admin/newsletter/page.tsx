'use client'

import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, Loader2, MailCheck, RefreshCw, Send, Users } from 'lucide-react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import { AdminPage, Loading, Notice, Tile, btn, btnPrimary as primary } from '@/components/admin/ui'

interface Person { email: string; since: string; source: string }
interface Done { issue: string; slugs: string[]; sent: number; finishedAt: string; note?: string }
interface Data {
  people: Person[]
  signedUp: number
  waitingToConfirm: number
  stopped: number
  upcoming: { issue: string; goesAt: string; posts: { slug: string; title: string; date: string }[] }
  current: { issue: string; sent: number; waiting: number; startedAt: string } | null
  history: Done[]
  preview: { subject: string; html: string } | null
  limits: { perHour: number; perTick: number }
  setUp: boolean
}

const day = (iso: string) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: iso.length === 10 ? 'UTC' : 'Asia/Kolkata' }) : '')
const dayTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

/** The weekly email of new posts: who gets it, what goes next, what has gone. */
export default function NewsletterPage() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const vp = useListView(data?.people ?? [], { date: p => p.since, text: p => `${p.email} ${p.source}`, pageSize: 25 })
  const vh = useListView(data?.history ?? [], { date: h => h.finishedAt || h.issue, pageSize: 10 })

  const load = useCallback(async () => {
    setError('')
    const r = await fetch('/api/admin/newsletter').catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) { setError(j.error || `Could not load (${r?.status ?? 'offline'})`); return }
    setData(j)
  }, [])
  useEffect(() => { load() }, [load])

  async function test() {
    setBusy(true); setError(''); setNotice('')
    const r = await fetch('/api/admin/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'test' }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (!r?.ok) { setError(j.error || 'The test email could not be sent'); return }
    setNotice(`The email service has taken a test for ${j.to}. It goes to you only.`)
  }

  return (
    <AdminPage title="Weekly email"
      description="One email a week, on Thursday at 10:00 India time, with that week's new posts, to everyone who confirmed their address. It goes by itself; a week with no new post sends nothing."
      info="Someone types their address into “Get new posts by email” (at the foot of a page, on the blog, on every article) and presses the button in the email we send to confirm it."
      actions={<>
        <button onClick={load} className={btn}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        <button onClick={test} disabled={busy || !data?.preview} className={primary} title="Sends the next email, as it stands, to you only">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Send me a test
        </button>
      </>}>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {!data && !error && <Loading tiles={3} rows={3} />}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <Tile label={<><Users className="w-3.5 h-3.5" /> Subscribed now</>} value={<span className="tabular-nums">{data.people.length}</span>} note={`${data.waitingToConfirm} still to confirm, ${data.stopped} asked to stop`} />
            <Tile label={<><CalendarClock className="w-3.5 h-3.5" /> {data.current ? 'Going out now' : 'Next email'}</>} value={<span className="text-[15px] leading-6 block">{data.current ? `${data.current.sent} sent, ${data.current.waiting} waiting` : dayTime(data.upcoming.goesAt)}</span>} note={data.upcoming.posts.length ? `${data.upcoming.posts.length} post${data.upcoming.posts.length === 1 ? '' : 's'} in it so far` : 'No new post for it yet'} />
            <Tile label={<><MailCheck className="w-3.5 h-3.5" /> Last email</>} value={<span className="text-[15px] leading-6 block">{data.history[0] ? `${day(data.history[0].issue)}: ${data.history[0].sent ? `sent to ${data.history[0].sent}` : data.history[0].note || 'nothing sent'}` : 'None yet'}</span>} note={`At most ${data.limits.perHour} an hour, so the site's other emails are never held up`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5">
            <section className="rounded-xl border border-gray-200 bg-raised overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-200">
                <h2 className="text-sm font-semibold text-gray-900">The next email, as it stands</h2>
                <p className="text-[12px] text-gray-500 truncate">{data.preview ? `Subject: ${data.preview.subject}` : 'It is drawn here as soon as a post is published in its week.'}</p>
              </div>
              {data.preview
                ? <iframe title="The next weekly email" srcDoc={data.preview.html.replace('<div', '<base target="_blank"><div')} sandbox="allow-popups allow-popups-to-escape-sandbox" className="w-full h-[640px] border-0 bg-gray-100" />
                : <div className="p-10 text-center text-[13px] text-gray-500">No new post yet for the week that ends on {day(data.upcoming.issue)}.</div>}
            </section>

            <div className="space-y-5 min-w-0">
              <section className="rounded-xl border border-gray-200 bg-raised">
                <h2 className="px-4 py-2.5 border-b border-gray-200 text-sm font-semibold text-gray-900">Who gets it ({data.people.length})</h2>
                {data.people.length === 0 && <p className="px-4 py-4 text-[13px] text-gray-500">Nobody yet. The box is at the foot of the blog and of every article.</p>}
                {data.people.length > 0 && <div className="px-4 pt-3"><ListToolbar v={vp} noun="subscriber" /></div>}
                {data.people.length > 0 && vp.rows.length === 0 && <p className="px-4 pb-3 text-[13px] text-gray-500">Nobody matches that search or those dates.</p>}
                <ul className="divide-y divide-gray-200 max-h-72 overflow-y-auto">
                  {vp.rows.map((p) => (
                    <li key={p.email} className="px-4 py-2">
                      <div className="text-[13px] text-gray-900 break-all">{p.email}</div>
                      <div className="text-[11.5px] text-gray-500">since {day(p.since)}{p.source ? `, from ${p.source}` : ''}</div>
                    </li>
                  ))}
                </ul>
                <div className="px-4 pb-3"><Pager v={vp} /></div>
              </section>

              <section className="rounded-xl border border-gray-200 bg-raised">
                <h2 className="px-4 py-2.5 border-b border-gray-200 text-sm font-semibold text-gray-900">What has gone</h2>
                {data.history.length === 0 && <p className="px-4 py-4 text-[13px] text-gray-500">Nothing yet. The first email goes on {day(data.upcoming.issue)}.</p>}
                {data.history.length > 0 && <div className="px-4 pt-3"><ListToolbar v={vh} noun="email" /></div>}
                {data.history.length > 0 && vh.rows.length === 0 && <p className="px-4 pb-3 text-[13px] text-gray-500">No email went out in those dates.</p>}
                <ul className="divide-y divide-gray-200">
                  {vh.rows.map((h) => (
                    <li key={h.issue} className="px-4 py-2 flex items-baseline justify-between gap-3">
                      <span className="text-[13px] text-gray-900">{day(h.issue)}</span>
                      <span className="text-[12px] text-gray-500 text-right">{h.sent ? `${h.slugs.length} post${h.slugs.length === 1 ? '' : 's'} to ${h.sent}` : h.note || 'nothing sent'}</span>
                    </li>
                  ))}
                </ul>
                <div className="px-4 pb-3"><Pager v={vh} /></div>
              </section>
            </div>
          </div>
        </>
      )}
    </AdminPage>
  )
}
