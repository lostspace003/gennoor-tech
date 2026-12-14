/**
 * The student inbox (admin centre, Learning, Student inbox). Owner, 13 December 2026: "there is any comment, something
 * required from the student, can we have it commented from here with the help of an agent directly on Udemy?" and
 * "Same thing on the Genoa Studio also."
 *
 * Every hour (from the heartbeat) it reads what students wrote:
 * - Udemy: questions in the Q&A of the owner's courses, and reviews (Udemy Instructor API, `UDEMY_INSTRUCTOR_TOKEN`);
 * - Learning Studio: discussion threads no one from the team has answered yet, and reviews with words.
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

export type InboxSource = 'udemy-question' | 'udemy-review' | 'studio-thread' | 'studio-review'
export type InboxStatus = 'new' | 'drafted' | 'posted' | 'copied' | 'dismissed' | 'failed'

export interface InboxItem {
  /** source and its own id, e.g. udemy-question:123456 */
  key: string
  source: InboxSource
  course: string
  /** Udemy course id (digits) or the Studio course slug, or 'community' */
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
}

export interface InboxStore { items: InboxItem[]; checkedAt?: string; udemy?: { ok: boolean; note?: string; at: string } }

export const INBOX_LIMITS = { items: 600, body: 3000, title: 200, reply: 2500 }
const UDEMY = 'https://www.udemy.com/instructor-api/v1'

const line = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, max)
const digits = (v: unknown) => (/^\d{1,20}$/.test(String(v ?? '')) ? String(v) : '')
const htmlToPlain = (v: unknown) => String(v ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
/** A student's display name: first name and last initial at most. */
export const shortName = (v: unknown) => { const p = line(v, 80).split(/\s+/).filter(Boolean); return p.length ? (p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0]) : 'A student' }

/** Pure: one page of Udemy's taught-courses/questions answer. */
export function parseUdemyQuestions(json: unknown): { items: Omit<InboxItem, 'status'>[]; next: string | null } {
  const j = json as { results?: unknown[]; next?: unknown } | null
  const items: Omit<InboxItem, 'status'>[] = []
  for (const x of Array.isArray(j?.results) ? j!.results!.slice(0, 200) : []) {
    const r = x as Record<string, any>
    const id = digits(r?.id), courseId = digits(r?.course?.id)
    if (!id || !courseId) continue
    // A question the owner has already answered is left out.
    if (r.is_instructor_replied === true) continue
    items.push({ key: `udemy-question:${id}`, source: 'udemy-question', course: line(r.course?.title, 160) || 'A Udemy course', courseRef: courseId, ref: id,
      who: shortName(r.user?.display_name || r.user?.title), title: line(htmlToPlain(r.title), INBOX_LIMITS.title), body: line(htmlToPlain(r.body), INBOX_LIMITS.body), at: line(r.created, 40) })
  }
  return { items, next: nextUdemy(j?.next) }
}

/**
 * Pure: one page of Udemy's taught-courses/reviews answer. Only reviews with words, and none already answered, unless
 * `answered` is set (the autopilot's real moments read every review with words: lib/autopilot/moments-live.ts).
 */
export function parseUdemyReviews(json: unknown, o: { answered?: boolean } = {}): { items: Omit<InboxItem, 'status'>[]; next: string | null } {
  const j = json as { results?: unknown[]; next?: unknown } | null
  const items: Omit<InboxItem, 'status'>[] = []
  for (const x of Array.isArray(j?.results) ? j!.results!.slice(0, 200) : []) {
    const r = x as Record<string, any>
    const id = digits(r?.id), courseId = digits(r?.course?.id)
    const body = line(htmlToPlain(r?.content), INBOX_LIMITS.body)
    if (!id || !courseId || !body || (r.response && !o.answered)) continue
    const rating = typeof r.rating === 'number' && r.rating >= 0 && r.rating <= 5 ? r.rating : undefined
    items.push({ key: `udemy-review:${id}`, source: 'udemy-review', course: line(r.course?.title, 160) || 'A Udemy course', courseRef: courseId, ref: id,
      who: shortName(r.user?.display_name || r.user?.title), title: rating !== undefined ? `${rating} stars` : 'Review', body, ...(rating !== undefined ? { rating } : {}), at: line(r.created, 40) })
  }
  return { items, next: nextUdemy(j?.next) }
}

