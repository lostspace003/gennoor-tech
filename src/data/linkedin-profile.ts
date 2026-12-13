/**
 * The owner's real record, for the posts on the owner's own LinkedIn profile, and the real offers for course and
 * Claude Partner posts. The writer of a profile post may say about the owner ONLY what is here
 * (owner, 13 December 2026: "a short fact sheet of my real record ... the writer may only use those facts").
 *
 * Where each fact comes from:
 * - Microsoft and GitHub certifications, exams passed, learning hours, MCT since: `src/data/credentials.ts`, read
 *   from the public Microsoft Learn transcript.
 * - Other certifications: `src/data/certifications.ts`, each with its certificate file.
 * - Background: the "Instructor background" on /about/certifications.
 * - The Claude Partner line and services: `src/components/ClaudePartner.tsx` and /claude.
 *
 * EMPTY UNTIL THE OWNER GIVES THEM. Never fill these from memory or from a model:
 * - `UDEMY_COURSES`: course names, links and the offer of each.
 * - `UPCOMING_COURSES`: website courses that are not out yet.
 * - `TRAININGS`: trainings delivered that may be named in public (never a customer's name).
 * - `EXTRA_RECORD`: anything else true about the owner (for example Claude certifications, with where they can be checked).
 *
 * No imports from the server, so it loads anywhere (the checks read it with no network).
 */
import { credentials, credentialsAsOf, courseNames, learnStats, monthYear, type Credential } from '@/data/credentials'
import { certifications } from '@/data/certifications'

export const SITE = 'https://gennoor.com'

/** The Claude Partner line, word for word (AGENTS.md, rule 5). */
export const PARTNER_LINE = 'Gennoor is Certified in the Claude Partner Network.'

/** A Udemy course of the owner's. `offer` is what applies now, in the owner's words ("coupon ... until ..."), or ''. */
export interface UdemyCourse { title: string; url: string; offer: string }
export const UDEMY_COURSES: UdemyCourse[] = []

/** A website course that is not out yet. `when` as the owner said it ("January 2027"), or '' for "coming soon". */
export interface UpcomingCourse { title: string; when: string; about: string; url?: string }
export const UPCOMING_COURSES: UpcomingCourse[] = []

/** Trainings delivered, as they may be said in public. Never a customer's name. */
export const TRAININGS: string[] = []

/** Anything else true about the owner, one plain sentence each, with where it can be checked. */
export const EXTRA_RECORD: string[] = []

/** Complimentary access to the Learning Studio, as the site describes it (/studio, /complimentary-access). */
export const COMPLIMENTARY = {
  url: `${SITE}/complimentary-access`,
  words: 'Complimentary access: anyone can ask to try up to two Learning Studio courses in full, with nothing to pay. A code for each course is emailed, usually within one working day.',
}

/** How a company can work with Gennoor as a member of the Claude Partner Network (the services on /claude). */
export const PARTNER_SERVICES: { title: string; body: string; url: string }[] = [
  { title: 'Claude training for teams', body: 'Live sessions on Claude for everyday work, Claude Cowork and Claude Code, built around what the team actually does.', url: `${SITE}/workshops/claude-cowork` },
  { title: 'Custom Claude courses', body: 'A custom course that teaches people to automate a process they run, using Claude.', url: `${SITE}/training` },
  { title: 'Claude courses by use case', body: 'Courses in the Learning Studio built around the problems people face at work, organised by domain.', url: `${SITE}/studio?company=Claude` },
  { title: 'Claude certification prep', body: 'Preparation for the official Claude certifications, with practice exams inside each course.', url: `${SITE}/claude/certifications` },
]
/** The one next step for a company. */
export const PARTNER_NEXT = { words: 'Tell us what your people do every day, and we suggest where Claude helps first.', url: `${SITE}/contact` }
export const PARTNER_ABOUT = 'The Claude Partner Network is how Anthropic works with the firms that put Claude into production for customers. Partners advance through Certified, Select, Preferred, and Global Premier tiers.'

