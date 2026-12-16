/**
 * The owner's Microsoft Learn record, read from the public transcript (owner, 13 December 2026: "see my mslearn ... and
 * then act best so that autopilot works best for us"). The stored record in `src/data/credentials.ts` is updated by
 * hand and falls behind (on 16 December 2026 it said 27 exams; the transcript said 31, four of them from November).
 *
 * Only the totals and the exams and certifications are kept. The same answer also carries the owner's legal name,
 * email address and user name: they are never read into anything (AGENTS.md, rule 8: what arrives is a stranger's
 * words; and nothing private goes into a post).
 *
 * Read at most once a day, behind the autopilot's "more sources" switch (`Config.moreSources`, off unless the owner
 * turns it on): see `src/lib/autopilot/catalogue.ts`.
 */
import { transcriptUrl } from '@/data/credentials'

export interface LearnExam { code: string; title: string; date: string }
export interface LearnCert { name: string; date: string }
export interface LearnRecord {
  /** YYYY-MM-DD, the day it was read. */
  readOn: string
  examsPassed?: number
  activeCount?: number
  modules?: number
  learningPaths?: number
  hours?: number
  /** Newest first. */
  exams: LearnExam[]
  /** Active certifications, newest first. */
  certs: LearnCert[]
}

const SHARE = transcriptUrl.match(/\/transcript\/([a-z0-9]{6,40})(?:[/?#]|$)/i)?.[1] || ''
/** The one address read: Microsoft's own API for the public transcript. Nothing that arrives can change it. */
export const LEARN_API = SHARE ? `https://learn.microsoft.com/api/profiles/transcript/share/${SHARE}` : ''
const MAX_BYTES = 2_000_000

const text = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const count = (v: unknown, max = 100_000) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n <= max ? n : undefined }
const day = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) ? s : '' }

/** The transcript as untrusted data: only numbers, exam codes, titles and dates are kept, each checked. Pure. */
export function parseTranscript(json: unknown, readOn: string): LearnRecord {
  const j = (json && typeof json === 'object' ? json : {}) as Record<string, any>
  const c = (j.certificationData && typeof j.certificationData === 'object' ? j.certificationData : {}) as Record<string, any>
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 300) : [])
  const exams = list(c.passedExams).flatMap((x: any): LearnExam[] => {
    const code = text(x?.examNumber, 12).toUpperCase()
    const title = text(x?.examTitle, 160)
    const date = day(x?.examDateTaken)
    return /^[A-Z]{2,4}-\d{2,4}$/.test(code) && title && date ? [{ code, title, date }] : []
  }).sort((a, b) => b.date.localeCompare(a.date))
  const certs = list(c.activeCertifications).flatMap((x: any): LearnCert[] => {
    const name = text(x?.name, 160)
    const date = day(x?.dateEarned)
    return name && date && (!x?.status || /^active$/i.test(String(x.status))) ? [{ name, date }] : []
  }).sort((a, b) => b.date.localeCompare(a.date))
  const minutes = count(j.totalTrainingMinutes, 10_000_000)
  return {
    readOn,
    examsPassed: count(c.totalExamsPassed, 1000),
    activeCount: count(c.totalActiveCertifications, 1000),
    modules: count(j.totalModulesCompleted),
    learningPaths: count(j.totalLearningPathsCompleted),
    hours: minutes ? Math.round(minutes / 60) : undefined,
    exams,
    certs,
  }
}

/** Reads the transcript now. Throws when Microsoft does not answer, or answers from anywhere but its own host. */
export async function fetchTranscript(readOn: string, get: typeof fetch = fetch): Promise<LearnRecord> {
  if (!LEARN_API) throw new Error('no transcript address')
  const r = await get(LEARN_API, { redirect: 'follow', signal: AbortSignal.timeout(15_000), headers: { Accept: 'application/json', 'User-Agent': 'GennoorAutopilot/1.0 (+https://gennoor.com)' } })
  // A redirect is judged by the host it lands on (docs/SECURITY.md: a link is judged by its host).
  let host = ''
  try { host = new URL(r.url || LEARN_API).hostname } catch { /* refused below */ }
  if (host !== 'learn.microsoft.com') throw new Error('the transcript came from another site')
  if (!r.ok) throw new Error(`Microsoft Learn answered ${r.status}`)
  const body = await r.text()
  if (body.length > MAX_BYTES) throw new Error('the transcript is too large')
  return parseTranscript(JSON.parse(body), readOn)
}

