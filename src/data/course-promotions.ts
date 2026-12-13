import ai103 from '@/data/lms/ai-103.json'
import ai500 from '@/data/lms/ai-500.json'
import { courses as academyCourses } from '@/data/academy/courses'

/**
 * The courses the LinkedIn autopilot may promote (owner, 13 December 2026): "i also want to promote udemy courses and
 * also my courses on website new one that will come and old one thaat are available. some times complemtary some
 * times paid".
 *
 * Only what is real: a course that exists (or is announced, for "upcoming"), its own link, and an offer the owner
 * has really made. A post says the offer exactly as `text` here says it, and nothing else about price. A course with
 * no offer is promoted without a word about price.
 *
 * The rule "nothing free, no price" (AGENTS.md, rule 5; writing-rules.ts, TRUTH) still holds everywhere else. It is
 * lifted only for a course post that carries an offer from this file.
 *
 *   UDEMY: empty until the owner gives the course names, their links and any coupon. Never guess a Udemy link.
 *   UPCOMING: empty until the owner gives the name and when it opens.
 *   LABS: empty until the owner names the labs to promote and their links.
 */

export interface Offer {
  kind: 'complimentary' | 'paid'
  /** Exactly what a post may say about it, for example "Complimentary access: ask on the page, up to two courses, a code by email." */
  text: string
  /** The last day the offer holds (YYYY-MM-DD). After it, the offer is not used. */
  until?: string
  /** A link for this offer, when it is not the course's own link (a coupon link, the complimentary-access page). */
  url?: string
}

export interface CoursePromo {
  key: string
  where: 'udemy' | 'website'
  /** A course or a lab (a hands-on exercise the company page can post about). */
  type: 'course' | 'lab'
  title: string
  status: 'available' | 'upcoming'
  /** For "upcoming": when it opens, in words ("January 2027"). */
  opens?: string
  /** The course's own page. Goes in the first comment, never in the post. */
  url: string
  level?: string
  /** One plain sentence each: who it is for, what they can do after it. */
  forWho?: string
  outcome?: string
  /** Real offers only. A post takes them in turn, so it is sometimes complimentary and sometimes paid. */
  offers?: Offer[]
}

const SITE = 'https://gennoor.com'

/** Complimentary access to the Learning Studio is a real offer: /complimentary-access (owner, 27 November 2026). */
const COMPLIMENTARY_STUDIO: Offer = {
  kind: 'complimentary',
  text: 'Complimentary access is available: ask on the complimentary access page for up to two Learning Studio courses, and a code comes by email once the request is approved.',
  url: `${SITE}/complimentary-access`,
}
/** The paid offer, said without an amount: a LinkedIn post cannot know the reader's country (AGENTS.md: one price, in the visitor's own money). */
const PAID_STUDIO: Offer = { kind: 'paid', text: 'It is a paid course on the Gennoor Learning Studio; the price is shown on the course page in your own currency.' }

/** Udemy courses. Fill in from the owner's list: title, link, level, offers (a coupon is an offer, with its end date). */
export const UDEMY: CoursePromo[] = []

/** Courses that will come. Fill in from the owner: title, when it opens, its page or the page to register interest. */
export const UPCOMING: CoursePromo[] = []

/** Labs the company page may post about. Fill in from the owner: title, link, what it practises. */
export const LABS: CoursePromo[] = []

type Lms = { slug: string; title: string; subtitle: string; level: string; audience?: string[] | string }
const studio = (c: Lms): CoursePromo => ({
  key: `studio-${c.slug}`, where: 'website', type: 'course', title: c.title, status: 'available',
  url: `${SITE}/studio/${c.slug}`, level: c.level, outcome: c.subtitle,
  offers: [COMPLIMENTARY_STUDIO, PAID_STUDIO],
})

/** The website's courses that exist today: the Learning Studio and the Academy (only those marked available). */
export function websiteCourses(): CoursePromo[] {
  const lms = [ai103, ai500].map(c => studio(c as Lms))
  const academy = academyCourses.filter(c => c.status === 'available').map((c): CoursePromo => ({
    key: `academy-${c.slug}`, where: 'website', type: 'course', title: c.title, status: 'available',
    url: `${SITE}/academy/courses/${c.slug}`, level: c.level, forWho: c.whoThisIsFor?.split(/(?<=\.)\s/)[0], outcome: c.hookSentence,
  }))
  const soon = academyCourses.filter(c => c.status === 'coming-soon').map((c): CoursePromo => ({
    key: `academy-${c.slug}`, where: 'website', type: 'course', title: c.title, status: 'upcoming', opens: c.availableFrom,
    url: `${SITE}/academy/courses/${c.slug}`, level: c.level, outcome: c.hookSentence,
  }))
  return [...lms, ...academy, ...soon]
}

/** Everything that may be promoted. */
export const allPromotions = (): CoursePromo[] => [...UPCOMING, ...UDEMY, ...websiteCourses(), ...LABS]

/** The offers of a course that still hold on `today` (YYYY-MM-DD). */
export const liveOffers = (p: CoursePromo, today: string) => (p.offers || []).filter(o => !o.until || o.until >= today)
