import { listAllLmsCourses, type LmsCourse } from '@/lib/lms'
import { offerOf, priceOf } from '@/lib/lms-access'
import { readBlob, writeBlob } from '@/lib/social/studio'
import { credentials } from '@/data/credentials'
import { blogPostsMeta } from '@/data/blog-posts'
import { COMPLIMENTARY, PARTNER_SERVICES, careerSubjects, factSheet, missingRecord, newExams } from '@/data/autopilot-record'
import { courses as academyCourses } from '@/data/academy/courses'
import { fetchTranscript, type LearnRecord } from './learn'
import { cleanRecord, emptyRecord, recordSubjects, type OwnerRecord } from './record'
import { fetchUdemyCourses, isNew, mergeSeen, type FoundCourse } from './discover'
import type { Catalogue, Subject } from './weekly'

// What the weekly plan can write about, found fresh: the owner's record (src/data/autopilot-record.ts, and what the
// owner typed in the admin centre's My record, ./record.ts), the Learning
// Studio as it is now (published courses with their offer and labs, and courses imported but not yet published), and
// the owner's Udemy courses (published and on the way). Nothing is invented and no list is kept by hand: a course
// that is not found is not in the plan, and a course that appears is announced first.

const SITE = 'https://gennoor.com'
const SEEN = 'autopilot/courses-seen.json'
const UDEMY_LAST = 'autopilot/udemy-courses.json'
const RECORD = 'autopilot/record.json'
const LEARN = 'autopilot/learn.json'
const STATE = 'autopilot/state.json'
/** The catalogue is found again at most this often (the heartbeat ticks every 15 minutes). */
const TTL = 30 * 60_000

const lessons = (c: LmsCourse) => c.sections.reduce((n, s) => n + s.items.length, 0)
const labs = (c: LmsCourse) => c.sections.flatMap(s => s.items).filter(i => i.type === 'lecture' && i.kind === 'lab')
const readJson = async <T,>(name: string, fallback: T): Promise<T> => { try { const b = await readBlob(name); return b ? JSON.parse(b.toString('utf-8')) as T : fallback } catch { return fallback } }

/**
 * The facts of one Learning Studio course, with the offer that applies. One price in one money is the site's rule
 * (AGENTS.md, rule 5), and a post reaches India and the rest of the world alike, so a post names the offer as a
 * percent and points to the course page, where each visitor sees the price in their own money.
 */
async function studioFacts(c: LmsCourse, voice: 'I' | 'we'): Promise<string[]> {
  const price = await priceOf(c.slug).catch(() => undefined)
  const offer = price ? await offerOf(c, price).catch(() => null) : null
  return [
    `${voice === 'I' ? 'I built' : 'We built'} the course "${c.title}"${c.code ? ` (${c.code})` : ''} in the Gennoor Learning Studio: ${lessons(c)} lessons${labs(c).length ? `, ${labs(c).length} hands-on labs` : ''}.`,
    c.subtitle ? `What it is: ${c.subtitle}` : '',
    c.outcomes?.length ? `After it, a learner can: ${c.outcomes.slice(0, 3).join('; ')}.` : '',
    c.audience?.length ? `Who it is for: ${c.audience.slice(0, 2).join('; ')}.` : '',
    price === null ? 'The course is open at no cost: call it "complimentary".' : offer ? `The offer now: ${offer.percent}% off on the course page.` : '',
    COMPLIMENTARY.facts[0],
  ].filter(Boolean)
}

/** The facts of a course found anywhere, in one voice. */
async function factsOf(f: FoundCourse, studio: Map<string, LmsCourse>, voice: 'I' | 'we'): Promise<string[]> {
  const who = voice === 'I' ? 'I' : 'We'
  if (f.source === 'academy') return academyFacts(f, voice)
  if (f.status === 'upcoming') return [`${who === 'I' ? 'I am' : 'We are'} building a new course${f.source === 'udemy' ? ' on Udemy' : ' for the Gennoor Learning Studio'}: "${f.title}". It is not out yet; no date is set.`, f.headline ? `What it is: ${f.headline}` : ''].filter(Boolean)
  if (f.source === 'studio') return studioFacts(studio.get(f.key.slice('studio-'.length))!, voice)
  return [`${who === 'I' ? 'I' : 'We'} built the Udemy course "${f.title}".`, f.headline ? `What it is: ${f.headline}` : ''].filter(Boolean)
}

