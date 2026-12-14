'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Pause, Pencil, Play, Plus, RefreshCw, Search, Sparkles, Trash2, X } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'
import { Segmented, ask, btnPrimary } from '@/components/admin/ui'

// Real moments, on the admin centre's Autopilot page (owner, 14 December 2026: "we want to use this real moment from
// the autopilot", then "It can search for the moment also"). True moments from teaching that a post may use as its
// proof. The autopilot finds some itself; those wait here for one tap. Every change is saved at once; the server
// cleans and checks everything again (api/admin/autopilot/moments).

type Source = 'udemy-review' | 'udemy-stats' | 'studio-review' | 'studio-feedback' | 'studio-stats' | 'linkedin' | 'complimentary' | 'own-note'
type Status = 'approved' | 'suggested' | 'paused'
interface Moment { id: string; text: string; source: Source; where: string; date: string; course: string; person: string; mayName: boolean; status: Status; addedBy: 'owner' | 'finder' | 'seed'; key: string }
interface Bank { moments: Moment[]; dismissed: string[]; foundAt?: string; findNotes?: string[] }
interface Used { posts: number; last?: string }

const SOURCES: { k: Source; label: string }[] = [
  { k: 'own-note', label: 'My own note' }, { k: 'udemy-review', label: 'Udemy review' }, { k: 'udemy-stats', label: 'Udemy numbers' },
  { k: 'studio-review', label: 'Learning Studio review' }, { k: 'studio-feedback', label: 'Studio feedback at completion' }, { k: 'studio-stats', label: 'Learning Studio numbers' },
  { k: 'linkedin', label: 'LinkedIn' }, { k: 'complimentary', label: 'Complimentary access' },
]
const LABEL = Object.fromEntries(SOURCES.map(s => [s.k, s.label])) as Record<Source, string>
const STATUS: Record<Status, { label: string; tone: string }> = {
  approved: { label: 'In use', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  suggested: { label: 'Waiting for your OK', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  paused: { label: 'Paused', tone: 'bg-gray-100 text-gray-700 border-gray-200' },
}

const field = 'w-full text-sm border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const box = 'text-sm border border-gray-200 rounded-md pl-2.5 pr-9 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const btn = 'inline-flex items-center gap-1 px-2.5 py-1.5 text-[13px] font-medium rounded-md border border-gray-200 bg-raised hover:border-gray-400 disabled:opacity-40'
const today = () => new Date().toISOString().slice(0, 10)
const blank = (): Moment => ({ id: '', text: '', source: 'own-note', where: '', date: today(), course: '', person: '', mayName: false, status: 'approved', addedBy: 'owner', key: '' })
const nice = (ymd: string) => (ymd ? new Date(`${ymd.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '')
/** The same words the server refuses, said before saving. */
const warn = (t: string) => [/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ai|in|co|dev|app)\b/i.test(t) && 'no links', /\bfree\b/i.test(t) && 'not "free" (say "complimentary")', /[\u{1D400}-\u{1D7FF}]|\p{Extended_Pictographic}/u.test(t) && 'plain letters only'].filter(Boolean) as string[]

export default function AutopilotMoments() {
  const [bank, setBank] = useState<Bank | null>(null)
  const [used, setUsed] = useState<Record<string, Used>>({})
  const [busy, setBusy] = useState<'' | 'save' | 'find'>('')
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<Status | 'all'>('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Moment | null>(null)

  const take = (j: { bank?: Bank; used?: Record<string, Used> }) => { if (j.bank) setBank({ ...j.bank, moments: Array.isArray(j.bank.moments) ? j.bank.moments : [], dismissed: Array.isArray(j.bank.dismissed) ? j.bank.dismissed : [] }); setUsed(j.used || {}) }
  useEffect(() => {
    fetch('/api/admin/autopilot/moments').then(r => r.json().then(j => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!ok) { setError(j.error || 'Could not load the real moments.'); return }
      take(j)
    }).catch(() => setError('Could not load the real moments.'))
  }, [])

  async function save(moments: Moment[], msg: string, dismissed: string[] = bank?.dismissed || []) {
    setBusy('save'); setError(''); setProblems([]); setNotice('')
    const r = await fetch('/api/admin/autopilot/moments', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ moments, dismissed }) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) { setError(j.error || 'Could not save.'); setProblems(Array.isArray(j.problems) ? j.problems : []); return false }
    take(j); setNotice(msg); return true
  }
  async function find() {
    setBusy('find'); setError(''); setProblems([]); setNotice('')
    const r = await fetch('/api/admin/autopilot/moments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'find' }) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) { setError(j.error || 'The search did not run.'); return }
    take(j); setNotice(Array.isArray(j.notes) && j.notes.length ? `Searched. ${j.notes[0]}.` : 'Searched.')
    if ((j.bank?.moments || []).some((m: Moment) => m.status === 'suggested')) setView('suggested')
  }
  async function saveEdit() {
    if (!bank || !edit || !edit.text.trim()) return
    const next = edit.id ? bank.moments.map(m => (m.id === edit.id ? edit : m)) : [edit, ...bank.moments]
    if (await save(next, edit.id ? 'Saved.' : 'Added. Posts may use it from the next one the autopilot writes.')) setEdit(null)
  }
  const setStatus = (m: Moment, status: Status, msg: string) => bank && save(bank.moments.map(x => (x.id === m.id ? { ...x, status } : x)), msg)
  const dismiss = (m: Moment) => bank && save(bank.moments.filter(x => x.id !== m.id), 'Turned down. It will not be suggested again.', m.key ? [...bank.dismissed, m.key] : bank.dismissed)
  const remove = async (m: Moment) => { if (bank && await ask({ title: 'Remove this moment?', body: 'Posts already written keep their words. To keep it without using it, pause it instead.', yes: 'Remove', danger: true })) save(bank.moments.filter(x => x.id !== m.id), 'Removed.', m.key ? [...bank.dismissed, m.key] : bank.dismissed) }

  const list = bank?.moments || []
  const waiting = list.filter(m => m.status === 'suggested').length
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return list.filter(m => (view === 'all' || m.status === view) && (!words || `${m.text} ${m.course} ${m.where}`.toLowerCase().includes(words)))
      .sort((a, b) => Number(b.status === 'suggested') - Number(a.status === 'suggested') || b.date.localeCompare(a.date))
  }, [list, view, q])
  const count = (s: Status | 'all') => list.filter(m => s === 'all' || m.status === s).length
  const set = (p: Partial<Moment>) => setEdit(x => (x ? { ...x, ...p } : x))
  const warnings = edit ? [...new Set([edit.text, edit.where, edit.course, edit.person].flatMap(warn))] : []

  return (
    <details className="rounded-xl border border-gray-200 bg-raised shadow-sm mb-4 group" open={!!edit || waiting > 0 || undefined}>
      <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center gap-2"><Sparkles className="w-4 h-4 text-gray-500" />Real moments<span className="text-xs font-normal text-gray-500">{bank ? `${count('approved')} in use${waiting ? ` · ${waiting} waiting for your OK` : ''}` : ''}<span className="hidden sm:inline"> · true learner moments a post may use</span></span><ChevronDown className="w-4 h-4 ml-auto text-gray-400 group-open:rotate-180 transition-transform" /></summary>
      <div className="px-4 pb-4 border-t border-gray-100 pt-3">
        <ol className="grid sm:grid-cols-3 gap-2 mb-3 text-xs text-gray-600">
          {[['Add what really happened', 'A review, a learner\'s message, a number from your own data. Word for word for a quote. No links.'], ['The autopilot finds more', 'Each morning it looks at your Udemy and Studio reviews, feedback, LinkedIn comment emails and your own numbers. What it finds waits here for your OK.'], ['Posts use only these', 'A post may lift its proof from a moment in use, about the same course, at most once a month each. Nothing else is told as a learner story.']].map(([h, t], i) => (
            <li key={h} className="rounded-md border border-gray-200 px-3 py-2"><span className="font-semibold text-gray-800">{i + 1}. {h}.</span> {t}</li>
          ))}
        </ol>
        {error && <div className="mb-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm px-3 py-2">{error}{problems.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}</div>}
        {notice && <div className="mb-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-3 py-2">{notice}</div>}

        {edit && (
          <div className="mb-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3">
            <div className="flex items-center gap-2 mb-2"><span className="text-sm font-semibold">{edit.id ? 'Edit moment' : 'New moment'}</span><button type="button" onClick={() => setEdit(null)} aria-label="Close without saving" className={`${btn} ml-auto`}><X className="w-3.5 h-3.5" /></button></div>
            <div className="grid md:grid-cols-2 gap-2.5">
              <label className="block text-xs text-gray-600 md:col-span-2">What happened, or what was said<textarea rows={3} value={edit.text} maxLength={420} placeholder={'A learner wrote after my AI-103 course: "The labs were the part that made it click."'} onChange={e => set({ text: e.target.value.replace(/\n/g, ' ') })} className={`${field} resize-none mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">Where it came from<select value={edit.source} onChange={e => set({ source: e.target.value as Source })} className={`${field} mt-0.5`}>{SOURCES.map(s => <option key={s.k} value={s.k}>{s.label}</option>)}</select></label>
              <label className="block text-xs text-gray-600">When<input type="date" value={edit.date} max={today()} onChange={e => set({ date: e.target.value })} className={`${field} mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">Where exactly (optional)<input value={edit.where} maxLength={140} placeholder="Udemy dashboard, Reviews" onChange={e => set({ where: e.target.value })} className={`${field} mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">Course it is about (optional)<input value={edit.course} maxLength={120} placeholder="AI-103: Build and Ship AI Agents on Microsoft Azure" onChange={e => set({ course: e.target.value })} className={`${field} mt-0.5`} /></label>
              <label className="block text-xs text-gray-600">The person's name (optional)<input value={edit.person} maxLength={60} placeholder="Only if they might be named" onChange={e => set({ person: e.target.value, mayName: e.target.value.trim() ? edit.mayName : false })} className={`${field} mt-0.5`} /></label>
              <label className={`flex items-center gap-2 text-xs ${edit.person.trim() ? 'text-gray-700' : 'text-gray-400'}`}><input type="checkbox" disabled={!edit.person.trim()} checked={edit.mayName} onChange={e => set({ mayName: e.target.checked })} />They agreed to be named in a post<InfoTip text="Leave this off unless the person said yes. Without it, a post says 'a learner' and the name is never used: the autopilot checks every post for it." /></label>
              <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={edit.status === 'approved'} onChange={e => set({ status: e.target.checked ? 'approved' : 'paused' })} />Use in posts</label>
            </div>
            {warnings.length > 0 && <div className="mt-2 text-xs text-amber-800">Please change it first: {warnings.join(', ')}.</div>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" disabled={!!busy || edit.text.trim().length < 15 || warnings.length > 0} onClick={saveEdit} className={btnPrimary}>{busy === 'save' ? 'Saving…' : edit.id ? 'Save changes' : 'Add moment'}</button>
              <button type="button" onClick={() => setEdit(null)} className={btn}>Cancel</button>
              <span className="text-xs text-gray-500">Only true moments: a post states it as fact, in your name.</span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <Segmented ariaLabel="Which moments" value={view} onChange={setView} options={[{ key: 'all' as const, label: 'All', count: count('all') }, { key: 'suggested' as const, label: 'Waiting for you', count: count('suggested') }, { key: 'approved' as const, label: 'In use', count: count('approved') }, { key: 'paused' as const, label: 'Paused', count: count('paused') }]} />
          <div className="flex gap-1.5 ml-auto">
            <button type="button" disabled={!bank || !!busy} onClick={find} className={btn} title="Look in your own sources for new moments now"><RefreshCw className={`w-3.5 h-3.5 ${busy === 'find' ? 'animate-spin' : ''}`} />{busy === 'find' ? 'Searching…' : 'Search now'}</button>
            <button type="button" disabled={!bank || !!busy} onClick={() => setEdit(blank())} className={btnPrimary}><Plus className="w-3.5 h-3.5" />Add moment</button>
          </div>
        </div>
        <label className="relative block mb-3"><Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" /><span className="sr-only">Search</span><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search the words or the course" className={`${field} pl-8`} /></label>

        {!bank ? <div className="text-xs text-gray-500">{error ? '' : 'Loading…'}</div> : !shown.length ? (
          <div className="rounded-md border border-dashed border-gray-300 text-sm text-gray-500 p-6 text-center">{view === 'suggested' ? 'Nothing waiting. The autopilot looks again each morning.' : q ? 'Nothing matches.' : 'Nothing here yet.'}</div>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {shown.map(m => {
              const u = used[m.id]
              return (
                <li key={m.id} className={`p-3 flex flex-col sm:flex-row sm:items-start gap-2 ${m.status === 'paused' ? 'opacity-70' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className={`text-xs px-1.5 py-0.5 rounded border ${STATUS[m.status].tone}`}>{STATUS[m.status].label}</span>
                      <span className="text-xs text-gray-500">{[LABEL[m.source], nice(m.date), m.course, m.addedBy === 'finder' ? 'found by the autopilot' : ''].filter(Boolean).join(' · ')}</span>
                    </div>
                    <div className="text-[13px] text-gray-800 break-words">{m.text}</div>
                    <div className="mt-1 text-xs text-gray-500">{[m.where, m.person ? (m.mayName ? `${m.person} agreed to be named` : `${m.person} is never named`) : '', m.status === 'approved' ? (u?.posts ? `Used in ${u.posts} post${u.posts === 1 ? '' : 's'}, last ${nice(u.last || '')}` : 'Not used in a post yet') : ''].filter(Boolean).join(' · ')}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {m.status === 'suggested' ? <>
                      <button type="button" disabled={!!busy} onClick={() => setStatus(m, 'approved', 'Approved. Posts may use it from now on.')} className={btnPrimary}><Check className="w-3.5 h-3.5" />Approve</button>
                      <button type="button" disabled={!!busy} onClick={() => setEdit({ ...m, status: 'approved' })} className={btn}><Pencil className="w-3 h-3" />Edit first</button>
                      <button type="button" disabled={!!busy} onClick={() => dismiss(m)} className={btn}><X className="w-3 h-3" />Not useful</button>
                    </> : <>
                      <button type="button" disabled={!!busy} onClick={() => setEdit({ ...m })} className={btn}><Pencil className="w-3 h-3" />Edit</button>
                      <button type="button" disabled={!!busy} onClick={() => setStatus(m, m.status === 'approved' ? 'paused' : 'approved', m.status === 'approved' ? 'Paused: kept here, not used in posts.' : 'In use again.')} className={btn}>{m.status === 'approved' ? <><Pause className="w-3 h-3" />Pause</> : <><Play className="w-3 h-3" />Use</>}</button>
                      <button type="button" disabled={!!busy} onClick={() => remove(m)} aria-label="Remove this moment" className={btn}><Trash2 className="w-3 h-3" /></button>
                    </>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-2 text-xs text-gray-500">
          <InfoTip text="Each post is offered at most one moment in use, about its own course when the post is about one, and a moment is not used again within 30 days. The writer quotes it exactly or retells it without adding anything; the critic scores a well-used moment highest and a made-up story lowest. Each post's email says which moment it used." />{' '}
          {bank?.foundAt ? `Last searched ${new Date(bank.foundAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${bank.findNotes?.length ? `: ${bank.findNotes.join('; ')}` : ''}.` : 'Not searched yet: the first search runs tomorrow morning, or press Search now.'}
        </div>
      </div>
    </details>
  )
}
