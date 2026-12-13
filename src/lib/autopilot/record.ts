/**
 * "My record": what the owner types in the admin centre (Autopilot, My record) for the LinkedIn autopilot to use.
 *
 * The owner's words (13 December 2026): "dont i have place where i can enter it myself cleanly in admin panel?",
 * "Yes, build it", then "build it properly with all important options and easy filters and process". One list of
 * entries, each of a kind: a training delivered, a certification earned, a course on the way, or a milestone. Each
 * has a date, a topic and an exam where they apply, and can be paused without being deleted. The autopilot reads
 * the entries that are in use with `src/data/autopilot-record.ts`, and the writer may state them as facts.
 *
 * What arrives here comes from the browser, so it is not trusted (docs/SECURITY.md): `cleanRecord` keeps only the
 * fields we know, one line each, cut to length, the list capped, an id of our own shape; `recordProblems` refuses
 * what must never reach a post (a link, the word "free", restyled letters or symbols). This file has no storage and
 * no network, so the checks can run it (`scripts/autopilot-week-check.ts`, `scripts/attack-check.ts`).
 */
import type { Subject } from './weekly'

export const ENTRY_KINDS = ['training', 'certification', 'upcoming', 'milestone'] as const
export type EntryKind = typeof ENTRY_KINDS[number]
export const KIND_LABEL: Record<EntryKind, string> = { training: 'Training delivered', certification: 'Certification', upcoming: 'Upcoming course', milestone: 'Milestone' }
export const ISSUERS = ['Microsoft', 'Anthropic', 'GitHub', 'Other'] as const

export interface RecordEntry {
  /** Ours: 4 to 16 lower-case letters and digits. The key a post is planned under, so it stays when the words change. */
  id: string
  kind: EntryKind
  /** What it is, in one line: the training, the certification's name, the course's title, the milestone. */
  title: string
  /** YYYY-MM-DD or ''. A training's or milestone's day, a certification's day earned, a course's expected day. */
  date: string
  /** The subject area, for example "Azure AI Foundry" or "Claude Code". */
  topic: string
  /** An exam code, for example "AI-103" or "AB-100", or ''. */
  exam: string
  /** One more line of fact: for whom (no names), how long, what came of it. */
  detail: string
  /** Certifications: who issued it. */
  issuer: string
  /** Upcoming courses: where it will be. */
  where: 'studio' | 'udemy'
  /** Paused entries are kept but not used. */
  active: boolean
}
export interface OwnerRecord { entries: RecordEntry[]; updatedAt?: string }

export const RECORD_LIMITS = { entries: 80, title: 140, topic: 60, detail: 240 } as const
export const emptyRecord = (): OwnerRecord => ({ entries: [] })

/** One line: no control or line-separator characters, single spaces, cut to `max`. */
const line = (v: unknown, max: number) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max)
const YMD = /^\d{4}-\d{2}-\d{2}$/
const realDate = (v: string) => YMD.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})
const ID = /^[a-z0-9]{4,16}$/
const EXAM = /^[A-Z]{1,5}-?\d{2,4}[A-Z]?$/
export const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')

/** Only the fields we know, each one line and cut to length. Rows without a title are dropped. Never throws. */
export function cleanRecord(raw: unknown, today = new Date().toISOString().slice(0, 10)): OwnerRecord {
  const list = obj(raw).entries
  const seen = new Set<string>()
  const entries = (Array.isArray(list) ? list.slice(0, RECORD_LIMITS.entries) : []).map((x): RecordEntry => {
    const e = obj(x)
    const kind = ENTRY_KINDS.includes(e.kind as EntryKind) ? e.kind as EntryKind : 'training'
    let id = typeof e.id === 'string' && ID.test(e.id) ? e.id : newId()
    while (seen.has(id)) id = newId()
    seen.add(id)
    const date = line(e.date, 10)
    // A course on the way may have a day ahead; anything that happened has a day that has come.
    const dateOk = realDate(date) && (kind === 'upcoming' || date <= today)
    const exam = line(e.exam, 12).toUpperCase()
    const issuer = line(e.issuer, 20)
    return {
      id, kind,
      title: line(e.title, RECORD_LIMITS.title),
      date: dateOk ? date : '',
      topic: line(e.topic, RECORD_LIMITS.topic),
      exam: EXAM.test(exam) ? exam : '',
      detail: line(e.detail, RECORD_LIMITS.detail),
      issuer: kind === 'certification' && (ISSUERS as readonly string[]).includes(issuer) ? issuer : '',
      where: e.where === 'udemy' ? 'udemy' : 'studio',
      active: e.active !== false,
    }
  }).filter(e => e.title)
  return { entries }
}

