import type { WatchedCourse, WatchedCredential } from './types'
import { CERTIFICATIONS, OTHER_EXAMS } from '@/data/fact-sheet'

// What the autopilot watches (owner, 13 December 2026: "the autopilot checks that and creates best post and plan it for
// everything"): the courses on the website, in the Learning Studio and on Udemy, and the certifications on the Microsoft
// Learn transcript. These are the pure parts; the reading is in sources-live.ts.

/** A course as a source shows it, before the autopilot's own record of it. */
export type FoundCourse = Omit<WatchedCourse, 'firstSeen' | 'isNew' | 'lastPromoted' | 'lastOffer' | 'newAnnounced'>

/** A course stays "new" this long, or until both the profile and the page have announced it. */
export const NEW_FOR_DAYS = 21

/**
 * The catalogue after a read of the sources. A course seen for the first time is new, except on the very first read
 * (`baseline`), when everything already there is simply the catalogue. A course that a source no longer lists is
 * dropped, unless that source could not be read this time (`failed`).
 */
export function mergeCourses(prev: WatchedCourse[] | undefined, found: FoundCourse[], now: Date, o: { baseline: boolean; failed: string[] }): { courses: WatchedCourse[]; added: WatchedCourse[] } {
  const iso = now.toISOString()
  const old = new Map((prev || []).map(c => [c.id, c]))
  const added: WatchedCourse[] = []
  const courses: WatchedCourse[] = []
  for (const f of found) {
    const was = old.get(f.id)
    if (was) { courses.push({ ...was, ...f }); continue }
    const c: WatchedCourse = { ...f, firstSeen: iso, ...(o.baseline ? {} : { isNew: true }) }
    if (c.isNew) added.push(c)
    courses.push(c)
  }
  const seen = new Set(found.map(f => f.id))
  for (const c of prev || []) if (!seen.has(c.id) && o.failed.includes(c.source)) courses.push(c)
  for (const c of courses) {
    if (c.isNew && ((c.newAnnounced?.member && c.newAnnounced?.organization) || (now.getTime() - Date.parse(c.firstSeen)) / 86_400_000 > NEW_FOR_DAYS)) c.isNew = false
  }
  return { courses, added }
}

/** Certifications on the transcript that are not on the fact sheet yet, and not already recorded: those are new. */
export function mergeCredentials(prev: WatchedCredential[] | undefined, found: { title: string; code?: string; earned: string }[], now: Date): { credentials: WatchedCredential[]; added: WatchedCredential[] } {
  const known = new Set([...CERTIFICATIONS.map(c => c.code), ...OTHER_EXAMS.map(e => e.code)])
  const knownTitles = new Set(CERTIFICATIONS.map(c => norm(c.title)))
  const list = [...(prev || [])]
  const added: WatchedCredential[] = []
  for (const f of found) {
    const key = f.code || norm(f.title)
    if ((f.code && known.has(f.code)) || knownTitles.has(norm(f.title)) || list.some(x => x.key === key)) continue
    const c: WatchedCredential = { key, title: f.title, code: f.code, earned: f.earned, firstSeen: now.toISOString(), isNew: true }
    list.push(c); added.push(c)
  }
  return { credentials: list, added }
}

const norm = (s: string) => s.toLowerCase().replace(/^(microsoft( 365)?|github) certified:\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Text from a source we do not control: one line, no control characters, never longer than `max`. */
export const clean = (v: unknown, max = 160) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

/** Is this a Udemy page? Judged by the host, never by the text of the link. */
export function isUdemy(url: string): boolean {
  try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'udemy.com' || u.hostname === 'www.udemy.com') } catch { return false }
}

/** The course links on a Udemy instructor page: https://www.udemy.com/course/<slug>/, each once. */
export function udemyCourseLinks(html: string): string[] {
  const out = new Set<string>()
  for (const m of html.matchAll(/(?:https:\/\/www\.udemy\.com)?\/course\/([a-z0-9][a-z0-9-]{2,120})\//g)) out.add(`https://www.udemy.com/course/${m[1]}/`)
  return [...out].slice(0, 60)
}

/** The title a page gives itself (og:title, then <title>), cleaned; "" when none. */
export function pageTitle(html: string): string {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{3,200})["']/i) || html.match(/<meta[^>]+content=["']([^"']{3,200})["'][^>]+property=["']og:title["']/i)
  const t = og?.[1] || html.match(/<title[^>]*>([^<]{3,200})<\/title>/i)?.[1] || ''
  return clean(t.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s*\|\s*Udemy\s*$/i, ''), 160)
}

/**
 * The Microsoft Learn transcript (the public share API) read into certifications: each active certification's title
 * and date, with the exam code of an exam passed on the same day when there is exactly one. Nothing else is kept:
 * never the legal name, a certification number or the contact address.
 */
export function readTranscript(json: any): { title: string; code?: string; earned: string }[] {
  const c = json?.certificationData
  const exams: { code: string; day: string }[] = (Array.isArray(c?.passedExams) ? c.passedExams : [])
    .map((e: any) => ({ code: clean(e?.examNumber, 12), day: clean(e?.examDateTaken, 40).slice(0, 10) }))
    .filter((e: { code: string; day: string }) => /^[A-Z]{2,4}-\d{2,4}$/.test(e.code) && /^\d{4}-\d{2}-\d{2}$/.test(e.day))
  return (Array.isArray(c?.activeCertifications) ? c.activeCertifications : []).map((a: any) => {
    const earned = clean(a?.dateEarned, 40).slice(0, 10)
    const title = clean(a?.name, 160).replace(/^(Microsoft( 365)?|GitHub) Certified:\s*/, '')
    const same = exams.filter(e => e.day === earned)
    return { title, earned, ...(same.length === 1 ? { code: same[0].code } : {}) }
  }).filter((x: { title: string; earned: string }) => x.title && /^\d{4}-\d{2}-\d{2}$/.test(x.earned))
}
