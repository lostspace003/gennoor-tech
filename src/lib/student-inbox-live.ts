/**
 * Where the student inbox lives (store `inbox/students.json`) and what reads, drafts and posts for it. The rules are in
 * lib/student-inbox.ts. Reading and drafting run once an hour from the heartbeat; posting only when a person approves.
 */
import { createHash } from 'crypto'
import { readBlob, writeBlob, foundry, TEXT_MODEL, recordSpend, textUsd, tokensOf } from '@/lib/social/studio'
import { addPost, heartAsTeam, listAllPostsForAdmin, listAllReviewsForAdmin } from '@/lib/lms-community'
import { listAllLmsCourses } from '@/lib/lms'
import { groundingBlock, searchAllCourses, searchCourse } from '@/lib/course-index'
import {
  UDEMY_ALL_QUESTIONS, UDEMY_QUESTIONS, UDEMY_REVIEWS, cleanReply, draftInstructions, mergeInbox, parseUdemyQuestions, parseUdemyReviews,
  postUdemyReply, readUdemyPages, studioItems, teamHeartFits, type FoundItem, type InboxItem, type InboxStore,
} from '@/lib/student-inbox'
import { inboxEmail, replyHash } from '@/lib/student-inbox-email'
import { sendEmail } from '@/lib/email-service'

const FILE = 'inbox/students.json'
const HOUR = 3_600_000
const DRAFTS_PER_RUN = 8
/** At most this many emails a run, so a backlog of old questions does not flood the inbox on the first check. */
const EMAILS_PER_RUN = 8
/** Only questions and reviews of the last two weeks are emailed; older ones wait in the Student inbox. */
const EMAIL_RECENT_MS = 14 * 86_400_000
/** The team's hearts on learners' posts: only recent ones, a few a run. */
const HEART_RECENT_MS = 30 * 86_400_000
const HEARTS_PER_RUN = 20

/** How many reviews Udemy itself counts on the courses (kept once a day by lib/autopilot/reach-live.ts), or undefined. */
async function reviewsOnUdemy(): Promise<number | undefined> {
  try {
    const b = await readBlob('autopilot/reach.json')
    const courses = b ? JSON.parse(b.toString('utf-8')).udemy : null
    return Array.isArray(courses) && courses.length ? courses.reduce((n: number, c: any) => n + (Number(c?.reviews) || 0), 0) : undefined
  } catch { return undefined }
}

/** Emails the owner one drafted item: what the student wrote, the reply, and Approve (questions) or Copy (reviews). */
async function emailOwner(it: InboxItem, now: Date): Promise<boolean> {
  const { subject, html } = inboxEmail(it, now.getTime())
  try {
    await sendEmail({ from: process.env.EMAIL_FROM_INFO || 'info@gennoor.com', to: process.env.EMAIL_ADMIN || 'admin@gennoor.com', subject, html })
    return true
  } catch (e) { console.error('[inbox] email to the owner failed', e); return false }
}

export async function loadInbox(): Promise<InboxStore> {
  try { const b = await readBlob(FILE); return b ? JSON.parse(b.toString('utf-8')) as InboxStore : { items: [] } } catch { return { items: [] } }
}
const saveInbox = (s: InboxStore) => writeBlob(FILE, JSON.stringify(s), 'application/json')
const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

/** A reply drafted from the course itself. Returns the draft, or an error. */
export async function draftReply(it: InboxItem): Promise<{ text?: string; error?: string }> {
  try {
    const q = `${it.title}\n${it.body}`.slice(0, 1500)
    const hits = it.source.startsWith('studio') && it.courseRef !== 'community' ? await searchCourse(q, { courseSlug: it.courseRef, limit: 5 }) : await searchAllCourses(q, 5)
    const j = await foundry('/openai/v1/responses', {
      model: TEXT_MODEL,
      instructions: draftInstructions(it.source) + groundingBlock(hits),
      input: `Course: ${it.course}\n${it.source.endsWith('review') ? `Review (${it.title})` : 'Question'} from ${it.who}:\n${it.title && !it.source.endsWith('review') ? `${it.title}\n` : ''}${it.body}`,
    })
    await recordSpend('student-inbox', 'Student reply drafted', textUsd(j), tokensOf(j))
    const c = cleanReply(textOf(j))
    // A draft with a link we do not allow is kept without it; the person approving sees what is left.
    const text = c.problems.length ? c.text.replace(/\b(?:https?:\/\/|www\.)\S+/gi, '').trim() : c.text
    return text ? { text } : { error: 'The draft came back empty.' }
  } catch (e: any) { return { error: String(e?.message || e).slice(0, 200) } }
}

