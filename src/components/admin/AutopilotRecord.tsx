'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, Plus, Trash2, UserRound } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'

// My record, on the admin centre's Autopilot page (owner, 13 December 2026: "dont i have place where i can enter it
// myself cleanly in admin panel?"). The server cleans and checks everything again (api/admin/autopilot/record).

interface Training { text: string }
interface Cert { name: string; earned: string }
interface Upcoming { title: string; about: string; where: 'studio' | 'udemy' }
interface OwnerRecord { trainings: Training[]; certifications: Cert[]; upcoming: Upcoming[]; updatedAt?: string }

const box = 'text-sm border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const field = 'w-full text-sm border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const btn = 'inline-flex items-center gap-1 px-3 py-1.5 text-[13px] font-medium rounded-md border border-gray-200 bg-raised hover:border-gray-400 disabled:opacity-40'
const iconBtn = 'shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-md border border-gray-200 bg-raised text-gray-500 hover:border-gray-400'

export default function AutopilotRecord({ tz }: { tz: string }) {
  const [rec, setRec] = useState<OwnerRecord | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<string[]>([])
  const [notice, setNotice] = useState('')

  useEffect(() => {
    fetch('/api/admin/autopilot/record').then(r => r.json().then(j => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!ok) { setError(j.error || 'Could not load your record.'); return }
      const r = j.record || {}
      setRec({ trainings: r.trainings || [], certifications: r.certifications || [], upcoming: r.upcoming || [], updatedAt: r.updatedAt })
    }).catch(() => setError('Could not load your record.'))
  }, [])

  const change = (p: Partial<OwnerRecord>) => { setRec(r => (r ? { ...r, ...p } : r)); setDirty(true); setNotice('') }
  const at = <T,>(xs: T[], i: number, p: Partial<T>) => xs.map((x, j) => (j === i ? { ...x, ...p } : x))
  const without = <T,>(xs: T[], i: number) => xs.filter((_, j) => j !== i)

  async function save() {
    if (!rec) return
    setBusy(true); setError(''); setProblems([]); setNotice('')
    const r = await fetch('/api/admin/autopilot/record', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trainings: rec.trainings, certifications: rec.certifications, upcoming: rec.upcoming }) })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) { setError(j.error || 'Could not save.'); setProblems(Array.isArray(j.problems) ? j.problems : []); return }
    setRec(j.record); setDirty(false); setNotice('Saved. The autopilot uses this from its next check.')
  }

  const head = (title: string, hint: string, add: () => void, full: boolean) => (
    <div className="flex items-center gap-2 mb-1.5">
      <div className="text-xs font-semibold">{title}<InfoTip text={hint} /></div>
      <button type="button" onClick={add} disabled={full} className={`${btn} ml-auto`}><Plus className="w-3 h-3" />Add</button>
    </div>
  )
  const none = (text: string) => <div className="text-xs text-gray-500 rounded-md border border-dashed border-gray-300 px-3 py-2">{text}</div>

  return (
    <details className="rounded-xl border border-gray-200 bg-raised shadow-sm mb-4 group" open={dirty || undefined}>
      <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center gap-2"><UserRound className="w-4 h-4 text-gray-500" />My record<span className="hidden sm:inline text-xs font-normal text-gray-500">trainings, new certifications, upcoming courses</span><ChevronDown className="w-4 h-4 ml-auto text-gray-400 group-open:rotate-180 transition-transform" /></summary>
      <div className="px-4 pb-4 border-t border-gray-100 pt-3">
        <p className="text-xs text-gray-600 mb-3 max-w-3xl">Your posts are written only from facts. Add what is new here and the autopilot can use it: as the subject of a post, and as a fact a post may state. Plain words, no links, no customer names, and nothing called &quot;free&quot;.</p>
        {error && <div className="mb-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm px-3 py-2">{error}{problems.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}</div>}
        {notice && <div className="mb-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm px-3 py-2">{notice}</div>}
        {!rec ? <div className="text-xs text-gray-500">{error ? '' : 'Loading…'}</div> : (
          <div className="grid lg:grid-cols-3 gap-5">
            <section>
              {head('Trainings I delivered', 'One line each, as you would say it in a post. For example: "A three-day Azure AI training for a bank\'s data team". Never the customer\'s name.', () => change({ trainings: [...rec.trainings, { text: '' }] }), rec.trainings.length >= 30)}
              <div className="space-y-1.5">
                {!rec.trainings.length && none('None yet. Career posts and the "a class I taught" opening use these.')}
                {rec.trainings.map((t, i) => (
                  <div key={i} className="flex gap-1.5">
                    <textarea aria-label={`Training ${i + 1}`} rows={2} value={t.text} maxLength={200} placeholder="What you trained, for whom (no names)" onChange={e => change({ trainings: at(rec.trainings, i, { text: e.target.value.replace(/\n/g, ' ') }) })} className={`${field} resize-none`} />
                    <button type="button" aria-label={`Remove training ${i + 1}`} onClick={() => change({ trainings: without(rec.trainings, i) })} className={iconBtn}><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </section>
            <section>
              {head('New certifications', 'Certifications not yet on the credentials page. The newest one comes up first in a career post.', () => change({ certifications: [...rec.certifications, { name: '', earned: '' }] }), rec.certifications.length >= 30)}
              <div className="space-y-2.5">
                {!rec.certifications.length && none('None yet. Those on the credentials page are already used.')}
                {rec.certifications.map((c, i) => (
                  <div key={i} className="rounded-md border border-gray-200 p-2 space-y-1.5">
                    <div className="flex gap-1.5">
                      <textarea aria-label={`Certification ${i + 1}`} rows={2} value={c.name} maxLength={120} placeholder="Name of the certification" onChange={e => change({ certifications: at(rec.certifications, i, { name: e.target.value.replace(/\n/g, ' ') }) })} className={`${field} resize-none`} />
                      <button type="button" aria-label={`Remove certification ${i + 1}`} onClick={() => change({ certifications: without(rec.certifications, i) })} className={iconBtn}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-gray-600">Earned on<input aria-label={`Certification ${i + 1}, date earned`} type="date" value={c.earned} onChange={e => change({ certifications: at(rec.certifications, i, { earned: e.target.value }) })} className={box} /></label>
                  </div>
                ))}
              </div>
            </section>
            <section>
              {head('Upcoming courses', 'A course you are building that is not yet in the Learning Studio or on Udemy. Once it appears there, it is announced from there instead.', () => change({ upcoming: [...rec.upcoming, { title: '', about: '', where: 'studio' }] }), rec.upcoming.length >= 20)}
              <div className="space-y-2.5">
                {!rec.upcoming.length && none('None yet. Courses already in the Studio or on Udemy are found by themselves.')}
                {rec.upcoming.map((u, i) => (
                  <div key={i} className="rounded-md border border-gray-200 p-2 space-y-1.5">
                    <div className="flex gap-1.5">
                      <input aria-label={`Upcoming course ${i + 1}, title`} value={u.title} maxLength={120} placeholder="Course title" onChange={e => change({ upcoming: at(rec.upcoming, i, { title: e.target.value }) })} className={field} />
                      <button type="button" aria-label={`Remove upcoming course ${i + 1}`} onClick={() => change({ upcoming: without(rec.upcoming, i) })} className={iconBtn}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <textarea aria-label={`Upcoming course ${i + 1}, what it is`} rows={2} value={u.about} maxLength={240} placeholder="What it is, in one line" onChange={e => change({ upcoming: at(rec.upcoming, i, { about: e.target.value.replace(/\n/g, ' ') }) })} className={`${field} resize-none`} />
                    <select aria-label={`Upcoming course ${i + 1}, where`} value={u.where} onChange={e => change({ upcoming: at(rec.upcoming, i, { where: e.target.value === 'udemy' ? 'udemy' : 'studio' }) })} className={field}>
                      <option value="studio">Gennoor Learning Studio</option><option value="udemy">Udemy</option>
                    </select>
                  </div>
                ))}
              </div>
            </section>
            <div className="lg:col-span-3 flex flex-wrap items-center gap-2">
              <button type="button" disabled={!dirty || busy} onClick={save} className="px-3.5 py-2 text-[13px] font-medium bg-gray-800 text-white rounded-md hover:bg-gray-900 disabled:opacity-40">{busy ? 'Saving…' : 'Save my record'}</button>
              {dirty && <span className="text-xs text-gray-500">Not saved yet.</span>}
              {!dirty && rec.updatedAt && <span className="text-xs text-gray-500">Last saved {new Date(rec.updatedAt).toLocaleString('en-IN', { timeZone: tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>}
            </div>
          </div>
        )}
      </div>
    </details>
  )
}
