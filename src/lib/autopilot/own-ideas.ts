import { credentials, learnStats } from '@/data/credentials'
import { CLAUDE_COURSES, NEW_COURSES, STUDIO_COURSES, TRAININGS } from '@/data/linkedin-record'
import type { TopicIdea } from './types'

// The ideas for the owner's career and learning posts and for the company page's course posts come from our own
// record and catalogue (src/data/linkedin-record.ts), never from a web search: the writer may say only what is there
// (owner, 13 December 2026). Pure, so `scripts/autopilot-check.ts` can run it.

/** How long one exam, course or lab rests after a post about it. */
const REST_DAYS: Record<string, number> = { career: 45, learning: 30, course: 21, lab: 60, 'new-course': 3650 }

/** The keys posted about recently, per stream: what to leave out today. */
export function restingKeys(history: { at: string; pillar?: string; key?: string }[], now: Date): Set<string> {
  const out = new Set<string>()
  for (const h of history) {
    if (!h.key) continue
    const days = REST_DAYS[h.pillar || ''] ?? 30
    if (Date.parse(h.at) > now.getTime() - days * 86_400_000) out.add(h.key)
  }
  return out
}

const month = (ymd: string) => new Date(`${ymd.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const courseFor = (slug?: string) => STUDIO_COURSES.find(c => c.slug === slug)
const link = (c?: { title: string; url: string }) => (c ? [{ title: c.title, url: c.url }] : [])

/** An exam on the record: what it tests and how to prepare. The newest and the headline exams come first. */
function careerIdeas(): TopicIdea[] {
  const order = [...credentials].sort((a, b) => Number(!!b.headline) - Number(!!a.headline) || b.earned.localeCompare(a.earned))
  const exams: TopicIdea[] = order.map((c, i) => {
    const course = courseFor(c.primaryFor?.[0]) || courseFor(c.courses?.[0])
    return {
      title: `${c.code} ${c.name}: what the exam really tests`, angle: `I passed ${c.code} (${c.name}, ${c.level}) in ${month(c.earned)}. What it tests and how I would prepare.`,
      format: 'exam-story', pillar: 'career', company: 'none', vendor: c.issuer, own: true, key: `exam:${c.code}`, heat: 10 - Math.min(i, 9),
      facts: [
        `I passed ${c.code} ${c.name} (${c.issuer}, ${c.level} level) in ${month(c.earned)}.`,
        ...(course ? [
          `I built the course ${course.title} (${course.lessons} lessons, ${course.labSteps} hands-on lab steps).`,
          `Its modules: ${course.modules.slice(0, 8).join('; ')}.`,
          ...course.outcomes.slice(0, 3).map(o => `What a learner can do after it: ${o}.`),
        ] : []),
      ],
      sources: link(course),
    }
  })
  // Paths between exams that are all on the record.
  const has = (...codes: string[]) => codes.every(code => credentials.some(c => c.code === code))
  const paths: { key: string; title: string; codes: string[]; who: string }[] = [
    { key: 'path:student', title: 'A student starting in Azure AI: which exam first, which next', codes: ['AI-900', 'AI-103', 'AI-500'], who: 'a student or someone new to AI on Azure' },
    { key: 'path:ai102', title: 'Holding AI-102: when to take AI-103, and why', codes: ['AI-102', 'AI-103'], who: 'someone who already holds AI-102' },
    { key: 'path:agents', title: 'From one agent to many: AI-103, then AI-500', codes: ['AI-103', 'AB-620', 'AI-500'], who: 'a developer who has built one agent' },
    { key: 'path:data', title: 'The data path for AI work: PL-300, DP-600, DP-700', codes: ['PL-300', 'DP-600', 'DP-700'], who: 'an analyst or data engineer moving into AI' },
    { key: 'path:business', title: 'AI certifications for people who do not write code', codes: ['AB-730', 'AB-731', 'AB-100'], who: 'a manager or consultant who leads AI work' },
    { key: 'path:github', title: 'The GitHub path: GH-900, GH-300, GH-600', codes: ['GH-900', 'GH-300', 'GH-600'], who: 'a developer who uses GitHub every day' },
  ]
  const pathIdeas: TopicIdea[] = paths.filter(p => has(...p.codes)).map((p, i) => ({
    title: p.title, angle: `Advice for ${p.who}, from exams I passed.`, format: 'exam-path', pillar: 'career', company: 'none', vendor: 'microsoft', own: true, key: p.key, heat: 8 - i,
    facts: p.codes.map(code => { const c = credentials.find(x => x.code === code)!; return `I passed ${c.code} ${c.name} (${c.issuer}, ${c.level}) in ${month(c.earned)}.` }),
    sources: link(STUDIO_COURSES.find(c => p.codes.includes(c.code))),
  }))
  // Exam stories and paths take turns: an exam, a path, an exam...
  const out: TopicIdea[] = []
  for (let i = 0; i < Math.max(exams.length, pathIdeas.length); i++) { if (exams[i]) out.push(exams[i]); if (pathIdeas[i]) out.push(pathIdeas[i]) }
  return out
}

/** A course the owner built, or how the owner keeps learning. */
function learningIdeas(): TopicIdea[] {
  const built: TopicIdea[] = STUDIO_COURSES.map((c, i) => ({
    title: `What building ${c.code} taught me`, angle: `I built ${c.title}. One lesson from building it, and what is inside.`,
    format: 'built-course', pillar: 'learning', company: 'none', vendor: 'microsoft', own: true, key: `built:${c.slug}`, heat: 9 - i,
    facts: [
      `I built and teach ${c.title} in the Gennoor Learning Studio: ${c.lessons} lessons in ${c.sections} sections, ${c.labSteps} hands-on lab steps, level ${c.level}.`,
      `Its modules: ${c.modules.slice(0, 8).join('; ')}.`,
      `Who it is for: ${c.audience.slice(0, 3).join('; ')}.`,
      ...c.outcomes.slice(0, 3).map(o => `What a learner can do after it: ${o}.`),
    ],
    sources: link(c),
  }))
  const habits: TopicIdea[] = [
    { title: `${learnStats.learningHours} hours on Microsoft Learn: the habit behind it`, key: 'habit:hours',
      facts: [`On Microsoft Learn I have ${learnStats.learningHours} hours of learning, ${learnStats.modules} modules and ${learnStats.learningPaths} learning paths.`, `I have passed ${learnStats.examsPassed} Microsoft and GitHub exams.`] },
    { title: `A Microsoft Certified Trainer since ${learnStats.mctSince}: what teaching taught me`, key: 'habit:mct',
      facts: [`I have been a Microsoft Certified Trainer every year since ${learnStats.mctSince}.`, `I have passed ${learnStats.examsPassed} Microsoft and GitHub exams.`] },
    { title: `${learnStats.examsPassed} exams passed: how I keep up with AI`, key: 'habit:exams',
      facts: [`I have passed ${learnStats.examsPassed} Microsoft and GitHub exams, ${credentials.filter(c => c.earned >= '2026-01-01').length} of them in 2026.`, `On Microsoft Learn I have ${learnStats.learningHours} hours of learning.`] },
    ...TRAININGS.map((t, i) => ({ title: `From a training I delivered: ${t.slice(0, 60)}`, key: `training:${i}`, facts: [t] })),
  ].map((h, i) => ({ ...h, angle: 'One habit the reader can copy, backed by a number on the record.', format: 'study-habit', pillar: 'learning', company: 'none', vendor: 'microsoft', own: true, heat: 7 - i, sources: [] }))
  return [...built, ...habits]
}

/** A course, a lab, or a new course, for the company page. */
function pageIdeas(now: Date): TopicIdea[] {
  const studio: TopicIdea[] = STUDIO_COURSES.map((c, i) => ({
    title: `${c.title}`, angle: `What the course covers and who it is for.`, format: 'course-spotlight', pillar: 'course', company: 'none', vendor: 'microsoft', own: true, key: `course:${c.slug}`, heat: 9 - i,
    facts: [
      `Gennoor Learning Studio course: ${c.title}. ${c.subtitle}`,
      `${c.lessons} lessons in ${c.sections} sections, ${c.labSteps} hands-on lab steps, level ${c.level}.`,
      `Modules: ${c.modules.slice(0, 8).join('; ')}.`,
      `Who it is for: ${c.audience.slice(0, 3).join('; ')}.`,
      ...c.outcomes.slice(0, 3).map(o => `After it, a learner can: ${o}.`),
    ],
    sources: link(c),
  }))
  const claude: TopicIdea[] = CLAUDE_COURSES.map((c, i) => ({
    title: c.title, angle: c.tagline, format: 'course-spotlight', pillar: 'course', company: 'none', vendor: 'anthropic', own: true, key: `course:${c.slug}`, heat: 6 - Math.min(i, 5),
    facts: [`Instructor-led course from Gennoor Tech: ${c.title} (${c.domain}), ${c.days} days.`, `What it is about: ${c.tagline}.`, `Who it is for: ${c.audience}.`, 'Gennoor is Certified in the Claude Partner Network.'],
    sources: link(c),
  }))
  const labs: TopicIdea[] = STUDIO_COURSES.flatMap(c => c.labs.map((l, i) => ({
    title: `Inside ${c.code}: ${l.module.replace(/\s*labs?:?\s*/i, ' ').trim()}`, angle: `One hands-on lab from ${c.title}.`, format: 'lab-walkthrough', pillar: 'lab', company: 'none', vendor: 'microsoft', own: true,
    key: `lab:${c.slug}#${l.module}`, heat: 8 - Math.min(i, 7),
    facts: [`A hands-on lab in the Gennoor Learning Studio course ${c.title} (level ${c.level}): ${l.module}.`, `Its steps: ${l.steps.join('; ')}.`, `The course has ${c.labSteps} hands-on lab steps in all.`],
    sources: link(c),
  })))
  const fresh = NEW_COURSES.filter(n => Date.parse(`${n.launched}T12:00:00Z`) > now.getTime() - 30 * 86_400_000)
  const launches: TopicIdea[] = fresh.flatMap(n => studio.filter(s => s.key === `course:${n.slug}`)).map(s => ({ ...s, format: 'course-launch', pillar: 'new-course', key: `new:${s.key}`, heat: 10, date: NEW_COURSES.find(n => `course:${n.slug}` === s.key)?.launched }))
  // Interleave the Studio and Claude courses, so the page does not talk about one kind for weeks.
  const courses: TopicIdea[] = []
  for (let i = 0; i < Math.max(studio.length, claude.length); i++) { if (studio[i]) courses.push(studio[i]); if (claude[i]) courses.push(claude[i]) }
  return [...launches, ...courses, ...labs]
}

/** Is there a new course to announce today (one launched in the last 30 days and never announced)? */
export const hasNewCourse = (resting: Set<string>, now: Date) => pageIdeas(now).some(i => i.pillar === 'new-course' && !resting.has(i.key!))

/**
 * The ideas of one of our own streams, best first, leaving out what was posted about recently. `count` caps the list.
 */
export function ownIdeas(pillar: string, resting: Set<string>, now: Date, count = 4): TopicIdea[] {
  const all = pillar === 'career' ? careerIdeas() : pillar === 'learning' ? learningIdeas() : ['course', 'lab', 'new-course'].includes(pillar) ? pageIdeas(now).filter(i => i.pillar === pillar) : []
  const fresh = all.filter(i => !resting.has(i.key!))
  // Everything has had its turn: start again with what rested longest, rather than leave the slot empty.
  return (fresh.length ? fresh : all).slice(0, count).map((i, k) => ({ ...i, heat: (i.heat ?? 5) + (count - k) / 10 }))
}
