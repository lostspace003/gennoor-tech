/**
 * Where the "what's new" notes live (blob `course-updates/updates.json`), how one is drafted, and how an approved one
 * is sent: a few emails each heartbeat, within the site's hourly limit. The rules are in ./course-updates.ts.
 * Nothing is sent until a person approves the note in the admin centre.
 */
import { randomBytes } from 'crypto'
import { readBlob, writeBlob, foundry, TEXT_MODEL, recordSpend, textUsd, tokensOf } from '@/lib/social/studio'
import { enrolledIn, listAllLmsCourses } from '@/lib/lms'
import { realPeople } from '@/lib/audience'
import { getEnquiries } from '@/lib/azure-storage'
import { sendEmail } from '@/lib/email-service'
import { unsubscribeUrl } from '@/lib/unsubscribe'
import { siteRoom } from '@/lib/newsletter-live'
import { NOTE_RULES, UDEMY_RULES, UPDATE_LIMITS, clean, nextBatch, noteProblems, recipients, updateEmail, type CourseUpdate, type UpdatesStore } from '@/lib/course-updates'

const FILE = 'course-updates/updates.json'
const FROM = process.env.EMAIL_FROM_INFO || 'info@gennoor.com'
/** Emails a heartbeat (every 15 minutes) at most; the site's hourly limit is shared with sign-in codes and receipts. */
const PER_TICK = 6

export async function loadUpdates(): Promise<UpdatesStore> {
  try { const b = await readBlob(FILE); return b ? JSON.parse(b.toString('utf-8')) as UpdatesStore : { updates: [] } } catch { return { updates: [] } }
}
const saveUpdates = (s: UpdatesStore) => writeBlob(FILE, JSON.stringify({ updates: s.updates.slice(0, UPDATE_LIMITS.updates) }), 'application/json')
const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')

async function write(instructions: string, input: string): Promise<string> {
  const j = await foundry('/openai/v1/responses', { model: TEXT_MODEL, instructions, input })
  await recordSpend('course-updates', 'Course update note drafted', textUsd(j), tokensOf(j))
  return clean(textOf(j), UPDATE_LIMITS.note)
}

/** The owner says what changed in a course: a note is drafted (not sent). */
export async function draftUpdate(slug: string, changesIn: string): Promise<{ update?: CourseUpdate; error?: string }> {
  const courses = await listAllLmsCourses()
  const c = courses.find(x => x.slug === slug)
  if (!c) return { error: 'That course is not in the Learning Studio.' }
  const changes = clean(changesIn, UPDATE_LIMITS.changes)
  if (changes.length < 10) return { error: 'Say in a line or two what changed in the course.' }
  let note = '', udemyNote = ''
  try {
    note = await write(NOTE_RULES, `Course: ${c.title}\nWhat changed (from the course owner):\n${changes}`)
    udemyNote = await write(UDEMY_RULES, note)
  } catch (e: any) { return { error: `The note could not be drafted now: ${String(e?.message || e).slice(0, 160)}` } }
  const u: CourseUpdate = { id: randomBytes(6).toString('hex'), slug, course: c.title || c.code || slug, changes, note, udemyNote, status: 'draft', createdAt: new Date().toISOString() }
  const s = await loadUpdates()
  s.updates.unshift(u)
  await saveUpdates(s)
  return { update: u }
}

/** Edit a draft's words. */
export async function saveUpdate(id: string, note: string, udemyNote?: string): Promise<{ update?: CourseUpdate; error?: string; problems?: string[] }> {
  const s = await loadUpdates()
  const u = s.updates.find(x => x.id === id)
  if (!u) return { error: 'Not found.' }
  if (u.status !== 'draft') return { error: 'This note has already been approved.' }
  const n = clean(note, UPDATE_LIMITS.note + 1), p = noteProblems(n)
  if (p.length) return { problems: p }
  u.note = n
  if (udemyNote !== undefined) u.udemyNote = clean(udemyNote, UPDATE_LIMITS.udemy)
  await saveUpdates(s)
  return { update: u }
}

