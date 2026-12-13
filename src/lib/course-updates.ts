import { escapeHtml } from '@/lib/escape-html'
import { emailButton, emailShell } from '@/lib/crm/email-theme'

/**
 * "What's new in this course" (owner, 13 December 2026: "student update email, everything"). When a Learning Studio
 * course is updated, the owner writes what changed; a short note is drafted from it; the owner edits and approves it.
 * Then, and only then, the note shows on the course page and is emailed to the people enrolled in that course, a few
 * at a time within the site's hourly email limit, each with an unsubscribe link. Anyone who has unsubscribed from our
 * emails is left out. For Udemy, whose students are not ours to email, the same note is given as a draft to post in
 * Udemy's own announcements. These are the rules; the stored list and the sending are in ./course-updates-live.ts.
 */

export type UpdateStatus = 'draft' | 'sending' | 'sent'

export interface CourseUpdate {
  id: string
  slug: string
  course: string
  /** What the owner wrote about what changed. */
  changes: string
  /** The note as students read it. */
  note: string
  /** The same, shaped for a Udemy announcement, to paste there. */
  udemyNote?: string
  status: UpdateStatus
  createdAt: string
  approvedAt?: string
  /** Who it goes to, fixed when it is approved; and who it has gone to. */
  queue?: string[]
  sent?: string[]
  failed?: string[]
  doneAt?: string
}

export interface UpdatesStore { updates: CourseUpdate[] }

export const UPDATE_LIMITS = { changes: 3000, note: 1500, udemy: 1500, updates: 300 }

/** Words a reader sees: plain, no "free", no price, a link only to our own site. */
export function noteProblems(text: string): string[] {
  const t = String(text || '').trim()
  const out: string[] = []
  if (!t) out.push('The note is empty.')
  if (t.length > UPDATE_LIMITS.note) out.push(`The note is longer than ${UPDATE_LIMITS.note} characters.`)
  if (/\bfree\b/i.test(t)) out.push('Nothing is called "free".')
  if (/(?:₹|\$|€|£|\bRs\.?\s?\d|\bINR\b|\bUSD\b)\s?\d|\d\s?(?:₹|\$|INR|USD)\b/i.test(t)) out.push('An email to many people names no amount.')
  for (const m of t.match(/\b(?:https?:\/\/|www\.)\S+/gi) || []) {
    let host = ''
    try { host = new URL(/^https?:/i.test(m) ? m : `https://${m}`).hostname.toLowerCase() } catch { /* not a link */ }
    if (!/^(www\.)?gennoor\.com$/.test(host)) out.push(`A link to ${host || m} is not allowed; the email already links to the course.`)
  }
  if (/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(t)) out.push('No emoji.')
  return out
}

/** One line, no control characters, cut to length. */
export const clean = (v: unknown, max: number) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max)

/** What the note's writer is told. */
export const NOTE_RULES = `You write the short "what's new in this course" note that students enrolled in a Gennoor Tech course receive by email and see on the course page.
Write as "we" (the Gennoor team). Plain words, short sentences, for a working professional. 60 to 140 words.
Open with what is new, in one sentence. Then two to five short lines, one per change, each saying what the student can now do or learn. Close with one line inviting them to open the course.
Use ONLY the changes given. Never invent a lesson, a lab, a date, a feature or a number. Never mention a price or an offer, never call anything "free", no emoji, no links, no hashtags, no bold.
Return only the note.`

export const UDEMY_RULES = `Rewrite this course update as an educational announcement for Udemy students of the same course: the same facts only, written as "I" (the instructor), plain, 60 to 140 words, no links, no price, no offer, nothing called "free", no emoji. Return only the announcement.`

/** The email to one enrolled student. */
export function updateEmail(u: Pick<CourseUpdate, 'course' | 'note' | 'slug'>, unsubscribeUrl: string, site = 'https://www.gennoor.com'): { subject: string; html: string } {
  const paras = u.note.split(/\n+/).map(l => l.trim()).filter(Boolean)
  const body = `
    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.6px;color:#b45309;text-transform:uppercase">What's new in your course</p>
    <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#0f172a;font-weight:800">${escapeHtml(u.course)}</h1>
    ${paras.map(p => `<p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#334155">${escapeHtml(p)}</p>`).join('')}
    ${emailButton('Open the course', `${site}/studio/${encodeURIComponent(u.slug)}`)}
`
  return {
    subject: `What's new in ${u.course}`.replace(/[\r\n]+/g, ' ').slice(0, 140),
    html: emailShell(body, { preheader: (paras[0] || '').slice(0, 110), senderEmail: 'info@gennoor.com', unsubscribeUrl, unsubscribeWhy: 'You get this because you are enrolled in this course in the Gennoor Learning Studio.' }),
  }
}

/** Who still waits for the email, in order, and how many may go now. */
export function nextBatch(u: CourseUpdate, room: number, perTick: number): string[] {
  const done = new Set([...(u.sent || []), ...(u.failed || [])])
  return (u.queue || []).filter(e => !done.has(e)).slice(0, Math.max(0, Math.min(room, perTick)))
}

/** The people an approved note goes to: enrolled in the course, a real address, never someone who unsubscribed. */
export function recipients(enrolled: string[], optedOut: string[]): string[] {
  const out = new Set(optedOut.map(e => e.trim().toLowerCase()))
  return [...new Set(enrolled.map(e => e.trim().toLowerCase()))].filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !out.has(e)).sort()
}
