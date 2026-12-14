/**
 * Real moments (owner, 14 December 2026): "We can create a real moment ... the autopilot can use that, to create better
 * version", then "It can search for the moment also ... apart from what we already have". A moment is never made up:
 * it goes out in the owner's name as true, so a post may lift its proof only from this bank.
 *
 * The bank is one list. Each moment has its words, where it came from and when, an optional course it is about, and
 * whether a person may be named (only when the owner ticked that the person agreed; the default is no). A moment is
 *  - approved: in use, a post may draw on it;
 *  - suggested: found by the autopilot in the owner's own sources (moments-live.ts, `findMoments`), waiting for one tap
 *    on the Autopilot page; never used before that;
 *  - paused: kept, not used.
 * The owner adds his own on the Autopilot page ("Real moments"); they are in use at once.
 *
 * What arrives here comes from the browser, from Udemy, from learners and from LinkedIn emails, so none of it is
 * trusted (docs/SECURITY.md): `cleanBank` keeps only the fields we know, one line each, cut to length, the list
 * capped, ids of our own shape; `momentProblems` refuses what must never reach a post (a link, the word "free",
 * restyled letters or emoji). This file has no storage and no network, so the checks can run it
 * (`scripts/autopilot-week-check.ts`, `scripts/attack-check.ts`).
 */

export const MOMENT_SOURCES = ['udemy-review', 'udemy-stats', 'studio-review', 'studio-feedback', 'studio-stats', 'linkedin', 'complimentary', 'own-note'] as const
export type MomentSource = typeof MOMENT_SOURCES[number]
export const SOURCE_LABEL: Record<MomentSource, string> = {
  'udemy-review': 'Udemy review',
  'udemy-stats': 'Udemy numbers',
  'studio-review': 'Learning Studio review',
  'studio-feedback': 'Learning Studio feedback at completion',
  'studio-stats': 'Learning Studio numbers',
  linkedin: 'LinkedIn',
  complimentary: 'Complimentary access requests',
  'own-note': 'My own note',
}
export type MomentStatus = 'approved' | 'suggested' | 'paused'

export interface Moment {
  /** Ours: 4 to 16 lower-case letters and digits. */
  id: string
  /** The moment, in one paragraph: what happened or what was said. A quote is in quotation marks, word for word. */
  text: string
  source: MomentSource
  /** Where exactly, in a few words ("Udemy instructor dashboard, Reviews"). */
  where: string
  /** YYYY-MM-DD: when it happened, or when it was read. */
  date: string
  /** The course it is about, or ''. A post about another course does not use it. */
  course: string
  /** The person's name, or ''. Used in a post only when `mayName` is on. */
  person: string
  /** The owner ticked that the person agreed to be named. Off by default. */
  mayName: boolean
  status: MomentStatus
  /** Who put it here. */
  addedBy: 'owner' | 'finder' | 'seed'
  /** The finder's key for what it found (source and its own id), so the same thing is never suggested twice. */
  key: string
}

export interface MomentBank {
  moments: Moment[]
  /** Finder keys the owner turned down: never suggested again. */
  dismissed: string[]
  updatedAt?: string
  /** The last search, and what each source said. */
  foundAt?: string
  findNotes?: string[]
}

export const MOMENT_LIMITS = { moments: 150, text: 420, where: 140, course: 120, person: 60, dismissed: 500, key: 120 } as const
/** A moment is not used again within this many days. */
export const REUSE_DAYS = 30

const line = (v: unknown, max: number) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max)
const YMD = /^\d{4}-\d{2}-\d{2}$/
const realDate = (v: string) => YMD.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {})
const ID = /^[a-z0-9]{4,16}$/
const KEY = /^[a-z0-9][a-z0-9:._-]{2,119}$/
export const newMomentId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')