let cache: { at: number; cat: Catalogue } | null = null

/**
 * The "more sources" switch on the Autopilot page (`Config.moreSources`, off by default; owner, 16 December 2026: add
 * them "but don't enable"). Read from the saved settings here, so every reader of the catalogue (the planner, the
 * writer, the critic, the rules gate) sees the same facts.
 */
async function moreSourcesOn(): Promise<boolean> {
  const st = await readJson<{ config?: { moreSources?: unknown } }>(STATE, {})
  return st?.config?.moreSources === true
}

/** The Microsoft Learn transcript, read once a day; the last good copy when Microsoft does not answer. */
async function learnToday(today: string): Promise<LearnRecord | null> {
  const last = await readJson<LearnRecord | null>(LEARN, null)
  if (last && last.readOn === today) return last
  try {
    const fresh = await fetchTranscript(today)
    await writeBlob(LEARN, JSON.stringify(fresh), 'application/json').catch(() => {})
    return fresh
  } catch (e) {
    console.error(`[autopilot] Microsoft Learn transcript could not be read: ${String((e as Error)?.message || e).slice(0, 160)}`)
    return last
  }
}

/** The AI Academy's courses on gennoor.com, from the site's own data (nothing is fetched). */
function academyFound(): Omit<FoundCourse, 'firstSeen'>[] {
  return academyCourses.slice(0, 200).map(c => ({
    key: `academy-${c.slug}`, source: 'academy' as const, title: c.title, headline: c.subtitle || undefined,
    status: c.status === 'available' ? 'available' as const : 'upcoming' as const,
    ...(c.status === 'available' ? { url: `${SITE}${c.interactiveUrl && c.interactiveUrl.startsWith('/') ? c.interactiveUrl : `/academy/courses/${c.slug}`}` } : {}),
  }))
}

/** The facts of an AI Academy course, from the site's own data. It is not called the owner's own: the site does not say so. */
function academyFacts(f: FoundCourse, voice: 'I' | 'we'): string[] {
  const c = academyCourses.find(x => `academy-${x.slug}` === f.key)
  if (!c) return []
  const our = 'Our'
  return [
    f.status === 'upcoming' ? `${our} AI Academy on gennoor.com has a course on the way: "${c.title}"${c.availableFrom ? ` (planned for ${c.availableFrom})` : ''}.` : `${our} AI Academy on gennoor.com has the course "${c.title}"${c.duration ? ` (${c.duration}${c.chapterCount ? `, ${c.chapterCount} chapters` : ''})` : ''}.`,
    c.subtitle ? `What it is: ${c.subtitle}` : '',
    c.hookSentence ? `In one line: ${c.hookSentence}` : '',
    c.whatYoullLearn?.length ? `What a learner gets from it: ${c.whatYoullLearn.slice(0, 3).join('; ')}.` : '',
  ].filter(Boolean).map(x => x.slice(0, 400))
}

const where = (f: FoundCourse) => (f.source === 'udemy' ? ' on Udemy' : f.source === 'academy' ? ' in our AI Academy on gennoor.com' : ' in the Gennoor Learning Studio')

/** My record, as the owner last saved it. Cleaned again on reading: the stored file is not trusted either. */
export async function loadRecord(): Promise<OwnerRecord> {
  const raw = await readJson<unknown>(RECORD, null)
  // Every saved entry carries its id (given when it was saved), so a post planned under it is still known.
  return raw ? { ...cleanRecord(raw), ...(typeof (raw as OwnerRecord).updatedAt === 'string' ? { updatedAt: (raw as OwnerRecord).updatedAt!.slice(0, 30) } : {}) } : emptyRecord()
}

