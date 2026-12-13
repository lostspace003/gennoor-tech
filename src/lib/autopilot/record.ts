import { credentials, credentialsAsOf, learnStats } from '@/data/credentials'
import { certifications } from '@/data/certifications'
import ai103 from '@/data/lms/ai-103.json'
import ai500 from '@/data/lms/ai-500.json'

/**
 * The owner's real record: the only facts about themselves a profile post may use (owner, 13 December 2026: "a short
 * fact sheet of my real record ... the writer may only use those facts").
 *
 * Nothing here is typed by hand. It is read from the files the website already shows, so a post and the credentials
 * page can never disagree:
 *   - the Microsoft and GitHub certifications: src/data/credentials.ts (from the Microsoft Learn transcript);
 *   - the trainer programmes and the other vendors: src/data/certifications.ts;
 *   - the courses built: the Learning Studio courses in src/data/lms.
 * To add something (a new exam, a training given, a new course), add it to those files, not here. A training the
 * owner has given is not in any file yet: `TRAININGS` below is where it goes, and stays empty until the owner gives one.
 */

/** Trainings the owner has given, in their own words: "AI-102 for a bank's IT team, 5 days, March 2026". None yet. */
export const TRAININGS: string[] = []

export interface RecordFact { key: string; line: string }

const dayMonthYear = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** One line a fact, each with a key so a career post can be about one of them and the next post about another. */
export function recordFacts(): RecordFact[] {
  const out: RecordFact[] = []
  const mct = certifications.find(c => c.id === 'mct')
  if (mct) out.push({ key: 'mct', line: `Microsoft Certified Trainer (MCT) since ${learnStats.mctSince}, renewed every year.` })
  const aict = certifications.find(c => /AI CERTs Certified Trainer/i.test(c.name))
  if (aict) out.push({ key: 'aict', line: `AI CERTs Certified Trainer since ${aict.dateEarned}.` })
  out.push({ key: 'learn', line: `Microsoft Learn transcript on ${dayMonthYear(credentialsAsOf)}: ${learnStats.examsPassed} exams passed, ${learnStats.learningHours} hours of learning, ${learnStats.modules} modules, ${learnStats.learningPaths} learning paths.` })
  const sorted = [...credentials].sort((a, b) => b.earned.localeCompare(a.earned))
  for (const c of sorted) out.push({ key: c.code.toLowerCase(), line: `${c.code} ${c.name} (${c.issuer}, ${c.level === 'Certification' ? 'certification' : c.level}), passed ${dayMonthYear(c.earned)}.` })
  for (const c of certifications.filter(x => x.issuer === 'AI CERTs' && !/Trainer/i.test(x.name))) out.push({ key: c.id, line: `${c.name} (${c.issuer}), ${c.dateEarned}.` })
  for (const c of [ai103, ai500] as { slug: string; title: string; subtitle: string; level: string; stats?: { sections?: number; lectures?: number; quizzes?: number } }[]) {
    const s = c.stats || {}
    out.push({ key: `course-${c.slug}`, line: `Built the course "${c.title}" (${c.level}): ${c.subtitle}.${s.lectures ? ` ${s.sections} sections, ${s.lectures} lectures, ${s.quizzes} quizzes.` : ''} On the Gennoor Learning Studio.` })
  }
  TRAININGS.forEach((t, i) => out.push({ key: `training-${i + 1}`, line: `Training given: ${t}` }))
  return out
}

/** The whole record, as the writer and the reviewer are given it. */
export const recordText = () => recordFacts().map(f => `- ${f.line}`).join('\n')