const credLine = (c: Credential) => `${c.code} ${c.name} (${c.issuer} ${c.level === 'Certification' ? 'certification' : c.level}), earned ${monthYear(c.earned)}`
const BACKGROUND = [
  'Ten years teaching engineering, then a move into enterprise AI and cloud training.',
  'Since 2021: training and programs for teams on Azure, AI and DevOps, including government and financial-sector programs.',
]
const OTHER_CERTS = certifications.filter(c => c.issuer !== 'Microsoft' && c.issuer !== 'GitHub' && c.pdfPath)

/** The fact sheet a profile writer is given. Every line is something the site already shows and can be checked. */
export function myRecord(): string {
  return [
    'MY RECORD (the only facts about me you may use; nothing else about me is true for this post)',
    `- Microsoft Certified Trainer since ${learnStats.mctSince}.`,
    `- On Microsoft Learn, as of ${monthYear(credentialsAsOf)}: ${learnStats.examsPassed} exams passed, ${learnStats.learningHours} learning hours, ${credentials.length} active Microsoft and GitHub certifications.`,
    `- Active certifications (code, name, level, when earned):\n${credentials.map(c => `  - ${credLine(c)}`).join('\n')}`,
    OTHER_CERTS.length ? `- Other certifications: ${OTHER_CERTS.map(c => `${c.name} (${c.issuer}, ${c.dateEarned})`).join('; ')}.` : '',
    `- Courses I built and teach in the Gennoor Learning Studio: ${Object.values(courseNames).join(', ')}.`,
    ...BACKGROUND.map(b => `- ${b}`),
    `- My company: ${PARTNER_LINE}`,
    ...TRAININGS.map(t => `- Training: ${t}`),
    ...UDEMY_COURSES.map(u => `- My Udemy course: ${u.title}`),
    ...EXTRA_RECORD.map(x => `- ${x}`),
  ].filter(Boolean).join('\n')
}

/** One career idea: a fact from the record and what the post is about. */
export interface CareerSeed { title: string; angle: string; facts: string[] }

/**
 * The career and certification posts the record supports, newest first. Each title is fixed, so the autopilot's
 * history can tell which were used lately and rotate to the others.
 */
export function careerSeeds(): CareerSeed[] {
  const byDate = [...credentials].sort((a, b) => b.earned.localeCompare(a.earned))
  const seeds: CareerSeed[] = byDate.map(c => ({
    title: `Career: ${c.code} ${c.name}`,
    angle: `I hold ${c.code} (${c.name}). What the certification shows about the work, and the one piece of advice I would give someone sitting it next.`,
    facts: [credLine(c)],
  }))
  const ai102 = credentials.find(c => c.code === 'AI-102'), ai103 = credentials.find(c => c.code === 'AI-103')
  if (ai102 && ai103) seeds.push({ title: 'Career: from AI-102 to AI-103', angle: 'I passed AI-102 in 2022 and AI-103 in 2026. What changed between the two exams, and what an AI-102 holder should do now.', facts: [credLine(ai102), credLine(ai103)] })
  seeds.push(
    { title: 'Career: exams passed and hours on Microsoft Learn', angle: `${learnStats.examsPassed} exams and ${learnStats.learningHours} learning hours on Microsoft Learn: how I keep up, and the habit I would suggest to a student.`, facts: [`${learnStats.examsPassed} exams passed and ${learnStats.learningHours} learning hours on Microsoft Learn, as of ${monthYear(credentialsAsOf)}`] },
    { title: 'Career: Microsoft Certified Trainer', angle: `Microsoft Certified Trainer since ${learnStats.mctSince}: what the role asks of me, and what teaching the official courses taught me about learning.`, facts: [`Microsoft Certified Trainer since ${learnStats.mctSince}`] },
    { title: 'Career: from teaching engineering to AI training', angle: 'Ten years teaching engineering before AI and cloud training: what carried over, and what a student moving into AI can learn from it.', facts: BACKGROUND },
    { title: 'Career: building my own certification courses', angle: `Why I built my own courses (${Object.values(courseNames).join(', ')}) around one project that grows module by module, and what a learner gets from that.`, facts: [`Courses I built: ${Object.values(courseNames).join(', ')}`] },
  )
  return seeds
}
