'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, Send, Sparkles, Trash2 } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, Section, ask, btn, btnGhost, btnPrimary, card, field, label } from '@/components/admin/ui'
import type { CourseUpdate } from '@/lib/course-updates'

// "What's new in this course" (owner, 13 December 2026: "student update email, everything"). Say what changed in a
// course; a short note is drafted; edit it; approve it. Only then does it show on the course page and go by email to
// the students enrolled in that course, a few at a time. A Udemy version is given to paste into Udemy's announcements.

type Row = Omit<CourseUpdate, 'queue' | 'sent' | 'failed'> & { total: number; sentCount: number; failedCount: number }
const when = (iso?: string) => (!iso || Number.isNaN(Date.parse(iso)) ? '' : new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))

async function post(body: Record<string, unknown>, read = false) {
  const r = await fetch('/api/admin/course-updates', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Gn-Read': read ? '1' : '' }, body: JSON.stringify(body) }).catch(() => null)
  const j = r ? await r.json().catch(() => ({})) : {}
  return { ok: !!r?.ok, ...j } as { ok: boolean; error?: string; update?: Row; audience?: number | null }
}

function UpdateCard({ u, onChange, onGone }: { u: Row; onChange: (u: Row) => void; onGone: (id: string) => void }) {
  const [note, setNote] = useState(u.note)
  const [udemy, setUdemy] = useState(u.udemyNote || '')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const draft = u.status === 'draft'
  const save = async () => {
    setBusy('save'); setErr('')
    const r = await post({ action: 'save', id: u.id, note, udemyNote: udemy })
    setBusy('')
    if (!r.ok || !r.update) { setErr(r.error || 'Could not save.'); return false }
    onChange(r.update); return true
  }
  const approve = async () => {
    const a = await post({ action: 'audience', slug: u.slug }, true)
    const n = typeof a.audience === 'number' ? a.audience : null
    if (!(await ask({ title: `Send "What's new" for ${u.course}?`, body: `It shows on the course page now, and goes by email to ${n === null ? 'the students enrolled in this course' : `${n} enrolled ${n === 1 ? 'student' : 'students'}`}, a few at a time over the next hours, each with an unsubscribe link. It cannot be taken back.`, yes: 'Approve and send' }))) return
    if (note !== u.note || udemy !== (u.udemyNote || '')) { if (!(await save())) return }
    setBusy('approve'); setErr('')
    const r = await post({ action: 'approve', id: u.id })
    setBusy('')
    if (!r.ok || !r.update) { setErr(r.error || 'Could not approve.'); return }
    onChange(r.update)
  }
  const remove = async () => {
    if (!(await ask({ title: 'Delete this draft?', body: 'Nothing has been sent; the draft is removed.', yes: 'Delete', danger: true }))) return
    const r = await post({ action: 'delete', id: u.id })
    if (r.ok) onGone(u.id); else setErr(r.error || 'Could not delete.')
  }
  const copy = async () => { try { await navigator.clipboard.writeText(udemy); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setErr('Copy did not work; select the words and copy them.') } }
  return (
    <li className={`${card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
        <Pill tone={draft ? 'warn' : u.status === 'sending' ? 'accent' : 'good'}>{draft ? 'Draft, not sent' : u.status === 'sending' ? 'Sending' : 'Sent'}</Pill>
        <span className="font-medium text-gray-900">{u.course}</span>
        <span>· {when(u.approvedAt || u.createdAt)}</span>
        {!draft && <span>· {u.sentCount} of {u.total} emailed{u.failedCount ? `, ${u.failedCount} not sent` : ''}</span>}
      </div>
      <p className="mt-2 text-xs text-gray-500"><span className="font-medium text-gray-600">What changed: </span>{u.changes}</p>
      <label className={`${label} mt-3`} htmlFor={`n-${u.id}`}>The note students get, on the course page and by email</label>
      <textarea id={`n-${u.id}`} value={note} onChange={e => setNote(e.target.value)} readOnly={!draft} rows={6} className={`${field} leading-relaxed`} />
      <label className={`${label} mt-3`} htmlFor={`u-${u.id}`}>For Udemy: paste this into the course&apos;s announcements on Udemy</label>
      <textarea id={`u-${u.id}`} value={udemy} onChange={e => setUdemy(e.target.value)} readOnly={!draft} rows={4} className={`${field} leading-relaxed`} />
      {err && <Notice tone="error" className="mt-3 mb-0">{err}</Notice>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {draft && <button type="button" className={btnPrimary} disabled={!!busy || !note.trim()} onClick={approve}><Send className="h-3.5 w-3.5" />{busy === 'approve' ? 'Approving…' : 'Approve and send'}</button>}
        {draft && <button type="button" className={btn} disabled={!!busy} onClick={save}><Check className="h-3.5 w-3.5" />{busy === 'save' ? 'Saving…' : 'Save'}</button>}
        {udemy && <button type="button" className={btn} onClick={copy}><Copy className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy for Udemy'}</button>}
        {draft && <button type="button" className={btnGhost} onClick={remove}><Trash2 className="h-3.5 w-3.5" />Delete</button>}
      </div>
    </li>
  )
}

export default function CourseUpdatesPage() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [courses, setCourses] = useState<{ slug: string; title: string }[]>([])
  const [slug, setSlug] = useState('')
  const [changes, setChanges] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  useEffect(() => {
    fetch('/api/admin/course-updates').then(r => (r.ok ? r.json() : Promise.reject())).then(j => { setRows(j.updates || []); setCourses(j.courses || []) }).catch(() => { setRows([]); setError('Could not read the notes.') })
  }, [])
  const draftIt = async () => {
    setBusy(true); setError(''); setDone('')
    const r = await post({ action: 'draft', slug, changes }, true)
    setBusy(false)
    if (!r.ok || !r.update) { setError(r.error || 'Could not draft the note.'); return }
    setRows(x => [r.update!, ...(x || [])]); setChanges('')
    setDone(`Drafted. Nothing is sent until you approve it${typeof r.audience === 'number' ? `; it would go to ${r.audience} enrolled ${r.audience === 1 ? 'student' : 'students'}` : ''}.`)
  }
  return (
    <AdminPage title="What's new emails" description="When a course changes, tell its students: a short note on the course page and by email to everyone enrolled. Nothing goes out until you approve it."
      info="Only students enrolled in that course in the Learning Studio get the email, and never anyone who unsubscribed. Emails go a few at a time within the site's hourly limit. Udemy's students are not ours to email: copy the Udemy version into the course's announcements on Udemy.">
      <Section title="A course was updated">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,16rem)_1fr]">
          <div>
            <label className={label} htmlFor="cu-course">Course</label>
            <select id="cu-course" value={slug} onChange={e => setSlug(e.target.value)} className={`${field} pr-9`}>
              <option value="">Pick a course</option>
              {courses.map(c => <option key={c.slug} value={c.slug}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="cu-changes">What changed (a line each: a new lab, a module brought up to date, an exam change covered)</label>
            <textarea id="cu-changes" value={changes} onChange={e => setChanges(e.target.value.slice(0, 3000))} rows={4} className={field} placeholder="New lab: build an agent with tool calling. Module 4 updated for the new exam skills." />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={btnPrimary} disabled={busy || !slug || changes.trim().length < 10} onClick={draftIt}><Sparkles className="h-3.5 w-3.5" />{busy ? 'Drafting…' : 'Draft the note'}</button>
          <span className="text-xs text-gray-500">A draft only. You read and approve it before anything goes out.</span>
        </div>
        {error && <Notice tone="error" className="mt-3 mb-0" onClose={() => setError('')}>{error}</Notice>}
        {done && <Notice tone="success" className="mt-3 mb-0" onClose={() => setDone('')}>{done}</Notice>}
      </Section>
      <Section title="Notes" className="mt-6">
        {!rows ? <Loading rows={3} label="Reading the notes" /> : !rows.length
          ? <EmptyState title="No notes yet" hint="Pick a course above and say what changed." />
          : <ul className="space-y-3">{rows.map(u => <UpdateCard key={u.id} u={u} onChange={n => setRows(x => (x || []).map(y => (y.id === n.id ? n : y)))} onGone={id => setRows(x => (x || []).filter(y => y.id !== id))} />)}</ul>}
      </Section>
    </AdminPage>
  )
}
