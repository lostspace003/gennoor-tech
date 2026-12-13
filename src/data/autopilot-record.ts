/**
 * What the LinkedIn autopilot may say about the owner and about what we sell, and nothing else.
 *
 * The owner's words (13 December 2026): "i need variety and planning and everything automated but follow the rules";
 * "promote udemy courses and also my courses on website new one that will come and old one thaat are available. some
 * times complemtary some times paid"; "i am also claude partner network so how can companies engage with us".
 *
 * The writer is given ONLY these facts (plus, for a news post, the facts of the story). Every line here is either
 * read from data the site already keeps (credentials.ts, the Learning Studio, the Claude page) or written in by
 * the owner. An empty list means "the owner has not given this yet": the autopilot does not invent it, it skips that
 * kind of post and asks by email (`missingRecord`).
 *
 * The owner adds trainings, new certifications and upcoming courses in the admin centre (Autopilot, My record;
 * src/lib/autopilot/record.ts), and the catalogue reads them with this file. A line added here is for what the site
 * already keeps, with where it comes from. Nothing private, no customer's name.
 */
import { credentials, learnStats, credentialsAsOf } from '@/data/credentials'
// The tier line, word for word. The same words as TIER_LINE in src/components/ClaudePartner.tsx (scripts/autopilot-week-check.ts checks it).
import { PARTNER_LINE as TIER_LINE } from '@/lib/writing-rules'
import type { Subject } from '@/lib/autopilot/weekly'
export type { Subject }

// ---- Career and certification (the owner's own record) -------------------------------------------------------------

const byDate = [...credentials].sort((a, b) => b.earned.localeCompare(a.earned))
const month = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const TRANSCRIPT = { label: 'My Microsoft Learn transcript', url: 'https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab' }

/** The short fact sheet every profile post is written from. Numbers come from the Microsoft Learn transcript. */
export const FACT_SHEET: string[] = [
  `I am a Microsoft Certified Trainer (MCT) since ${learnStats.mctSince}.`,
  `I have passed ${learnStats.examsPassed} Microsoft exams (Microsoft Learn transcript, ${month(credentialsAsOf)}).`,
  `I hold ${credentials.length} active Microsoft and GitHub certifications, among them ${credentials.filter(c => c.headline).map(c => `${c.code} ${c.name}`).join(', ')}.`,
  `On Microsoft Learn I have completed ${learnStats.modules} modules and ${learnStats.learningPaths} learning paths, about ${learnStats.learningHours} hours of learning.`,
  // Active on the owner's Credly (owner, 13 December 2026: 3, not 4).
  'I hold 3 active Claude certifications from Anthropic.',
  `I founded Gennoor Tech, an AI training company in Mumbai. ${TIER_LINE}`,
  'I built the AI-103 and AI-500 courses in the Gennoor Learning Studio.',
]

/** One career post each: the most recent exams first, then the milestones. */
export function careerSubjects(): Subject[] {
  const recent = byDate.slice(0, 8).map((c): Subject => ({
    key: `cert-${c.code}`,
    title: `I passed ${c.code} (${c.name})`,
    facts: [`I passed ${c.code}, ${c.issuer} Certified: ${c.name} (${c.level}), in ${month(c.earned)}.`, ...(c.courses?.length ? [`It is linked to my ${c.courses.map(s => s.toUpperCase()).join(' and ')} course in the Gennoor Learning Studio.`] : [])],
    link: TRANSCRIPT,
  }))
  return [
    ...recent,
    { key: 'mct', title: `Teaching as a Microsoft Certified Trainer since ${learnStats.mctSince}`, facts: [FACT_SHEET[0], FACT_SHEET[1]], link: TRANSCRIPT },
    { key: 'learn-stats', title: `${learnStats.examsPassed} Microsoft exams and what it took`, facts: [FACT_SHEET[1], FACT_SHEET[3]], link: TRANSCRIPT },
    ...TRAININGS_DELIVERED.map((t, i): Subject => ({ key: `training-${i}`, title: t, facts: [t] })),
  ]
}

