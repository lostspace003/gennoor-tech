import { zonedToUtc } from './time'
import type { HistoryEntry, Offer, Stream, Voice, WeekSlotCfg } from './types'

// The weekly plan (owner, 13 December 2026): "Plan each week ahead and rotate post types (courses, custom training and
// LMS, Claude Partner Network, career and certification proof, news at most one in three with "what I would do about
// it"), no two in a row the same." The founder's profile posts 3 or 4 times a week as "I"; the company page 2 or 3
// times as "we", and reposts each profile post with one line. Pure functions, so `scripts/autopilot-check.ts` can plan
// a year of weeks without a network.

/** What each voice posts about, in the order a tie is broken. */
export const VOICE_STREAMS: Record<Voice, Stream[]> = {
  profile: ['course', 'custom-training', 'partner', 'proof', 'news'],
  page: ['course', 'labs', 'custom-training', 'lms-build', 'partner'],
}

export const STREAM_LABEL: Record<Stream, string> = {
  course: 'A course (Learning Studio, AI Academy or Udemy)',
  labs: 'Hands-on labs',
  'custom-training': 'Customized training and LMS builds',
  'lms-build': 'A custom LMS build',
  partner: 'Working with us on Claude (Claude Partner Network)',
  proof: 'Career and certification proof',
  news: 'AI news, and what I would do about it',
}

export interface Angle { key: string; guide: string; when?: (o?: Offer) => boolean }

/** How a post of each kind may be told. The planner rotates them; each guide is the writer's brief. */
export const ANGLES: Record<Stream, Angle[]> = {
  course: [
    { key: 'new', guide: 'It is new: say what was just published, what it covers and how to start.', when: o => o?.status === 'available' },
    { key: 'coming', guide: 'It is coming soon: what it will cover, and when only if the facts say when. Invite people to watch for it. Never say it is available.', when: o => o?.status === 'upcoming' },
    { key: 'build', guide: 'What you build or can do after it: one concrete outcome from the facts, and why it matters at work.', when: o => o?.status === 'available' },
    { key: 'exam', guide: 'The exam it prepares for (the reader knows the code): what the course practises for it, from the facts. Promise no pass.', when: o => !!o?.exam && o.status === 'available' },
    { key: 'who', guide: 'Who it is for and what they leave with, as the person who teaches it.', when: o => o?.status === 'available' },
    { key: 'access', guide: 'How to start: complimentary or paid exactly as the offer says, and the one step to take (the link is in the first comment).', when: o => !!o?.access && o.status === 'available' },
  ],
  labs: [
    { key: 'hands-on', guide: 'Hands-on, not slides: what learning in a lab gives that watching does not, tied to this course and its facts.' },
    { key: 'outcome', guide: 'One outcome of the course shown as a small scene of the work it makes possible.' },
  ],
  'custom-training': [
    { key: 'built-around', guide: 'Training built around the team\'s own work and tools, not a generic syllabus: what that changes for the team.', when: o => o?.stream !== 'lms-build' },
    { key: 'first-call', guide: 'Before we build a programme for a company: the questions worth answering first (the team, the tools, the goal). Opinion, not invented facts.', when: o => o?.stream !== 'lms-build' },
    { key: 'cert-track', guide: 'A certification track inside a company programme: why a team prepares together.', when: o => o?.stream === 'custom-training' && o.id === 'service:custom-training' },
    { key: 'lms', guide: 'Training that stays with the team after the sessions: a custom LMS we build, paired with customized training.', when: o => o?.stream === 'lms-build' },
  ],
  'lms-build': [
    { key: 'own-platform', guide: 'Why a company wants its own learning platform, and what our own Learning Studio shows is possible.' },
    { key: 'pair', guide: 'A custom LMS and customized training from one team: the platform and the courses together.' },
  ],
  partner: [
    { key: 'what-it-means', guide: 'What it means for a company that wants to use Claude well. Say "Gennoor is Certified in the Claude Partner Network." word for word, then the ways to engage.' },
    { key: 'how-to-start', guide: 'How a company starts working with us on Claude: the ways to engage and the first step.' },
    { key: 'certs', guide: 'The Claude certifications: how we prepare people for them on the Learning Studio.' },
  ],
  proof: [
    { key: 'latest-cert', guide: 'My newest certification on the fact sheet: what it covers and what it means for the people I teach.' },
    { key: 'transcript', guide: 'The numbers on my Microsoft Learn transcript from the fact sheet, and the one habit behind them a student can copy.' },
    { key: 'expert', guide: 'My expert-level certifications on the fact sheet, and what a working professional should know before attempting one.' },
    { key: 'mct', guide: 'Being a Microsoft Certified Trainer since the year on the fact sheet: what it means for how I teach.' },
  ],
  news: [
    { key: 'take', guide: 'The AI story people are talking about this week, for this reader, then "What I would do about it:" with two or three concrete steps.' },
  ],
}
export const angleOf = (stream?: Stream, key?: string) => (stream ? ANGLES[stream].find(a => a.key === key) : undefined)