function nextUdemy(v: unknown): string | null {
  try { const n = new URL(String(v || '')); return n.protocol === 'https:' && n.hostname === 'www.udemy.com' && n.pathname.startsWith('/instructor-api/v1/taught-courses/') ? n.toString() : null } catch { return null }
}

export const UDEMY_QUESTIONS = `${UDEMY}/taught-courses/questions/?page_size=100&status=unresponded&fields[question]=@default,course,num_replies,is_instructor_replied&fields[course]=id,title&fields[user]=display_name,title`
export const UDEMY_REVIEWS = `${UDEMY}/taught-courses/reviews/?page_size=100&fields[course_review]=@default,course,response,user&fields[course]=id,title&fields[user]=display_name,title`

/** Reads one Udemy list, at most 5 pages. Throws when Udemy refuses. */
export async function readUdemyList(url: string, token: string, parse: typeof parseUdemyQuestions, get: typeof fetch = fetch) {
  const out: Omit<InboxItem, 'status'>[] = []
  let next: string | null = url
  for (let i = 0; next && i < 5; i++) {
    const r: Response = await get(next, { headers: { Authorization: `bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) throw new Error(`Udemy answered ${r.status}`)
    const p = parse(await r.json())
    out.push(...p.items)
    next = p.next
  }
  return out
}

/** Posts an approved reply to a Udemy question. The ids are checked as digits; the body is plain text in a paragraph. */
export async function postUdemyReply(token: string, courseId: string, questionId: string, text: string, get: typeof fetch = fetch): Promise<void> {
  if (!digits(courseId) || !digits(questionId)) throw new Error('Not a Udemy question.')
  const body = `<p>${text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>')}</p>`
  const r = await get(`${UDEMY}/courses/${courseId}/questions/${questionId}/replies/`, {
    method: 'POST', headers: { Authorization: `bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ body }), signal: AbortSignal.timeout(20_000),
  })
  if (!r.ok) throw new Error(`Udemy refused the reply (${r.status})`)
}

/** Pure: new items join the store, known ones keep their status and draft; the newest are kept. */
export function mergeInbox(store: InboxStore, found: Omit<InboxItem, 'status'>[]): { store: InboxStore; added: InboxItem[] } {
  const have = new Map(store.items.map(i => [i.key, i]))
  const added: InboxItem[] = []
  for (const f of found) if (!have.has(f.key)) { const it: InboxItem = { ...f, status: 'new' }; have.set(f.key, it); added.push(it) }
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
 * Pure: the Studio threads that wait for the team (a learner's question with no reply from the team yet), and the
 * reviews with words. A review's key is a hash, so a learner's address is never part of it. `hash` is given so this
 * stays free of Node.
 */
export function studioItems(posts: StudioPostLike[], reviews: StudioReviewLike[], titles: Record<string, string>, hash: (s: string) => string): Omit<InboxItem, 'status'>[] {
  const answered = new Set(posts.filter(p => p.parentId && p.isTeam).map(p => `${p.scope}|${p.parentId}`))
  const out: Omit<InboxItem, 'status'>[] = []
  for (const p of posts) {
    if (p.parentId || p.isTeam || p.hidden || p.kind !== 'topic' || answered.has(`${p.scope}|${p.id}`)) continue
    if (!/^[\w-]{1,40}$/.test(p.id) || !/^[\w-]{1,80}$/.test(p.scope)) continue
    out.push({ key: `studio-thread:${p.scope}:${p.id}`, source: 'studio-thread', course: titles[p.scope] || (p.scope === 'community' ? 'Community' : p.scope), courseRef: p.scope, ref: p.id,
      who: shortName(p.author), title: line(p.title, INBOX_LIMITS.title), body: line(p.body, INBOX_LIMITS.body), at: line(p.createdAt, 40) })
  }
  for (const r of reviews) {
    const body = line(r.text, INBOX_LIMITS.body)
    if (!body || r.hidden || !/^[\w-]{1,80}$/.test(r.slug)) continue
    const id = hash(`${r.slug}|${r.id}`).slice(0, 16)
    out.push({ key: `studio-review:${r.slug}:${id}`, source: 'studio-review', course: titles[r.slug] || r.slug, courseRef: r.slug, ref: id,
      who: shortName(r.name), title: `${r.rating} stars`, body, rating: r.rating, at: line(r.updatedAt, 40) })
  }
  return out
}