/**
 * Trainings the owner delivered, in words the owner approves: no customer's name. Kept empty: the owner types them in
 * My record in the admin centre (the partnership emails name customers, and a customer is never named in a post).
 */
export const TRAININGS_DELIVERED: string[] = []

// ---- Courses ---------------------------------------------------------------------------------------------------------
//
// No list is kept here: the autopilot finds the courses itself, on Udemy and in the Learning Studio, published and on
// the way (`lib/autopilot/discover.ts`, read by `lib/autopilot/catalogue.ts`).

/** The page where anyone can ask for complimentary access to up to two Learning Studio courses (lib/complimentary.ts). */
export const COMPLIMENTARY = { label: 'Ask for complimentary access', url: 'https://gennoor.com/complimentary-access', facts: ['Anyone can ask for complimentary access to up to two Learning Studio courses on gennoor.com/complimentary-access. We approve each request by hand.'] }

// ---- Claude Partner Network: how a company can work with us ---------------------------------------------------------
//
// From the Claude page of the site (src/app/claude/page.tsx, "What we do with Claude") and the certification prep
// (src/data/claude-certifications.ts). The tier line is used word for word.

export const PARTNER_SERVICES: Subject[] = [
  { key: 'partner-team-training', title: 'Claude training for your team', link: { label: 'Claude at Gennoor', url: 'https://gennoor.com/claude' },
    facts: [TIER_LINE, 'We run live sessions on Claude for everyday work, Claude Cowork and Claude Code, built around what the team actually does.', 'A company starts by telling us what its people do every day; we suggest where Claude helps first (gennoor.com/contact).'] },
  { key: 'partner-custom-course', title: 'A custom Claude course around one of your processes', link: { label: 'Training for organizations', url: 'https://gennoor.com/training' },
    facts: [TIER_LINE, 'We build a custom course that teaches a company\'s people to automate a process they run, using Claude.', 'A company picks one recurring workflow; the course is built around it.'] },
  { key: 'partner-cert-prep', title: 'Getting your team Claude certified', link: { label: 'Claude certification prep', url: 'https://gennoor.com/claude/certifications' },
    facts: [TIER_LINE, 'Anthropic has four official Claude certifications.', 'For each one we have a guide and a practice exam, with the reasoning behind every answer explained.'] },
  { key: 'partner-use-case-courses', title: 'Claude courses by use case', link: { label: 'Claude courses', url: 'https://gennoor.com/studio?company=Claude' },
    facts: [TIER_LINE, 'Our Claude courses in the Learning Studio are organised around problems people face at work, by line of work: software, data, documents, customer support, sales, compliance and more.'] },
]

/** Where the owner types their record in the admin centre (src/lib/autopilot/record.ts). */
export const RECORD_PLACE = 'Admin centre, Autopilot, My record'

/**
 * What the owner still has to give, for the email that asks. `udemy` says whether the Udemy courses could be read;
 * `trainings` is how many trainings the owner has typed in My record.
 */
export function missingRecord(udemy: 'ok' | 'no-token' | 'failed' = 'ok', trainings = 0): string[] {
  return [
    udemy === 'no-token' ? 'The Udemy instructor token, so the autopilot can find your Udemy courses itself: make it on Udemy (Instructor, Tools, API) and set it on the website as UDEMY_INSTRUCTOR_TOKEN. Until then, Udemy courses are left out.' : '',
    udemy === 'failed' ? 'Udemy did not answer with the instructor token (it may have expired). The courses found last time are used until it does.' : '',
    !TRAININGS_DELIVERED.length && !trainings ? `Trainings you have delivered, in words you are happy to see in a post (no customer names). Add them in ${RECORD_PLACE}.` : '',
  ].filter(Boolean)
}