/** Saves a record that has already been cleaned and checked, and makes the next check read it at once. */
export async function saveRecord(r: OwnerRecord): Promise<void> {
  await writeBlob(RECORD, JSON.stringify(r), 'application/json')
  cache = null
}

/** Finds every course, published and on the way, on Udemy and in the Learning Studio. */
export async function findCourses(today: string, more = false): Promise<{ found: FoundCourse[]; studio: Map<string, LmsCourse>; udemy: 'ok' | 'no-token' | 'failed' }> {
  const all = await listAllLmsCourses().catch(() => [] as (LmsCourse & { published?: boolean })[])
  const studio = new Map(all.map(c => [c.slug, c as LmsCourse]))
  const fromStudio = all.map(c => ({ key: `studio-${c.slug}`, source: 'studio' as const, title: c.title, headline: c.subtitle || undefined, status: c.published === false ? 'upcoming' as const : 'available' as const, ...(c.published === false ? {} : { url: `${SITE}/studio/${c.slug}` }) }))
  let udemy: 'ok' | 'no-token' | 'failed' = 'ok'
  let fromUdemy: Awaited<ReturnType<typeof fetchUdemyCourses>> = null
  try {
    fromUdemy = await fetchUdemyCourses(process.env.UDEMY_INSTRUCTOR_TOKEN)
    if (fromUdemy === null) udemy = 'no-token'
    else await writeBlob(UDEMY_LAST, JSON.stringify(fromUdemy), 'application/json').catch(() => {})
  } catch (e) {
    console.error(`[autopilot] Udemy courses could not be read: ${String((e as Error)?.message || e).slice(0, 160)}`)
    udemy = 'failed'
    fromUdemy = await readJson(UDEMY_LAST, [] as NonNullable<typeof fromUdemy>)
  }
  const udemyFound = (fromUdemy || []).map(u => ({ key: `udemy-${u.id}`, source: 'udemy' as const, title: u.title, headline: u.headline, status: u.published ? 'available' as const : 'upcoming' as const, ...(u.published && u.url ? { url: u.url } : {}) }))
  const seenBefore = await readJson<Record<string, string>>(SEEN, {})
  const { courses, seen } = mergeSeen([...fromStudio, ...udemyFound, ...(more ? academyFound() : [])], seenBefore, today)
  if (Object.keys(seen).length !== Object.keys(seenBefore).length) await writeBlob(SEEN, JSON.stringify(seen), 'application/json').catch(() => {})
  return { found: courses, studio, udemy }
}

