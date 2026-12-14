'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronRight, GraduationCap, Loader2, RefreshCw, SearchX, UploadCloud } from 'lucide-react'
import { AdminPage, EmptyState, Notice, Pill, Segmented, askFor, btn, btnPrimary, card, field, small } from '@/components/admin/ui'
import { EMPTY_CUSTOM, TRACKS, mergedOptions, type CustomTaxonomy, type Facet } from '@/lib/lms-taxonomy'
import ImportProgress from '@/components/admin/ImportProgress'
import { AdminFetchError, adminJson } from '@/lib/admin-fetch'
import type { JobView } from '@/lib/lms-import-progress'

/** What a lost or cut-off import answer says (App Service's timeout page, a restart): the job itself is safe. */
const IMPORT_SLOW = 'The server took too long or restarted; press Continue, nothing is lost.'
/** Imports started in this browser, by course slug: { [slug]: { id, at } }. Reloading the page shows the import again. */
const IMPORTS_KEY = 'gennoor.admin.lmsImports'
/** The container link of an import, kept in this tab only (never on the server): rounds need it to read the package. */
const sasKey = (id: string) => `gennoor.admin.lmsImport.sas.${id}`
/** A finished import stays on the page this long after a reload, so its summary is not lost. */
const SHOW_DONE_MS = 30 * 60_000
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

type Remembered = Record<string, { id: string; at: number }>
function readRemembered(): Remembered {
  try { return JSON.parse(localStorage.getItem(IMPORTS_KEY) || '{}') || {} } catch { return {} }
}
function remember(job: JobView) {
  try {
    const m = readRemembered()
    for (const k of Object.keys(m)) if (m[k].id === job.id) delete m[k]
    m[job.slug] = { id: job.id, at: job.createdAt }
    localStorage.setItem(IMPORTS_KEY, JSON.stringify(m))
  } catch { /* private window: the import still runs, it is just not shown again after a reload */ }
}
function forget(id: string) {
  try {
    const m = readRemembered()
    for (const k of Object.keys(m)) if (m[k].id === id) delete m[k]
    localStorage.setItem(IMPORTS_KEY, JSON.stringify(m))
    sessionStorage.removeItem(sasKey(id))
  } catch { /* nothing kept */ }
}

interface Row {
  slug: string
  code: string
  title: string
  stats: { sections: number; lectures: number; quizzes: number; coding?: number }
  published: boolean
  protected?: boolean
  vendor: string
  kind: string
  level: string
  topics: string[]
  domains: string[]
  track: string
  builtIn?: boolean
  lessons?: { id: string; title: string; section: string }[]
  copy: { total: number; success: number; pending: number; failed: number; missing: number } | null
  /** the file count has been asked for (a null copy after that = could not be counted) */
  copyRead?: boolean
}

const finishedCopy = (r: Row) => !!r.copy && r.copy.total > 0 && r.copy.success === r.copy.total

/** "+ Add new" box for one filter: creates a custom value, saves it, and hands the new value back. */
function AddNew({ facet, noun, onAdded }: { facet: Facet; noun: string; onAdded: (name: string, id: string, custom: CustomTaxonomy) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const add = async () => {
    setBusy(true)
    setNote(null)
    try {
      const d = await adminJson('/api/admin/lms/taxonomy', { json: { facet, name } })
      setNote({ ok: true, text: `Added "${d.name}". It is now in this list, and in the public filters once a course uses it.` })
      setName('')
      onAdded(d.name, d.id, d.custom)
    } catch (e: any) {
      setNote({ ok: false, text: e.message })
    } finally {
      setBusy(false)
    }
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-xs font-semibold text-gray-700 underline underline-offset-2 hover:text-primary">
        + Add new {noun}
      </button>
    )
  }
  const example = facet === 'vendor' ? 'Databricks' : facet === 'topic' ? 'Data Engineering' : facet === 'domain' ? 'Telecom' : facet === 'level' ? 'Advanced' : 'Workshop'
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && name.trim() && !busy) { e.preventDefault(); add() } }}
          maxLength={40}
          aria-label={`New ${noun} name`}
          placeholder={`New ${noun}, e.g. ${example}`}
          className={`${field} min-w-0 flex-1 !w-auto`}
        />
        <button type="button" onClick={add} disabled={busy || !name.trim()} className={`${btnPrimary} ${small}`}>{busy ? 'Adding…' : 'Add'}</button>
        <button type="button" onClick={() => { setOpen(false); setNote(null) }} className="text-xs text-gray-500 hover:text-gray-800">Close</button>
      </div>
      {note && <p role="status" className={`mt-1 text-xs break-words ${note.ok ? 'text-emerald-700' : 'text-red-700'}`}>{note.text}</p>}
    </div>
  )
}

