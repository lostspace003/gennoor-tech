'use client'

import { useCallback, useEffect, useState } from 'react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import InfoTip from '@/components/admin/InfoTip'
import { MessagesSquare, RefreshCw, Loader2, Inbox, ExternalLink, Send, Wand2, EyeOff, Undo2, CheckCircle2 } from 'lucide-react'

// Comments on our LinkedIn posts, with a drafted reply for each. With automatic replies on (the owner's choice, 13 December
// 2026), a reply that passes every check is posted by itself; the rest wait here for Approve.
// The rules and the reasons: docs/LINKEDIN.md, section 6.

interface Item {
  id: string; source: 'email' | 'page'; as: 'member' | 'organization'; kind: 'comment' | 'reply' | 'mention'
  author: string; text: string; whole: boolean; others?: number; at: string
  status: 'new' | 'replied' | 'dismissed'; draft?: string; draftError?: string; reply?: string; repliedAt?: string; error?: string; link: string
  auto?: boolean; held?: string
}
interface Data {
  items: Item[]; mailCheckedAt?: string; mailError?: string; pageCheckedAt?: string; pageError?: string
  repliesToday: number; repliesCap: number; profileConnected: boolean; pageConnected: boolean; pageCanRead: boolean
  auto: { on: boolean; since: string }
}

