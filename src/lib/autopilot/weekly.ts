import type { PageType, ProfileType, WeekCfg, WeekTime } from './types'

// The weekly plan (owner, 13 December 2026): "i need variety and planning and everything automated but follow the
// rules". Pure functions, so the rotation can be tested without a clock, a store or LinkedIn.

export interface Subject { key: string; title: string; facts: string[]; link?: { label: string; url: string } }

/** What the planner can write about this week. A list that is empty means that kind of post is skipped. */
export interface Catalogue {
  /** The owner's own record: every profile post is written from it. */
  factSheet: string[]
  career: Subject[]
  courses: Subject[]
  partner: Subject[]
  /** The page's own posts. */
  pageCourse: Subject[]
  pageLab: Subject[]
  pageNew: Subject[]
  /** What the owner still has to give (asked by email once a week). */
  missing: string[]
  /**
   * Articles of our blog that went live lately, newest first. A news post of the plan takes one not yet posted before
   * looking for a story of the day, so the post and the article share a topic and the article is the first comment.
   */
  blog?: Subject[]
  /** What is new in the owner's work right now (a course just out or on the way, a recent certification): an angle. */
  recentWork?: string[]
}

/**
 * How often each kind of profile post should come up, relative to the others. Courses and the Claude Partner Network
 * matter most to the owner; news is held to at most one post in three by `nextProfileType` whatever its weight.
 */
export const PROFILE_WEIGHTS: Record<ProfileType, number> = { courses: 3, partner: 3, career: 2, news: 2 }
const ORDER: ProfileType[] = ['courses', 'partner', 'career', 'news']

/**
 * The kind of the next profile post. `prev` is every earlier profile post's kind, oldest first.
 * Never the same kind twice in a row; news at most one post in any three in a row; otherwise the kind furthest
 * behind its share. null when nothing can follow (only one kind available and it was just used).
 */
export function nextProfileType(prev: string[], available: ProfileType[]): ProfileType | null {
  const last = prev[prev.length - 1]
  const lastTwo = prev.slice(-2)
  const can = ORDER.filter(t => available.includes(t) && t !== last && !(t === 'news' && lastTwo.includes('news')))
  if (!can.length) return null
  const window = prev.slice(-12)
  const total = ORDER.filter(t => available.includes(t)).reduce((n, t) => n + PROFILE_WEIGHTS[t], 0)
  const behind = (t: ProfileType) => (PROFILE_WEIGHTS[t] / total) * (window.length + 1) - window.filter(x => x === t).length
  // The kind furthest behind; on a tie, the one used longest ago, then the owner's order.
  const ago = (t: ProfileType) => { const i = prev.lastIndexOf(t); return i < 0 ? Infinity : prev.length - i }
  return [...can].sort((a, b) => behind(b) - behind(a) || ago(b) - ago(a) || ORDER.indexOf(a) - ORDER.indexOf(b))[0]
}

/** The kind of the page's next own post: a course, a lab, a new course in turn, never the same twice in a row. */
export function nextPageType(prev: string[], available: PageType[]): PageType | null {
  const order: PageType[] = ['new-course', 'course', 'lab']
  const last = prev[prev.length - 1]
  const can = order.filter(t => available.includes(t) && t !== last)
  if (!can.length) return available.length ? available[0] : null
  const ago = (t: PageType) => { const i = prev.lastIndexOf(t); return i < 0 ? Infinity : prev.length - i }
  return [...can].sort((a, b) => ago(b) - ago(a) || order.indexOf(a) - order.indexOf(b))[0]
}

/** The subject not used recently; when all were used, the one used longest ago. `recent` is oldest first. */
export function pickSubject<T extends { key: string }>(list: T[], recent: string[]): T | null {
  if (!list.length) return null
  const unused = list.find(s => !recent.includes(s.key))
  if (unused) return unused
  return [...list].sort((a, b) => recent.lastIndexOf(a.key) - recent.lastIndexOf(b.key))[0]
}

/** The kinds the catalogue can fill. */
export const profileTypesIn = (c: Catalogue): ProfileType[] =>
  [c.courses.length && 'courses', c.partner.length && 'partner', c.career.length && 'career', 'news'].filter(Boolean) as ProfileType[]
