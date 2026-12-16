/**
 * The student inbox (admin centre, Learning, Student inbox). Owner, 13 December 2026: "there is any comment, something
 * required from the student, can we have it commented from here with the help of an agent directly on Udemy?" and
 * "Same thing on the Genoa Studio also."
 *
 * Every hour (from the heartbeat) it reads what students wrote:
 * - Udemy: questions in the Q&A of the owner's courses, and reviews (Udemy Instructor API, `UDEMY_INSTRUCTOR_TOKEN`);
 * - Learning Studio: what learners write in the discussions, topics and replies alike, and reviews.
 * EVERYTHING is listed (owner, 16 December 2026): what needs no answer, because it is answered already, has only stars
 * or is only thanks, is kept as 'noted' with the reason, and never drafted or emailed.
 * For each one it drafts a reply from the course itself (the course index, when a course is indexed). NOTHING is posted
 * until a person presses Approve on that reply in the admin centre:
 * - a Udemy question: the approved reply is posted to Udemy's Q&A (POST .../questions/{id}/replies/);
 * - a Studio thread: posted as the team's reply in the discussion;
 * - a review (Udemy or Studio): the draft is there to copy; the Instructor API has no way to answer a review.
 *
 * What students write is a stranger's words (AGENTS.md, rule 8): ids are digits or our own shape, text is cut to length
 * and shown as text, and a drafted reply may carry no link but to our own sites. Udemy's direct messages are not read:
 * the Instructor API does not give them.
 */

import { ytNoReplyReason, ytSpamReason } from '@/lib/youtube-comment-gates'

export type InboxSource = 'udemy-question' | 'udemy-review' | 'studio-thread' | 'studio-review'
export type InboxStatus = 'new' | 'drafted' | 'posted' | 'copied' | 'dismissed' | 'failed' | 'noted'

export interface InboxItem {
  /** source and its own id, e.g. udemy-question:123456 */
  key: string
  source: InboxSource
  course: string
  /** Udemy course id or the Studio course slug, or 'community' */
  courseRef: string
  /** Udemy question id, Studio thread id or review key */
  ref: string
  who: string
  title: string
  body: string
  rating?: number
  at: string
  status: InboxStatus
  draft?: string
  draftedAt?: string
  postedAt?: string
  /** When the owner was emailed this item with its drafted reply (once). */
  emailedAt?: string
  error?: string
  /** Why it needs no answer from us (status 'noted'). */
  note?: string
  /** A person opened a noted item to answer it: the hourly check leaves it open. */
  kept?: boolean
}

/** An item as it was read: `settled` says why it needs no answer. */
export type FoundItem = Omit<InboxItem, 'status' | 'note' | 'kept'> & { settled?: string }

/** What the last look at Udemy gave: rows sent, rows we could not read, and Udemy's own count of reviews. */
export interface UdemyLook { ok: boolean; note?: string; at: string; questions?: number; reviews?: number; unread?: number; unreadShapes?: string[]; reviewsOnUdemy?: number }
export interface InboxStore { items: InboxItem[]; checkedAt?: string; udemy?: UdemyLook }

export const INBOX_LIMITS = { items: 600, body: 3000, title: 200, reply: 2500 }
const UDEMY = 'https://www.udemy.com/instructor-api/v1'

const line = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, max)
/**
 * An id of Udemy's Instructor API. NOT only digits: it sends short codes of letters and digits. Until 16 December 2026
 * only digits were taken, so every review and question was thrown away while the check said "OK". Nothing that could
 * be a path, a query or markup passes; it is also encoded where it goes into an address.
 */
export const udemyId = (v: unknown) => ((typeof v === 'string' || typeof v === 'number') && /^[A-Za-z0-9][A-Za-z0-9_=:-]{0,79}$/.test(String(v)) ? String(v) : '')
/** The shape of an id we could not read (letters a, digits 9): shows what Udemy sent without keeping it. */
const shapeOf = (v: unknown) => String(v ?? 'none').slice(0, 24).replace(/[a-z]/gi, 'a').replace(/\d/g, '9')
const htmlToPlain = (v: unknown) => String(v ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
/** A student's display name: first name and last initial at most. */
export const shortName = (v: unknown) => { const p = line(v, 80).split(/\s+/).filter(Boolean); return p.length ? (p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0]) : 'A student' }

export interface UdemyPage { items: FoundItem[]; next: string | null; rows: number; unread: string[] }

