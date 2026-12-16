/**
 * The autopilot finds the courses by itself (owner, 13 December 2026: no hand-made list; "check everything on its
 * own: the Udemy courses, the website and Gennoor Studio courses, and upcoming courses as they appear").
 *
 * - Udemy: the owner's own courses, from the Udemy Instructor API (GET /instructor-api/v1/taught-courses/courses/),
 *   with the instructor token in the environment (`UDEMY_INSTRUCTOR_TOKEN`; made on Udemy under Instructor > Tools >
 *   API). Udemy refuses automated readers of its public pages, so this is the one reliable way. A published course is
 *   available; an unpublished one is on the way.
 * - The Learning Studio: a published course is available; a course imported but not yet published is on the way.
 * - Every course found is remembered with the day it was first seen (`autopilot/courses-seen.json`), so a course that
 *   just appeared is announced first, and a course that was seen before keeps being promoted.
 *
 * What Udemy sends is a stranger's words (AGENTS.md, rule 8): a link is kept only when it is a udemy.com course page,
 * read with `new URL()`; a title or a headline is cut short and cleared of control characters before any writer sees it.
 * Coupons cannot be read from the Instructor API, so a Udemy post names no coupon.
 */

export interface FoundCourse {
  key: string
  /** 'academy': the AI Academy on gennoor.com, read only when the autopilot's "more sources" switch is on. */
  source: 'studio' | 'udemy' | 'academy'
  title: string
  headline?: string
  /** The course page, for the first comment. A Udemy course on the way has none. */
  url?: string
  status: 'available' | 'upcoming'
  /** YYYY-MM-DD, the first day the autopilot saw it. */
  firstSeen: string
}

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

/** A Udemy course page, or null. Relative paths ("/course/slug/") are made whole; any other host is refused. */
export function udemyUrl(v: unknown): string | null {
  const raw = clean(v, 300)
  if (!raw) return null
  try {
    const u = new URL(raw, 'https://www.udemy.com')
    if (u.protocol !== 'https:' || !/^(www\.)?udemy\.com$/i.test(u.hostname)) return null
    const m = u.pathname.match(/^\/course\/([a-z0-9][a-z0-9-]{0,120})\/?$/i)
    return m ? `https://www.udemy.com/course/${m[1].toLowerCase()}/` : null
  } catch { return null }
}

/** One page of the Instructor API's answer, read as untrusted data. */
export function parseUdemyPage(json: unknown): { courses: { id: string; title: string; headline?: string; url: string | null; published: boolean }[]; next: string | null } {
  const j = (json && typeof json === 'object' ? json : {}) as { results?: unknown; next?: unknown }
  const rows = Array.isArray(j.results) ? j.results.slice(0, 200) : []
  const courses = rows.flatMap((r: any) => {
    const title = clean(r?.title, 160)
    const id = clean(r?.id, 20)
    if (!title || !/^\d+$/.test(id)) return []
    // `is_published` when the API sends it; otherwise a course with a public page counts as published.
    const url = udemyUrl(r?.url)
    const published = typeof r?.is_published === 'boolean' ? r.is_published : !!url
    return [{ id, title, headline: clean(r?.headline, 240) || undefined, url, published }]
  })
  // The next page is followed only on Udemy's own Instructor API.
  let next: string | null = null
  try { const n = new URL(String(j.next || '')); if (n.protocol === 'https:' && n.hostname === 'www.udemy.com' && n.pathname.startsWith('/instructor-api/v1/taught-courses/courses/')) next = n.toString() } catch { /* no next page */ }
  return { courses, next }
}

export const UDEMY_API = 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page_size=100&fields[course]=@default,headline,is_published'

/** The owner's Udemy courses. null when there is no token (nothing to ask Udemy with). Throws when Udemy fails. */
export async function fetchUdemyCourses(token: string | undefined, get: typeof fetch = fetch) {
  if (!token) return null
  const out: ReturnType<typeof parseUdemyPage>['courses'] = []
  let url: string | null = UDEMY_API
  for (let page = 0; url && page < 10; page++) {
    const r: Response = await get(url, { headers: { Authorization: `bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) throw new Error(`Udemy Instructor API answered ${r.status}`)
    const p = parseUdemyPage(await r.json())
    out.push(...p.courses)
    url = p.next
  }
  return out
}

/** The day recorded for a course that was already there when its source was first read. */
export const EXISTING = '2000-01-01'

/**
 * Puts the courses found today together with what was seen before: each keeps the day it was first seen. Returns the
 * courses and the updated record of first sightings. Pure.
 */
export function mergeSeen(found: Omit<FoundCourse, 'firstSeen'>[], seen: Record<string, string>, today: string): { courses: FoundCourse[]; seen: Record<string, string> } {
  const next = { ...seen }
  // The first time a source is read (the very first run, or Udemy once its token is set), its courses were already
  // there: they are not announced as new.
  const known = new Set(Object.keys(seen).map(k => k.split('-')[0]))
  // Seen on the way and seen out are two sightings, so a course is announced again on the day it comes out.
  const courses = found.map(c => { const k = c.status === 'available' ? c.key : `${c.key}@upcoming`; next[k] ||= known.has(c.source) ? today : EXISTING; return { ...c, firstSeen: next[k] } })
  return { courses, seen: next }
}

/** A course that became available in the last `days` days is new: the page announces it, and it is promoted first. */
export const isNew = (c: FoundCourse, today: string, days = 14) =>
  c.status === 'available' && (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${c.firstSeen}T12:00:00Z`)) / 86_400_000 <= days
