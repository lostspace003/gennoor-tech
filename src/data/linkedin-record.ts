/**
 * The owner's real record, for the posts that go out from the owner's own LinkedIn profile, and what the company
 * page may say about its courses and labs.
 *
 * The owner's words (13 December 2026): the profile posts that did about thirty times better (the Claude Duet posts)
 * spoke as a person, to working AI and Microsoft people and students, about a real record. "A short fact sheet of my
 * real record (certifications, trainings, exams passed, courses built). The writer may only use those facts."
 *
 * Nothing here is written by hand that already exists elsewhere: the exams come from `credentials.ts` (the Microsoft
 * Learn transcript), the other certificates from `certifications.ts`, the courses from the Learning Studio's own
 * files. What is not in any of them (the trainings delivered) is the short list `TRAININGS` below: add a line only
 * when it is true and the owner is happy to say it in public. Never a customer's name.
 */
import { credentials, credentialsAsOf, learnStats } from './credentials'
import ai103 from './lms/ai-103.json'
import ai500 from './lms/ai-500.json'
import tocCourses from './toc-courses.json'

const SITE = 'https://gennoor.com'

/**
 * Trainings delivered, in the owner's own words: one line each, true, and with no customer named
 * ("Taught a five-day AI-102 class for an engineering team in Pune, March 2026"). Empty until the owner fills it:
 * the writer then has nothing to say about trainings, and says nothing.
 */
export const TRAININGS: string[] = []

/**
 * A course that was just put out, for the page's "new course" post: its Learning Studio slug and the day it went
 * live. A course is "new" for 30 days and is announced once.
 */
export const NEW_COURSES: { slug: string; launched: string }[] = []

const month = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** A Learning Studio course, reduced to what a post may say about it. */
export interface StudioCourse {
  slug: string; code: string; title: string; subtitle: string; level: string; url: string
  sections: number; lessons: number; labSteps: number; audience: string[]; outcomes: string[]
  /** The names of its modules, in order. */
  modules: string[]
  /** The modules that have labs, with the names of their lab steps. */
  labs: { module: string; steps: string[] }[]
}

type LmsFile = { slug: string; code?: string; title: string; subtitle?: string; level?: string; audience?: string[]; outcomes?: string[]; sections: { title: string; items: { kind?: string; type?: string; title: string }[] }[] }

const isLab = (i: { kind?: string; title: string }) => i.kind === 'lab' || /^Lab Part\b/.test(i.title)

function studioCourse(j: LmsFile): StudioCourse {
  const items = j.sections.flatMap(s => s.items)
  return {
    slug: j.slug, code: j.code || j.slug.toUpperCase(), title: j.title, subtitle: j.subtitle || '', level: j.level || '',
    url: `${SITE}/studio/${j.slug}`,
    sections: j.sections.length, lessons: items.length, labSteps: items.filter(isLab).length,
    audience: (j.audience || []).slice(0, 4), outcomes: (j.outcomes || []).slice(0, 6),
    modules: j.sections.map(s => s.title).filter(t => !/introduction|welcome|wrap|next steps/i.test(t)),
    labs: j.sections.map(s => ({ module: s.title, steps: s.items.filter(isLab).map(i => i.title).slice(0, 8) })).filter(l => l.steps.length >= 2),
  }
}

/** The Learning Studio courses the owner built and teaches. */
export const STUDIO_COURSES: StudioCourse[] = [ai103 as LmsFile, ai500 as LmsFile].map(studioCourse)

/** The instructor-led Claude courses Gennoor offers (the page may name them; the profile did not build them alone). */
export const CLAUDE_COURSES = (tocCourses as { slug: string; title: string; domain: string; days: number; tagline: string; audience: string }[])
  .map(c => ({ slug: c.slug, title: c.title, domain: c.domain, days: c.days, tagline: c.tagline, audience: c.audience, url: `${SITE}/claude/courses/${c.slug}` }))

/** Other certificates, beyond the Microsoft Learn transcript (from `certifications.ts`, kept here as plain words). */
const OTHER_CERTS = [
  'Microsoft Certified Trainer (MCT) every year since 2022',
  'AI CERTs Certified Trainer (April 2026)',
  'AI CERTs AI+ Executive, AI+ Security Level 1 and AI+ Security Level 2 (April 2026)',
  'Microsoft Applied Skill: Streamline Business Workflows with AI Chat',
]

/**
 * The fact sheet, one fact to a line. This is ALL the profile writer may say about the owner. Short on purpose:
 * every line is something the owner could show a certificate or a page for.
 */
export function factSheet(): string {
  const byDate = [...credentials].sort((a, b) => b.earned.localeCompare(a.earned))
  return [
    `THE OWNER'S REAL RECORD (as of ${month(credentialsAsOf)}). About yourself, say only what is on this list.`,
    `- Runs Gennoor Tech, an AI training company in Mumbai. Gennoor is Certified in the Claude Partner Network.`,
    `- ${learnStats.examsPassed} Microsoft and GitHub exams passed. Microsoft Learn: ${learnStats.learningHours} hours, ${learnStats.modules} modules, ${learnStats.learningPaths} learning paths.`,
    ...OTHER_CERTS.map(c => `- ${c}.`),
    `- Active certifications, newest first (exam code, name, level, when passed):`,
    ...byDate.map(c => `  - ${c.code} ${c.name} (${c.issuer}, ${c.level}), ${month(c.earned)}`),
    `- Courses built and taught in the Gennoor Learning Studio:`,
    ...STUDIO_COURSES.map(c => `  - ${c.title}: ${c.lessons} lessons in ${c.sections} sections, ${c.labSteps} hands-on lab steps, level ${c.level}. ${c.url}`),
    ...(TRAININGS.length ? ['- Trainings delivered:', ...TRAININGS.map(t => `  - ${t}`)] : ['- Trainings delivered: none listed. Say nothing about trainings delivered, numbers of learners or classes.']),
  ].join('\n')
}

/** The exam codes on the record, so a career post can be checked against it. */
export const RECORD_CODES = new Set(credentials.map(c => c.code.toUpperCase()))
