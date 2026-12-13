import type { Config, HistoryEntry, PostType, TargetKey, TopicIdea, WatchedCourse, WatchedCredential } from './types'
import { APPLIED_SKILLS, CERTIFICATIONS, LEARNING, WEBSITE } from '@/data/fact-sheet'

// The weekly plan (owner, 13 December 2026: "i need variety and planning and everything automated but follow the
// rules"). Pure functions, so `npx tsx scripts/autopilot-check.ts` can run every rule without a network.
//
// - The profile posts 3 or 4 times a week and rotates four kinds of post: a course, the Claude Partner Network, a career
//   or certification moment, and the news (at most one post in three, and always "what I would do about it"). Never the
//   same kind twice in a row.
// - The company page stops the daily news. It reposts each profile post with one line, and writes 2 or 3 posts of its
//   own in a "we" voice: a course, a lab, a new course.
// - Something new on a watched source (a course on the website, the Learning Studio or Udemy, a certification on the
//   transcript) takes the next post of its kind.

export const SITE = 'https://gennoor.com'

export const PROFILE_TYPES: PostType[] = ['course', 'partner', 'career', 'news']
export const PAGE_TYPES: PostType[] = ['page-course', 'page-lab', 'page-new-course']

export const TYPE_LABEL: Record<PostType, string> = {
  career: 'Career and certification', course: 'My courses', partner: 'Claude Partner Network', news: 'News, and what I would do',
  'page-course': 'Page: a course', 'page-lab': 'Page: a lab', 'page-new-course': 'Page: a new course',
}

/**
 * The next kind of profile post. Never the kind of the post before it, and never news if one of the last two posts was
 * news (so at most one post in any three is news). `prefer` (a new course or a new certification) wins when allowed.
 */
export function nextProfileType(prev: PostType[], prefer?: PostType, skip: PostType[] = []): PostType {
  const last = prev[prev.length - 1]
  const recent = prev.slice(-2)
  const allowed = (t: PostType) => t !== last && !skip.includes(t) && !(t === 'news' && recent.includes('news'))
  if (prefer && PROFILE_TYPES.includes(prefer) && allowed(prefer)) return prefer
  const start = last && PROFILE_TYPES.includes(last) ? PROFILE_TYPES.indexOf(last) + 1 : 0
  for (let i = 0; i < PROFILE_TYPES.length; i++) {
    const t = PROFILE_TYPES[(start + i) % PROFILE_TYPES.length]
    if (allowed(t)) return t
  }
  return PROFILE_TYPES.find(t => t !== last && t !== 'news' && !skip.includes(t)) || 'partner'
}

/** The next kind of page post: a new course when one is waiting, otherwise a course and a lab in turn. */
export function nextPageType(prev: PostType[], newCourseWaiting: boolean, labsAvailable: boolean): PostType {
  if (newCourseWaiting) return 'page-new-course'
  const last = prev[prev.length - 1]
  if (!labsAvailable) return 'page-course'
  return last === 'page-course' ? 'page-lab' : 'page-course'
}

/** The times of the coming days, from the weekly settings: each date from `from` for `days` days, in order. */
export function weekTimes(dates: { date: string; dow: number }[], cfg: Pick<Config, 'profileWeek' | 'pageWeek'>): { date: string; time: string; channel: TargetKey }[] {
  const out: { date: string; time: string; channel: TargetKey }[] = []
  for (const d of dates) {
    for (const p of cfg.profileWeek || []) if (p.dow === d.dow) out.push({ date: d.date, time: p.time, channel: 'member' })
    for (const p of cfg.pageWeek || []) if (p.dow === d.dow) out.push({ date: d.date, time: p.time, channel: 'organization' })
  }
  return out.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
}

// ---- Subjects ---------------------------------------------------------------------------------------------------------

const daysAgo = (iso: string | undefined, now: Date) => (iso ? (now.getTime() - Date.parse(iso)) / 86_400_000 : Infinity)

