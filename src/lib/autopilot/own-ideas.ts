import type { TopicIdea } from './types'
import { COMPLIMENTARY, PARTNER_ABOUT, PARTNER_LINE, PARTNER_NEXT, PARTNER_SERVICES, SITE, UDEMY_COURSES, UPCOMING_COURSES, careerSeeds } from '@/data/linkedin-profile'

// The ideas of the weekly plan that come from our own facts, not from research: the owner's record, the courses and
// their offers, the Claude Partner services. Pure, so `scripts/autopilot-check.ts` runs it with no network. Each idea
// has a fixed title, and the ones used least lately come first (their `heat` orders them for the planner).

/** One course as a post may present it. `offer` is the offer that applies now, in plain words, or ''. */
export interface CourseFact {
  title: string
  url: string
  where: 'studio' | 'udemy' | 'upcoming'
  about: string
  outcomes: string[]
  offer: string
  when?: string
}

/** Udemy and upcoming courses, from the owner's list (empty until the owner gives them). */
export function listedCourses(): CourseFact[] {
  return [
    ...UDEMY_COURSES.map(u => ({ title: u.title, url: u.url, where: 'udemy' as const, about: '', outcomes: [], offer: u.offer })),
    ...UPCOMING_COURSES.map(u => ({ title: u.title, url: u.url || `${SITE}/studio`, where: 'upcoming' as const, about: u.about, outcomes: [], offer: '', when: u.when })),
  ]
}

/** Least used lately first; among those, a turn that moves with the date, so the same one does not always lead. */
function rotate<T extends { title: string }>(list: T[], recent: string[], date: string): T[] {
  const used = new Map<string, number>()
  recent.forEach((t, i) => used.set(t, i)) // later in the list = used more recently
  const turn = Number(date.replace(/-/g, '')) % Math.max(1, list.length)
  const spun = [...list.slice(turn), ...list.slice(0, turn)]
  return spun.sort((a, b) => (used.get(a.title) ?? -1) - (used.get(b.title) ?? -1))
}
const ranked = (list: TopicIdea[]) => list.map((i, k) => ({ ...i, heat: Math.max(1, 10 - k) }))

const courseFacts = (c: CourseFact): string[] => [
  `Course: ${c.title} (${c.where === 'udemy' ? 'on Udemy' : c.where === 'upcoming' ? `coming soon on the Gennoor website${c.when ? `, ${c.when}` : ''}` : 'in the Gennoor Learning Studio'}).`,
  c.about ? `What it is: ${c.about}` : '',
  ...c.outcomes.slice(0, 4).map(o => `A learner can: ${o}`),
  c.offer ? `The offer now: ${c.offer}` : c.where === 'upcoming' ? 'No offer yet: it is not out.' : 'No offer to state.',
  c.where === 'studio' ? COMPLIMENTARY.words : '',
].filter(Boolean)

/**
 * The ideas for one stream of the weekly plan. `courses`: the live Learning Studio courses, with the Udemy and
 * upcoming ones from `listedCourses()`. `recent`: titles posted lately, oldest first.
 */
export function ownIdeas(stream: string, o: { courses: CourseFact[]; recent: string[]; date: string }): TopicIdea[] {
  const base = { own: true, pillar: stream, format: stream, company: 'none', vendor: 'none', date: o.date }
  if (stream === 'career') {
    return ranked(rotate(careerSeeds(), o.recent, o.date).slice(0, 6).map(s => ({
      ...base, title: s.title, angle: s.angle, facts: s.facts,
      link: { label: 'My certifications', url: `${SITE}/about/certifications` }, sources: [{ title: 'My certifications', url: `${SITE}/about/certifications` }],
    })))
  }
  if (stream === 'course' || stream === 'page-course') {
    return ranked(rotate(o.courses.map(c => ({ ...c, title: `Course: ${c.title}` })), o.recent, o.date).slice(0, 6).map(c => ({
      ...base, title: c.title,
      angle: c.where === 'upcoming' ? 'A new course that is coming: what it will teach and who it is for.' : 'What a learner builds or can do after this course, who it is for, and the offer that applies.',
      facts: courseFacts({ ...c, title: c.title.replace(/^Course: /, '') }),
      link: { label: c.where === 'udemy' ? 'Course on Udemy' : 'Course', url: c.url }, sources: [{ title: c.title, url: c.url }],
    })))
  }
  if (stream === 'page-lab') {
    const labs = o.courses.filter(c => c.where === 'studio').flatMap(c => c.outcomes.slice(0, 6).map(out => ({ course: c, out, title: `Lab: ${out.slice(0, 90)}` })))
    return ranked(rotate(labs, o.recent, o.date).slice(0, 6).map(l => ({
      ...base, title: l.title, angle: `A hands-on lab in ${l.course.title}: what the learner builds in it.`,
      facts: [`The lab is part of ${l.course.title}, in the Gennoor Learning Studio.`, `In it, the learner: ${l.out}`, ...courseFacts(l.course).slice(1)],
      link: { label: 'Course', url: l.course.url }, sources: [{ title: l.course.title, url: l.course.url }],
    })))
  }
  if (stream === 'partner' || stream === 'page-partner') {
    return ranked(rotate(PARTNER_SERVICES.map(s => ({ ...s, title: `Partner: ${s.title}` })), o.recent, o.date).map(s => ({
      ...base, title: s.title, angle: 'How a company can work with Gennoor Tech as a member of the Claude Partner Network, through this service, and the next step.',
      facts: [PARTNER_LINE, PARTNER_ABOUT, `${s.title.replace(/^Partner: /, '')}: ${s.body} (${s.url})`, ...PARTNER_SERVICES.filter(x => `Partner: ${x.title}` !== s.title).map(x => `Also: ${x.title}: ${x.body}`), `Next step: ${PARTNER_NEXT.words}`],
      link: { label: 'Talk to us', url: PARTNER_NEXT.url }, sources: [{ title: 'Claude at Gennoor', url: `${SITE}/claude` }],
    })))
  }
  return []
}

/** Streams whose ideas come from our own facts. */
export const OWN_STREAMS = ['career', 'course', 'partner', 'page-course', 'page-lab', 'page-partner']
