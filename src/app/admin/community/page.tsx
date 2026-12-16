'use client'

import { useCallback, useEffect, useState } from 'react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import { Ban, Plus, Users, Star } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, Segmented, ask, btnGhost, btnPrimary, field, label, small, card } from '@/components/admin/ui'
import RichEditor, { RichText } from '@/components/academy/RichEditor'

type Kind = 'topic' | 'announcement' | 'poll' | 'quiz'
interface AdminResults { counts: number[]; total: number; correct?: number; explanation?: string; voters: { email: string; option: number }[] }
interface Post {
  id: string; scope: string; parentId: string; title: string; body: string; html: string; kind: Kind; options: string[]; closed: boolean
  author: string; isTeam: boolean; createdAt: string; hidden: boolean; email: string; results?: AdminResults
}
interface Review { id: string; slug: string; email: string; name: string; rating: number; text: string; updatedAt: string; hidden: boolean }
interface Refused { key: string; email: string; name: string; refused: number; blocked: boolean; reason: string; words: string; place: string; at: string }
interface Space { scope: string; name: string }

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const spaceName = (scope: string) => (scope === 'community' ? 'Community' : scope.toUpperCase())
const KIND_NAME: Record<Kind, string> = { topic: 'Topic', announcement: 'Announcement', poll: 'Poll', quiz: 'Quiz' }
const KIND_TONE: Record<Kind, 'neutral' | 'warn' | 'good'> = { topic: 'neutral', announcement: 'warn', poll: 'neutral', quiz: 'good' }
const FIELD = field
const PRIMARY = btnPrimary
const CARD = card