/** One moment, rebuilt from what we allow. null when it has no words. */
export function cleanMoment(x: unknown, today = new Date().toISOString().slice(0, 10)): Moment | null {
  const e = obj(x)
  const text = line(e.text, MOMENT_LIMITS.text)
  if (!text) return null
  const date = line(e.date, 10)
  const person = line(e.person, MOMENT_LIMITS.person)
  const key = line(e.key, MOMENT_LIMITS.key).toLowerCase()
  return {
    id: typeof e.id === 'string' && ID.test(e.id) ? e.id : newMomentId(),
    text,
    source: MOMENT_SOURCES.includes(e.source as MomentSource) ? e.source as MomentSource : 'own-note',
    where: line(e.where, MOMENT_LIMITS.where),
    // Something that happened has a day that has come.
    date: realDate(date) && date <= today ? date : today,
    course: line(e.course, MOMENT_LIMITS.course),
    person,
    // A name may be used only when there is one and the owner ticked that the person agreed.
    mayName: !!person && e.mayName === true,
    status: e.status === 'suggested' || e.status === 'paused' ? e.status : 'approved',
    addedBy: e.addedBy === 'finder' || e.addedBy === 'seed' ? e.addedBy : 'owner',
    key: KEY.test(key) ? key : '',
  }
}

/** The bank, rebuilt from what we allow. Never throws. Ids are made unique; a finder key appears once. */
export function cleanBank(raw: unknown, today = new Date().toISOString().slice(0, 10)): MomentBank {
  const r = obj(raw)
  const list = Array.isArray(r.moments) ? r.moments.slice(0, MOMENT_LIMITS.moments) : []
  const ids = new Set<string>(), keys = new Set<string>()
  const moments: Moment[] = []
  for (const x of list) {
    const m = cleanMoment(x, today)
    if (!m) continue
    if (m.key && keys.has(m.key)) continue
    if (m.key) keys.add(m.key)
    while (ids.has(m.id)) m.id = newMomentId()
    ids.add(m.id)
    moments.push(m)
  }
  const dismissed = [...new Set((Array.isArray(r.dismissed) ? r.dismissed : []).map(k => line(k, MOMENT_LIMITS.key).toLowerCase()).filter(k => KEY.test(k)))].slice(-MOMENT_LIMITS.dismissed)
  const notes = (Array.isArray(r.findNotes) ? r.findNotes : []).map(n => line(n, 200)).filter(Boolean).slice(0, 12)
  const at = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : undefined)
  return { moments, dismissed, ...(at(r.updatedAt) ? { updatedAt: at(r.updatedAt) } : {}), ...(at(r.foundAt) ? { foundAt: at(r.foundAt) } : {}), ...(notes.length ? { findNotes: notes } : {}) }
}

// Letters of any language, accents, digits, ordinary punctuation and spaces, and a few signs. Emoji and restyled
// (bold, U+1D400 to U+1D7FF) letters are refused: a post is plain text.
const ALLOWED = /^[\p{L}\p{M}\p{N}\p{P}\p{Zs}+&%=°/]*$/u
const RESTYLED = /[\u{1D400}-\u{1D7FF}]/u
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|ai|in|co|dev|app|ly|me|edu|gov)\b|@[a-z0-9-]+\.[a-z]/i

/** What is wrong with one line, in words the owner reads. */
export function momentLineProblems(what: string, text: string): string[] {
  if (!text) return []
  const out: string[] = []
  if (LINK.test(text)) out.push(`${what}: no links or email addresses here.`)
  if (/\bfree\b/i.test(text)) out.push(`${what}: the word "free" is not used. Write "complimentary" if that is what it is.`)
  if (RESTYLED.test(text) || !ALLOWED.test(text)) out.push(`${what}: plain letters only, no bold letters, emoji or symbols.`)
  return out
}

/** Everything that stops a bank being saved. Empty means it may be saved. Run on a cleaned bank. */
export function momentProblems(b: MomentBank): string[] {
  return b.moments.flatMap(m => {
    const name = `"${m.text.slice(0, 40)}"`
    return [
      ...momentLineProblems(name, m.text),
      ...momentLineProblems(`${name}, where`, m.where),
      ...momentLineProblems(`${name}, course`, m.course),
      ...momentLineProblems(`${name}, person`, m.person),
      ...(m.text.length < 15 ? [`${name}: say a little more, so a post can use it.`] : []),
      ...(m.person && !m.mayName && namesWithoutConsent(m.text, m.person).length ? [`${name}: it names ${m.person}, who has not agreed to be named. Write "a learner", or tick that they agreed.`] : []),
    ]
  })
}