export const pageTypesIn = (c: Catalogue): PageType[] =>
  [c.pageNew.length && 'new-course', c.pageCourse.length && 'course', c.pageLab.length && 'lab'].filter(Boolean) as PageType[]

export const subjectsFor = (c: Catalogue, type: string): Subject[] =>
  ({ career: c.career, courses: c.courses, partner: c.partner, course: c.pageCourse, lab: c.pageLab, 'new-course': c.pageNew } as Record<string, Subject[]>)[type] || []

/** The post times of the week that fall on `date` (YYYY-MM-DD), earliest first. */
export function timesOn(date: string, week: WeekCfg): { stream: 'profile' | 'page'; time: string }[] {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay()
  const on = (list: WeekTime[], stream: 'profile' | 'page') => list.filter(w => w.dow === dow).map(w => ({ stream, time: w.time }))
  return [...on(week.profile, 'profile'), ...on(week.page, 'page')].sort((a, b) => a.time.localeCompare(b.time))
}

/** The Monday of the week of `date`, so "posts this week" counts from Monday to Sunday. */
export function mondayOf(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The page posts 2 a week, or 3 when there is a new course to announce. */
export const pageWeekMax = (c: Catalogue) => (c.pageNew.length ? 3 : 2)

// ---- Shapes: no two posts in a row open, or end, the same way ----------------------------------------------------------
//
// The owner, 13 December 2026: posts must not be robotic or the same every time. A story from a class is used only when
// the record holds one (a class the owner taught), because a story is a fact and nothing is invented.

export const SHAPES: Record<string, string> = {
  tension: 'Open with a tension or a contradiction in one line (two things that should not both be true, and are).',
  question: 'Open with one sharp question a working professional would stop on. The question may be the first line.',
  'class-story': 'Open with a short scene from a class you taught, using ONLY a training from the facts. No invented learner, quote or detail.',
  lesson: 'Open with a lesson you learned, in one line, then the moment from your record that taught it.',
  'what-id-do': 'Open with the situation in one line, then "Here is what I would do" with one to three concrete steps.',
}
export const ENDINGS: Record<string, string> = {
  question: 'End with one specific question the reader can answer from their own work.',
  'next-step': 'End with one concrete next step the reader can take this week.',
  none: 'End on the last useful line: no question and no call to action (a course or partner post may still say the link is in the first comment).',
}

/** The next value that differs from the last one and was used longest ago. `prev` is oldest first. */
function rotate(keys: string[], prev: string[]): string {
  const last = prev[prev.length - 1]
  const can = keys.filter(k => k !== last)
  const ago = (k: string) => { const i = prev.lastIndexOf(k); return i < 0 ? Infinity : prev.length - i }
  return [...can].sort((a, b) => ago(b) - ago(a) || keys.indexOf(a) - keys.indexOf(b))[0] ?? keys[0]
}
/** How the next post opens: never as the last one did. `stories` says whether the record holds a class to tell about. */
export const nextShape = (prev: string[], stories: boolean) => rotate(Object.keys(SHAPES).filter(k => stories || k !== 'class-story'), prev)
/** How the next post ends: never as the last one did. */
export const nextEnding = (prev: string[]) => rotate(Object.keys(ENDINGS), prev)

// ---- No repeats -------------------------------------------------------------------------------------------------------

const wordSet = (s: string) => new Set(s.toLowerCase().replace(/#[a-z0-9_]+/gi, ' ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3))
/** How much two posts share their wording (Jaccard on words of more than three letters, hashtags left out). */
export function textSimilarity(a: string, b: string): number {
  const x = wordSet(a), y = wordSet(b)
  if (!x.size || !y.size) return 0
  let n = 0
  x.forEach(w => { if (y.has(w)) n++ })
  return n / (x.size + y.size - n)
}
/** At or above this, a new post repeats an earlier one: the same post told again. */
export const TEXT_REPEAT = 0.4
/** The recent post that the new one repeats in its wording, or null. */
export const repeatsPost = (text: string, recent: string[]) => recent.find(r => r && textSimilarity(text, r) >= TEXT_REPEAT) ?? null

/** The newest blog article that no post of the plan has used yet, if any. */
export const blogSubject = (c: Catalogue | null, used: string[]): Subject | null => (c?.blog || []).find(b => !used.includes(b.key)) || null