export default function CommunityAdminPage() {
  const [tab, setTab] = useState<'discussion' | 'publish' | 'reviews' | 'refused'>('discussion')
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [refused, setRefused] = useState<Refused[]>([])
  const [spaces, setSpaces] = useState<Space[]>([{ scope: 'community', name: 'Community' }])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [replying, setReplying] = useState<string | null>(null)
  const [replyHtml, setReplyHtml] = useState('')
  const [busy, setBusy] = useState(false)

  // the publish form
  const [kind, setKind] = useState<Exclude<Kind, 'topic'>>('announcement')
  const [scope, setScope] = useState('community')
  const [title, setTitle] = useState('')
  const [html, setHtml] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [answer, setAnswer] = useState(0)
  const [explanation, setExplanation] = useState('')

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/community')
    if (!r.ok) { setError(`Could not load (${r.status})`); return }
    const d = await r.json()
    setPosts(d.posts); setReviews(d.reviews); setRefused(d.refused || []); if (d.spaces) setSpaces(d.spaces)
  }, [])
  useEffect(() => { load() }, [load])

  const act = async (payload: Record<string, unknown>) => {
    setBusy(true)
    const r = await fetch('/api/admin/community', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    setBusy(false)
    if (!r.ok) { setError((await r.json().catch(() => ({}))).error || 'Action failed'); return false }
    setError(''); await load(); return true
  }

  const publish = async () => {
    const ok = await act({ action: 'create', kind, scope, title, html, options, answer, explanation })
    if (ok) {
      setTitle(''); setHtml(''); setOptions(['', '']); setAnswer(0); setExplanation('')
      setNote(`${KIND_NAME[kind]} published in ${spaceName(scope)}.`); setTab('discussion')
    }
  }

  const threads = (posts ?? []).filter(p => !p.parentId)
  const vt = useListView(threads, { date: t => t.createdAt, text: t => `${t.title} ${t.body} ${t.author} ${t.scope}`, pageSize: 10 })
  const vr = useListView(reviews, { date: r => r.updatedAt, text: r => `${r.name} ${r.email} ${r.slug} ${r.text}`, pageSize: 15 })
  const repliesOf = (id: string) => (posts ?? []).filter(p => p.parentId === id).sort((a, b) => a.id.localeCompare(b.id))
  const Body = ({ p }: { p: Post }) => (p.html ? <RichText html={p.html} className="text-sm text-gray-700 mt-1" /> : <p className="text-sm text-gray-700 mt-1 whitespace-pre-line">{p.body}</p>)

  return (
    <AdminPage title="Community" description="Publish announcements, polls and quizzes, answer learners as the team, see every result, and hide or delete anything that should not be shown.">
      <div className="mb-4">
        <Segmented ariaLabel="Community sections" value={tab} onChange={t => { setTab(t); setNote('') }}
          options={[{ key: 'discussion', label: 'Discussion', count: posts ? threads.length : undefined }, { key: 'publish', label: 'Publish' }, { key: 'reviews', label: 'Course reviews', count: posts ? reviews.length : undefined }, { key: 'refused', label: 'Blocked', count: posts ? refused.filter(x => x.blocked).length : undefined }]} />
      </div>
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      <Notice tone="success" onClose={() => setNote('')}>{note}</Notice>
      {!posts && !error && tab !== 'publish' && <Loading rows={3} />}

      {tab === 'publish' && (
        <div className={`${CARD} p-4 lg:p-5 space-y-4 max-w-2xl`}>
          <div>
            <span className={label}>What to publish</span>
            <Segmented ariaLabel="What to publish" value={kind} onChange={setKind} options={(['announcement', 'poll', 'quiz'] as const).map(k => ({ key: k, label: KIND_NAME[k] }))} />
          </div>
          <label className="block"><span className={label}>Where to post it</span>
            <select value={scope} onChange={e => setScope(e.target.value)} className={FIELD}>
              {spaces.map(s => <option key={s.scope} value={s.scope}>{s.name}</option>)}
            </select>
          </label>
          <input value={title} onChange={e => setTitle(e.target.value)} maxLength={140} placeholder={kind === 'announcement' ? 'Announcement title' : 'Your question'} aria-label="Title" className={FIELD} />
          <RichEditor value={html} onChange={setHtml} placeholder={kind === 'announcement' ? 'Write the announcement' : 'Add some context (optional)'} minHeight={kind === 'announcement' ? 150 : 80} />
          {kind !== 'announcement' && (
            <div className="space-y-2">
              <p className={label}>Choices{kind === 'quiz' ? ' (select the correct one)' : ''}</p>
              {options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  {kind === 'quiz' && <input type="radio" name="correct" checked={answer === i} onChange={() => setAnswer(i)} aria-label={`Choice ${i + 1} is correct`} />}
                  <input value={o} onChange={e => setOptions(p => p.map((x, j) => (j === i ? e.target.value : x)))} maxLength={120} placeholder={`Choice ${i + 1}`} aria-label={`Choice ${i + 1}`} className={FIELD} />
                </div>
              ))}
              {options.length < 8 && <button type="button" onClick={() => setOptions(p => [...p, ''])} className={`${btnGhost} ${small} !text-primary-700`}><Plus className="w-3.5 h-3.5" />Add a choice</button>}
              {kind === 'quiz' && <textarea value={explanation} onChange={e => setExplanation(e.target.value)} rows={2} maxLength={600} placeholder="Why that answer is right (shown after learners answer)" className={FIELD} />}
            </div>
          )}
          <button type="button" disabled={busy || !title.trim()} onClick={publish} className={PRIMARY}>Publish {KIND_NAME[kind].toLowerCase()}</button>
        </div>
      )}

      {posts && tab === 'discussion' && (
        <div className="space-y-3">
          <ListToolbar v={vt} noun="thread" />
          {threads.length === 0 && <div className={CARD}><EmptyState icon={Users} title="Nothing here yet." hint="Learners' topics and your announcements, polls and quizzes appear here." action={<button className={btnPrimary} onClick={() => setTab('publish')}>Publish something</button>} /></div>}
          {vt.rows.map(t => (
            <article key={t.id} className={`border rounded-xl p-4 ${t.hidden ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-raised'}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <Pill tone={KIND_TONE[t.kind]}>{KIND_NAME[t.kind]}</Pill>
                <span className="font-semibold text-gray-700">{spaceName(t.scope)}</span><span>·</span><span>{t.author}</span><span>·</span><span>{when(t.createdAt)}</span>
                {t.closed && <Pill>Closed</Pill>}
                {t.hidden && <Pill tone="warn" dot>Hidden</Pill>}
              </div>
              <h2 className="text-sm font-semibold text-gray-900 mt-1 break-words">{t.title}</h2>
              <Body p={t} />
              {t.results && (
                <div className="mt-3 space-y-1.5 max-w-[520px]">
                  {t.options.map((o, i) => {
                    const pct = t.results!.total ? Math.round((t.results!.counts[i] / t.results!.total) * 100) : 0
                    return (
                      <div key={i} className="relative border border-gray-200 rounded-lg px-3 py-1.5 text-sm overflow-hidden">
                        <span className="absolute inset-y-0 left-0 bg-primary-100/70" style={{ width: `${pct}%` }} aria-hidden />
                        <span className="relative flex justify-between gap-3"><span>{o}{t.kind === 'quiz' && t.results!.correct === i ? ' ✓' : ''}</span><span className="text-gray-500">{t.results!.counts[i]} · {pct}%</span></span>
                      </div>
                    )
                  })}
                  <details className="text-xs text-gray-500">
                    <summary className="cursor-pointer">{t.results.total} {t.results.total === 1 ? 'answer' : 'answers'}, see who answered</summary>
                    <ul className="mt-1 space-y-0.5 max-h-40 overflow-y-auto break-all">{t.results.voters.map(v => <li key={v.email}>{v.email}: {t.options[v.option]}</li>)}</ul>
                  </details>
                </div>
              )}
              <div className="mt-3 pt-3 border-t border-gray-200 flex flex-wrap gap-1">
                <button disabled={busy} onClick={() => { setReplying(replying === t.id ? null : t.id); setReplyHtml('') }} className={`${btnGhost} ${small} !text-primary-700`}>Reply as the team</button>
                {t.results && <button disabled={busy} onClick={() => act({ action: t.closed ? 'reopen' : 'close', scope: t.scope, id: t.id })} className={`${btnGhost} ${small}`}>{t.closed ? 'Reopen' : 'Close'}</button>}
                <button disabled={busy} onClick={() => act({ action: t.hidden ? 'show' : 'hide', scope: t.scope, id: t.id })} className={`${btnGhost} ${small}`}>{t.hidden ? 'Show' : 'Hide'}</button>
                <button disabled={busy} onClick={async () => { if (await ask({ title: `Delete "${t.title}"?`, body: 'It is removed for good, with its replies.', yes: 'Delete', danger: true })) act({ action: 'delete', scope: t.scope, id: t.id }) }} className={`${btnGhost} ${small} !text-red-700 hover:!bg-red-50`}>Delete</button>
              </div>
              {repliesOf(t.id).length > 0 && (
                <ul className="mt-4 space-y-3 border-l-2 border-gray-200 pl-4">
                  {repliesOf(t.id).map(r => (
                    <li key={r.id} className={`text-sm ${r.hidden ? 'opacity-60' : ''}`}>
                      <span className="font-medium text-gray-800">{r.author}{r.isTeam ? ' (team)' : ''}</span> <span className="text-xs text-gray-500">{when(r.createdAt)}{r.hidden ? ' · hidden' : ''}</span>
                      <Body p={r} />
                      <span className="text-xs">
                        <button disabled={busy} onClick={() => act({ action: r.hidden ? 'show' : 'hide', scope: r.scope, id: r.id })} className="text-gray-600 hover:text-gray-900 mr-3">{r.hidden ? 'Show' : 'Hide'}</button>
                        <button disabled={busy} onClick={async () => { if (await ask({ title: 'Delete this reply?', body: 'It is removed for good.', yes: 'Delete', danger: true })) act({ action: 'delete', scope: r.scope, id: r.id }) }} className="text-red-700 hover:underline">Delete</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {replying === t.id && (
                <div className="mt-4 space-y-2">
                  <RichEditor value={replyHtml} onChange={setReplyHtml} placeholder="Your reply, shown as Gennoor team" minHeight={80} />
                  <button type="button" disabled={busy || !replyHtml.replace(/<[^>]*>/g, '').trim()} onClick={async () => { if (await act({ action: 'reply', scope: t.scope, id: t.id, html: replyHtml })) { setReplying(null); setReplyHtml('') } }} className={PRIMARY}>Send reply</button>
                </div>
              )}
            </article>
          ))}
          <Pager v={vt} />
        </div>
      )}

      {posts && tab === 'refused' && (
        <div className={`${CARD} divide-y divide-gray-200`}>
          {refused.length === 0 && <EmptyState icon={Ban} title="Nobody is blocked." hint="Obscene and abusive words are refused by a fixed list before they appear. Who wrote them is shown here." />}
          {refused.map(x => (
            <div key={x.key} className="px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-gray-900">{x.name || x.email}</span>
                <Pill tone={x.blocked ? 'bad' : 'neutral'}>{x.blocked ? 'Blocked' : x.refused ? 'Refused once' : 'Allowed again'}</Pill>
                <span className="text-xs text-gray-500 break-all">{x.email} · {x.place} · {when(x.at)}</span>
                {x.blocked && <button disabled={busy} onClick={async () => { if (await ask({ title: `Let ${x.name || x.email} write again?`, body: 'They can post in the community and leave reviews again.', yes: 'Allow again' })) act({ action: 'allowAgain', id: x.key }) }} className={`ml-auto ${btnGhost} ${small}`}>Allow again</button>}
              </div>
              <p className="mt-1 text-xs text-gray-600">{x.reason}</p>
              <p className="text-sm text-gray-700 mt-1 whitespace-pre-line break-words">{x.words}</p>
            </div>
          ))}
        </div>
      )}

      {posts && tab === 'reviews' && (
        <div><ListToolbar v={vr} noun="review" />
        <div className={`${CARD} divide-y divide-gray-200`}>
          {reviews.length === 0 && <EmptyState icon={Star} title="No reviews yet." hint="Reviews learners leave on a course appear here." />}
          {vr.rows.map(r => (
            <div key={r.slug + r.id} className={`px-4 py-3.5 ${r.hidden ? 'bg-amber-50' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-gray-900">{'★'.repeat(r.rating)}<span className="text-gray-300">{'★'.repeat(5 - r.rating)}</span></span>
                <span className="text-gray-700">{r.name}</span>
                <span className="text-xs text-gray-500 break-all">{r.email} · {r.slug.toUpperCase()} · {when(r.updatedAt)}</span>
                {r.hidden && <Pill tone="warn" dot>Hidden</Pill>}
                <button disabled={busy} onClick={() => act({ action: r.hidden ? 'showReview' : 'hideReview', scope: r.slug, id: r.id })} className={`ml-auto ${btnGhost} ${small}`}>{r.hidden ? 'Show' : 'Hide'}</button>
              </div>
              {r.text && <p className="text-sm text-gray-700 mt-1 whitespace-pre-line break-words">{r.text}</p>}
            </div>
          ))}
        </div>
        <Pager v={vr} />
        </div>
      )}
    </AdminPage>
  )
}
