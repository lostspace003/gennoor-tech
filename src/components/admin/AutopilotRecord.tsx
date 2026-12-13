'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Pause, Pencil, Play, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'
import { Segmented, ask, btnPrimary } from '@/components/admin/ui'

// My record, on the admin centre's Autopilot page (owner, 13 December 2026: "dont i have place where i can enter it
// myself cleanly in admin panel?", then "build it properly with all important options and easy filters and
// process"). Every change is saved at once; the server cleans and checks everything again (api/admin/autopilot/record).

type Kind = 'training' | 'certification' | 'upcoming' | 'milestone'
interface Entry { id: string; kind: Kind; title: string; date: string; topic: string; exam: string; detail: string; issuer: string; where: 'studio' | 'udemy'; active: boolean }
interface Used { posts: number; lastPosted?: string; nextPlanned?: string }

const KINDS: { k: Kind; label: string; many: string; title: string; titleHint: string; date: string; detailHint: string }[] = [
  { k: 'training', label: 'Training', many: 'Trainings', title: 'What you trained', titleHint: 'A three-day Azure AI Foundry training for a bank\'s data team', date: 'Delivered on', detailHint: 'For whom (no names), how long, what they built' },
  { k: 'certification', label: 'Certification', many: 'Certifications', title: 'Certification name', titleHint: 'Microsoft Certified: Agentic AI Business Solutions Architect', date: 'Earned on', detailHint: 'Why you took it, what it covers' },
  { k: 'upcoming', label: 'Upcoming course', many: 'Upcoming courses', title: 'Course title', titleHint: 'Claude for analysts', date: 'Planned for (optional)', detailHint: 'What it is, in one line' },
  { k: 'milestone', label: 'Milestone', many: 'Milestones', title: 'What happened', titleHint: 'I spoke at a university AI week on agents', date: 'On', detailHint: 'One more fact about it' },
]
const KIND = Object.fromEntries(KINDS.map(k => [k.k, k])) as Record<Kind, typeof KINDS[number]>
const TONE: Record<Kind, string> = { training: 'bg-blue-50 text-blue-800 border-blue-200', certification: 'bg-emerald-50 text-emerald-800 border-emerald-200', upcoming: 'bg-amber-50 text-amber-800 border-amber-200', milestone: 'bg-gray-100 text-gray-700 border-gray-200' }

const field = 'w-full text-sm border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const box = 'text-sm border border-gray-200 rounded-md pl-2.5 pr-9 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const btn = 'inline-flex items-center gap-1 px-2.5 py-1.5 text-[13px] font-medium rounded-md border border-gray-200 bg-raised hover:border-gray-400 disabled:opacity-40'
const chip = (on: boolean) => `text-xs px-2 py-1 rounded-md border ${on ? 'border-primary-600 bg-primary-50 text-primary-700 font-semibold' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`
const blank = (kind: Kind): Entry => ({ id: '', kind, title: '', date: '', topic: '', exam: '', detail: '', issuer: kind === 'certification' ? 'Microsoft' : '', where: 'studio', active: true })
const nice = (ymd: string) => (ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '')
/** The same words the server refuses, said before saving. */
const warn = (t: string) => [/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ai|in|co|dev|app)\b/i.test(t) && 'no links', /\bfree\b/i.test(t) && 'not "free" (say "complimentary")', /[\u{1D400}-\u{1D7FF}]|\p{Extended_Pictographic}/u.test(t) && 'plain letters only'].filter(Boolean) as string[]

