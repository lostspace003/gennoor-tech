/**
 * "My record": what the owner types in the admin centre (Autopilot, My record) for the LinkedIn autopilot to use.
 *
 * The owner's words (13 December 2026): "dont i have place where i can enter it myself cleanly in admin panel?",
 * then "Yes, build it". Trainings delivered, new certifications and upcoming courses: the autopilot reads them with
 * `src/data/autopilot-record.ts`, and the writer may use them as facts (numbers included).
 *
 * What arrives here comes from the browser, so it is not trusted (docs/SECURITY.md): `cleanRecord` keeps only the
 * fields we know, one line each, cut to length, lists capped; `recordProblems` refuses what must never reach a post
 * (a link, the word "free", restyled letters or symbols). This file has no storage and no network, so the checks
 * can run it (`scripts/autopilot-week-check.ts`, `scripts/attack-check.ts`).
 */
import type { Subject } from './weekly'

export interface RecordTraining { text: string }
export interface RecordCert { name: string; /** YYYY-MM-DD, or '' when the owner did not give it */ earned: string }
export interface RecordCourse { title: string; about: string; where: 'studio' | 'udemy' }
export interface OwnerRecord { trainings: RecordTraining[]; certifications: RecordCert[]; upcoming: RecordCourse[]; updatedAt?: string }

export const RECORD_LIMITS = { trainings: 30, certifications: 30, upcoming: 20, line: 200, name: 120, about: 240 } as const
export const emptyRecord = (): OwnerRecord => ({ trainings: [], certifications: [], upcoming: [] })

/** One line: no control or line-separator characters, single spaces, cut to `max`. */
const line = (v: unknown, max: number) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max)
const YMD = /^\d{4}-\d{2}-\d{2}$/
const realDate = (v: string) => YMD.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v
const list = (v: unknown, n: number): unknown[] => (Array.isArray(v) ? v.slice(0, n) : [])
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})

/** Only the fields we know, each one line and cut to length. Empty rows are dropped. Never throws. */
export function cleanRecord(raw: unknown, today = new Date().toISOString().slice(0, 10)): OwnerRecord {
  const r = obj(raw)
  return {
    trainings: list(r.trainings, RECORD_LIMITS.trainings).map(t => ({ text: line(obj(t).text, RECORD_LIMITS.line) })).filter(t => t.text),
    certifications: list(r.certifications, RECORD_LIMITS.certifications).map(c => {
      const earned = line(obj(c).earned, 10)
      return { name: line(obj(c).name, RECORD_LIMITS.name), earned: realDate(earned) && earned <= today ? earned : '' }
    }).filter(c => c.name),
    upcoming: list(r.upcoming, RECORD_LIMITS.upcoming).map(u => ({ title: line(obj(u).title, RECORD_LIMITS.name), about: line(obj(u).about, RECORD_LIMITS.about), where: obj(u).where === 'udemy' ? 'udemy' as const : 'studio' as const })).filter(u => u.title),
  }
}

// Letters of any language, accents, digits, ordinary punctuation and spaces, and a few signs a course line needs.
// Restyled letters (𝐛𝐨𝐥𝐝, U+1D400 to U+1D7FF) are letters to Unicode, so they are refused by name.
const ALLOWED = /^[\p{L}\p{M}\p{N}\p{P}\p{Zs}+&%=°]*$/u
const RESTYLED = /[\u{1D400}-\u{1D7FF}]/u
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ai|in|co|dev|app|ly|me|edu|gov)\b/i

/** What is wrong with one line, in words the owner reads. */
function lineProblems(what: string, text: string): string[] {
  const out: string[] = []
  if (LINK.test(text)) out.push(`${what}: no links here. Links come from the site itself and go in the first comment.`)
  if (/\bfree\b/i.test(text)) out.push(`${what}: the word "free" is not used. Write "complimentary" if that is what it is.`)
  if (RESTYLED.test(text) || !ALLOWED.test(text)) out.push(`${what}: plain letters only, no bold letters, emoji or symbols.`)
  return out
}

/** Everything that stops a record being saved. Empty means it may be saved. Run on a cleaned record. */
export function recordProblems(r: OwnerRecord): string[] {
  return [
    ...r.trainings.flatMap((t, i) => lineProblems(`Training ${i + 1}`, t.text)),
    ...r.certifications.flatMap((c, i) => lineProblems(`Certification ${i + 1}`, c.name)),
    ...r.upcoming.flatMap((u, i) => [...lineProblems(`Upcoming course ${i + 1}`, u.title), ...lineProblems(`Upcoming course ${i + 1}, what it is`, u.about)]),
  ]
}

/** A short key that stays the same while the words stay the same, so the planner knows what it used lately. */
export function keyOf(prefix: string, text: string): string {
  let h = 5381
  for (const ch of text.toLowerCase()) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0
  return `${prefix}-${h.toString(36)}`
}

const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const DAY = 86_400_000
const recent = (iso: string, today: string, days: number) => !!iso && Date.parse(`${today}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`) <= days * DAY

/** What the catalogue takes from the record: posts to write, and lines for the fact sheet and "what is new". */
export function recordSubjects(r: OwnerRecord, today = new Date().toISOString().slice(0, 10)) {
  const certFact = (c: RecordCert) => `I earned the certification ${c.name}${c.earned ? ` in ${month(c.earned)}` : ''}.`
  // The newest certification first, then those without a date (the planner takes the first it has not used lately).
  const certs = [...r.certifications].sort((a, b) => (b.earned || '0').localeCompare(a.earned || '0'))
  const career: Subject[] = [
    ...certs.map(c => ({ key: keyOf('cert-mine', c.name), title: `I earned ${c.name}`, facts: [certFact(c)] })),
    // A training is also what the "class story" opening may use (lib/autopilot/weekly.ts, SHAPES).
    ...r.trainings.map(t => ({ key: keyOf('training', t.text), title: t.text, facts: [`A training I delivered: ${t.text}`] })),
  ]
  const course = (u: RecordCourse, voice: 'I' | 'we'): Subject => ({
    key: keyOf('upcoming-mine', u.title), title: u.title,
    facts: [`${voice === 'I' ? 'I am' : 'We are'} building a new course${u.where === 'udemy' ? ' on Udemy' : ' for the Gennoor Learning Studio'}: "${u.title}". It is not out yet.`, u.about ? `What it is: ${u.about}` : ''].filter(Boolean),
  })
  return {
    career,
    courses: r.upcoming.map(u => course(u, 'I')),
    pageNew: r.upcoming.map(u => ({ ...course(u, 'we'), key: `new-${keyOf('upcoming-mine', u.title)}` })),
    factSheet: certs.map(certFact),
    recentWork: [
      ...certs.filter(c => recent(c.earned, today, 90)).map(c => `Recent: ${certFact(c)}`),
      ...r.upcoming.map(u => `Coming: I am building a new course, "${u.title}".`),
    ],
  }
}