/** Among courses with the same turn, the ones people can enrol in come first: the Learning Studio and Udemy. */
const SOURCE_RANK: Record<WatchedCourse['source'], number> = { studio: 0, udemy: 1, 'claude-cert': 2, 'claude-course': 3 }

/** A new course not yet announced on this channel, oldest first. */
export const waitingNew = (courses: WatchedCourse[], channel: TargetKey) =>
  courses.filter(c => c.isNew && !c.newAnnounced?.[channel]).sort((a, b) => a.firstSeen.localeCompare(b.firstSeen))

/**
 * The course to promote: a new one first, then the one promoted longest ago (never promoted comes first). `taken`
 * holds courses already given to another post in the plan, so a week does not promote one course twice.
 */
export function pickCourse(courses: WatchedCourse[], channel: TargetKey, taken: Set<string>, now: Date): WatchedCourse | undefined {
  const fresh = waitingNew(courses, channel).find(c => !taken.has(c.id))
  if (fresh) return fresh
  return [...courses].filter(c => !taken.has(c.id))
    .sort((a, b) => daysAgo(b.lastPromoted, now) - daysAgo(a.lastPromoted, now) || SOURCE_RANK[a.source] - SOURCE_RANK[b.source] || a.firstSeen.localeCompare(b.firstSeen) || a.id.localeCompare(b.id))[0]
}

/** Which offer a course post talks about: the course's real offers, taking turns ("some times complementary some times paid"). */
export function pickOffer(c: WatchedCourse): 'paid' | 'complimentary' | 'open' | undefined {
  const offers = c.offers
  if (!offers.length) return undefined
  if (offers.length === 1) return offers[0]
  return offers.find(o => o !== c.lastOffer) || offers[0]
}

/** The Claude Partner Network services, as the website describes them (src/app/claude/page.tsx). */
export const PARTNER_SERVICES: { key: string; title: string; facts: string[]; url: string }[] = [
  { key: 'team-training', title: 'Claude training for teams', url: `${SITE}/claude`,
    facts: ['Gennoor runs live sessions on Claude for everyday work, Claude Cowork and Claude Code, built around what a team actually does.'] },
  { key: 'custom-course', title: 'Custom Claude courses', url: `${SITE}/training`,
    facts: ['Gennoor builds a custom course that teaches a company\'s people to automate a process they run, using Claude.'] },
  { key: 'automation', title: 'Automation built with Claude', url: `${SITE}/claude`,
    facts: ['Gennoor builds automations for companies with Claude, and trains the team that will run them.'] },
  { key: 'instructor-led', title: 'Instructor-led Claude courses', url: `${SITE}/claude`,
    facts: ['Gennoor runs instructor-led Claude courses in two areas: Automation with Claude and Agentic Cybersecurity.', 'Examples: Certificate Renewal Automation with Claude, HR Hiring Flow Automation with Claude, Terraform and GitHub Automation with Claude, Agentic AI Vulnerability Management.'] },
  { key: 'use-case-courses', title: 'Claude courses by use case', url: `${SITE}/studio?company=Claude`,
    facts: ['The Gennoor Learning Studio has Claude courses built around the problems people face at work, organised by domain.'] },
  { key: 'cert-prep', title: 'Claude certification prep', url: `${SITE}/claude/certifications`,
    facts: ['The Gennoor website has prep courses for four Claude certifications: CCAS-F (Associate, Foundations), CCDV-F (Developer, Foundations), CCAR-F (Architect, Foundations) and CCAR-P (Architect, Professional).'] },
]

const PARTNER_ENGAGE = [
  'Gennoor is Certified in the Claude Partner Network.',
  'How a company works with Gennoor on Claude: training for its teams, a custom course around one of its own processes, or an automation built with Claude. It starts with a conversation through the Claude page or the contact page on gennoor.com (the link goes in the first comment).',
]

