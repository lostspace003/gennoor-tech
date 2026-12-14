/**
 * Where the bank of real moments lives (`autopilot/moments.json`) and the daily search for new ones (owner, 14 December
 * 2026: "It can search for the moment also"). The rules are in ./moments.ts.
 *
 * The search looks only in sources the site already reads and that are the owner's own; it never reads LinkedIn's or
 * anyone else's pages (LinkedIn does not allow automated reading):
 *  - Udemy reviews of the owner's courses (Udemy Instructor API, `UDEMY_INSTRUCTOR_TOKEN`), answered or not;
 *  - Learning Studio reviews, and the feedback a learner leaves on finishing a course (staff and test accounts left out);
 *  - comments on the owner's LinkedIn posts, as read from LinkedIn's own emails in the Gennoor mailbox
 *    (lib/linkedin-comments.ts), whole and passing LinkedIn's sender check only;
 *  - counts from the owner's own data: learners who finished each Studio course, certificates earned, people given
 *    complimentary access. No names.
 * Everything found is kept as a suggestion, without the person's name, and is used in a post only after the owner
 * approves it on the Autopilot page.
 */
import { createHash } from 'crypto'
import { TableClient } from '@azure/data-tables'
import { readBlob, writeBlob } from '@/lib/social/studio'
import { listAllReviewsForAdmin } from '@/lib/lms-community'
import { listAllLmsCourses } from '@/lib/lms'
import { isStaffOrTest } from '@/lib/audience'
import { UDEMY_REVIEWS, parseUdemyReviews, readUdemyList } from '@/lib/student-inbox'
import { loadComments } from '@/lib/linkedin-comments'
import { buildLearnerAnalytics } from '@/lib/learner-analytics'
import { listRequests } from '@/lib/complimentary'
import { cleanBank, commentMoment, countMoments, dropStaleCounts, mergeFound, reviewMoment, seedBank, type Moment, type MomentBank } from './moments'

const FILE = 'autopilot/moments.json'
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** The owner's own names: a comment of his own is not a moment. */
const OWN = /\b(jalal|gennoor)\b/i

/** The bank as last saved, cleaned again on reading (the stored file is not trusted either). The first moments until then. */
export async function loadMoments(): Promise<MomentBank> {
  try {
    const b = await readBlob(FILE)
    return b ? cleanBank(JSON.parse(b.toString('utf-8'))) : seedBank()
  } catch { return seedBank() }
}

/** Saves a bank that has already been cleaned and checked. */
export async function saveMoments(b: MomentBank): Promise<void> {
  await writeBlob(FILE, JSON.stringify(b), 'application/json')
}

/** The feedback learners leave on finishing a Studio course (lib/course-feedback.ts), read as untrusted data. */
async function completionFeedback(): Promise<{ courseId: string; certId: string; email: string; rating: number; comments: string; at: string }[]> {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) return []
  const out: { courseId: string; certId: string; email: string; rating: number; comments: string; at: string }[] = []
  try {
    for await (const e of TableClient.fromConnectionString(conn, 'CourseFeedback').listEntities<Record<string, unknown>>()) {
      out.push({ courseId: String(e.partitionKey || ''), certId: String(e.rowKey || ''), email: String(e.learnerEmail || ''), rating: Number(e.rating) || 0, comments: String(e.comments || ''), at: String(e.createdAt || '') })
      if (out.length >= 2000) break
    }
  } catch (e) { if ((e as { statusCode?: number })?.statusCode !== 404) throw e }
  return out
}

/** Searches every source; returns one note per source. */
export async function findMoments(now = new Date()): Promise<string[]> {
  return (await searchMoments(now)).notes
}

/** The search itself: the notes, and the suggestions that are new this time (for the email with buttons). */
export async function searchMoments(now = new Date()): Promise<{ notes: string[]; added: Moment[] }> {
  const today = now.toISOString().slice(0, 10)
  const found: Moment[] = []
  const notes: string[] = []
  const add = (label: string, list: (Moment | null)[]) => { const ok = list.filter((x): x is Moment => !!x); found.push(...ok); notes.push(`${label}: ${ok.length} usable`) }
  const courses = await listAllLmsCourses().catch(() => [])
  const titles: Record<string, string> = Object.fromEntries(courses.map(c => [c.slug, c.title || c.code]))

  const token = process.env.UDEMY_INSTRUCTOR_TOKEN
  if (token) {
    await readUdemyList(UDEMY_REVIEWS, token, j => parseUdemyReviews(j, { answered: true }))
      .then(list => add('Udemy reviews', list.map(r => reviewMoment({ key: r.key, source: 'udemy-review', course: r.course === 'A Udemy course' ? '' : r.course, body: r.body, rating: r.rating, at: r.at }, today))))
      .catch(e => notes.push(`Udemy reviews: not read (${String(e?.message || e).slice(0, 80)})`))
  } else notes.push('Udemy reviews: no Udemy instructor token is set')

  await listAllReviewsForAdmin()
    .then(list => add('Learning Studio reviews', list.filter(r => !r.hidden && !isStaffOrTest(r.email) && /^[\w-]{1,80}$/.test(r.slug))
      .map(r => reviewMoment({ key: `studio-review:${r.slug}:${sha(`${r.slug}|${r.id}`).slice(0, 16)}`, source: 'studio-review', course: titles[r.slug] || '', body: r.text, rating: r.rating, at: r.updatedAt || r.createdAt }, today))))
    .catch(e => notes.push(`Learning Studio reviews: not read (${String(e?.message || e).slice(0, 80)})`))

  await completionFeedback()
    .then(list => add('Feedback on finishing a course', list.filter(f => !isStaffOrTest(f.email) && /^[\w-]{1,80}$/.test(f.courseId))
      .map(f => reviewMoment({ key: `studio-feedback:${f.courseId}:${sha(`${f.courseId}|${f.certId}`).slice(0, 16)}`, source: 'studio-feedback', course: titles[f.courseId] || '', body: f.comments, rating: f.rating, at: f.at }, today))))
    .catch(e => notes.push(`Feedback on finishing a course: not read (${String(e?.message || e).slice(0, 80)})`))

  await loadComments()
    .then(s => add('Comments on your LinkedIn posts', (s.items || []).map(c => commentMoment(c, today, OWN))))
    .catch(e => notes.push(`LinkedIn comments: not read (${String(e?.message || e).slice(0, 80)})`))

  const [analytics, requests] = await Promise.all([
    buildLearnerAnalytics({ from: '2020-01-01', to: today }).catch(() => null),
    listRequests().catch(() => null),
  ])
  if (!analytics) notes.push('Learning Studio figures: not read')
  if (!requests) notes.push('Complimentary access: not read')
  add('Your numbers', countMoments({
    today,
    finished: (analytics?.courses || []).filter(c => c.kind === 'studio' && c.published).map(c => ({ key: c.key, title: c.title, n: c.finished })),
    certificates: analytics && !analytics.errors.length ? analytics.courses.reduce((n, c) => n + c.certificatesInRange, 0) : 0,
    complimentary: (requests || []).filter(r => r.status === 'approved').length,
  }))

  // Read again just before saving, so an approval made on the page meanwhile is kept.
  const bank = dropStaleCounts(await loadMoments(), found)
  const m = mergeFound(bank, found)
  await saveMoments({ ...m.bank, foundAt: now.toISOString(), findNotes: notes })
  return { notes: [`${m.added.length} new suggestion${m.added.length === 1 ? '' : 's'}`, ...notes], added: m.added }
}