/** Once an hour: read Udemy and the Studio, add what is new, and draft replies for a few of them. Never posts. */
export async function inboxTick(now = new Date(), force = false): Promise<string[]> {
  let store = await loadInbox()
  if (!force && store.checkedAt && now.getTime() - Date.parse(store.checkedAt) < HOUR - 5 * 60_000) return ['checked within the hour']
  const out: string[] = []
  const found: FoundItem[] = []
  const token = process.env.UDEMY_INSTRUCTOR_TOKEN
  if (token) {
    try {
      const open = await readUdemyPages(UDEMY_QUESTIONS, token, j => parseUdemyQuestions(j))
      // The answered ones too, so the list is whole. Udemy not giving them does not stop the rest.
      const all = await readUdemyPages(UDEMY_ALL_QUESTIONS, token, j => parseUdemyQuestions(j, { all: true })).catch(() => ({ items: [] as FoundItem[], rows: 0, unread: [] as string[] }))
      const waiting = new Set(open.items.map(i => i.key))
      const reviews = await readUdemyPages(UDEMY_REVIEWS, token, j => parseUdemyReviews(j, { all: true }))
      found.push(...open.items, ...all.items.filter(i => !waiting.has(i.key)).map(i => ({ ...i, settled: i.settled || 'Already answered on Udemy.' })), ...reviews.items)
      const unread = [...new Set([...open.unread, ...all.unread, ...reviews.unread])]
      const onUdemy = await reviewsOnUdemy()
      const notes = [
        ...(unread.length ? ['Some of what Udemy sent could not be read.'] : []),
        ...(onUdemy !== undefined && reviews.items.length < onUdemy ? [`Udemy counts ${onUdemy} reviews on your courses and sent us ${reviews.items.length}.`] : []),
      ]
      store.udemy = { ok: true, at: now.toISOString(), questions: Math.max(all.rows, open.rows), reviews: reviews.rows, unread: unread.length, unreadShapes: unread.slice(0, 5), ...(onUdemy !== undefined ? { reviewsOnUdemy: onUdemy } : {}), ...(notes.length ? { note: notes.join(' ') } : {}) }
      out.push(`udemy: ${store.udemy.questions} questions, ${reviews.rows} reviews, ${unread.length} unread`)
    } catch (e: any) {
      store.udemy = { ok: false, note: String(e?.message || e).slice(0, 160), at: now.toISOString() }
      out.push(`udemy: ${store.udemy.note}`)
    }
  } else store.udemy = { ok: false, note: 'No Udemy instructor token is set (UDEMY_INSTRUCTOR_TOKEN).', at: now.toISOString() }
  try {
    const [posts, reviews, courses] = await Promise.all([listAllPostsForAdmin(), listAllReviewsForAdmin(), listAllLmsCourses().catch(() => [])])
    const titles = Object.fromEntries(courses.map(c => [c.slug, c.title || c.code]))
    found.push(...studioItems(posts, reviews, titles, sha))
    let hearts = 0
    for (const p of posts) {
      if (hearts >= HEARTS_PER_RUN) break
      if (p.teamLiked || !(now.getTime() - Date.parse(p.createdAt) < HEART_RECENT_MS) || !teamHeartFits(p)) continue
      if (await heartAsTeam(p.scope, p.id).catch(() => false)) hearts++
    }
    if (hearts) out.push(`${hearts} hearts from the team`)
  } catch (e: any) { out.push(`studio: ${String(e?.message || e).slice(0, 160)}`) }
  const m = mergeInbox(store, found)
  store = { ...m.store, checkedAt: now.toISOString() }
  out.push(`${m.added.filter(i => i.status === 'new').length} new to answer, ${m.added.filter(i => i.status === 'noted').length} noted`)
  for (const it of store.items.filter(i => i.status === 'new').slice(0, DRAFTS_PER_RUN)) {
    const d = await draftReply(it)
    if (d.text) { it.draft = d.text; it.draftedAt = now.toISOString(); it.status = 'drafted' } else it.error = d.error
  }
  // Each newly drafted item is emailed once, so it can be approved from the inbox (a question) or pasted (a review).
  let sent = 0
  for (const it of store.items.filter(i => i.status === 'drafted' && !i.emailedAt && i.draft)) {
    if (sent >= EMAILS_PER_RUN) break
    const at = Date.parse(it.at)
    if (Number.isFinite(at) && now.getTime() - at > EMAIL_RECENT_MS) { it.emailedAt = 'not emailed: older than two weeks'; continue }
    if (await emailOwner(it, now)) { it.emailedAt = now.toISOString(); sent++ }
  }
  if (sent) out.push(`${sent} emailed for approval`)
  await saveInbox(store)
  return out
}