/** Career and certification moments from the fact sheet, taking turns. A certification found since gets its own post first. */
export const CAREER_ANGLES: { key: string; title: string; facts: () => string[] }[] = [
  { key: 'counts', title: 'What 27 certifications taught me', facts: () => [`${LEARNING.activeCertifications} active Microsoft and GitHub certifications and ${LEARNING.examsPassed} exams passed, on my Microsoft Learn transcript.`, `${LEARNING.modules} learning modules and ${LEARNING.learningPaths} learning paths completed, about ${LEARNING.hours} hours.`] },
  { key: 'agentic', title: 'The agentic AI certifications I hold', facts: () => certFacts(['AB-100', 'AI-500', 'AI-103', 'AB-620', 'GH-600', 'AB-410']) },
  { key: 'data', title: 'Data and AI: the Fabric and SQL certifications', facts: () => certFacts(['DP-700', 'DP-600', 'DP-800', 'PL-300', 'DP-420']) },
  { key: 'mct', title: 'Teaching as a Microsoft Certified Trainer', facts: () => [WEBSITE[0], WEBSITE[2], WEBSITE[4]] },
  { key: 'leadership', title: 'AI for business leaders: AB-730 and AB-731', facts: () => certFacts(['AB-730', 'AB-731']) },
  { key: 'applied-skills', title: 'Microsoft Applied Skills', facts: () => APPLIED_SKILLS.map(a => `Microsoft Applied Skills earned ${a.earned}: ${a.title}.`) },
  { key: 'first-to-now', title: 'From my first certification in 2022 to now', facts: () => [...certFacts(['DP-100']), ...certFacts(['DP-420']), `${LEARNING.activeCertifications} active certifications today.`] },
  { key: 'devops', title: 'DevOps and GitHub Copilot', facts: () => certFacts(['AZ-400', 'GH-300', 'GH-900', 'AZ-204']) },
]
function certFacts(codes: string[]): string[] {
  return codes.map(c => CERTIFICATIONS.find(x => x.code === c)).filter(Boolean).map(c => `I earned ${c!.code} (${c!.title}) on ${c!.earned}.`)
}

/** The subject that was used longest ago among `keys`, judging by the history. */
export function leastRecent(keys: string[], history: HistoryEntry[], prefix: string): string {
  const last = (k: string) => [...history].reverse().find(h => h.subject === `${prefix}:${k}`)?.at || ''
  return [...keys].sort((a, b) => last(a).localeCompare(last(b)) || keys.indexOf(a) - keys.indexOf(b))[0]
}

// ---- Topics -----------------------------------------------------------------------------------------------------------

const OFFER_FACT: Record<string, string> = {
  paid: 'It is a paid course. The price is on the course page, in the reader\'s own money.',
  complimentary: 'Complimentary access: anyone new to the Learning Studio can ask for up to 2 courses in full, with nothing to pay, at gennoor.com/complimentary-access. A code is emailed for each course, usually within one working day.',
  open: 'The course is open to read on the website.',
}

/** The topic of a course post (profile or page). */
export function courseTopic(c: WatchedCourse, type: PostType, offer?: string): TopicIdea {
  const isNew = type === 'page-new-course' || !!c.isNew
  const where = c.source === 'udemy' ? 'on Udemy' : c.source === 'studio' ? 'in the Gennoor Learning Studio' : 'on the Gennoor website'
  const offerFact = offer ? (c.source === 'udemy' ? (offer === 'complimentary' ? 'There is complimentary access to this Udemy course (see the link in the first comment).' : 'It is a paid course on Udemy.') : OFFER_FACT[offer]) : ''
  return {
    title: `${isNew ? 'New: ' : ''}${c.title}`,
    angle: `${isNew ? 'A new course' : 'A course'} ${where}: ${c.title}.`,
    format: type, date: c.firstSeen.slice(0, 10),
    facts: [`Course name (use exactly): ${c.title}${c.code ? ` (${c.code})` : ''}.`, `Where: ${where}.`, ...(isNew ? ['It is new: just published.'] : []), ...c.facts, ...(offerFact ? [offerFact] : [])],
    sources: [{ title: c.title, url: offer === 'complimentary' && c.source !== 'udemy' ? `${SITE}/complimentary-access` : c.url }],
  }
}