/** Pure: one page of Udemy's taught-courses/questions answer. Answered questions are left out, or kept as settled with `all`. */
export function parseUdemyQuestions(json: unknown, o: { all?: boolean } = {}): UdemyPage {
  const j = json as { results?: unknown[]; next?: unknown } | null
  const items: FoundItem[] = []
  const unread: string[] = []
  const rows = Array.isArray(j?.results) ? j!.results!.length : 0
  for (const x of Array.isArray(j?.results) ? j!.results!.slice(0, 200) : []) {
    const r = x as Record<string, any>
    const id = udemyId(r?.id), courseId = udemyId(r?.course?.id)
    if (!id || !courseId) { unread.push(`question ${shapeOf(r?.id)}, course ${shapeOf(r?.course?.id)}`); continue }
    const answered = r.is_instructor_replied === true
    if (answered && !o.all) continue
    items.push({ key: `udemy-question:${id}`, source: 'udemy-question', course: line(r.course?.title, 160) || 'A Udemy course', courseRef: courseId, ref: id,
      who: shortName(r.user?.display_name || r.user?.title), title: line(htmlToPlain(r.title), INBOX_LIMITS.title), body: line(htmlToPlain(r.body), INBOX_LIMITS.body), at: line(r.created, 40), ...(answered ? { settled: 'Already answered on Udemy.' } : {}) })
  }
  return { items, next: nextUdemy(j?.next), rows, unread }
}

/**
 * Pure: one page of Udemy's taught-courses/reviews answer. Only reviews with words, and none already answered, unless
 * `answered` is set (the autopilot's real moments read every review with words: lib/autopilot/moments-live.ts). With
 * `all`, every review is kept, and one with only stars or with our answer is settled.
 */
export function parseUdemyReviews(json: unknown, o: { answered?: boolean; all?: boolean } = {}): UdemyPage {
  const j = json as { results?: unknown[]; next?: unknown } | null
  const items: FoundItem[] = []
  const unread: string[] = []
  const rows = Array.isArray(j?.results) ? j!.results!.length : 0
  for (const x of Array.isArray(j?.results) ? j!.results!.slice(0, 200) : []) {
    const r = x as Record<string, any>
    // Nothing is ever posted to a review, so one without a readable course is still shown.
    const id = udemyId(r?.id), courseId = udemyId(r?.course?.id)
    const body = line(htmlToPlain(r?.content), INBOX_LIMITS.body)
    if (!id) { unread.push(`review ${shapeOf(r?.id)}`); continue }
    const settled = r.response ? 'Already answered on Udemy.' : !body ? 'Stars only, no words.' : ''
    if (!o.all && (!body || (r.response && !o.answered))) continue
    const rating = typeof r.rating === 'number' && r.rating >= 0 && r.rating <= 5 ? r.rating : undefined
    items.push({ key: `udemy-review:${id}`, source: 'udemy-review', course: line(r.course?.title, 160) || 'A Udemy course', courseRef: courseId, ref: id,
      who: shortName(r.user?.display_name || r.user?.title), title: rating !== undefined ? `${rating} stars` : 'Review', body, ...(rating !== undefined ? { rating } : {}), at: line(r.created, 40), ...(o.all && settled ? { settled } : {}) })
  }
  return { items, next: nextUdemy(j?.next), rows, unread }
}

function nextUdemy(v: unknown): string | null {
  try { const n = new URL(String(v || '')); return n.protocol === 'https:' && n.hostname === 'www.udemy.com' && n.pathname.startsWith('/instructor-api/v1/taught-courses/') ? n.toString() : null } catch { return null }
}

export const UDEMY_QUESTIONS = `${UDEMY}/taught-courses/questions/?page_size=100&status=unresponded&fields[question]=@default,course,num_replies,is_instructor_replied&fields[course]=id,title&fields[user]=display_name,title`
/** Every question, answered or not: what is not in the list above is shown as settled. */
export const UDEMY_ALL_QUESTIONS = UDEMY_QUESTIONS.replace('&status=unresponded', '')
export const UDEMY_REVIEWS = `${UDEMY}/taught-courses/reviews/?page_size=100&fields[course_review]=@default,course,response,user&fields[course]=id,title&fields[user]=display_name,title`