// Letters of any language, accents, digits, ordinary punctuation and spaces, and a few signs a course line needs.
// Restyled letters (bold, U+1D400 to U+1D7FF) are letters to Unicode, so they are refused by name.
const ALLOWED = /^[\p{L}\p{M}\p{N}\p{P}\p{Zs}+&%=°]*$/u
const RESTYLED = /[\u{1D400}-\u{1D7FF}]/u
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ai|in|co|dev|app|ly|me|edu|gov)\b/i

/** What is wrong with one line, in words the owner reads. */
function lineProblems(what: string, text: string): string[] {
  if (!text) return []
  const out: string[] = []
  if (LINK.test(text)) out.push(`${what}: no links here. Links come from the site itself and go in the first comment.`)
  if (/\bfree\b/i.test(text)) out.push(`${what}: the word "free" is not used. Write "complimentary" if that is what it is.`)
  if (RESTYLED.test(text) || !ALLOWED.test(text)) out.push(`${what}: plain letters only, no bold letters, emoji or symbols.`)
  return out
}

/** Everything that stops a record being saved. Empty means it may be saved. Run on a cleaned record. */
export function recordProblems(r: OwnerRecord): string[] {
  return r.entries.flatMap(e => {
    const name = `"${e.title.slice(0, 40)}"`
    return [...lineProblems(name, e.title), ...lineProblems(`${name}, topic`, e.topic), ...lineProblems(`${name}, detail`, e.detail)]
  })
}

const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const DAY = 86_400_000
const recent = (iso: string, today: string, days: number) => !!iso && iso <= today && Date.parse(`${today}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`) <= days * DAY

/** The facts of one entry, as the writer is given them. */
export function entryFacts(e: RecordEntry, voice: 'I' | 'we' = 'I'): string[] {
  const extra = [e.topic ? `Topic: ${e.topic}.` : '', e.exam ? `Linked exam: ${e.exam}.` : '', e.detail ? `${e.detail.replace(/[.\s]+$/, '')}.` : ''].filter(Boolean)
  if (e.kind === 'training') return [`A training I delivered${e.date ? ` in ${month(e.date)}` : ''}: ${e.title}.`, ...extra]
  if (e.kind === 'certification') return [`I earned the certification ${e.title}${e.issuer && e.issuer !== 'Other' ? ` (${e.issuer})` : ''}${e.date ? ` in ${month(e.date)}` : ''}.`, ...extra]
  if (e.kind === 'milestone') return [`${e.title}${e.date ? ` (${month(e.date)})` : ''}.`, ...extra]
  const who = voice === 'I' ? 'I am' : 'We are'
  return [`${who} building a new course${e.where === 'udemy' ? ' on Udemy' : ' for the Gennoor Learning Studio'}: "${e.title}". It is not out yet${e.date ? `; it is planned for ${month(e.date)}` : ''}.`, ...extra]
}

/** The key the planner uses for an entry, so it knows what it used lately (lib/autopilot/weekly.ts, pickSubject). */
export const entryKey = (e: RecordEntry) => (e.kind === 'training' ? `training-${e.id}` : e.kind === 'certification' ? `cert-mine-${e.id}` : e.kind === 'milestone' ? `milestone-${e.id}` : `upcoming-mine-${e.id}`)

/** What the catalogue takes from the record: posts to write, and lines for the fact sheet and "what is new". */
export function recordSubjects(r: OwnerRecord, today = new Date().toISOString().slice(0, 10)) {
  const on = r.entries.filter(e => e.active)
  const newest = (a: RecordEntry, b: RecordEntry) => (b.date || '0').localeCompare(a.date || '0')
  const of = (kind: EntryKind) => on.filter(e => e.kind === kind).sort(newest)
  const subject = (e: RecordEntry, voice: 'I' | 'we' = 'I'): Subject => ({ key: entryKey(e), title: e.kind === 'certification' ? `I earned ${e.title}` : e.title, facts: entryFacts(e, voice) })
  return {
    // Newest certifications and milestones lead; trainings follow, and also let the "a class I taught" opening be used.
    lead: [...of('certification'), ...of('milestone')].sort(newest).map(e => subject(e)),
    trainings: of('training').map(e => subject(e)),
    courses: of('upcoming').map(e => subject(e)),
    pageNew: of('upcoming').map(e => ({ ...subject(e, 'we'), key: `new-${entryKey(e)}` })),
    factSheet: [...of('certification'), ...of('milestone')].map(e => entryFacts(e)[0]),
    recentWork: [
      ...[...of('certification'), ...of('milestone'), ...of('training')].filter(e => recent(e.date, today, 90)).map(e => `Recent: ${entryFacts(e)[0]}`),
      ...of('upcoming').map(e => `Coming: I am building a new course, "${e.title}".`),
    ],
    /** Upcoming titles, to leave out once the Studio or Udemy shows the course itself. */
    upcomingTitles: of('upcoming').map(e => e.title),
  }
}