/** `more` is for the checks: it stands in for the saved switch. */
export async function liveCatalogue(o: { more?: boolean } = {}): Promise<Catalogue> {
  if (o.more === undefined && cache && Date.now() - cache.at < TTL) return cache.cat
  const today = new Date().toISOString().slice(0, 10)
  const more = o.more ?? await moreSourcesOn()
  const [{ found, studio, udemy }, record, learn] = await Promise.all([findCourses(today, more), loadRecord(), more ? learnToday(today) : Promise.resolve(null)])
  const mine = recordSubjects(record, today)
  // A course on the way that the Studio or Udemy already shows is announced once, from there.
  const known = new Set(found.map(f => f.title.trim().toLowerCase()))
  const fresh = <T extends { title: string }>(xs: T[]) => xs.filter(x => !known.has(x.title.trim().toLowerCase()))
  const freshTitles = new Set(fresh(mine.upcomingTitles.map(title => ({ title }))).map(u => u.title))
  // New first, then on the way, then the rest: the planner takes the first course it has not used lately.
  // The AI Academy (only with the switch on) comes after the owner's own courses: it has many, and they are not the owner's.
  const rank = (f: FoundCourse) => (isNew(f, today) ? 0 : f.status === 'upcoming' ? 1 : f.source === 'academy' ? 3 : 2)
  const ordered = [...found].sort((a, b) => rank(a) - rank(b) || b.firstSeen.localeCompare(a.firstSeen))
  const subject = async (f: FoundCourse, voice: 'I' | 'we'): Promise<Subject> => ({ key: f.key, title: f.title, facts: await factsOf(f, studio, voice), ...(f.url ? { link: { label: f.source === 'udemy' ? `${f.title} on Udemy` : f.source === 'academy' ? `${f.title} (AI Academy)` : f.title, url: f.url } } : {}) })
  const published = [...studio.values()].filter(c => found.some(f => f.key === `studio-${c.slug}` && f.status === 'available'))
  const pageLab: Subject[] = published.flatMap(c => labs(c).slice(0, 6).map(l => ({
    key: `lab-${c.slug}-${l.title}`, title: `${l.title} (${c.title})`, link: { label: c.title, url: `${SITE}/studio/${c.slug}` },
    facts: [`In our course "${c.title}" there is a hands-on lab: "${l.title}".`, l.description ? `In the lab: ${l.description.slice(0, 300)}` : ''].filter(Boolean),
  })))
  // Our articles of the last 14 days, newest first: a news post of the plan is written on one, the link as first comment.
  const blog: Subject[] = blogPostsMeta
    .filter(p => p.date <= today && Date.parse(`${today}T12:00:00Z`) - Date.parse(`${p.date}T12:00:00Z`) <= 14 * 86_400_000)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
    .map(p => ({
      key: `blog-${p.slug}`, title: p.title, link: { label: p.title, url: `${SITE}/resources/blog/${p.slug}` },
      facts: [`The full article, "${p.title}", is on the Gennoor Tech blog; its link goes in the first comment.`, p.excerpt, ...(p.keyTakeaways || []).slice(0, 5)].filter(Boolean).map(f => String(f).slice(0, 400)),
    }))
  const cat: Catalogue = {
    factSheet: [...factSheet(learn), ...mine.factSheet],
    // The owner's newest certifications and milestones first, then the record from the transcript, then trainings.
    career: [...mine.lead, ...careerSubjects(learn), ...mine.trainings],
    // New, then on the way (found, then typed in My record), then the rest.
    courses: await (async () => { const all = await Promise.all(ordered.map(f => subject(f, 'I'))); const n = ordered.filter(f => rank(f) < 2).length; return [...all.slice(0, n), ...mine.courses.filter(c => freshTitles.has(c.title)), ...all.slice(n)] })(),
    partner: PARTNER_SERVICES,
    blog,
    pageCourse: await Promise.all(ordered.filter(f => f.status === 'available').map(f => subject(f, 'we'))),
    pageLab,
    // The page announces a course that just appeared or is on the way.
    pageNew: [...await Promise.all(ordered.filter(f => isNew(f, today) || f.status === 'upcoming').map(async f => ({ ...(await subject(f, 'we')), key: `new-${f.key}` }))), ...mine.pageNew.filter(c => freshTitles.has(c.title))],
    missing: missingRecord(udemy, mine.trainings.length),
    // The owner's side of a post's angle: what is new in their work right now.
    recentWork: [
      ...found.filter(f => isNew(f, today)).map(f => f.source === 'academy' ? `New: the course "${f.title}" is now out${where(f)}.` : `New: my course "${f.title}" is now out${where(f)}.`),
      ...found.filter(f => f.status === 'upcoming' && f.source !== 'academy').map(f => `Coming: I am building a new course, "${f.title}" (no date set).`),
      ...mine.recentWork.filter(w => !w.startsWith('Coming:') || [...freshTitles].some(t => w.includes(`"${t}"`))),
      ...credentials.filter(c => Date.parse(`${today}T12:00:00Z`) - Date.parse(`${c.earned}T12:00:00Z`) <= 90 * 86_400_000).map(c => `Recent: I passed ${c.code} (${c.name}) on ${c.earned}.`),
      ...newExams(learn).filter(e => Date.parse(`${today}T12:00:00Z`) - Date.parse(`${e.date}T12:00:00Z`) <= 90 * 86_400_000).map(e => `Recent: I passed ${e.code} (${e.title}) on ${e.date}.`),
    ],
  }
  if (o.more === undefined) cache = { at: Date.now(), cat }
  return cat
}
