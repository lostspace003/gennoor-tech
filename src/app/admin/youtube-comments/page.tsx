'use client'

import { useCallback, useEffect, useState } from 'react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import { PageHeader, btn } from '@/components/admin/ui'
import { Play, Loader2, Inbox, ExternalLink, Send, Wand2, EyeOff, Undo2, CheckCircle2, PenLine, X, Ban } from 'lucide-react'

// Comments on the Gennoor Tech YouTube channel, with a drafted reply for each. Once a day (the morning run), new comments
// are read and, with automatic replies on, a reply that passes every check is posted by itself; the rest wait here.
// Spam and abuse are kept as skipped and never answered. The rules: lib/youtube-comment-gates.ts.

type Status = 'new' | 'replied' | 'skipped' | 'no_reply' | 'failed' | 'removed'
interface Item {
  id: string; thread?: string; videoId: string; videoTitle?: string; author: string; text: string; at: string; status: Status
  draft?: string; draftError?: string; reply?: string; repliedAt?: string; editedAt?: string; auto?: boolean; held?: string
  skipReason?: string; blocked?: boolean; removedByHand?: boolean; needsOwner?: boolean; error?: string; link: string
}
interface Data {
  items: Item[]; checkedAt?: string; checkError?: string; running?: string
  lastRun?: { at: string; by: 'schedule' | 'catch-up' | 'button'; summary: string[] }
  repliesToday: number; repliesCap: number; configured: boolean; auto: { on: boolean; since: string }
}