/** The topic of a lab post (the company page). */
export function labTopic(c: WatchedCourse, lab: string): TopicIdea {
  return {
    title: `Lab: ${lab}`, angle: `A hands-on lab from ${c.title}: ${lab}.`, format: 'page-lab', date: c.firstSeen.slice(0, 10),
    facts: [`The lab (use the title exactly): ${lab}.`, `It is part of the course ${c.title}${c.code ? ` (${c.code})` : ''} in the Gennoor Learning Studio.`, 'In the Learning Studio the labs are run on camera, step by step.', ...c.facts.slice(0, 3)],
    sources: [{ title: c.title, url: c.url }],
  }
}

export function partnerTopic(key: string): TopicIdea {
  const s = PARTNER_SERVICES.find(x => x.key === key) || PARTNER_SERVICES[0]
  return { title: `Claude Partner Network: ${s.title}`, angle: `How companies can work with Gennoor on Claude: ${s.title}.`, format: 'partner', facts: [...PARTNER_ENGAGE, ...s.facts], sources: [{ title: s.title, url: s.url }] }
}

export function careerTopic(key: string, credential?: WatchedCredential): TopicIdea {
  if (credential) {
    return {
      title: `Certified: ${credential.title}`, angle: `I just earned ${credential.code ? `${credential.code}, ` : ''}${credential.title}.`, format: 'career', date: credential.earned,
      facts: [`I earned ${credential.code ? `${credential.code} (${credential.title})` : credential.title} on ${credential.earned}. It is on my Microsoft Learn transcript.`, `With it I hold ${LEARNING.activeCertifications}+ active Microsoft and GitHub certifications.`],
      sources: [{ title: 'My Microsoft Learn transcript', url: 'https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab' }],
    }
  }
  const a = CAREER_ANGLES.find(x => x.key === key) || CAREER_ANGLES[0]
  return { title: a.title, angle: a.title, format: 'career', facts: a.facts(), sources: [{ title: 'My certifications', url: `${SITE}/about/certifications` }] }
}

/** What each kind of post is for: given to the writer with the facts. */
export const TYPE_BRIEF: Record<PostType, string> = {
  career: 'A career or certification post, as me. One moment or one lesson from my own path: what I earned or learned, what it took, what it changed in how I work or teach, and one thing a peer preparing for the same could do. Never a list of all my certifications.',
  course: 'A post about one of my courses, as me. Who it is for, the one thing they will be able to do after it, and why I built it. If the facts give an offer (paid, or complimentary access), say it plainly in one sentence. End with a clear next step: the link is in the first comment.',
  partner: 'A Claude Partner Network post, as me. Say what companies can do with Gennoor on Claude, through the one service in the facts: who it is for, what they get, how to start (a conversation; the link is in the first comment). Carry the sentence "Gennoor is Certified in the Claude Partner Network." word for word.',
  news: 'A news post, as me. In one or two lines, what happened (from the facts). Then the heart of the post: what I would do about it this week, as a practitioner, in two to four concrete steps or decisions ("Here is what I would do"). End with one specific question to peers.',
  'page-course': 'A company page post about one course, in our "we" voice: who it is for, what they will be able to do, the offer if the facts give one. The link is in the first comment.',
  'page-lab': 'A company page post about one hands-on lab, in our "we" voice: what the learner builds in it, step by step, and the course it is part of. The link is in the first comment.',
  'page-new-course': 'A company page post announcing a new course, in our "we" voice: what it is, who it is for, what they will be able to do, the offer if the facts give one. The link is in the first comment.',
}
