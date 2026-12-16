'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, RefreshCw, Send, Sparkles, X } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, Segmented, ask, btn, btnGhost, btnPrimary, card, field, small } from '@/components/admin/ui'
import type { InboxItem, InboxSource, InboxStatus, InboxStore } from '@/lib/student-inbox'

// The student inbox (owner, 13 December 2026: "can we have it commented from here with the help of an agent directly
// on Udemy?" ... "Same thing on the Genoa Studio also."). What students wrote, a drafted reply for each, and nothing
// goes out until a person presses Approve and post on that reply.

const SOURCE: Record<InboxSource, string> = { 'udemy-question': 'Udemy question', 'udemy-review': 'Udemy review', 'studio-thread': 'Studio question', 'studio-review': 'Studio review' }
const STATUS: Record<InboxStatus, { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent' }> = {
  new: { label: 'New', tone: 'accent' }, drafted: { label: 'Reply drafted', tone: 'warn' }, posted: { label: 'Answered', tone: 'good' },
  copied: { label: 'Copied to Udemy', tone: 'good' }, dismissed: { label: 'Dismissed', tone: 'neutral' }, failed: { label: 'Not posted', tone: 'bad' }, noted: { label: 'No answer needed', tone: 'neutral' },
}
type View = 'waiting' | 'done' | 'all'
const when = (iso: string) => (Number.isNaN(Date.parse(iso)) ? '' : new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))