export default function AutopilotRecord() {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [used, setUsed] = useState<Record<string, Used>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const [state, setState] = useState<'all' | 'on' | 'off'>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'az'>('newest')
  const [edit, setEdit] = useState<Entry | null>(null)

  useEffect(() => {
    fetch('/api/admin/autopilot/record').then(r => r.json().then(j => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!ok) { setError(j.error || 'Could not load your record.'); return }
      setEntries(Array.isArray(j.record?.entries) ? j.record.entries : []); setUsed(j.used || {})
    }).catch(() => setError('Could not load your record.'))
  }, [])

  async function save(next: Entry[], msg: string) {
    setBusy(true); setError(''); setProblems([]); setNotice('')
    const r = await fetch('/api/admin/autopilot/record', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entries: next }) })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) { setError(j.error || 'Could not save.'); setProblems(Array.isArray(j.problems) ? j.problems : []); return false }
    setEntries(j.record.entries); setUsed(j.used || {}); setNotice(msg); return true
  }
  async function saveEdit() {
    if (!entries || !edit || !edit.title.trim()) return
    const next = edit.id ? entries.map(e => (e.id === edit.id ? edit : e)) : [edit, ...entries]
    if (await save(next, edit.id ? 'Saved. The autopilot uses it from its next check.' : 'Added. The autopilot uses it from its next check.')) setEdit(null)
  }
  const toggle = (e: Entry) => entries && save(entries.map(x => (x.id === e.id ? { ...x, active: !x.active } : x)), e.active ? 'Paused: kept here, not used in posts.' : 'In use again.')
  const remove = async (e: Entry) => { if (entries && await ask({ title: `Remove "${e.title}"?`, body: 'Posts already planned from it keep their facts. To keep it without using it, pause it instead.', yes: 'Remove', danger: true })) save(entries.filter(x => x.id !== e.id), 'Removed.') }

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (entries || [])
      .filter(e => (kind === 'all' || e.kind === kind) && (state === 'all' || (state === 'on') === e.active))
      .filter(e => !words || `${e.title} ${e.topic} ${e.exam} ${e.detail}`.toLowerCase().includes(words))
      .sort((a, b) => (sort === 'az' ? a.title.localeCompare(b.title) : sort === 'oldest' ? (a.date || '9').localeCompare(b.date || '9') : (b.date || '0').localeCompare(a.date || '0')))
  }, [entries, kind, state, q, sort])
  const count = (k: Kind | 'all') => (entries || []).filter(e => k === 'all' || e.kind === k).length
  const filtered = kind !== 'all' || state !== 'all' || !!q.trim()
  const k = edit ? KIND[edit.kind] : null
  const set = (p: Partial<Entry>) => setEdit(x => (x ? { ...x, ...p } : x))
  const warnings = edit ? [...new Set([edit.title, edit.topic, edit.detail].flatMap(warn))] : []

  return (
    <details className="rounded-xl border border-gray-200 bg-raised shadow-sm mb-4 group" open={!!edit || undefined}>
      <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center gap-2"><UserRound className="w-4 h-4 text-gray-500" />My record<span className="text-xs font-normal text-gray-500">{entries ? `${entries.filter(e => e.active).length} in use` : ''}<span className="hidden sm:inline"> · trainings, certifications, upcoming courses, milestones</span></span><ChevronDown className="w-4 h-4 ml-auto text-gray-400 group-open:rotate-180 transition-transform" /></summary>
      <div className="px-4 pb-4 border-t border-gray-100 pt-3">
        <ol className="grid sm:grid-cols-3 gap-2 mb-3 text-xs text-gray-600">
          {[['Add what you did', 'A training, a certification, a course on the way or a milestone. Plain words, no customer names, no links.'], ['The autopilot uses it', 'Entries that are in use become posts and facts a post may state, from the next check.'], ['See when it was used', 'Each entry shows when it was posted and when it is planned next. Pause one to keep it without using it.']].map(([h, t], i) => (
            <li key={h} className="rounded-md border border-gray-200 px-3 py-2"><span className="font-semibold text-gray-800">{i + 1}. {h}.</span> {t}</li>
          ))}
        </ol>
        {error && <div className="mb-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm px-3 py-2">{error}{problems.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}</div>}
        {notice && <div className="mb-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-3 py-2">{notice}</div>}

        {edit && k && (
          <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3">
            <div className="flex items-center gap-2 mb-2"><span className="text-sm font-semibold">{edit.id ? 'Edit entry' : 'New entry'}</span><button type="button" onClick={() => setEdit(null)} aria-label="Close without saving" className={`${btn} ml-auto`}><X className="w-3.5 h-3.5" /></button></div>
            <div role="radiogroup" aria-label="Kind of entry" className="flex flex-wrap gap-1 mb-2.5">
              {KINDS.map(x => <button key={x.k} type="button" role="radio" aria-checked={edit.kind === x.k} onClick={() => set({ kind: x.k, issuer: x.k === 'certification' ? edit.issuer || 'Microsoft' : '' })} className={chip(edit.kind === x.k)}>{x.label}</button>)}
            </div>
            <div className="grid md:grid-cols-2 gap-2.5">
              <label className="block text-xs text-gray-600 md:col-span-2">{k.title}<textarea rows={2} value={edit.title} maxLength={140} placeholder={k.titleHint} onChange={e => set({ title: e.target.value.replace(/\n/g, ' ') })} className={`${field} resize-none mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">{k.date}<input type="date" value={edit.date} onChange={e => set({ date: e.target.value })} className={`${field} mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">Topic<input value={edit.topic} maxLength={60} placeholder="Azure AI Foundry, Claude Code, Copilot Studio…" onChange={e => set({ topic: e.target.value })} className={`${field} mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">Exam code (optional)<input value={edit.exam} maxLength={12} placeholder="AI-103" onChange={e => set({ exam: e.target.value.toUpperCase() })} className={`${field} mt-0.5`} /></label>
              {edit.kind === 'certification' && <label className="block text-xs text-gray-600">Issued by<select value={edit.issuer} onChange={e => set({ issuer: e.target.value })} className={`${field} mt-0.5`}>{['Microsoft', 'Anthropic', 'GitHub', 'Other'].map(x => <option key={x}>{x}</option>)}</select></label>}
              {edit.kind === 'upcoming' && <label className="block text-xs text-gray-600">Where it will be<select value={edit.where} onChange={e => set({ where: e.target.value === 'udemy' ? 'udemy' : 'studio' })} className={`${field} mt-0.5`}><option value="studio">Gennoor Learning Studio</option><option value="udemy">Udemy</option></select></label>}
              <label className="block text-xs text-gray-600 md:col-span-2">More detail (optional)<textarea rows={2} value={edit.detail} maxLength={240} placeholder={k.detailHint} onChange={e => set({ detail: e.target.value.replace(/\n/g, ' ') })} className={`${field} resize-none mt-0.5`} /></label>
              <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={edit.active} onChange={e => set({ active: e.target.checked })} />Use in posts</label>
            </div>
            {warnings.length > 0 && <div className="mt-2 text-xs text-amber-800">Please change it first: {warnings.join(', ')}.</div>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" disabled={busy || !edit.title.trim() || warnings.length > 0} onClick={saveEdit} className={btnPrimary}>{busy ? 'Saving…' : edit.id ? 'Save changes' : 'Add to my record'}</button>
              <button type="button" onClick={() => setEdit(null)} className={btn}>Cancel</button>
              <span className="text-xs text-gray-500">Nothing is posted from here. The autopilot picks it up when it plans.</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <Segmented ariaLabel="Kind of entry" value={kind} onChange={setKind} options={[{ key: 'all' as const, label: 'All', count: count('all') }, ...KINDS.map(x => ({ key: x.k, label: x.many, count: count(x.k) }))]} />
          <button type="button" disabled={!entries || busy} onClick={() => setEdit(blank(kind === 'all' ? 'training' : kind))} className={`${btnPrimary} ml-auto`}><Plus className="w-3.5 h-3.5" />Add entry</button>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <label className="relative flex-1 min-w-[12rem]"><Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" /><span className="sr-only">Search</span><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, topic or exam" className={`${field} pl-8`} /></label>
          <select aria-label="In use or paused" value={state} onChange={e => setState(e.target.value as typeof state)} className={box}><option value="all">In use and paused</option><option value="on">In use</option><option value="off">Paused</option></select>
          <select aria-label="Order" value={sort} onChange={e => setSort(e.target.value as typeof sort)} className={box}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="az">A to Z</option></select>
          {filtered && <button type="button" onClick={() => { setKind('all'); setState('all'); setQ('') }} className={btn}>Clear filters</button>}
        </div>

        {!entries ? <div className="text-xs text-gray-500">{error ? '' : 'Loading…'}</div> : !shown.length ? (
          <div className="rounded-md border border-dashed border-gray-300 text-sm text-gray-500 p-6 text-center">{filtered ? 'Nothing matches these filters.' : 'Nothing here yet. Add a training you delivered first: career posts and the "a class I taught" opening use them.'}</div>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {shown.map(e => {
              const u = used[e.id]
              return (
                <li key={e.id} className={`p-3 flex flex-col sm:flex-row sm:items-start gap-2 ${e.active ? '' : 'opacity-70'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-xs px-1.5 py-0.5 rounded border ${TONE[e.kind]}`}>{KIND[e.kind].label}</span>
                      {!e.active && <span className="text-xs px-1.5 py-0.5 rounded border border-gray-200 text-gray-600">Paused</span>}
                      <span className="text-[13px] font-medium break-words">{e.title}</span>
                    </div>
                    <div className="mt-1 text-xs text-gray-500">{[e.date && nice(e.date), e.topic, e.exam, e.kind === 'certification' && e.issuer, e.kind === 'upcoming' && (e.where === 'udemy' ? 'Udemy' : 'Learning Studio')].filter(Boolean).join(' · ') || 'No date or topic'}</div>
                    {e.detail && <div className="mt-0.5 text-xs text-gray-600 break-words">{e.detail}</div>}
                    <div className="mt-1 text-xs text-gray-600">{u?.posts ? `Posted ${u.posts}×, last on ${nice(u.lastPosted!)}` : 'Not posted yet'}{u?.nextPlanned ? ` · next planned ${nice(u.nextPlanned)}` : ''}</div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button type="button" disabled={busy} onClick={() => setEdit({ ...e })} className={btn}><Pencil className="w-3 h-3" />Edit</button>
                    <button type="button" disabled={busy} onClick={() => toggle(e)} className={btn} title={e.active ? 'Keep it, but do not use it in posts' : 'Use it in posts again'}>{e.active ? <><Pause className="w-3 h-3" />Pause</> : <><Play className="w-3 h-3" />Use</>}</button>
                    <button type="button" disabled={busy} onClick={() => remove(e)} aria-label={`Remove ${e.title}`} className={btn}><Trash2 className="w-3 h-3" /></button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-2 text-xs text-gray-500"><InfoTip text="Each entry becomes facts a post may state, numbers included. Certifications and milestones lead the career posts, trainings follow. An upcoming course is announced until the Learning Studio or Udemy shows a course of the same title." /> How the autopilot uses this</div>
      </div>
    </details>
  )
}
