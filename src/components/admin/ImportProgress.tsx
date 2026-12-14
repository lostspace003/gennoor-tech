'use client'

import { Check, Loader2, Pause, X } from 'lucide-react'
import { btn, btnPrimary, card, small } from '@/components/admin/ui'
import { formatBytes, formatElapsed, type JobView, type StepView } from '@/lib/lms-import-progress'

const num = (n: number) => n.toLocaleString('en-US')

function StepIcon({ s, moving, index }: { s: StepView; moving: boolean; index: number }) {
  const base = 'relative z-10 w-7 h-7 shrink-0 rounded-full flex items-center justify-center'
  if (s.state === 'done') return <span className={`${base} bg-emerald-600 text-white`} aria-label="Done"><Check className="w-4 h-4" strokeWidth={2.5} /></span>
  if (s.state === 'failed') return <span className={`${base} bg-red-600 text-white`} aria-label="Stopped"><X className="w-4 h-4" strokeWidth={2.5} /></span>
  if (s.state === 'running') {
    return moving
      ? <span className={`${base} bg-raised border-2 border-primary-600 text-primary-600`} aria-label="Working"><Loader2 className="w-4 h-4 motion-safe:animate-spin" /></span>
      : <span className={`${base} bg-raised border-2 border-gray-300 text-gray-500`} aria-label="Paused"><Pause className="w-3.5 h-3.5" /></span>
  }
  return <span className={`${base} bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-500`} aria-label="Waiting">{index + 1}</span>
}

function Counts({ s }: { s: StepView }) {
  if (!s.total) return null
  return <span className="text-xs tabular-nums text-gray-600 whitespace-nowrap">{num(Math.min(s.done, s.total))} / {num(s.total)}</span>
}

/**
 * The import, step by step: a tick for done, a turning circle for the step at work, grey for waiting, red with a
 * plain message and "Continue import" for a step that stopped. The step at work has a bar with its per cent and
 * the time left (shown once enough has been measured). Data: GET /api/admin/lms/import?id= (jobView).
 */
export default function ImportProgress({ job, moving, error, needLink, onContinue, onClose }: {
  job: JobView
  /** a round is running (this tab drives it, or another one does) */
  moving: boolean
  /** what went wrong in this tab (a lost answer, a refused link); shown with the Continue button */
  error: string | null
  /** this tab has no container link for the job (opened in a new tab): Continue needs it pasted first */
  needLink: boolean
  onContinue: () => void
  onClose: () => void
}) {
  const failed = job.status === 'failed' || !!error
  const paused = job.status === 'running' && !moving
  const name = job.title || job.container
  const heading = job.status === 'done' ? `Imported ${name}` : failed ? `Import stopped: ${name}` : paused ? `Import paused: ${name}` : `Importing ${name}`
  const stopMessage = error || job.error || ''

  return (
    <section className={`${card} p-4 mt-4`} aria-live="polite" aria-busy={moving}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-900 break-words">{heading}</h2>
          <p className="text-xs text-gray-500 mt-0.5 tabular-nums">
            {formatElapsed(job.elapsedMs)} {job.status === 'done' ? 'in all' : 'so far'}
            {job.bytesTotal > 0 && ` · ${formatBytes(job.bytesDone)} of ${formatBytes(job.bytesTotal)}`}
          </p>
        </div>
        {!moving && <button type="button" onClick={onClose} className={`${btn} ${small}`}>Close</button>}
      </div>

      <ol className="relative">
        {job.steps.map((s, i) => {
          const last = i === job.steps.length - 1
          const showBar = s.state === 'running' && s.total > 0
          return (
            <li key={s.key} className={`relative flex gap-3 ${last ? '' : 'pb-4'}`}>
              {!last && <span aria-hidden className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${s.state === 'done' ? 'bg-emerald-600' : 'bg-gray-200'}`} />}
              <StepIcon s={s} moving={moving} index={i} />
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className={`text-sm ${s.state === 'waiting' ? 'text-gray-500' : 'font-medium text-gray-900'}`}>{s.label}</span>
                  <Counts s={s} />
                </div>
                {showBar && (
                  <div className="mt-2">
                    <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.pct ?? 0} aria-label={s.label}>
                      <div className="h-full rounded-full bg-primary-600 transition-[width] duration-700 ease-out" style={{ width: `${Math.max(2, s.pct ?? 0)}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-gray-600 tabular-nums">
                      {s.pct ?? 0}%
                      {moving && s.eta && ` · ${s.eta}`}
                      {s.bytesTotal ? ` · ${formatBytes(s.bytesDone ?? 0)} of ${formatBytes(s.bytesTotal)}` : ''}
                      {s.skipped ? ` · ${num(s.skipped)} already there, skipped` : ''}
                      {s.failed ? ` · ${num(s.failed)} to try again` : ''}
                    </p>
                  </div>
                )}
                {s.note && s.state !== 'failed' && <p className="mt-0.5 text-xs text-gray-500 break-words">{s.note}</p>}
                {s.state === 'failed' && <p className="mt-1 text-xs text-red-700 break-words" role="alert">{s.note}</p>}
              </div>
            </li>
          )
        })}
      </ol>

      {job.status === 'done' && (
        <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{job.summary}</p>
      )}

      {(failed || paused) && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
          {stopMessage && job.status !== 'failed' && <p className="text-sm text-red-700 break-words mb-2" role="alert">{stopMessage}</p>}
          {!stopMessage && paused && <p className="text-sm text-gray-700 mb-2">Nothing is working on this import right now. Continue picks up where it stopped; files already copied are skipped.</p>}
          {needLink && <p className="text-xs text-gray-600 mb-2">This tab does not have the container link. Paste it in the box under &quot;Add a new course&quot; first.</p>}
          <button type="button" onClick={onContinue} className={`${btnPrimary} ${small}`}>Continue import</button>
        </div>
      )}
    </section>
  )
}