/**
 * The "Approve and post" button of the email. Posts the reply only if it still has the words that were emailed
 * (`hash`) and has not been posted yet. A review is never posted from here.
 */
export async function approveFromEmail(key: string, hash: string): Promise<{ item?: InboxItem; error?: string }> {
  const it = (await loadInbox()).items.find(i => i.key === key)
  if (!it) return { error: 'That question is no longer in the Student inbox.' }
  if (it.source.endsWith('review')) return { error: 'A review is answered by pasting the reply, not from here.' }
  if (it.status === 'posted') return { error: 'This reply was already posted.' }
  if (it.status === 'dismissed') return { error: 'This question was set aside in the Student inbox. Open it there to answer.' }
  if (!it.draft || replyHash(it.draft) !== hash) return { error: 'The reply was changed after this email was sent. Open the Student inbox to post the new words.' }
  const r = await actOnItem(key, 'post', it.draft)
  if (r.problems?.length) return { error: r.problems.join(' ') }
  if (r.error) return { error: r.error }
  if (r.item?.status !== 'posted') return { error: r.item?.error ? `It could not be posted: ${r.item.error}` : 'It could not be posted.' }
  return { item: r.item }
}

export type InboxAction = 'save' | 'post' | 'copied' | 'dismiss' | 'reopen' | 'redraft'

/** What a person does with one item. 'post' is the only thing that writes to Udemy or the Studio. */
export async function actOnItem(key: string, action: InboxAction, text?: string): Promise<{ item?: InboxItem; error?: string; problems?: string[] }> {
  const store = await loadInbox()
  const it = store.items.find(i => i.key === key)
  if (!it) return { error: 'Not found.' }
  if (action === 'dismiss') it.status = 'dismissed'
  else if (action === 'reopen') { it.status = it.draft ? 'drafted' : 'new'; it.kept = true; it.emailedAt ||= 'not emailed: opened by a person' }
  else if (action === 'redraft') {
    const d = await draftReply(it)
    if (!d.text) return { error: d.error || 'Could not draft a reply.' }
    it.draft = d.text; it.draftedAt = new Date().toISOString(); if (it.status === 'new' || it.status === 'failed') it.status = 'drafted'
  } else {
    const c = cleanReply(text ?? it.draft)
    if (c.problems.length) return { problems: c.problems }
    it.draft = c.text
    if (action === 'copied') { if (!it.source.endsWith('review')) return { error: 'Only a review is answered by copying.' }; it.status = 'copied'; it.postedAt = new Date().toISOString() }
    if (action === 'post') {
      if (it.status === 'posted') return { error: 'This reply was already posted.' }
      try {
        if (it.source === 'udemy-question') {
          const token = process.env.UDEMY_INSTRUCTOR_TOKEN
          if (!token) return { error: 'No Udemy instructor token is set.' }
          await postUdemyReply(token, it.courseRef, it.ref, c.text)
        } else if (it.source === 'studio-thread') {
          await addPost({ scope: it.courseRef, parentId: it.ref, body: c.text, email: 'team', name: 'Gennoor team', isTeam: true })
          // This answers one learner: what others asked in the same thread still waits.
          for (const o of store.items) if (o !== it && o.source === it.source && o.courseRef === it.courseRef && o.ref === it.ref && ['new', 'drafted', 'failed'].includes(o.status)) o.kept = true
        } else return { error: 'A review cannot be answered from here: copy the reply and paste it on the review.' }
        it.status = 'posted'; it.postedAt = new Date().toISOString(); it.error = undefined
      } catch (e: any) { it.status = 'failed'; it.error = String(e?.message || e).slice(0, 200) }
    }
  }
  await saveInbox(store)
  return { item: it }
}