function Checks({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-xs font-semibold text-gray-800 mb-2">{label}</legend>
      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
        {options.map(o => {
          const on = value.includes(o)
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter(x => x !== o) : [...value, o])}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${on ? 'chip-on' :'bg-raised text-gray-700 border-gray-300 hover:border-primary'}`}
            >
              {o}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export default function AdminLmsPage() {
  const [rows, setRows] = useState<Row[]>([])
  const rowsRef = useRef<Row[]>([])
  rowsRef.current = rows
  const [topMsg, setTopMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [courseQ, setCourseQ] = useState('')
  const [pubShown, setPubShown] = useState<'all' | 'published' | 'draft'>('all')
  // The list takes a few seconds to arrive (the server counts every file of every course), so the page says so
  const [listState, setListState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const loadingNow = useRef(false)
  const [sasUrl, setSasUrl] = useState('')
  const [slug, setSlug] = useState('')
  const [vendor, setVendor] = useState('')
  const [kind, setKind] = useState('')
  const [impTopics, setImpTopics] = useState<string[]>([])
  const [impDomains, setImpDomains] = useState<string[]>([])
  const [tagSlug, setTagSlug] = useState('')
  const [tag, setTag] = useState<{ vendor: string; kind: string; level: string; topics: string[]; domains: string[]; track: string }>({ vendor: '', kind: '', level: '', topics: [], domains: [], track: '' })
  const [tagMsg, setTagMsg] = useState('')
  const [assetSlug, setAssetSlug] = useState('')
  const [assetKind, setAssetKind] = useState<'promo' | 'thumbnail'>('promo')
  const [assetUrl, setAssetUrl] = useState('')
  const [assetMsg, setAssetMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [assetBusy, setAssetBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  // The import job on screen, whether this tab is driving its rounds, and what went wrong in this tab
  const [job, setJob] = useState<JobView | null>(null)
  const [driving, setDriving] = useState(false)
  const [driveError, setDriveError] = useState<string | null>(null)
  const drivingRef = useRef(false)
  const unmounted = useRef(false)
  const [starting, setStarting] = useState(false)
  const busy = starting || driving || job?.status === 'running'
  const [custom, setCustom] = useState<CustomTaxonomy>(EMPTY_CUSTOM)
  const opts = mergedOptions(custom)
  const [lessonSlug, setLessonSlug] = useState('')
  const [lessonId, setLessonId] = useState('')
  const [lessonTitle, setLessonTitle] = useState('')
  const [lessonMsg, setLessonMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // One course counted per request, one request at a time: counting is the slow part (lms-copy-status.ts)
  const countingNow = useRef(false)
  const countCopies = useCallback(async (list: Row[]) => {
    if (countingNow.current || !list.length) return
    countingNow.current = true
    try {
      for (const r of list) {
        let copy: Row['copy'] = null
        try {
          copy = (await adminJson<{ copy: Row['copy'] }>(`/api/admin/lms/courses/copy?slug=${encodeURIComponent(r.slug)}`)).copy
        } catch { /* shown as "storage status unavailable" */ }
        setRows(rs => rs.map(x => (x.slug === r.slug ? { ...x, copy: copy ?? x.copy, copyRead: true } : x)))
      }
    } finally {
      countingNow.current = false
    }
  }, [])

  const load = useCallback(async () => {
    // One request at a time: a slow answer is never overtaken by the next one
    if (loadingNow.current) return
    loadingNow.current = true
    setRefreshing(true)
    try {
      const d = await adminJson<{ courses: Row[] }>('/api/admin/lms/courses')
      // The list comes at once; counts of courses still copying are filled in afterwards, one course at a time
      const prev = rowsRef.current
      const next = d.courses.map(c => {
        if (c.copy) return { ...c, copyRead: true }
        const old = prev.find(p => p.slug === c.slug)
        return old ? { ...c, copy: old.copy, copyRead: old.copyRead } : c
      })
      setRows(next)
      setListState('ready')
      void countCopies(next.filter(r => !finishedCopy(r)))
    } catch {
      // Keep a list that is already on screen; only an empty page says it failed
      setListState(s => (s === 'ready' ? s : 'failed'))
    } finally {
      loadingNow.current = false
      setRefreshing(false)
    }
  }, [countCopies])

  useEffect(() => {
    fetch('/api/admin/lms/taxonomy', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(d => d && setCustom(d.custom)).catch(() => {})
  }, [])

  useEffect(() => { load() }, [load])

  // Count again every 15 seconds only the courses whose files are still copying (the server counts each at most
  // once per 30 s); a finished course is never counted again, and the list itself is not read again
  const stillCopying = rows.filter(r => !!r.copy && r.copy.pending > 0)
  const copyingKey = stillCopying.map(r => r.slug).join(',')
  useEffect(() => {
    if (!copyingKey) return
    const t = setInterval(() => { void countCopies(rowsRef.current.filter(r => !!r.copy && r.copy.pending > 0)) }, 15_000)
    return () => clearInterval(t)
  }, [copyingKey, countCopies])

  /**
   * Drive an import: one round after another (each under 90 s on the server) until it is done or stops.
   * A cut-off answer (timeout page, restart) is tried again by itself a few times: the job resumes where it was.
   */
  const drive = useCallback(async (id: string, link: string, resume: boolean) => {
    if (drivingRef.current) return
    drivingRef.current = true
    setDriving(true)
    setDriveError(null)
    let lost = 0
    let resumeNext = resume
    try {
      while (!unmounted.current) {
        try {
          const r = await adminJson<{ job: JobView; busy: boolean; waitMs: number }>('/api/admin/lms/import/run', { json: { jobId: id, sasUrl: link, resume: resumeNext }, slowMessage: IMPORT_SLOW })
          resumeNext = false
          lost = 0
          setJob(r.job)
          remember(r.job)
          if (r.job.status === 'done') { load(); break }
          if (r.job.status !== 'running') break
          if (r.busy || r.waitMs) await sleep(r.waitMs || 3000)
        } catch (e: any) {
          if (e instanceof AdminFetchError && e.notJson && ++lost <= 3) { await sleep(5000); continue }
          setDriveError(e?.message || IMPORT_SLOW)
          break
        }
      }
    } finally {
      drivingRef.current = false
      setDriving(false)
    }
  }, [load])

  const importCourse = async () => {
    setStarting(true)
    setMsg(null)
    setDriveError(null)
    try {
      const d = await adminJson<{ job: JobView }>('/api/admin/lms/import', {
        json: { sasUrl, slug: slug || undefined, vendor: vendor || undefined, kind: kind || undefined, topics: impTopics.length ? impTopics : undefined, domains: impDomains },
        slowMessage: IMPORT_SLOW,
      })
      const link = sasUrl.trim()
      try { sessionStorage.setItem(sasKey(d.job.id), link) } catch { /* kept in memory for this run only */ }
      remember(d.job)
      setJob(d.job)
      setSasUrl('')
      void drive(d.job.id, link, false)
    } catch (e: any) {
      setMsg({ ok: false, text: e.message })
    } finally {
      setStarting(false)
    }
  }

  const linkFor = (id: string) => {
    try { return sessionStorage.getItem(sasKey(id)) || '' } catch { return '' }
  }

  const continueImport = () => {
    if (!job) return
    const link = linkFor(job.id) || sasUrl.trim()
    if (!link) { setDriveError('Paste the container link under "Add a new course", then press Continue import.'); return }
    try { sessionStorage.setItem(sasKey(job.id), link) } catch { /* memory only */ }
    void drive(job.id, link, true)
  }

  // After a reload: show the import started in this browser that is still going, stopped, or just finished
  useEffect(() => {
    unmounted.current = false
    ;(async () => {
      const list = Object.values(readRemembered()).sort((a, b) => b.at - a.at).slice(0, 5)
      for (const { id } of list) {
        try {
          const d = await adminJson<{ job: JobView }>(`/api/admin/lms/import?id=${encodeURIComponent(id)}`)
          const j = d.job
          if (j.status === 'done' && Date.now() - (j.createdAt + j.elapsedMs) > SHOW_DONE_MS) { forget(id); continue }
          setJob(j)
          const link = linkFor(id)
          if (j.status === 'running' && link) void drive(id, link, false)
          return
        } catch (e: any) {
          if (e instanceof AdminFetchError && e.status === 404) forget(id)
        }
      }
    })()
    return () => { unmounted.current = true }
  }, [drive])

  // While an import runs, read where it stands every 2.5 seconds (a round saves its progress as it goes)
  const jobId = job?.id
  const jobRunning = job?.status === 'running'
  useEffect(() => {
    if (!jobId || !jobRunning) return
    const t = setInterval(async () => {
      try {
        const d = await adminJson<{ job: JobView }>(`/api/admin/lms/import?id=${encodeURIComponent(jobId)}`)
        setJob(cur => (cur && cur.id === d.job.id && cur.updatedAt > d.job.updatedAt ? cur : d.job))
      } catch { /* the next reading tries again */ }
    }, 2500)
    return () => clearInterval(t)
  }, [jobId, jobRunning])

  const publish = async (row: Row, published: boolean) => {
    await fetch('/api/admin/lms/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: row.slug, published }),
    })
    load()
  }

  const remove = async (row: Row) => {
    const typed = await askFor({
      title: `Delete "${row.title}" for good?`,
      body: 'This removes it from the Learning Studio and the site search. Its files stay in blob storage, and learner accounts, enrollments and certificates stay.',
      yes: 'Delete', danger: true,
      field: { label: `Type ${row.slug} to confirm`, placeholder: row.slug, mustBe: row.slug },
    })
    if (typed === null) return
    try {
      await adminJson('/api/admin/lms/delete', { json: { slug: row.slug, confirm: typed.trim() } })
      setTopMsg({ ok: true, text: `Deleted ${row.title}.` })
    } catch (e: any) {
      setTopMsg({ ok: false, text: e.message || 'Could not delete.' })
    }
    load()
  }

  const shownRows = rows.filter(r => {
    if (pubShown === 'published' && !r.published) return false
    if (pubShown === 'draft' && r.published) return false
    const n = courseQ.trim().toLowerCase()
    return !n || `${r.code} ${r.title} ${r.slug}`.toLowerCase().includes(n)
  })

  return (
    <AdminPage title="Learning Studio courses" description="Publish or unpublish a course, add a new one, or change how it is filed."
      actions={<button type="button" onClick={load} disabled={refreshing} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />{refreshing ? 'Loading…' : 'Refresh'}</button>}>
      <Notice tone={topMsg?.ok ? 'success' : 'error'} onClose={() => setTopMsg(null)}>{topMsg?.text}</Notice>
      <section>
        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <input value={courseQ} onChange={e => setCourseQ(e.target.value)} placeholder="Search courses" aria-label="Search courses" className={`${field} !h-9 !py-0 sm:!w-56`} />
            <Segmented ariaLabel="Which courses" value={pubShown} onChange={setPubShown}
              options={[{ key: 'all', label: 'All', count: rows.length }, { key: 'published', label: 'Published', count: rows.filter(r => r.published).length }, { key: 'draft', label: 'Drafts', count: rows.filter(r => !r.published).length }]} />
            <span className="text-xs text-gray-500 ml-auto">{shownRows.length === rows.length ? `${rows.length} courses` : `${shownRows.length} of ${rows.length}`}</span>
          </div>
        )}
        <div className={`${card} divide-y divide-gray-200 max-h-[32rem] overflow-y-auto`}>
          {rows.length > 0 && shownRows.length === 0 && <EmptyState icon={SearchX} title="No course matches that search." />}
          {shownRows.map(r => {
            const done = r.copy ? r.copy.success === r.copy.total : false
            return (
              <div key={r.slug} className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 hover:bg-gray-50">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-gray-900 break-words">{r.title.toUpperCase().startsWith(r.code.toUpperCase()) ? r.title : `${r.code} · ${r.title}`}{r.protected ? '' : ' (video not encrypted)'}</div>
                  <div className="text-xs text-gray-500 mt-0.5 break-words">
                    {r.stats.lectures} lectures · {r.stats.quizzes} quizzes ·{' '}{r.stats.coding ? `${r.stats.coding} coding exercises · ` : ''}
                    {r.copy
                      ? done
                        ? `all ${r.copy.total} files in storage`
                        : `${r.copy.success}/${r.copy.total} files copied${r.copy.pending ? `, ${r.copy.pending} copying` : ''}${r.copy.failed ? `, ${r.copy.failed} failed` : ''}${r.copy.missing ? `, ${r.copy.missing} not started` : ''}`
                      : r.copyRead ? 'storage status unavailable' : 'counting files…'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={r.published ? 'good' : 'warn'} dot>{r.published ? 'Published' : 'Draft'}</Pill>
                  <button
                    type="button"
                    disabled={!r.published && !done}
                    onClick={() => publish(r, !r.published)}
                    title={!r.published && !done ? 'Wait until every file has copied' : ''}
                    className={`${btn} ${small}`}
                  >
                    {r.published ? 'Unpublish' : 'Publish'}
                  </button>
                  {!r.builtIn && (
                    <button
                      type="button"
                      onClick={() => remove(r)}
                      className={`${btn} ${small} !text-red-700 !border-red-200 hover:!border-red-400`}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {rows.length === 0 && listState === 'loading' && (
            <div className="p-4" role="status" aria-live="polite">
              <p className="text-xs text-gray-500 mb-3">Loading the courses and counting their files. This takes a few seconds.</p>
              {[0, 1, 2].map(i => <div key={i} className="admin-skeleton h-11 mb-2 last:mb-0" />)}
            </div>
          )}
          {rows.length === 0 && listState === 'failed' && <div className="p-4 text-sm text-red-700" role="alert">The courses could not be loaded. Press Refresh to try again.</div>}
          {rows.length === 0 && listState === 'ready' && <EmptyState icon={GraduationCap} title="No courses yet." hint="Add one below from a finished course package." />}
        </div>
      </section>

      {job && (
        <ImportProgress
          job={job}
          moving={driving || job.working}
          error={driveError}
          needLink={!driving && !linkFor(job.id) && !sasUrl.trim()}
          onContinue={continueImport}
          onClose={() => { forget(job.id); setJob(null); setDriveError(null) }}
        />
      )}

      <details className="mt-4 group rounded-xl border border-gray-200 bg-raised">
        <summary className="cursor-pointer list-none px-4 py-3.5 rounded-xl hover:bg-gray-50 flex items-center justify-between after:!content-none [&::-webkit-details-marker]:hidden">
          <span><span className="block text-sm font-semibold text-gray-900">Add a new course</span><span className="block text-xs text-gray-500 mt-0.5">Paste the container link of a finished course package.</span></span>
          <ChevronRight className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="px-4 pb-4 pt-1">

        <textarea
          value={sasUrl}
          onChange={e => setSasUrl(e.target.value)}
          rows={3}
          placeholder="https://<account>.blob.core.windows.net/<container>?sp=rl&st=...&sig=..."
          className={`${field} font-mono`}
        />
        <p className="text-xs text-gray-500 mt-1">Needs read + list permission on the container. The container must hold the course's "Upload package/course.json".</p>
        <label className="block text-xs font-semibold text-gray-800 mt-4 mb-1">Course slug (optional)</label>
        <input
          value={slug}
          onChange={e => setSlug(e.target.value)}
          placeholder="defaults to the container name, e.g. ai-103"
          className={field}
        />
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <label className="text-xs font-semibold text-gray-800">Company
            <select value={vendor} onChange={e => setVendor(e.target.value)} className={`${field} mt-1 font-normal`}>
              <option value="">Detect from the course title</option>
              {opts.vendors.map(v => <option key={v}>{v}</option>)}
            </select>
            <AddNew facet="vendor" noun="company" onAdded={(n, _id, c) => { setCustom(c); setVendor(n) }} />
          </label>
          <label className="text-xs font-semibold text-gray-800">Type
            <select value={kind} onChange={e => setKind(e.target.value)} className={`${field} mt-1 font-normal`}>
              <option value="">Detect from the course title</option>
              {opts.kinds.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
            <AddNew facet="kind" noun="type" onAdded={(_n, id, c) => { setCustom(c); setKind(id) }} />
          </label>
        </div>
        <Checks label="Topics (blank = detect from the course)" options={opts.topics} value={impTopics} onChange={setImpTopics} />
        <AddNew facet="topic" noun="topic" onAdded={(n, _id, c) => { setCustom(c); setImpTopics(v => [...v, n]) }} />
        <Checks label="Domains (the lines of work it applies to)" options={opts.domains} value={impDomains} onChange={setImpDomains} />
        <AddNew facet="domain" noun="domain" onAdded={(n, _id, c) => { setCustom(c); setImpDomains(v => [...v, n]) }} />
        <p className="text-xs text-gray-500 mt-2">The course image and a promo video are picked up automatically when the package has them.</p>
        <button
          type="button"
          onClick={importCourse}
          disabled={busy || !sasUrl.trim()}
          className={`${btnPrimary} mt-5`}
        >
          {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
          {starting ? 'Starting…' : busy ? 'An import is running - see its steps above' : 'Import course'}
        </button>
        {msg && <p className={`mt-4 text-xs break-words ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
        </div>
      </details>

      <details className="mt-4 group rounded-xl border border-gray-200 bg-raised">
        <summary className="cursor-pointer list-none px-4 py-3.5 rounded-xl hover:bg-gray-50 flex items-center justify-between after:!content-none [&::-webkit-details-marker]:hidden">
          <span><span className="block text-sm font-semibold text-gray-900">Add a promo video or thumbnail</span><span className="block text-xs text-gray-500 mt-0.5">Plays automatically when someone opens the course.</span></span>
          <ChevronRight className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="px-4 pb-4 pt-1">

        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <select value={assetSlug} onChange={e => setAssetSlug(e.target.value)} className={field}>
            <option value="">Choose a course</option>
            {rows.map(r => <option key={r.slug} value={r.slug}>{r.code}</option>)}
          </select>
          <select value={assetKind} onChange={e => setAssetKind(e.target.value as 'promo' | 'thumbnail')} className={field}>
            <option value="promo">Promo video (.mp4)</option>
            <option value="thumbnail">Thumbnail image</option>
          </select>
        </div>
        <textarea value={assetUrl} onChange={e => setAssetUrl(e.target.value)} rows={2} placeholder="https://<account>.blob.core.windows.net/<container>/<file>?sp=r&st=...&sig=..." className={`${field} mt-4 font-mono`} />
        <button
          type="button"
          disabled={assetBusy || !assetSlug || !assetUrl.trim()}
          onClick={async () => {
            setAssetBusy(true)
            setAssetMsg(null)
            try {
              await adminJson('/api/admin/lms/asset', { json: { slug: assetSlug, kind: assetKind, sasUrl: assetUrl } })
              setAssetMsg({ ok: true, text: `Saved. The ${assetKind} is live on the ${assetSlug.toUpperCase()} page.` })
              setAssetUrl('')
            } catch (e: any) {
              setAssetMsg({ ok: false, text: e.message })
            } finally {
              setAssetBusy(false)
            }
          }}
          className={`${btnPrimary} mt-4`}
        >
          {assetBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
          {assetBusy ? 'Copying…' : 'Save to course'}
        </button>
        {assetMsg && <p className={`mt-3 text-xs ${assetMsg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{assetMsg.text}</p>}
        </div>
      </details>

      <details className="mt-4 group rounded-xl border border-gray-200 bg-raised">
        <summary className="cursor-pointer list-none px-4 py-3.5 rounded-xl hover:bg-gray-50 flex items-center justify-between after:!content-none [&::-webkit-details-marker]:hidden">
          <span><span className="block text-sm font-semibold text-gray-900">Change how a course is filed</span><span className="block text-xs text-gray-500 mt-0.5">Company, type, level, topics and domains decide where it shows in the filters.</span></span>
          <ChevronRight className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="px-4 pb-4 pt-1">

        <select
          value={tagSlug}
          onChange={e => {
            setTagSlug(e.target.value)
            const row = rows.find(x => x.slug === e.target.value)
            if (row) setTag({ vendor: row.vendor, kind: row.kind, level: row.level, topics: row.topics, domains: row.domains, track: row.track })
            setTagMsg('')
          }}
          className={`${field} mt-4 sm:!w-auto`}
        >
          <option value="">Choose a course</option>
          {rows.map(x => <option key={x.slug} value={x.slug}>{x.code}</option>)}
        </select>
        {tagSlug && (
          <>
            <div className="grid sm:grid-cols-4 gap-4 mt-4">
              <div>
                <select aria-label="Company" value={tag.vendor} onChange={e => setTag({ ...tag, vendor: e.target.value })} className={field}>{opts.vendors.map(v => <option key={v}>{v}</option>)}</select>
                <AddNew facet="vendor" noun="company" onAdded={(n, _id, c) => { setCustom(c); setTag(t => ({ ...t, vendor: n })) }} />
              </div>
              <div>
                <select aria-label="Type" value={tag.kind} onChange={e => setTag({ ...tag, kind: e.target.value })} className={field}>{opts.kinds.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
                <AddNew facet="kind" noun="type" onAdded={(_n, id, c) => { setCustom(c); setTag(t => ({ ...t, kind: id })) }} />
              </div>
              <div>
                <select aria-label="Level" value={tag.level} onChange={e => setTag({ ...tag, level: e.target.value })} className={field}>{opts.levels.map(l => <option key={l}>{l}</option>)}</select>
                <AddNew facet="level" noun="level" onAdded={(n, _id, c) => { setCustom(c); setTag(t => ({ ...t, level: n })) }} />
              </div>
              <select value={tag.track} onChange={e => setTag({ ...tag, track: e.target.value })} className={`${field} self-start`} aria-label="Track (short courses)">
                <option value="">No track</option>
                {TRACKS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <Checks label="Topics" options={opts.topics} value={tag.topics} onChange={v => setTag({ ...tag, topics: v })} />
            <AddNew facet="topic" noun="topic" onAdded={(n, _id, c) => { setCustom(c); setTag(t => ({ ...t, topics: [...t.topics, n] })) }} />
            <Checks label="Domains" options={opts.domains} value={tag.domains} onChange={v => setTag({ ...tag, domains: v })} />
            <AddNew facet="domain" noun="domain" onAdded={(n, _id, c) => { setCustom(c); setTag(t => ({ ...t, domains: [...t.domains, n] })) }} />
            <p className="mt-3 text-xs text-gray-500">A new value is saved at once and selected here. It shows in the public filters after you press Save tags on a course that uses it.</p>
            <button
              type="button"
              onClick={async () => {
                const res = await fetch('/api/admin/lms/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: tagSlug, ...tag }) })
                setTagMsg(res.ok ? 'Saved. The filters now use these tags.' : 'Could not save.')
                load()
              }}
              className={`${btnPrimary} mt-4`}
            >
              Save tags
            </button>
            {tagMsg && <p className="mt-3 text-xs text-emerald-700">{tagMsg}</p>}
          </>
        )}
        </div>
      </details>

      <details className="mt-4 group rounded-xl border border-gray-200 bg-raised">
        <summary className="cursor-pointer list-none px-4 py-3.5 rounded-xl hover:bg-gray-50 flex items-center justify-between after:!content-none [&::-webkit-details-marker]:hidden">
          <span><span className="block text-sm font-semibold text-gray-900">Rename a lesson</span><span className="block text-xs text-gray-500 mt-0.5">Fix a lesson or quiz title without importing the course again.</span></span>
          <ChevronRight className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-90" aria-hidden />
        </summary>
        <div className="px-4 pb-4 pt-1">
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <select aria-label="Course" value={lessonSlug} onChange={e => { setLessonSlug(e.target.value); setLessonId(''); setLessonTitle(''); setLessonMsg(null) }} className={field}>
              <option value="">Choose a course</option>
              {rows.map(x => <option key={x.slug} value={x.slug}>{x.code}</option>)}
            </select>
            <select
              aria-label="Lesson"
              value={lessonId}
              disabled={!lessonSlug}
              onChange={e => { setLessonId(e.target.value); setLessonTitle(rows.find(x => x.slug === lessonSlug)?.lessons?.find(l => l.id === e.target.value)?.title || ''); setLessonMsg(null) }}
              className={`${field} min-w-0`}
            >
              <option value="">Choose a lesson</option>
              {(rows.find(x => x.slug === lessonSlug)?.lessons || []).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </div>
          {lessonId && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input value={lessonTitle} onChange={e => setLessonTitle(e.target.value)} maxLength={140} aria-label="New lesson title" className={`${field} min-w-0 flex-1 !w-auto`} />
              <button
                type="button"
                disabled={!lessonTitle.trim()}
                onClick={async () => {
                  try {
                    const d = await adminJson('/api/admin/lms/lesson', { json: { slug: lessonSlug, itemId: lessonId, title: lessonTitle } })
                    setLessonMsg({ ok: true, text: `Renamed to "${d.title}".` })
                  } catch (e: any) {
                    setLessonMsg({ ok: false, text: e.message || 'Could not rename.' })
                  }
                  load()
                }}
                className={btnPrimary}
              >
                Save title
              </button>
            </div>
          )}
          {lessonMsg && <p role="status" className={`mt-3 text-xs ${lessonMsg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{lessonMsg.text}</p>}
        </div>
      </details>

    </AdminPage>
  )
}