/**
 * A finder's suggestion, made plain before it is kept: emoji and stray symbols taken out (a learner's review often has
 * them), then checked like anything the owner types. null when it still cannot be used.
 */
export function suggestion(m: Omit<Moment, 'id' | 'status' | 'addedBy' | 'mayName' | 'person'>, today: string): Moment | null {
  const plain = (s: string) => s.replace(/\p{Extended_Pictographic}|[\u{1D400}-\u{1D7FF}]|[\ufe0f\u200d]/gu, ' ').replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Zs}+&%=°/]/gu, ' ').replace(/\s{2,}/g, ' ').trim()
  const c = cleanMoment({ ...m, text: plain(m.text), where: plain(m.where), course: plain(m.course), status: 'suggested', addedBy: 'finder', person: '', mayName: false }, today)
  if (!c || !c.key) return null
  if (momentProblems({ moments: [c], dismissed: [] }).length) return null
  return c
}

/** Adds what the finder found that is new: not in the bank and not turned down. Returns the bank and what was added. */
export function mergeFound(b: MomentBank, found: Moment[], max = 20): { bank: MomentBank; added: Moment[] } {
  const known = new Set([...b.moments.map(m => m.key).filter(Boolean), ...b.dismissed])
  const added: Moment[] = []
  for (const m of found) {
    if (!m.key || known.has(m.key) || added.length >= max) continue
    known.add(m.key)
    added.push(m)
  }
  // Room is made by dropping the oldest suggestions first; approved and paused moments are the owner's and stay.
  let moments = [...added, ...b.moments]
  while (moments.length > MOMENT_LIMITS.moments) {
    const i = moments.map(m => m.status).lastIndexOf('suggested')
    if (i < 0) break
    moments = moments.filter((_, j) => j !== i)
  }
  return { bank: { ...b, moments: moments.slice(0, MOMENT_LIMITS.moments) }, added: added.filter(a => moments.includes(a)) }
}

// ---- Choosing a moment for a post --------------------------------------------------------------------------------

/** What a slot carries of the moment it was offered: a copy, so a later edit of the bank does not change a planned post. */
export interface SlotMoment {
  id: string; text: string; source: MomentSource; where: string; date: string; course: string
  /** The name a post may use: there only when the person agreed. */
  person?: string
  /** A name that must NOT appear in the post (the person has not agreed); checked by code (engine, ruleProblems). */
  withhold?: string
}

export const toSlotMoment = (m: Moment): SlotMoment => ({
  id: m.id, text: m.text, source: m.source, where: m.where, date: m.date, course: m.course,
  ...(m.person ? (m.mayName ? { person: m.person } : { withhold: m.person }) : {}),
})

const EXAM = /\b[A-Z]{2,5}-\d{2,4}[A-Z]?\b/g
const STOP = new Set(['with', 'from', 'your', 'that', 'this', 'into', 'build', 'course', 'microsoft', 'azure', 'using', 'and', 'the', 'for'])
const courseWords = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w))

/** Is `text` about the course `course` names? An exam code settles it; otherwise most of its distinctive words appear. */
export function aboutCourse(course: string, text: string): boolean {
  if (!course.trim()) return false
  const codes = course.toUpperCase().match(EXAM) || []
  const up = text.toUpperCase()
  if (codes.length) return codes.some(c => up.includes(c))
  const w = courseWords(course)
  if (!w.length) return false
  const t = new Set(courseWords(text))
  return w.filter(x => t.has(x)).length / w.length >= 0.6
}

const COURSE_POSTS = new Set(['courses', 'course', 'new-course', 'lab'])