const ago = (ts?: string) => {
  if (!ts) return 'not yet'
  const m = Math.floor((Date.now() - Date.parse(ts)) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`
}
const when = (ts: string) => new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const STATUS: Record<Status, { l: string; c: string }> = {
  new: { l: 'To answer', c: 'bg-amber-100 text-amber-800' },
  failed: { l: 'YouTube refused', c: 'bg-red-100 text-red-800' },
  replied: { l: 'Replied', c: 'bg-emerald-100 text-emerald-800' },
  skipped: { l: 'Skipped', c: 'bg-gray-100 text-gray-700' },
  no_reply: { l: 'No reply needed', c: 'bg-gray-100 text-gray-700' },
  removed: { l: 'Removed', c: 'bg-red-100 text-red-800' },
}
const TABS = [{ k: 'all', l: 'All' }, { k: 'open', l: 'To answer' }, { k: 'owner', l: 'Needs the owner' }, { k: 'replied', l: 'Replied' }, { k: 'no_reply', l: 'No reply needed' }, { k: 'skipped', l: 'Skipped' }, { k: 'removed', l: 'Removed' }] as const
const isOpen = (s: Status) => s === 'new' || s === 'failed'

export default function YouTubeCommentsPage() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['k']>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<Record<string, boolean>>({})
  const [removing, setRemoving] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/admin/youtube/comments')
      if (res.status === 401) throw new Error('Your session ended. Sign in again at /admin/login.')
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || 'Could not load the comments.')
      setData(j)
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const post = async (key: string, body: Record<string, unknown>) => {
    setBusy(key); setError(''); setNotice('')
    try {
      const res = await fetch('/api/admin/youtube/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) throw new Error(j.error || 'That did not work.')
      return j as { ok: true; drafted?: boolean }
    } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.'); return null } finally { setBusy(null) }
  }

  const act = async (c: Item, action: 'reply' | 'redraft' | 'skip' | 'restore' | 'remove', text?: string) => {
    const edit = action === 'reply' && c.status === 'replied'
    const done = await post(`${c.id}:${action}`, { id: c.id, action, text })
    if (!done) return
    if (action === 'reply') setNotice(edit ? 'Our reply on YouTube was changed.' : 'Reply posted on YouTube.')
    if (action === 'remove') { setRemoving(null); setNotice(`The comment was removed from YouTube and ${c.author} is blocked from the channel.`) }
    if (action === 'redraft' || action === 'restore') setNotice(done.drafted
      ? 'A draft is in the box. Nothing is posted until you press Post reply.'
      : 'No draft this time: the reason is under the box. You can type the reply yourself.')
    // What was typed is replaced only when there is a new draft to put in its place
    if (action === 'reply' || (action === 'redraft' && done.drafted)) {
      setTexts(t => { const n = { ...t }; delete n[c.id]; return n })
      if (action === 'reply') setEditing(e => ({ ...e, [c.id]: false }))
    }
    await load()
  }

  const run = async () => {
    if (await post(':run', { action: 'run' })) { setNotice('The run has started. It reads new comments, writes replies and posts them; look again in a few minutes.'); await load() }
  }

  const flip = async (on: boolean) => {
    if (on && !confirm('Turn automatic replies on? Each day, replies that pass every check will be posted on YouTube by themselves, as the Gennoor Tech channel.')) return
    if (await post(':auto', { action: 'auto', on })) {
      setNotice(on ? 'Automatic replies are on, for comments from now on.' : 'Automatic replies are off. Every reply waits for you.')
      await load()
    }
  }

  const items = (data?.items || []).filter(c => tab === 'all' || (tab === 'open' ? isOpen(c.status) : tab === 'owner' ? c.status === 'new' && !!c.needsOwner : c.status === tab))
  const v = useListView(items, { date: c => c.at, text: c => `${c.author} ${c.text} ${c.reply || ''} ${c.videoTitle || ''}`, pageSize: 20 })
  const count = (f: (s: Status) => boolean) => (data?.items || []).filter(c => f(c.status)).length
  const running = !!data?.running && Date.now() - Date.parse(data.running) < 15 * 60_000

  return (
    <div className="w-full px-4 py-4 sm:px-5 lg:px-6 lg:py-5">
      <PageHeader title="YouTube comments" info="New comments on the Gennoor Tech YouTube channel, each with a reply written for you. Once a day, in the morning run, new comments are read and, with automatic replies on, a reply that passes every check is posted by itself. Only comments that need an answer (a question, a problem, a request for the course's details) get one; praise and small talk are kept as “no reply needed”, spam and abuse as skipped, and a question the video's description cannot answer waits for you as “Needs the owner”. The others wait here: change the words if you like, then press Post reply. Write another puts a new draft in the box and posts nothing. A skipped comment stays on YouTube unless you press Remove and block."
        meta={<span>{count(isOpen)} to answer · {count(s => s === 'replied')} replied · {(data?.items || []).filter(c => c.status === 'new' && c.needsOwner).length} need you · {count(s => s === 'no_reply')} no reply needed · {count(s => s === 'skipped')} skipped · {data ? `${data.repliesToday} of ${data.repliesCap} replies today` : '…'} · last run {ago(data?.lastRun?.at)}</span>}
        actions={<button onClick={run} disabled={!!busy || running || data?.configured === false} className={btn}>
          {busy === ':run' || running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}{running ? 'Running…' : 'Run now'}
        </button>} />

      {data && !data.configured && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-100/60 p-3 text-xs text-amber-900 leading-relaxed">
          YouTube is not set up yet. The server needs three settings: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN.
        </div>
      )}

      {data && (
        <section className="mt-3 rounded-xl border border-gray-200 bg-raised p-3 flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-xs text-gray-600 leading-relaxed">
            <p className="font-semibold text-gray-900 text-[13px]">Automatic replies: {data.auto.on ? 'on' : 'off'}</p>
            <p className="mt-0.5">{data.auto.on
              ? 'Once a day, a reply is posted by itself when the comment needs an answer, is under 30 days old, has no reply from the channel, and the reply passes the rules: short, nothing that is not in the video description, no link except the ones there, only the code YOUTUBE80, never "free" or "bonus". Praise gets a short thank-you. Anything else waits below. Obscene and abusive comments are removed within the hour by a fixed list of words.'
              : 'Every reply waits below until you press Post reply.'}</p>
            {data.lastRun && <p className="mt-1 text-gray-500">Last run {ago(data.lastRun.at)} ({data.lastRun.by === 'button' ? 'Run now' : data.lastRun.by === 'catch-up' ? 'evening run' : 'morning run'}): {data.lastRun.summary.join(' · ') || 'nothing to do'}</p>}
            {data.checkError && <p className="mt-1 text-red-700">Last read failed: {data.checkError}</p>}
          </div>
          <button role="switch" aria-checked={data.auto.on} onClick={() => flip(!data.auto.on)} disabled={!!busy}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border disabled:opacity-50 ${data.auto.on ? 'border-gray-300 bg-raised text-gray-700 hover:bg-gray-50' : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'}`}>
            {busy === ':auto' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}{data.auto.on ? 'Turn off' : 'Turn on'}
          </button>
        </section>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {TABS.map(t => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`px-3 py-1.5 rounded-md text-xs font-medium border ${tab === t.k ? 'bg-gray-800 text-white border-gray-800' : 'bg-raised text-gray-700 border-gray-300 hover:bg-gray-50'}`}>{t.l}</button>
        ))}
      </div>
      <div className="mt-3"><ListToolbar v={v} noun="comment" /></div>
      {error && <div className="mt-1 mb-3 rounded-md bg-red-100 text-red-800 px-3 py-2 text-xs break-words">{error}</div>}
      {notice && <div className="mt-1 mb-3 rounded-md bg-emerald-100 text-emerald-800 px-3 py-2 text-xs break-words">{notice}</div>}

      <ul className="space-y-3">
        {v.rows.length === 0 ? (
          <li className="border border-gray-200 rounded-xl bg-raised shadow-sm p-8 text-center text-sm text-gray-500">
            {loading ? <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Loading…</span>
              : <span className="inline-flex flex-col items-center gap-2"><Inbox className="w-6 h-6 text-gray-400" />No comments here</span>}
          </li>
        ) : v.rows.map(c => {
          const isEdit = c.status === 'replied' && !!editing[c.id]
          const text = texts[c.id] ?? (isEdit ? (c.draft && c.draft !== c.reply ? c.draft : c.reply) : c.draft) ?? ''
          const st = STATUS[c.status]
          return (
            <li key={c.id} className="border border-gray-200 rounded-xl bg-raised shadow-sm p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold text-gray-900 break-words">{c.author}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${st.c}`}>{st.l}</span>
                {c.needsOwner && c.status === 'new' && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800">Needs the owner</span>}
                <span className="text-xs bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full break-words max-w-full">{c.videoTitle || 'Video'}</span>
                <span className="text-xs text-gray-500" title={when(c.at)}>{when(c.at)}</span>
                {c.link && <a href={c.link} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">Open on YouTube<ExternalLink className="w-3 h-3" /></a>}
              </div>
              {c.thread && <p className="text-xs text-gray-600 mt-2 break-words line-clamp-2">A reply in the thread: {c.thread}</p>}
              <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap break-words leading-relaxed">{c.text}</p>

              {c.status === 'replied' && !isEdit ? (
                <div className="mt-3 rounded-lg bg-emerald-100/60 p-3 text-sm text-gray-800">
                  <p className="text-xs font-medium text-emerald-800 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Replied {ago(c.repliedAt)}{c.auto ? ', by itself' : ''}{c.editedAt ? `, changed ${ago(c.editedAt)}` : ''}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{c.reply}</p>
                  <button onClick={() => setEditing(e => ({ ...e, [c.id]: true }))} disabled={!!busy} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"><PenLine className="w-3.5 h-3.5" />Edit reply</button>
                </div>
              ) : c.status === 'removed' ? (
                <p className="mt-3 text-xs text-gray-600">{c.removedByHand ? 'Taken off YouTube by a person.' : 'Taken off YouTube by the word rule.'} {c.skipReason}{c.blocked ? ' The writer is blocked. To let them back: YouTube Studio, Settings, Community moderation, Hidden users.' : ' A second one blocks the writer.'}</p>
              ) : c.status === 'skipped' || c.status === 'no_reply' ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {c.skipReason && <p className="text-xs text-gray-600">{c.skipReason}</p>}
                  <button onClick={() => act(c, 'restore')} disabled={!!busy} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50">{busy === `${c.id}:restore` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Undo2 className="w-3.5 h-3.5" />}Answer after all</button>
                  {c.status === 'skipped' && removing !== c.id && <button onClick={() => setRemoving(c.id)} disabled={!!busy} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-xs text-red-700 hover:bg-gray-50 disabled:opacity-50"><Ban className="w-3.5 h-3.5" />Remove and block</button>}
                  {c.status === 'skipped' && removing === c.id && (
                    <div role="group" aria-label="Remove and block" className="w-full rounded-lg border border-gray-200 bg-surface p-3">
                      <p className="text-xs text-gray-700 break-words">Remove this comment from YouTube, with any replies under it, and block {c.author} from commenting on the channel? The comment cannot be brought back from here. The person can be let back in YouTube Studio.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={() => act(c, 'remove')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-red-100 text-red-800 text-xs font-medium disabled:opacity-50">{busy === `${c.id}:remove` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5" />}Yes, remove and block</button>
                        <button onClick={() => setRemoving(null)} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-3">
                  <label className="text-xs font-medium text-gray-600" htmlFor={`r-${c.id}`}>{isEdit ? 'Our reply, changed' : `Reply${c.draft === undefined && !c.draftError ? ' (written at the next run, or press Write another)' : ''}`}</label>
                  <textarea id={`r-${c.id}`} value={text} maxLength={1000} rows={3} onChange={e => setTexts(t => ({ ...t, [c.id]: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-surface px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-primary-600" placeholder="Write the reply" />
                  {c.draftError && <p className="text-xs text-amber-800 mt-1">{c.draftError}</p>}
                  {c.held && (!isEdit || c.needsOwner) && (data?.auto.on || c.needsOwner) && <p className="text-xs text-amber-800 mt-1">{c.needsOwner ? c.held : `Not posted by itself: ${c.held}`}</p>}
                  {c.error && <p className="text-xs text-red-700 mt-1">Last try: {c.error}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button onClick={() => act(c, 'reply', text)} disabled={!!busy || !text.trim()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50">
                      {busy === `${c.id}:reply` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}{isEdit ? 'Save the change' : c.status === 'failed' ? 'Reply again' : 'Post reply'}
                    </button>
                    <button onClick={() => act(c, 'redraft')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                      {busy === `${c.id}:redraft` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}Write another
                    </button>
                    {isEdit
                      ? <button onClick={() => { setEditing(e => ({ ...e, [c.id]: false })); setTexts(t => { const n = { ...t }; delete n[c.id]; return n }) }} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"><X className="w-3.5 h-3.5" />Cancel</button>
                      : <button onClick={() => act(c, 'skip')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"><EyeOff className="w-3.5 h-3.5" />Skip</button>}
                    <span className="text-xs text-gray-500">{Array.from(text).length}/1000</span>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <Pager v={v} />
    </div>
  )
}