/** The Monday of the week a date is in (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const d = new Date(`${date}T12:00:00Z`)
  const back = (d.getUTCDay() + 6) % 7
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10)
}
/** The seven dates of the week that starts on `monday`. */
export const weekDates = (monday: string) => Array.from({ length: 7 }, (_, k) => new Date(Date.parse(`${monday}T12:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10))

export interface PlannedPost { voice: Voice; date: string; at: Date; stream: Stream; offerId?: string; angle: string }

/** The offers a post of this stream may be about. */
export function offersFor(stream: Stream, voice: Voice, book: Offer[]): Offer[] {
  if (stream === 'course') return book.filter(o => o.stream === 'course')
  if (stream === 'labs') return book.filter(o => o.source === 'studio' && o.labs && o.status === 'available')
  if (stream === 'custom-training') return book.filter(o => o.stream === 'custom-training' || (voice === 'profile' && o.stream === 'lms-build'))
  if (stream === 'lms-build') return book.filter(o => o.stream === 'lms-build')
  if (stream === 'partner') return book.filter(o => o.stream === 'partner')
  return []
}

/** News is at most one post in three: never when one of the two posts before it was news. */
export const newsAllowed = (before: Stream[]) => !before.slice(-2).includes('news')

/**
 * Plans the posts of the given dates. `history` is what was planned before (oldest first): the rotation carries on
 * from it, so the first post of a week is never the same kind as the last of the week before. `announce` lists new
 * offers: each takes the next course post of each voice it is waiting for.
 */
export function planWeek(o: {
  dates: string[]; tz: string; profileSlots: WeekSlotCfg[]; pageSlots: WeekSlotCfg[]; book: Offer[]; history: HistoryEntry[]
  announce?: { id: string; voices: Voice[] }[]; notBefore?: Date; week?: number
}): { posts: PlannedPost[]; announced: { id: string; voice: Voice }[] } {
  const times: { voice: Voice; date: string; at: Date }[] = []
  for (const date of o.dates) {
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay()
    for (const [voice, list] of [['profile', o.profileSlots], ['page', o.pageSlots]] as const)
      for (const s of list) if (s.day === dow) times.push({ voice, date, at: zonedToUtc(date, s.time, o.tz) })
  }
  const due = times.filter(t => !o.notBefore || t.at.getTime() > o.notBefore.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime())

  const past = o.history.filter(h => h.voice && h.stream)
  const seq: Record<Voice, Stream[]> = { profile: past.filter(h => h.voice === 'profile').map(h => h.stream!), page: past.filter(h => h.voice === 'page').map(h => h.stream!) }
  const offerSeq: string[] = past.map(h => h.offerId || '')
  const angleSeq: string[] = past.map(h => `${h.voice}:${h.stream}:${h.format || ''}`)
  const sourceSeq: Record<Voice, string[]> = { profile: [], page: [] }
  for (const h of past) if (h.stream === 'course' && h.offerId) sourceSeq[h.voice!].push(h.offerId.split(':')[0])
  const pending = (o.announce || []).map(a => ({ id: a.id, voices: [...a.voices] }))
  const announced: { id: string; voice: Voice }[] = []
  const byOffer = new Map(o.book.map(x => [x.id, x]))
  const onDay: Record<string, Stream[]> = {}
  const posts: PlannedPost[] = []
  /** How long ago (in posts) something was last used: never used counts as very long. */
  const ago = (list: string[], v: string) => { const i = list.lastIndexOf(v); return i < 0 ? 1e6 : list.length - i }

  for (const t of due) {
    const before = seq[t.voice]
    const prev = before[before.length - 1]
    const usable = VOICE_STREAMS[t.voice].filter(s => s === 'news' || s === 'proof' || offersFor(s, t.voice, o.book).length > 0)
    let allowed = usable.filter(s => s !== prev && (s !== 'news' || newsAllowed(before)))
    if (!allowed.length) allowed = usable.filter(s => s !== prev && s !== 'news')
    if (!allowed.length) allowed = usable.filter(s => s !== 'news')
    if (!allowed.length) continue

    // A new offer first, on the next post of its stream that may run now.
    let stream: Stream | undefined
    let offer: Offer | undefined
    const wait = pending.find(a => a.voices.includes(t.voice) && byOffer.has(a.id) && allowed.includes(byOffer.get(a.id)!.stream as Stream))
    if (wait) {
      offer = byOffer.get(wait.id)!
      stream = offer.stream as Stream
      wait.voices = wait.voices.filter(v => v !== t.voice)
      announced.push({ id: wait.id, voice: t.voice })
    } else {
      // Otherwise the kind of post used longest ago; the other voice's kind on the same day only when nothing else is left.
      const rot = (o.week ?? 0) % allowed.length
      const order = [...allowed.slice(rot), ...allowed.slice(0, rot)]
      // Courses are what we sell: when the week has had no course yet and few posts are left, a course comes first.
      const left = due.length - due.indexOf(t)
      const noCourseYet = !posts.some(p => p.stream === 'course' || p.stream === 'labs')
      const score = (s: Stream) => ago(before, s) - ((onDay[t.date] || []).includes(s) ? 1e5 : 0) + (s === 'course' && noCourseYet && left <= 2 ? 1e7 : 0)
      stream = order.reduce((best, s) => (score(s) > score(best) ? s : best), order[0])
    }

    // Which offer: the one used longest ago (by either voice), and a course from another source than the last course.
    if (!offer) {
      const cands = offersFor(stream, t.voice, o.book)
      if (cands.length) {
        const lastSource = sourceSeq[t.voice][sourceSeq[t.voice].length - 1]
        const pick = (list: Offer[]) => list.reduce((best, x) => (ago(offerSeq, x.id) > ago(offerSeq, best.id) ? x : best), list[0])
        const otherSource = cands.filter(x => x.id.split(':')[0] !== lastSource)
        offer = pick(stream === 'course' && otherSource.length ? otherSource : cands)
      }
    }

    // Which angle: one that fits the offer, used longest ago for this voice and kind.
    const fits = ANGLES[stream].filter(a => !a.when || a.when(offer))
    const isNew = !!wait
    const angles = isNew ? fits.filter(a => a.key === 'new' || a.key === 'coming').concat(fits) : fits.filter(a => a.key !== 'new')
    const list = angles.length ? angles : ANGLES[stream]
    const angle = list.reduce((best, a) => (ago(angleSeq, `${t.voice}:${stream}:${a.key}`) > ago(angleSeq, `${t.voice}:${stream}:${best.key}`) ? a : best), list[0])
    const chosen = isNew ? list[0] : angle

    posts.push({ voice: t.voice, date: t.date, at: t.at, stream, offerId: offer?.id, angle: chosen.key })
    before.push(stream)
    offerSeq.push(offer?.id || '')
    angleSeq.push(`${t.voice}:${stream}:${chosen.key}`)
    if (stream === 'course' && offer) sourceSeq[t.voice].push(offer.id.split(':')[0])
    ;(onDay[t.date] ||= []).push(stream)
  }
  return { posts, announced }
}