function Item({ it, onDone }: { it: InboxItem; onDone: (it: InboxItem) => void }) {
  const [text, setText] = useState(it.draft || '')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => { setText(it.draft || '') }, [it.draft])
  const review = it.source.endsWith('review')
  const open = it.status === 'new' || it.status === 'drafted' || it.status === 'failed'
  const act = async (action: string) => {
    setBusy(action); setErr('')
    const r = await fetch('/api/admin/student-inbox', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gn-Read': action === 'redraft' ? '1' : '' }, body: JSON.stringify({ key: it.key, action, text }) }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setBusy('')
    if (!r || !r.ok) { setErr(j.error || 'That did not work.'); return }
    if (j.item) onDone(j.item)
  }
  const post = async () => {
    if (!(await ask({ title: it.source === 'udemy-question' ? 'Post this reply on Udemy?' : 'Post this reply in the Studio discussion?', body: 'The student sees it straight away. It cannot be taken back from here.', yes: 'Post the reply' }))) return
    await act('post')
  }
  const copy = async () => { try { await navigator.clipboard.writeText(text); await act('copied') } catch { setErr('Could not copy. Select the words and copy them yourself.') } }
  return (
    <li className={`${card} p-4`}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
        <Pill tone={STATUS[it.status].tone}>{STATUS[it.status].label}</Pill>
        <span className="font-medium text-gray-900">{SOURCE[it.source]}</span><span>·</span><span className="truncate max-w-[20rem]">{it.course}</span><span>·</span><span>{it.who}</span>{it.at && <><span>·</span><span>{when(it.at)}</span></>}
      </div>
      {it.title && !review && <p className="mt-2 text-sm font-semibold text-gray-900">{it.title}</p>}
      {review && <p className="mt-2 text-sm font-semibold text-gray-900">{it.title}</p>}
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{it.body}</p>
      {it.status === 'noted' && it.note && <p className="mt-1 text-xs text-gray-600">{it.note}</p>}
      {open ? (
        <div className="mt-3">
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor={`r-${it.key}`}>{review ? 'Reply to copy onto the review' : 'Reply'} {it.draftedAt && <span className="font-normal text-gray-500">(drafted {when(it.draftedAt)}; change anything you like)</span>}</label>
          <textarea id={`r-${it.key}`} value={text} onChange={e => setText(e.target.value)} rows={Math.min(10, Math.max(4, Math.ceil(text.length / 90)))} className={field} placeholder={busy === 'redraft' ? 'Drafting…' : 'No draft yet. Press Draft a reply, or write one.'} />
          {(err || it.error) && <p className="mt-1 text-xs text-red-700">{err || it.error}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {review
              ? <button type="button" className={btnPrimary} disabled={!text.trim() || !!busy} onClick={copy}><Copy className="h-3.5 w-3.5" />Copy, then paste it on {it.source === 'udemy-review' ? 'Udemy' : 'the review'}</button>
              : <button type="button" className={btnPrimary} disabled={!text.trim() || !!busy} onClick={post}><Send className="h-3.5 w-3.5" />{busy === 'post' ? 'Posting…' : 'Approve and post'}</button>}
            <button type="button" className={btn} disabled={!!busy} onClick={() => act('save')}><Check className="h-3.5 w-3.5" />Save</button>
            <button type="button" className={btn} disabled={!!busy} onClick={() => act('redraft')}><Sparkles className="h-3.5 w-3.5" />{busy === 'redraft' ? 'Drafting…' : it.draft ? 'Draft again' : 'Draft a reply'}</button>
            <button type="button" className={btnGhost} disabled={!!busy} onClick={() => act('dismiss')}><X className="h-3.5 w-3.5" />Dismiss</button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          {it.draft && <p className="whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{it.draft}</p>}
          <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">{it.postedAt && <span>{it.status === 'copied' ? 'Copied' : 'Posted'} {when(it.postedAt)}</span>}<button type="button" className={`${btnGhost} ${small}`} onClick={() => act('reopen')}>{it.status === 'noted' ? 'Answer anyway' : 'Open again'}</button></div>
        </div>
      )}
    </li>
  )
}

export default function StudentInboxPage() {
  const [data, setData] = useState<InboxStore | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>('all')
  const [source, setSource] = useState<'all' | InboxSource>('all')
  const [course, setCourse] = useState('all')
  const [q, setQ] = useState('')
  // From the email's "Edit it first": this one item, until "Show all" is pressed
  const [only, setOnly] = useState('')
  useEffect(() => { const k = new URLSearchParams(window.location.search).get('key'); if (k && k.length <= 140) { setOnly(k); setView('all') } }, [])
  const load = async () => {
    const r = await fetch('/api/admin/student-inbox').catch(() => null)
    if (!r || !r.ok) { setError('Could not read the inbox.'); return }
    setData(await r.json())
  }
  useEffect(() => { load() }, [])
  const check = async () => {
    setBusy(true); setError('')
    const r = await fetch('/api/admin/student-inbox', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gn-Read': '1' }, body: JSON.stringify({ action: 'check' }) }).catch(() => null)
    setBusy(false)
    if (!r || !r.ok) { setError('Could not check now. Try again in a minute.'); return }
    setData(await r.json())
  }
  const items = data?.items || []
  const courses = useMemo(() => [...new Set(items.map(i => i.course))].sort(), [items])
  const waiting = (i: InboxItem) => i.status === 'new' || i.status === 'drafted' || i.status === 'failed'
  const shown = only ? items.filter(i => i.key === only) : items.filter(i => (view === 'all' || (view === 'waiting' ? waiting(i) : !waiting(i))) && (source === 'all' || i.source === source) && (course === 'all' || i.course === course) && (!q || `${i.title} ${i.body} ${i.who}`.toLowerCase().includes(q.toLowerCase())))
  const replace = (it: InboxItem) => setData(d => d && { ...d, items: d.items.map(x => (x.key === it.key ? it : x)) })
  const n = (f: (i: InboxItem) => boolean) => items.filter(f).length
  return (
    <AdminPage title="Student inbox" description="Questions and reviews from students on Udemy and the Learning Studio, each with a drafted reply. Nothing is posted until you approve it."
      info="Checked every hour. A Udemy question's reply is posted to Udemy's Q&A, a Studio question's in the course discussion as the Gennoor team. Each new item is also emailed to you: a question with an Approve button, a review with the reply to paste. A review is not answered from here, so its reply is copied for you to paste. Udemy's direct messages cannot be read by the site."
      actions={<button type="button" className={btn} onClick={check} disabled={busy}><RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />{busy ? 'Checking…' : 'Check now'}</button>}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented ariaLabel="Show" value={view} onChange={setView} options={[{ key: 'all' as const, label: `All (${items.length})` }, { key: 'waiting' as const, label: `Waiting (${n(waiting)})` }, { key: 'done' as const, label: 'Done' }]} />
        <select aria-label="Where" value={source} onChange={e => setSource(e.target.value as 'all' | InboxSource)} className={`${field} !w-auto pr-9`}><option value="all">Udemy and Studio</option>{(Object.keys(SOURCE) as InboxSource[]).map(s => <option key={s} value={s}>{SOURCE[s]}s</option>)}</select>
        <select aria-label="Course" value={course} onChange={e => setCourse(e.target.value)} className={`${field} !w-auto max-w-[16rem] pr-9`}><option value="all">Every course</option>{courses.map(c => <option key={c} value={c}>{c}</option>)}</select>
        <input type="search" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className={`${field} !w-auto min-w-[10rem]`} />
      </div>
      {only && <Notice tone="info" className="mb-3" onClose={() => setOnly('')}>Showing the one item from your email. Close this to see the whole inbox.</Notice>}
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      {data?.udemy && !data.udemy.ok && <Notice tone="warning" className="mb-3">Udemy was not read at the last check: {data.udemy.note}</Notice>}
      {data?.udemy?.ok && data.udemy.note && <Notice tone="warning" className="mb-3">Something from Udemy may be missing here. {data.udemy.note}</Notice>}
      {!data ? <Loading rows={4} label="Reading the inbox" /> : !shown.length
        ? <EmptyState title={view === 'waiting' ? 'Nothing is waiting for a reply' : 'Nothing here'} hint={data.checkedAt ? `Last checked ${when(data.checkedAt)}.` : 'The first check runs within the hour, or press Check now.'} />
        : <ul className="space-y-3">{shown.slice(0, 100).map(it => <Item key={it.key} it={it} onDone={replace} />)}</ul>}
      {data?.checkedAt && shown.length > 0 && <p className="mt-3 text-xs text-gray-500">Last checked {when(data.checkedAt)}.</p>}
    </AdminPage>
  )
}
