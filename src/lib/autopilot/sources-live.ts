import { listLmsCourses } from '@/lib/lms'
import { priceOf } from '@/lib/lms-access'
import { tocCourses } from '@/lib/toc-courses'
import { CLAUDE_CERTS } from '@/data/claude-certifications'
import { transcriptUrl } from '@/data/credentials'
import type { Config } from './types'
import { clean, isUdemy, pageTitle, readTranscript, udemyCourseLinks, type FoundCourse } from './sources'
import { SITE } from './weekly'

// Reads the watched sources. The website's own courses are read from the website's own catalogue (not by fetching
// pages), so a course is seen the moment it is published. Udemy is read from the links the owner gave and, when given,
// the owner's instructor page. Each source that fails is named, so its courses are kept rather than dropped.

const UA = { 'User-Agent': 'GennoorAutopilot/1.0 (+https://gennoor.com)' }

async function getText(url: string, ms = 12_000): Promise<string> {
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(ms), headers: UA })
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`)
  return (await r.text()).slice(0, 2_000_000)
}

/** Learning Studio courses: paid or open (from the price setting), and complimentary access for the paid ones. */
async function studio(): Promise<FoundCourse[]> {
  const out: FoundCourse[] = []
  for (const c of await listLmsCourses()) {
    const price = await priceOf(c.slug).catch(() => undefined)
    let seconds = 0
    const labs: string[] = []
    for (const s of c.sections) for (const i of s.items) if (i.type === 'lecture') {
      seconds += i.durationSec || 0
      // A lab worth a post builds something: not its preview, overview, setup or wrap-up
      if ((i.kind === 'lab' || i.kind === 'demo') && !/preview|overview|set ?up|intro|wrap|summary|recap|subscription|clean ?up/i.test(i.title)) labs.push(clean(i.title, 120))
    }
    const hours = Math.round(seconds / 360) / 10
    out.push({
      id: `studio:${c.slug}`, source: 'studio', title: clean(c.title), url: `${SITE}/studio/${c.slug}`, code: c.code ? clean(c.code, 20) : undefined,
      // A paid course can also be had through complimentary access (up to two courses, src/lib/complimentary.ts).
      offers: price === null ? ['open'] : price ? ['paid', 'complimentary'] : [],
      facts: [
        c.subtitle ? `What it is: ${clean(c.subtitle, 240)}` : '',
        c.kind === 'certification' && c.code ? `It prepares you for the ${clean(c.code, 20)} exam.` : c.kind === 'project' ? 'It is a project course: you build a real thing.' : '',
        c.level ? `Level: ${clean(c.level, 40)}.` : '',
        c.stats?.lectures ? `${c.stats.lectures} lessons${hours ? `, about ${hours} hours of video` : ''}${c.stats.quizzes ? `, ${c.stats.quizzes} quizzes` : ''}.` : '',
        ...(c.outcomes || []).slice(0, 3).map(o => `You will be able to: ${clean(o, 200)}`),
        ...(c.audience || []).slice(0, 2).map(a => `For: ${clean(a, 200)}`),
      ].filter(Boolean),
      // Spread across the course, not only its first module
      labs: labs.filter((_, k) => k % Math.max(1, Math.ceil(labs.length / 30)) === 0).slice(0, 30),
    })
  }
  return out
}

/** The Claude certification prep courses and the instructor-led Claude courses on the website. */
function claude(): FoundCourse[] {
  return [
    ...CLAUDE_CERTS.map((c): FoundCourse => ({
      id: `claude-cert:${c.slug}`, source: 'claude-cert', title: `${c.name} prep course`, url: `${SITE}/claude/certifications/${c.slug}`, code: c.code, offers: [],
      facts: [`A prep course on the Gennoor website for the ${c.code} certification (${c.name}).`, `In one line: ${c.tagline}`, `For: ${c.audience}.`, `The course follows one story: ${c.storyline.protagonist}.`],
    })),
    ...tocCourses.map((c): FoundCourse => ({
      id: `claude-course:${c.slug}`, source: 'claude-course', title: c.title, url: `${SITE}/claude/courses/${c.slug}`, offers: [],
      facts: [`An instructor-led course for organisations, in the area "${c.domain}".`, c.tagline ? `In one line: ${clean(c.tagline, 240)}` : '', c.audience ? `For: ${clean(c.audience, 200)}.` : '', c.days && c.hours ? `${c.days} days, ${c.hours} hours, instructor-led.` : ''].filter(Boolean),
    })),
  ]
}

/** Udemy: the courses the owner listed, and any course on the owner's instructor page. */
async function udemy(cfg: Config, errors: string[]): Promise<FoundCourse[]> {
  const listed = (cfg.udemyCourses || []).filter(c => isUdemy(c.url) && c.title)
  const out: FoundCourse[] = listed.map(c => ({
    id: `udemy:${new URL(c.url).pathname.replace(/\/+$/, '')}`, source: 'udemy', title: clean(c.title), url: c.url, offers: c.offer ? [c.offer] : [],
    facts: ['A course on Udemy.', ...(c.note ? [clean(c.note, 300)] : [])],
  }))
  if (cfg.udemyProfileUrl && isUdemy(cfg.udemyProfileUrl)) {
    try {
      const known = new Set(out.map(c => c.id))
      for (const link of udemyCourseLinks(await getText(cfg.udemyProfileUrl))) {
        const id = `udemy:${new URL(link).pathname.replace(/\/+$/, '')}`
        if (known.has(id)) continue
        // Only a real name is used: the course page's own title. A course whose page cannot be read is left out.
        const title = await getText(link).then(pageTitle).catch(() => '')
        if (title) { out.push({ id, source: 'udemy', title, url: link, offers: [], facts: ['A course on Udemy.'] }); known.add(id) }
      }
    } catch (e: any) { errors.push(`udemy: ${clean(e?.message || e, 120)}`) }
  }
  return out
}

/** Every course on every watched source. `failed` names the sources that could not be read this time. */
export async function readSources(cfg: Config): Promise<{ courses: FoundCourse[]; failed: string[]; errors: string[] }> {
  const errors: string[] = [], failed: string[] = []
  const courses: FoundCourse[] = []
  try { courses.push(...await studio()) } catch (e: any) { failed.push('studio'); errors.push(`studio: ${clean(e?.message || e, 120)}`) }
  courses.push(...claude())
  const u = await udemy(cfg, errors)
  if (errors.some(e => e.startsWith('udemy'))) failed.push('udemy')
  courses.push(...u)
  return { courses, failed, errors }
}

/** The certifications on the public Microsoft Learn transcript. */
export async function readCredentials(): Promise<{ title: string; code?: string; earned: string }[]> {
  const share = new URL(transcriptUrl).pathname.split('/').filter(Boolean).pop()
  if (!share || !/^[a-z0-9]{6,40}$/i.test(share)) throw new Error('No transcript share id.')
  const r = await fetch(`https://learn.microsoft.com/api/profiles/transcript/share/${share}?locale=en-us`, { signal: AbortSignal.timeout(15_000), headers: UA })
  if (!r.ok) throw new Error(`Microsoft Learn answered ${r.status}`)
  return readTranscript(await r.json())
}