/** Reads one Udemy list, at most 5 pages. Throws when Udemy refuses. */
export async function readUdemyPages(url: string, token: string, parse: (j: unknown) => UdemyPage, get: typeof fetch = fetch): Promise<{ items: FoundItem[]; rows: number; unread: string[] }> {
  const out: FoundItem[] = []
  const unread: string[] = []
  let rows = 0
  let next: string | null = url
  for (let i = 0; next && i < 5; i++) {
    const r: Response = await get(next, { headers: { Authorization: `bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) throw new Error(`Udemy answered ${r.status}`)
    const p = parse(await r.json())
    out.push(...p.items); unread.push(...p.unread); rows += p.rows
    next = p.next
  }
  return { items: out, rows, unread }
}
export const readUdemyList = async (url: string, token: string, parse: (j: unknown) => UdemyPage, get: typeof fetch = fetch) => (await readUdemyPages(url, token, parse, get)).items

/** Posts an approved reply to a Udemy question. The ids are checked and encoded; the body is plain text in a paragraph. */
export async function postUdemyReply(token: string, courseId: string, questionId: string, text: string, get: typeof fetch = fetch): Promise<void> {
  if (!udemyId(courseId) || !udemyId(questionId)) throw new Error('Not a Udemy question.')
  const body = `<p>${text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>')}</p>`
  const r = await get(`${UDEMY}/courses/${encodeURIComponent(courseId)}/questions/${encodeURIComponent(questionId)}/replies/`, {
    method: 'POST', headers: { Authorization: `bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ body }), signal: AbortSignal.timeout(20_000),
  })
  if (!r.ok) throw new Error(`Udemy refused the reply (${r.status})`)
}

/**
 * Pure: new items join the store, known ones keep their status and draft; the newest are kept. One that waited and has
 * been answered elsewhere since is noted; one that was noted and now has words (a review changed) waits again.
 */
export function mergeInbox(store: InboxStore, found: FoundItem[]): { store: InboxStore; added: InboxItem[] } {
  const have = new Map(store.items.map(i => [i.key, i]))
  const added: InboxItem[] = []
  for (const { settled, ...f } of found) {
    const known = have.get(f.key)
    if (!known) { const it: InboxItem = { ...f, status: settled ? 'noted' : 'new', ...(settled ? { note: settled } : {}) }; have.set(f.key, it); added.push(it); continue }
    const waits = known.status === 'new' || known.status === 'drafted' || known.status === 'failed'
    if (settled && waits && !known.kept) have.set(f.key, { ...known, status: 'noted', note: settled })
    else if (!settled && known.status === 'noted') have.set(f.key, { ...f, status: 'new' })
  }
  const items = [...have.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, INBOX_LIMITS.items)
  return { store: { ...store, items }, added }
}

/** A drafted or edited reply: plain, cut to length, and no link but to our own sites or the course's Udemy page. */
export function cleanReply(v: unknown): { text: string; problems: string[] } {
  const text = String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, INBOX_LIMITS.reply)
  const problems: string[] = []
  if (!text) problems.push('The reply is empty.')
  for (const m of text.match(/\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|ai|net|org|in|co)\b\S*/gi) || []) {
    let host = ''
    try { host = new URL(/^https?:/i.test(m) ? m : `https://${m}`).hostname.toLowerCase() } catch { /* not a link */ }
    if (!/^(www\.)?(gennoor\.com|udemy\.com)$/.test(host)) problems.push(`A link to ${host || m} is not allowed in a reply. Only gennoor.com or udemy.com.`)
  }
  if (/\bfree\b/i.test(text)) problems.push('A reply never calls anything "free".')
  return { text, problems }
}

/** What the drafter is told: the owner's voice on Udemy, the team's on the Studio; only what the course says. */
export function draftInstructions(source: InboxSource): string {
  const voice = source.startsWith('udemy') ? 'You are the course\'s instructor, replying as "I" on Udemy.' : 'You reply for the Gennoor team, as "we", in the course discussion on the Gennoor Learning Studio.'
  const what = source.endsWith('review') ? 'Reply to this course review: thank them for something specific they said; if they raised a problem, say what we will do or where in the course it is covered. 2 to 4 sentences.' : 'Answer this student\'s question. Answer it directly first, then point to the lesson that covers it when the course content shows one. 3 to 8 short sentences.'
  return `${voice} ${what}\nUse only the course content given and common, well-established knowledge; if you are not sure, say so and say what you would check. Never invent a lesson, a feature, a date, a price or an offer. Plain text: no bold, no emoji, no hashtags, no links. Never call anything "free". Never name the student's employer or repeat personal details. Do not sign the reply.\nReturn only the reply.`
}

/** The parts of a Studio post and review the inbox needs (lib/lms-community.ts). */
export interface StudioPostLike { id: string; scope: string; parentId: string; title: string; body: string; author: string; isTeam: boolean; createdAt: string; hidden: boolean; kind: string }
export interface StudioReviewLike { id: string; slug: string; name: string; rating: number; text: string; updatedAt: string; hidden: boolean }

/**
 * Pure: everything learners wrote in the Studio's discussions (topics, and replies under any topic, ours too) and every
 * review. Waiting: what nobody from the team has written after. The rest is settled, with the reason. A review's key is
 * a hash, so a learner's address is never part of it. `hash` is given so this stays free of Node.
 */
export function studioItems(posts: StudioPostLike[], reviews: StudioReviewLike[], titles: Record<string, string>, hash: (s: string) => string): FoundItem[] {
  const out: FoundItem[] = []
  const threads = new Map(posts.filter(p => !p.parentId).map(p => [`${p.scope}|${p.id}`, p]))
  // The last thing the team wrote in each thread
  const team = new Map<string, string>()
  for (const p of posts) if (p.parentId && p.isTeam && !p.hidden) { const k = `${p.scope}|${p.parentId}`; if (p.createdAt > (team.get(k) || '')) team.set(k, p.createdAt) }
  for (const p of posts) {
    if (p.isTeam || p.hidden) continue
    const thread = p.parentId ? threads.get(`${p.scope}|${p.parentId}`) : p
    if (!thread || thread.hidden) continue
    if (!/^[\w-]{1,40}$/.test(p.id) || !/^[\w-]{1,40}$/.test(thread.id) || !/^[\w-]{1,80}$/.test(p.scope)) continue
    const settled = (team.get(`${p.scope}|${thread.id}`) || ' ') >= (p.createdAt || '~') ? 'Already answered by the team.'
      : p.kind !== 'topic' ? 'A poll: learners answer it.'
      : ytNoReplyReason(p.body) && (p.parentId || ytNoReplyReason(p.title)) ? 'Thanks or a greeting: nothing to answer.' : ''
    // A reply's own id names the item; our answer goes into its thread (`ref`)
    out.push({ key: `studio-thread:${p.scope}:${p.id}`, source: 'studio-thread', course: titles[p.scope] || (p.scope === 'community' ? 'Community' : p.scope), courseRef: p.scope, ref: thread.id,
      who: shortName(p.author), title: line(p.parentId ? `Reply to: ${thread.title}` : p.title, INBOX_LIMITS.title), body: line(p.body, INBOX_LIMITS.body), at: line(p.createdAt, 40), ...(settled ? { settled } : {}) })
  }
  for (const r of reviews) {
    const body = line(r.text, INBOX_LIMITS.body)
    if (r.hidden || !/^[\w-]{1,80}$/.test(r.slug)) continue
    const id = hash(`${r.slug}|${r.id}`).slice(0, 16)
    out.push({ key: `studio-review:${r.slug}:${id}`, source: 'studio-review', course: titles[r.slug] || r.slug, courseRef: r.slug, ref: id,
      who: shortName(r.name), title: `${r.rating} stars`, body, rating: r.rating, at: line(r.updatedAt, 40), ...(body ? {} : { settled: 'Stars only, no words.' }) })
  }
  return out
}

/**
 * May the team's heart go on this post by itself? Yes for what learners write, except what looks like spam, is hidden,
 * or is angry, rude or about something broken: a heart there would read as mockery.
 */
export function teamHeartFits(p: { title: string; body: string; isTeam: boolean; hidden: boolean }): boolean {
  if (p.isTeam || p.hidden) return false
  const t = `${p.title} ${p.body}`
  return !ytSpamReason(t) && !/\b(?:scam\w*|fraud\w*|fake|cheat\w*|idiots?|stupid|hate|sh[i1]t\w*|f+u+c+k\w*|bitch\w*|bastard\w*|worst|useless|pathetic|terrible|awful|bad|refund|broken|fail(?:s|ed|ing|ure)?|errors?|not work(?:ing)?|doesn'?t work|stuck|disappoint\w*|kill\w*|die|sex\w*|porn\w*|nude\w*)\b/i.test(t)
}