const ago = (ts?: string) => {
  if (!ts) return 'not yet'
  const m = Math.floor((Date.now() - Date.parse(ts)) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`
}
const KIND = { comment: 'Commented', reply: 'Replied to our comment', mention: 'Mentioned us' }
const TABS = [{ k: 'new', l: 'To answer' }, { k: 'replied', l: 'Replied' }, { k: 'dismissed', l: 'Left alone' }, { k: 'all', l: 'All' }] as const

export default function LinkedInCommentsPage() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['k']>('new')
  const [busy, setBusy] = useState<string | null>(null)
  const [texts, setTexts] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/admin/linkedin/comments')
      if (res.status === 401) throw new Error('Your session ended. Sign in again at /admin/login.')
      const j = await res.json()
      if (!res.ok) throw new Error(j.error || 'Could not load the comments.')
      setData(j)
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const act = async (id: string, action: string, text?: string) => {
    setBusy(`${id}:${action}`); setError(''); setNotice('')
    try {
      const res = await fetch('/api/admin/linkedin/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action, text }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) throw new Error(j.error || 'That did not work.')
      if (action === 'approve') setNotice('Reply posted on LinkedIn.')
      if (action === 'check') setNotice(`Checked: ${(j.result || []).join(' · ') || 'nothing new'}.`)
      if (action === 'redraft') setTexts(t => { const n = { ...t }; delete n[id]; return n })
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.') } finally { setBusy(null) }
  }

  const flip = async (on: boolean) => {
    if (on && !confirm('Turn automatic replies on? Replies that pass every check will be posted on LinkedIn by themselves, as you on your profile and as the page on the page.')) return
    setBusy(':auto'); setError(''); setNotice('')
    try {
      const res = await fetch('/api/admin/linkedin/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'auto', on }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) throw new Error(j.error || 'That did not work.')
      setNotice(on ? 'Automatic replies are on, for comments from now on.' : 'Automatic replies are off. Every reply waits for Approve.')
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.') } finally { setBusy(null) }
  }

  const items = (data?.items || []).filter(c => tab === 'all' || c.status === tab)
  const v = useListView(items, { date: c => c.at, text: c => `${c.author} ${c.text} ${c.reply || ''}`, pageSize: 20 })
  const count = (k: string) => (data?.items || []).filter(c => c.status === k).length

  return (
    <div className="w-full p-4 lg:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 flex items-center gap-2"><MessagesSquare className="w-5 h-5 text-primary-600" />LinkedIn comments<InfoTip text="New comments on your LinkedIn posts, each with a reply written for you. With automatic replies on, a reply that passes every check is posted by itself, and you get an email each evening listing them. The others wait here: change the words if you like, then press Approve." /></h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {count('new')} to answer · {count('replied')} replied · {data ? `${data.repliesToday} of ${data.repliesCap} replies today` : '…'} · mail read {ago(data?.mailCheckedAt)}
          </p>
        </div>
        <button onClick={() => act('', 'check')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-gray-700 text-xs font-medium hover:bg-gray-50 disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${busy === ':check' ? 'animate-spin' : ''}`} />Look for new comments
        </button>
      </div>

      {data && (
        <section className="mt-3 rounded-xl border border-gray-200 bg-raised p-3 flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 text-xs text-gray-600 leading-relaxed">
            <p className="font-semibold text-gray-900 text-[13px]">Automatic replies: {data.auto.on ? 'on' : 'off'}</p>
            <p className="mt-0.5">{data.auto.on
              ? 'A reply is posted by itself when the comment is new (under two days old), whole, has no link, came from LinkedIn, and the reply passes the writing rules. One reply per person per post. You get an email each evening listing every reply posted. Anything else waits below for Approve.'
              : 'Every reply waits below until you press Approve.'}</p>
          </div>
          <button role="switch" aria-checked={data.auto.on} onClick={() => flip(!data.auto.on)} disabled={!!busy}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border disabled:opacity-50 ${data.auto.on ? 'border-gray-300 bg-raised text-gray-700 hover:bg-gray-50' : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'}`}>
            {busy === ':auto' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}{data.auto.on ? 'Turn off' : 'Turn on'}
          </button>
        </section>
      )}

      {data && (
        <section className="mt-3 grid gap-2 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-raised p-3 text-xs text-gray-600 leading-relaxed">
            <p className="font-semibold text-gray-900 text-[13px]">Your profile</p>
            <p className="mt-1">LinkedIn does not let an app read comments on a personal profile, so these come from LinkedIn&apos;s emails to you. In Outlook.com, a rule that <b>redirects</b> (not forwards) LinkedIn&apos;s &ldquo;commented on your post&rdquo; emails to admin@gennoor.com brings them here.</p>
            {data.mailError && <p className="mt-1 text-red-700">Last read failed: {data.mailError}</p>}
            {!data.profileConnected && <p className="mt-1 text-amber-800">Replies need the profile connected: <a className="underline" href="/admin/linkedin">Connection</a>.</p>}
          </div>
          <div className="rounded-xl border border-gray-200 bg-raised p-3 text-xs text-gray-600 leading-relaxed">
            <p className="font-semibold text-gray-900 text-[13px]">The Gennoor page</p>
            {data.pageCanRead
              ? <p className="mt-1">Read from LinkedIn about once an hour (last {ago(data.pageCheckedAt)}).</p>
              : <p className="mt-1">Reading the page&apos;s comments needs LinkedIn&apos;s permission for the page app (Community Management API). Once LinkedIn has approved it, press <a className="underline font-medium text-primary-600" href="/api/linkedin/connect?org=1&amp;comments=1">Connect page with comments</a>. If LinkedIn refuses, the permission is not approved yet, and nothing else changes.</p>}
            {data.pageError && <p className="mt-1 text-red-700">Last read failed: {data.pageError}</p>}
          </div>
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
          const text = texts[c.id] ?? c.draft ?? ''
          return (
            <li key={c.id} className="border border-gray-200 rounded-xl bg-raised shadow-sm p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold text-gray-900 break-words">{c.author}</span>
                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">{KIND[c.kind]}</span>
                <span className="text-xs bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full">{c.as === 'member' ? 'Your profile' : 'Gennoor page'}</span>
                {c.others ? <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">and {c.others} more on LinkedIn</span> : null}
                <span className="text-xs text-gray-500">{ago(c.at)}</span>
                {c.link && <a href={c.link} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">Open on LinkedIn<ExternalLink className="w-3 h-3" /></a>}
              </div>
              <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap break-words leading-relaxed">{c.text || <i className="text-gray-500">The email did not show the words. Open it on LinkedIn to read them.</i>}</p>
              {!c.whole && c.text && <p className="text-xs text-gray-500 mt-1">LinkedIn&apos;s email shows only the start of a long comment.</p>}

              {c.status === 'replied' ? (
                <div className="mt-3 rounded-lg bg-emerald-100/60 p-3 text-sm text-gray-800">
                  <p className="text-xs font-medium text-emerald-800 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Replied {ago(c.repliedAt)}{c.auto ? ', by itself' : ''}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{c.reply}</p>
                </div>
              ) : c.status === 'dismissed' ? (
                <div className="mt-3"><button onClick={() => act(c.id, 'restore')} disabled={!!busy} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"><Undo2 className="w-3.5 h-3.5" />Answer after all</button></div>
              ) : (
                <div className="mt-3">
                  <label className="text-xs font-medium text-gray-600" htmlFor={`r-${c.id}`}>Reply{c.draft === undefined && !c.draftError ? ' (being written, look again in a few minutes)' : ''}</label>
                  <textarea id={`r-${c.id}`} value={text} maxLength={1250} rows={3} onChange={e => setTexts(t => ({ ...t, [c.id]: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-surface px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-primary-600" placeholder="Write the reply" />
                  {c.draftError && <p className="text-xs text-amber-800 mt-1">{c.draftError}</p>}
                  {c.held && data?.auto.on && <p className="text-xs text-amber-800 mt-1">Not posted by itself: {c.held}</p>}
                  {c.error && <p className="text-xs text-red-700 mt-1">Last try: {c.error}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button onClick={() => act(c.id, 'approve', text)} disabled={!!busy || !text.trim()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50">
                      {busy === `${c.id}:approve` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}Approve and post
                    </button>
                    <button onClick={() => act(c.id, 'redraft')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                      {busy === `${c.id}:redraft` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}Write another
                    </button>
                    <button onClick={() => act(c.id, 'dismiss')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-gray-300 bg-raised text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"><EyeOff className="w-3.5 h-3.5" />Leave it</button>
                    <span className="text-xs text-gray-500">{Array.from(text).length}/1250</span>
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