/**
 * The moment a post may draw on, or null. Only approved moments; none used in the last `REUSE_DAYS` days. A post
 * about one course takes only a moment about that course or one about no course; other posts may take any. A moment
 * about the post's course comes first, then the one used longest ago (never used first), then the newest.
 * `about` is the post's title and facts; `used` is when each moment was last used (history).
 */
export function pickMoment(moments: Moment[], o: { postType?: string; about: string; used: Record<string, string>; now: Date }): Moment | null {
  const cutoff = o.now.getTime() - REUSE_DAYS * 86_400_000
  const coursePost = COURSE_POSTS.has(o.postType || '')
  const ok = moments.filter(m => m.status === 'approved' && !(o.used[m.id] && Date.parse(o.used[m.id]) > cutoff))
    .map(m => ({ m, match: aboutCourse(m.course, o.about) }))
    .filter(x => !coursePost || x.match || !x.m.course)
  ok.sort((a, b) => Number(b.match) - Number(a.match) || (o.used[a.m.id] || '').localeCompare(o.used[b.m.id] || '') || b.m.date.localeCompare(a.m.date))
  return ok[0]?.m || null
}

const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The moment as a fact a post may state: everything a writer, the critic and the number check are given. */
export const momentFact = (m: SlotMoment) => `${m.text}${m.course ? ` (About the course "${m.course}".)` : ''} (${SOURCE_LABEL[m.source]}, ${month(m.date)}.)`

/** The part of the reference material that offers the moment, with how it may be used. */
export function momentBlock(m: SlotMoment, voice: 'I' | 'we'): string {
  return [
    `A REAL MOMENT FROM ${voice === 'I' ? 'MY' : 'OUR'} TEACHING (true; from ${SOURCE_LABEL[m.source]}${m.where ? `, ${m.where}` : ''}, ${month(m.date)}):`,
    m.text,
    m.course ? `It is about the course "${m.course}". Say so if the post uses it.` : '',
    m.person ? `The person agreed to be named: ${m.person}.` : 'Do not name or describe the person (no name, initials, job, company or place): say "a learner" or "one learner".',
    'How to use it: it is the strongest proof a post can have, so use it where it fits the point. Quote only words that are in it, inside quotation marks, exactly as written (a quote may be shortened, never changed); otherwise retell it plainly and add nothing: no number, result, feeling, date, exam passed or detail that it does not state. Never present it as about a different course, or as more than one learner.',
  ].filter(Boolean).join('\n')
}