/** Everyone who unsubscribed from our emails, from any of them. */
async function optedOut(): Promise<string[]> {
  return (await getEnquiries('Unsubscribe', 3650)).map((r: any) => String(r.email || ''))
}

/** The students of a course. Staff and test accounts are neither counted nor written to (src/lib/audience.ts). */
const studentsOf = async (slug: string) => realPeople(await enrolledIn(slug), e => e)

/** How many people an approved note would go to now. */
export async function audienceSize(slug: string): Promise<number> {
  const [enrolled, outs] = await Promise.all([studentsOf(slug), optedOut()])
  return recipients(enrolled, outs).length
}

/** The owner approves: the note shows on the course page and goes to the enrolled students, a few at a time. */
export async function approveUpdate(id: string): Promise<{ update?: CourseUpdate; error?: string; problems?: string[] }> {
  const s = await loadUpdates()
  const u = s.updates.find(x => x.id === id)
  if (!u) return { error: 'Not found.' }
  if (u.status !== 'draft') return { error: 'This note has already been approved.' }
  const p = noteProblems(u.note)
  if (p.length) return { problems: p }
  const [enrolled, outs] = await Promise.all([studentsOf(u.slug), optedOut()])
  u.queue = recipients(enrolled, outs)
  u.sent = []; u.failed = []
  u.status = u.queue.length ? 'sending' : 'sent'
  u.approvedAt = new Date().toISOString()
  if (!u.queue.length) u.doneAt = u.approvedAt
  await saveUpdates(s)
  return { update: u }
}

/** Remove a draft that was never approved. An approved note stays, as the record of what was sent. */
export async function deleteUpdate(id: string): Promise<{ ok?: true; error?: string }> {
  const s = await loadUpdates()
  const u = s.updates.find(x => x.id === id)
  if (!u) return { error: 'Not found.' }
  if (u.status !== 'draft') return { error: 'An approved note is kept as the record of what was sent.' }
  s.updates = s.updates.filter(x => x.id !== id)
  await saveUpdates(s)
  return { ok: true }
}

/** The heartbeat: send the next few emails of an approved note, within the site's hourly limit. */
export async function courseUpdatesTick(): Promise<string[]> {
  const s = await loadUpdates()
  const u = s.updates.slice().reverse().find(x => x.status === 'sending')
  if (!u) return ['nothing to send']
  // Someone who unsubscribed after the note was approved is not sent it either
  const outs = new Set((await optedOut()).map(e => e.trim().toLowerCase()))
  const batch = nextBatch(u, await siteRoom(), PER_TICK)
  for (const email of batch) {
    if (outs.has(email)) { (u.failed ||= []).push(email); continue }
    const link = unsubscribeUrl(email)
    const mail = updateEmail(u, link)
    const r = await sendEmail({ to: email, from: FROM, fromName: 'Gennoor Tech', subject: mail.subject, html: mail.html, unsubscribeUrl: link }).catch(() => ({ success: false }))
    ;(r.success ? (u.sent ||= []) : (u.failed ||= [])).push(email)
  }
  if (!nextBatch(u, 1, 1).length) { u.status = 'sent'; u.doneAt = new Date().toISOString() }
  await saveUpdates(s)
  return [`${u.course}: ${u.sent?.length || 0} sent, ${u.failed?.length || 0} not sent, ${(u.queue?.length || 0) - (u.sent?.length || 0) - (u.failed?.length || 0)} waiting`]
}

/** What the course page shows: the newest approved notes of that course. */
export async function notesFor(slug: string, n = 3): Promise<{ note: string; at: string }[]> {
  return (await loadUpdates()).updates.filter(u => u.slug === slug && u.status !== 'draft').slice(0, n).map(u => ({ note: u.note, at: u.approvedAt || u.createdAt }))
}
