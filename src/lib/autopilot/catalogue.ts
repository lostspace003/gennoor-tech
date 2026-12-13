import { listLmsCourses, type LmsCourse } from '@/lib/lms'
import { offerOf, priceOf } from '@/lib/lms-access'
import { COMPLIMENTARY, FACT_SHEET, PARTNER_SERVICES, UDEMY_COURSES, UPCOMING_COURSES, careerSubjects, missingRecord } from '@/data/autopilot-record'
import type { Catalogue, Subject } from './weekly'

// What the weekly plan can write about, read fresh: the owner's record (src/data/autopilot-record.ts) and the
// Learning Studio as it is now (published courses, their offer, their labs). Nothing here is invented: a course that
// is not published, an offer that is not switched on, a Udemy link nobody gave, is simply not in the list.

const SITE = 'https://gennoor.com'

const lessons = (c: LmsCourse) => c.sections.reduce((n, s) => n + s.items.length, 0)
const labs = (c: LmsCourse) => c.sections.flatMap(s => s.items).filter(i => i.type === 'lecture' && i.kind === 'lab')

/**
 * The facts of one Learning Studio course, with the offer that applies. One price in one money is the site's rule
 * (AGENTS.md, rule 5), and a post reaches India and the rest of the world alike, so a post names the offer as a
 * percent and points to the course page, where each visitor sees the price in their own money.
 */
async function courseFacts(c: LmsCourse, voice: 'I' | 'we'): Promise<string[]> {
  const price = await priceOf(c.slug).catch(() => undefined)
  const offer = price ? await offerOf(c, price).catch(() => null) : null
  const by = voice === 'I' ? 'I built' : 'We built'
  return [
    `${by} the course "${c.title}"${c.code ? ` (${c.code})` : ''} in the Gennoor Learning Studio: ${lessons(c)} lessons${labs(c).length ? `, ${labs(c).length} hands-on labs` : ''}.`,
    c.subtitle ? `What it is: ${c.subtitle}` : '',
    c.outcomes?.length ? `After it, a learner can: ${c.outcomes.slice(0, 3).join('; ')}.` : '',
    c.audience?.length ? `Who it is for: ${c.audience.slice(0, 2).join('; ')}.` : '',
    price === null ? 'The course is open at no cost: call it "complimentary".' : offer ? `The offer now: ${offer.percent}% off on the course page.` : '',
    COMPLIMENTARY.facts[0],
  ].filter(Boolean)
}

export async function liveCatalogue(): Promise<Catalogue> {
  const courses = await listLmsCourses().catch(() => [] as LmsCourse[])
  const studio = async (voice: 'I' | 'we'): Promise<Subject[]> => Promise.all(courses.map(async (c): Promise<Subject> => ({
    key: `studio-${c.slug}`, title: c.title, facts: await courseFacts(c, voice), link: { label: c.title, url: `${SITE}/studio/${c.slug}` },
  })))
  const udemy: Subject[] = UDEMY_COURSES.map(u => ({
    key: `udemy-${u.url}`, title: u.title, link: { label: `${u.title} on Udemy`, url: u.url },
    facts: [`I built the Udemy course "${u.title}".`, u.offer ? `The offer now: ${u.offer}.` : ''].filter(Boolean),
  }))
  const upcoming = (voice: 'I' | 'we'): Subject[] => UPCOMING_COURSES.map(u => ({
    key: `upcoming-${u.title}`, title: u.title, ...(u.url ? { link: { label: u.title, url: u.url } } : {}),
    facts: [`${voice === 'I' ? 'I am' : 'We are'} building a new course, "${u.title}". It comes ${u.when}.`],
  }))
  const pageLab: Subject[] = courses.flatMap(c => labs(c).slice(0, 6).map(l => ({
    key: `lab-${c.slug}-${l.title}`, title: `${l.title} (${c.title})`, link: { label: c.title, url: `${SITE}/studio/${c.slug}` },
    facts: [`In our course "${c.title}" there is a hands-on lab: "${l.title}".`, l.description ? `In the lab: ${l.description.slice(0, 300)}` : ''].filter(Boolean),
  })))
  return {
    factSheet: FACT_SHEET,
    career: careerSubjects(),
    courses: [...upcoming('I'), ...(await studio('I')), ...udemy],
    partner: PARTNER_SERVICES,
    pageCourse: await studio('we'),
    pageLab,
    pageNew: upcoming('we'),
    missing: missingRecord(),
  }
}