/** Words that would name the person when they have not agreed: their name's parts, for the code check. */
export function namesWithoutConsent(text: string, person: string): string[] {
  const parts = person.split(/[\s.,-]+/).filter(p => p.length >= 3)
  return parts.filter(p => new RegExp(`(^|[^\\p{L}])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(text))
}

const digits = (s: string) => (s.replace(/,(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/g) || []).filter(n => n.length >= 2)
const contentWords = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length >= 5))

/**
 * Does the post use the moment? A number of the moment's appears in the post, or four words in a row of the moment
 * do, or a good share of its distinctive words. The critic's answer is preferred when it gives one (engine).
 */
export function usesMoment(post: string, m: { text: string }): boolean {
  const p = post.replace(/,(?=\d{3})/g, '')
  if (digits(m.text).some(n => new RegExp(`(^|[^\\d.])${n.replace('.', '\\.')}([^\\d]|$)`).test(p))) return true
  const w = m.text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  const flat = ` ${post.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ')} `
  for (let i = 0; i + 4 <= w.length; i++) if (flat.includes(` ${w.slice(i, i + 4).join(' ')} `)) return true
  const mw = contentWords(m.text), pw = contentWords(post)
  if (mw.size < 4) return false
  let n = 0
  mw.forEach(x => { if (pw.has(x)) n++ })
  return n / mw.size >= 0.4
}

// ---- The first moments (seeded 14 December 2026) -----------------------------------------------------------------
//
// Only what was read at its source on or before that day. Learners are not named: none has agreed yet. The owner may
// edit, pause or remove any of them on the Autopilot page.

export const SEED_MOMENTS: Moment[] = [
  {
    id: 'seedudemy1', source: 'udemy-stats', where: 'Udemy instructor dashboard, last 12 months', date: '2026-12-11', course: '', person: '', mayName: false, status: 'approved', addedBy: 'seed', key: 'seed:udemy-12m-2026-12-11',
    text: 'In the 12 months to 11 December 2026, my Udemy courses had 441 enrolments and an average rating of 4.71 out of 5, and I answered every one of the 10 reviews.',
  },
  {
    id: 'seedfabric1', source: 'linkedin', where: "A learner's own LinkedIn post", date: '2026-12-14', course: 'Build Real-Time AI on Microsoft Fabric', person: '', mayName: false, status: 'approved', addedBy: 'seed', key: 'seed:linkedin-fabric-2026-12-14',
    text: 'A learner posted on LinkedIn that they had completed my course "Build Real-Time AI on Microsoft Fabric", and thanked me for it.',
  },
  {
    id: 'seedai500a', source: 'udemy-review', where: 'Udemy instructor dashboard, Reviews (4.5 stars)', date: '2026-12-14', course: 'AI-500: Designing and Implementing Multi-Agent AI Solutions', person: '', mayName: false, status: 'approved', addedBy: 'seed', key: 'seed:udemy-review-ai500-a',
    text: 'A learner reviewing my AI-500 course on Udemy wrote that it "goes beyond the usual introduction to AI agents and explores what it actually takes to design and implement multi-agent systems", and called it "A valuable resource, especially for anyone preparing for the AI-500 certification".',
  },
  {
    id: 'seedfabric2', source: 'udemy-review', where: 'Udemy instructor dashboard, Reviews (4.5 stars)', date: '2026-12-14', course: 'Build Real-Time AI on Microsoft Fabric', person: '', mayName: false, status: 'approved', addedBy: 'seed', key: 'seed:udemy-review-fabric-a',
    text: 'A learner reviewing my Microsoft Fabric course on Udemy wrote that "the course doesn\'t stop at building the solution. It also introduces monitoring, lineage, model versioning, and cost management".',
  },
]

/** The bank as it starts, before the owner has saved it once. */
export const seedBank = (): MomentBank => ({ moments: SEED_MOMENTS.map(m => ({ ...m })), dismissed: [] })

// ---- What the finder turns into suggestions (pure; the reading is in moments-live.ts) ------------------------------

/** A learner's words, shortened to whole sentences where it can be (a quote may be shortened, never changed). */
export function excerpt(body: string, max = 240): string {
  const t = body.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const sentences = t.match(/[^.!?]+[.!?]+(\s|$)/g) || []
  let out = ''
  for (const s of sentences) { if ((out + s).trim().length > max) break; out += s }
  if (out.trim().length >= 40) return out.trim()
  const cutAt = t.slice(0, max).lastIndexOf(' ')
  return `${t.slice(0, cutAt > 40 ? cutAt : max).replace(/[,;:\s]+$/, '')} ...`
}

const ymd = (v: string, today: string) => { const d = Date.parse(v); return Number.isFinite(d) ? new Date(d).toISOString().slice(0, 10) : today }

/** A review with words (Udemy, the Studio, or the feedback a learner leaves on finishing): 4 stars or more, 40+ letters. */
export function reviewMoment(r: { key: string; source: 'udemy-review' | 'studio-review' | 'studio-feedback'; course: string; body: string; rating?: number; at: string }, today: string): Moment | null {
  const body = r.body.replace(/\s+/g, ' ').trim()
  if (typeof r.rating !== 'number' || r.rating < 4 || body.length < 40) return null
  const where = r.source === 'udemy-review' ? 'on Udemy' : r.source === 'studio-review' ? 'in the Gennoor Learning Studio' : 'on finishing it in the Gennoor Learning Studio'
  const course = r.course.replace(/"/g, '').trim()
  const quote = excerpt(body).replace(/"/g, "'")
  const stars = Number.isInteger(r.rating) ? `${r.rating}` : r.rating.toFixed(1)
  return suggestion({
    key: r.key.toLowerCase().replace(/[^a-z0-9:._-]/g, '-').slice(0, MOMENT_LIMITS.key),
    source: r.source, where: `${SOURCE_LABEL[r.source]} (${stars} stars)`, date: ymd(r.at, today), course,
    text: `A learner ${r.source === 'studio-feedback' ? 'who finished' : 'reviewing'} my course${course ? ` "${course}"` : ''} ${where} gave it ${stars} stars and wrote: "${quote}"`,
  }, today)
}

/** Words in a comment that say it is about learning with us, not a general remark. */
const LEARNING = /\b(course|courses|learn(ed|ing|t)?|lesson|lab|labs|exam|passed|certif\w*|class|training|session|module|helped|taught|teaching|studied|preparing|prep)\b/i

/** A comment on one of the owner's LinkedIn posts, read from LinkedIn's own email: whole, checked, about learning. */
export function commentMoment(c: { id: string; text: string; whole: boolean; verified?: boolean; kind: string; author: string; at: string }, today: string, ownNames: RegExp): Moment | null {
  const text = c.text.replace(/\s+/g, ' ').trim()
  if (!c.whole || !c.verified || c.kind !== 'comment' || text.length < 40 || !LEARNING.test(text) || ownNames.test(c.author)) return null
  return suggestion({
    key: `linkedin-comment:${String(c.id).replace(/[^a-z0-9]/gi, '').slice(0, 60)}`, source: 'linkedin', where: "A comment on my LinkedIn post (LinkedIn's email)", date: ymd(c.at, today), course: '',
    text: `Someone commented on my LinkedIn post: "${excerpt(text).replace(/"/g, "'")}"`,
  }, today)
}

/**
 * Numbers from the owner's own data, without names: learners who finished each Learning Studio course, certificates
 * earned, people given complimentary access. Small numbers are left out. The key carries the month, so a fresh count
 * is suggested again each month and replaces last month's suggestion (moments-live.ts).
 */
export function countMoments(o: { today: string; finished: { key: string; title: string; n: number }[]; certificates: number; complimentary: number; min?: number }): Moment[] {
  const min = o.min ?? 5
  const m = o.today.slice(0, 7)
  const asOf = month(o.today)
  const out: (Moment | null)[] = [
    ...o.finished.filter(c => c.n >= min).map(c => suggestion({ key: `studio-finished:${c.key.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60)}:${m}`, source: 'studio-stats', where: 'Learning Studio learner figures (staff and test accounts left out)', date: o.today, course: c.title.replace(/"/g, ''),
      text: `${c.n} learners have finished my course "${c.title.replace(/"/g, '')}" in the Gennoor Learning Studio (as of ${asOf}).` }, o.today)),
    o.certificates >= min ? suggestion({ key: `studio-certificates:${m}`, source: 'studio-stats', where: 'Learning Studio learner figures (staff and test accounts left out)', date: o.today, course: '',
      text: `Learners in the Gennoor Learning Studio have earned ${o.certificates} course certificates (as of ${asOf}).` }, o.today) : null,
    o.complimentary >= min ? suggestion({ key: `complimentary-approved:${m}`, source: 'complimentary', where: 'Complimentary access requests, approved', date: o.today, course: '',
      text: `${o.complimentary} people have been given complimentary access to Learning Studio courses after asking for it (as of ${asOf}).` }, o.today) : null,
  ]
  return out.filter((x): x is Moment => !!x)
}

/** A monthly count replaces the same count's earlier suggestion that was never approved. */
export function dropStaleCounts(b: MomentBank, found: Moment[]): MomentBank {
  const prefix = (k: string) => (/^(studio-finished|studio-certificates|complimentary-approved):/.test(k) ? k.slice(0, k.lastIndexOf(':')) : '')
  const fresh = new Map(found.map(f => [prefix(f.key), f.key]).filter(([p]) => p) as [string, string][])
  return { ...b, moments: b.moments.filter(x => !(x.status === 'suggested' && prefix(x.key) && fresh.has(prefix(x.key)) && fresh.get(prefix(x.key)) !== x.key)) }
}
