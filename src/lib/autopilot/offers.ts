import { transcriptUrl } from '@/data/credentials'
import type { Fact, Offer, Slot, TopicIdea } from './types'

// The offer book and the fact sheet: everything the autopilot's posts may say about what we offer and about the founder.
// Pure functions over what was read from our own sources (src/lib/autopilot/watch.ts reads them), so they can be checked
// without a network. The owner's words (13 December 2026): "see my mslearn, see my linkedin, see website and then act
// best so that autopilot works best for us for everything that we have and next what may come up on our website in
// studio or udemy courses", and "customized training and everything is so important, and we can build customized
// training and build LMS".

export const SITE = 'https://gennoor.com'
/** Word for word (AGENTS.md, rule 5). */
export const PARTNER_LINE = 'Gennoor is Certified in the Claude Partner Network.'

/** A Learning Studio course, as the catalogue holds it (src/lib/lms.ts). */
export interface StudioCourseIn {
  slug: string; code?: string; title: string; subtitle?: string; level?: string; kind?: string; vendor?: string
  outcomes?: string[]; audience?: string[]; lectures?: number; hours?: number; published: boolean; labs?: boolean
}
/** An AI Academy course (src/data/academy/courses.ts). */
export interface AcademyCourseIn {
  slug: string; title: string; subtitle?: string; status: string; availableFrom?: string; duration?: string; chapterCount?: number
  hookSentence?: string; whatYoullLearn?: string[]; url: string
}
/** A page of the website found in its sitemap, with the title and description it shows. */
export interface PageIn { url: string; title: string; description?: string }
/** A Udemy course page. */
export interface UdemyIn { url: string; title: string; description?: string }
/** The public Microsoft Learn transcript: totals and the names of the active certifications. Nothing personal. */
export interface LearnIn { examsPassed?: number; activeCount?: number; active?: string[]; modules?: number; learningPaths?: number; hours?: number }
/** The credentials kept in src/data/credentials.ts (read from the same transcript). */
export interface CredentialIn { code: string; name: string; issuer: string; level: string; earned: string }

const clean = (s?: string) => (s || '').replace(/\s+/g, ' ').trim()
const sentence = (s?: string) => { const t = clean(s); return t && !/[.!?]$/.test(t) ? `${t}.` : t }
const monthYear = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const STUDIO_ACCESS = 'A paid course on the Learning Studio; the price is on the course page. Anyone new can ask for complimentary access to up to two Learning Studio courses in full, on the website (gennoor.com/complimentary-access).'

/** What we offer that is not one course: custom training, LMS builds, and working with us on Claude. */
export function standingOffers(): Offer[] {
  return [
    {
      id: 'service:custom-training', stream: 'custom-training', source: 'website', status: 'available',
      title: 'Customized AI training for your team', url: `${SITE}/services/training`,
      facts: [
        'We build customized training for a company: the programme is built around the work the team does and the tools it uses (owner, 13 December 2026; website, Training).',
        'Training is live, for an organisation\'s team, from leaders to engineers, and every programme is adapted to the team (website, Programs we teach).',
        'Microsoft certification tracks can be part of it (website).',
        'Programmes cover Claude, Azure AI, Copilot Studio and more (website, Training).',
        'A company starts by planning a cohort with us: gennoor.com/contact (website).',
      ],
    },
    {
      id: 'service:lms-build', stream: 'lms-build', source: 'owner', status: 'available',
      title: 'A custom LMS (learning platform) built for your company', url: `${SITE}/contact`,
      facts: [
        'We build custom LMS platforms (learning management systems) for companies (owner, 13 December 2026).',
        'Our own Learning Studio is a learning platform we built: video courses with hands-on labs run on camera, captions and quizzes, and progress that follows the learner to any device (website, Learning Studio).',
        'A company can have its own courses, its own brand and its own learners on it, and pair it with customized training from us (owner, 13 December 2026).',
        'A company starts with a call: gennoor.com/contact (website).',
      ],
    },
    {
      id: 'service:partner', stream: 'partner', source: 'website', status: 'available',
      title: 'Working with us on Claude', url: `${SITE}/claude`,
      facts: [
        PARTNER_LINE,
        'Companies engage with us on Claude in three ways: training their teams on Claude, preparing people for the Claude certifications, and automation scoped one process at a time, built with Claude and other tools (website: Claude, Training, Automation).',
        'The Learning Studio has Claude certification courses (website, Learning Studio).',
        'A company starts with a call: gennoor.com/contact (website).',
      ],
    },
  ]
}

const fromStudio = (c: StudioCourseIn): Offer => ({
  id: `studio:${c.slug}`, stream: 'course', source: 'studio', status: 'available', labs: c.labs !== false,
  title: clean(c.title), url: `${SITE}/studio/${c.slug}`, access: STUDIO_ACCESS,
  exam: c.kind === 'certification' && c.code ? c.code.toUpperCase() : undefined,
  facts: [
    `${clean(c.title)} is a course on the Learning Studio (gennoor.com/studio)${c.code ? `, code ${c.code.toUpperCase()}` : ''}.`,
    sentence(c.subtitle),
    c.kind === 'certification' && c.code ? `It prepares you for the ${c.code.toUpperCase()} certification exam.` : c.kind === 'project' ? 'It is a project course: you build a real thing.' : '',
    c.lectures ? `${c.lectures} lessons${c.hours ? `, about ${c.hours} hours of video` : ''}${c.level ? `, level: ${clean(c.level)}` : ''}.` : '',
    'Labs are run on camera, with captions and quizzes as you go (website, Learning Studio).',
    ...(c.outcomes || []).slice(0, 4).map(o => `You will: ${clean(o).replace(/\.$/, '')}.`),
    ...(c.audience || []).slice(0, 2).map(a => `For: ${clean(a).replace(/\.$/, '')}.`),
    STUDIO_ACCESS,
  ].filter(Boolean),
})

const fromAcademy = (c: AcademyCourseIn): Offer => ({
  id: `academy:${c.slug}`, stream: 'course', source: 'academy', status: c.status === 'available' ? 'available' : 'upcoming',
  title: clean(c.title), url: c.url.startsWith('http') ? c.url : `${SITE}${c.url}`,
  facts: [
    `${clean(c.title)} is a self-paced AI Academy course on gennoor.com${c.status === 'available' ? '' : `, coming${c.availableFrom ? ` in ${c.availableFrom}` : ' soon'}`}.`,
    sentence(c.subtitle),
    sentence(c.hookSentence),
    c.duration || c.chapterCount ? `${[c.duration, c.chapterCount ? `${c.chapterCount} chapters` : ''].filter(Boolean).join(', ')}.` : '',
    ...(c.whatYoullLearn || []).slice(0, 4).map(o => `You will: ${clean(o).replace(/\.$/, '')}.`),
  ].filter(Boolean),
})

const fromUdemy = (c: UdemyIn): Offer => {
  const slug = (() => { try { return new URL(c.url).pathname.split('/').filter(Boolean)[1] || c.url } catch { return c.url } })()
  return {
    id: `udemy:${slug}`, stream: 'course', source: 'udemy', status: 'available', title: clean(c.title), url: c.url,
    access: 'A paid course on Udemy; the price is on its Udemy page.',
    facts: [`${clean(c.title)} is my course on Udemy.`, sentence(c.description), 'A paid course on Udemy; the price is on its Udemy page.'].filter(Boolean),
  }
}

/** Which group a page of the website belongs to, by its address; null when it is not a course or a programme. */
export function pageGroup(url: string): { id: string; stream: Offer['stream']; kind: string } | null {
  let path = ''
  try { path = new URL(url).pathname.replace(/\/$/, '') } catch { return null }
  const m = path.match(/^\/(studio|claude\/courses|ai-academy|services\/training|services\/certifications)\/([a-z0-9-]+)$/)
  if (!m) return null
  const [, group, slug] = m
  if (group === 'services/training') return { id: `website:training/${slug}`, stream: 'custom-training', kind: 'a training programme for organisations' }
  if (group === 'services/certifications') return { id: `website:certifications/${slug}`, stream: 'course', kind: 'certification preparation' }
  if (group === 'claude/courses') return { id: `website:claude/${slug}`, stream: 'course', kind: 'a Claude course' }
  if (group === 'studio') return { id: `studio:${slug}`, stream: 'course', kind: 'a Learning Studio course' }
  return { id: `academy:${slug}`, stream: 'course', kind: 'an AI Academy course' }
}

const fromPage = (p: PageIn): Offer | null => {
  const g = pageGroup(p.url)
  if (!g || !clean(p.title)) return null
  const title = clean(p.title).replace(/\s*[|·–-]\s*Gennoor( Tech)?\s*$/i, '')
  return {
    id: g.id, stream: g.stream, source: 'website', status: 'available', title, url: p.url,
    ...(g.id.startsWith('studio:') ? { access: STUDIO_ACCESS } : {}),
    facts: [`${title}: ${g.kind} on gennoor.com.`, sentence(p.description)].filter(Boolean),
  }
}

/**
 * Every offer, one entry each. The Learning Studio and AI Academy come from their own data (richer); a page of the
 * sitemap adds what those do not hold (Claude courses, training programmes, certification preparation, a new page).
 */
export function buildBook(i: { studio?: StudioCourseIn[]; academy?: AcademyCourseIn[]; pages?: PageIn[]; udemy?: UdemyIn[] }): Offer[] {
  const out = new Map<string, Offer>()
  for (const o of standingOffers()) out.set(o.id, o)
  for (const c of i.studio || []) if (c.published && clean(c.title)) out.set(`studio:${c.slug}`, fromStudio(c))
  for (const c of i.academy || []) if (clean(c.title) && c.status !== 'in-development') out.set(`academy:${c.slug}`, fromAcademy(c))
  for (const u of i.udemy || []) if (clean(u.title)) { const o = fromUdemy(u); out.set(o.id, o) }
  for (const p of i.pages || []) { const o = fromPage(p); if (o && !out.has(o.id)) out.set(o.id, o) }
  return [...out.values()]
}

/**
 * The founder's fact sheet. Microsoft Learn first (the live transcript when it could be read, else the credentials
 * kept from it), then what the website says, then what the owner added (for example from LinkedIn).
 */
export function buildFacts(i: { learn?: LearnIn | null; credentials?: CredentialIn[]; credentialsAsOf?: string; mctSince?: number; ownerFacts?: string[] }): Fact[] {
  const facts: Fact[] = []
  const add = (text: string, source: Fact['source']) => { const t = clean(text); if (t) facts.push({ text: sentence(t), source }) }
  const creds = [...(i.credentials || [])].sort((a, b) => b.earned.localeCompare(a.earned))
  if (i.mctSince) add(`I have been a Microsoft Certified Trainer (MCT) since ${i.mctSince}`, 'microsoft-learn')
  if (i.learn?.examsPassed) add(`I have passed ${i.learn.examsPassed} Microsoft exams (my Microsoft Learn transcript)`, 'microsoft-learn')
  if (i.learn?.activeCount) add(`I hold ${i.learn.activeCount} active Microsoft certifications (my Microsoft Learn transcript)`, 'microsoft-learn')
  if (i.learn?.modules) add(`I have completed ${i.learn.modules} Microsoft Learn modules${i.learn.learningPaths ? ` and ${i.learn.learningPaths} learning paths` : ''}`, 'microsoft-learn')
  if (i.learn?.hours) add(`About ${i.learn.hours} hours of Microsoft Learn training on my transcript`, 'microsoft-learn')
  const expert = creds.filter(c => c.level === 'Expert').map(c => `${c.code} ${c.name}`)
  if (expert.length) add(`My expert-level certifications: ${expert.join(', ')}`, 'microsoft-learn')
  for (const c of creds.slice(0, 8)) add(`I earned ${c.code} (${c.issuer === 'GitHub' ? 'GitHub' : 'Microsoft Certified'}: ${c.name}) in ${monthYear(c.earned)}`, 'microsoft-learn')
  // The transcript says "Azure AI Engineer Associate" where the credentials say "Azure AI Engineer": the same one.
  const bare = (n: string) => clean(n).replace(/^(Microsoft|GitHub) Certified:\s*/i, '').replace(/\s+(Associate|Expert|Fundamentals|Specialty)$/i, '').toLowerCase()
  const known = new Set(creds.map(c => bare(c.name)))
  const fresh = (i.learn?.active || []).map(n => clean(n).replace(/^(Microsoft|GitHub) Certified:\s*/i, '')).filter(n => n && !known.has(bare(n)))
  if (fresh.length) add(`Also active on my transcript: ${fresh.slice(0, 6).join(', ')}`, 'microsoft-learn')
  add('I founded Gennoor Tech, an AI training company in Mumbai, India', 'owner')
  add(PARTNER_LINE, 'website')
  add('The Learning Studio and Udemy courses are my own courses (owner, 13 December 2026), and the labs are run on camera (website, Learning Studio)', 'owner')
  add('14+ years of enterprise experience (website, Learning Studio)', 'website')
  add('We build customized training for companies, and we build custom LMS platforms (owner, 13 December 2026)', 'owner')
  for (const f of i.ownerFacts || []) add(f, /linkedin/i.test(f) ? 'linkedin' : 'owner')
  return facts
}

/** The fact sheet as the writer reads it. */
export const factSheetText = (facts: Fact[]) => `FACT SHEET (about the founder and Gennoor Tech; use only these):\n${facts.map(f => `- ${f.text}`).join('\n')}`

/** One offer as the writer reads it. */
export const offerText = (o: Offer) => [
  `OFFER: ${o.title}`,
  `Status: ${o.status === 'available' ? 'available now' : 'coming soon, not yet available'}`,
  o.access ? `Access: ${o.access}` : '',
  o.exam ? `Exam: ${o.exam}` : '',
  `Facts (use only these about the offer):\n${o.facts.map(f => `- ${f}`).join('\n')}`,
  `Link (it goes in the first comment, never in the post): ${o.url}`,
].filter(Boolean).join('\n')

/**
 * The offers seen for the first time, or seen again with a new status (a course that was coming and is now available).
 * The first time anything is read, everything is recorded and nothing is announced: the existing catalogue is not news.
 */
export function newOffers(book: Offer[], seen: Record<string, string>, today: string): { fresh: Offer[]; seen: Record<string, string> } {
  const next = { ...seen }
  const first = Object.keys(seen).length === 0
  const fresh: Offer[] = []
  for (const o of book) {
    const key = `${o.id}#${o.status}`
    if (next[key]) continue
    next[key] = today
    if (!first && o.source !== 'owner' && (o.stream === 'course' || o.stream === 'custom-training')) fresh.push(o)
  }
  return { fresh, seen: next }
}

/** Where a post about the founder's certifications points: the public Microsoft Learn transcript. */
export const PROOF_LINK = transcriptUrl

/** The topic of a planned post about an offer or about the founder, as the Autopilot page and the writer see it. */
export function offerTopic(o: { stream: string; angle: string; guide: string; offer?: Offer; label: string }): TopicIdea {
  if (o.offer) return { title: o.offer.title, angle: o.guide, format: o.angle, pillar: o.stream, sources: [{ title: o.offer.title, url: o.offer.url }] }
  return { title: o.label, angle: o.guide, format: o.angle, pillar: o.stream, sources: [{ title: 'Microsoft Learn transcript', url: PROOF_LINK }] }
}

/** Everything the writer of a planned post is given as fact: the fact sheet, the offer, and for news the story. */
export function writerMaterial(slot: Pick<Slot, 'stream' | 'topic'>, facts: Fact[], offer?: Offer): string {
  const t = slot.topic
  const story = slot.stream === 'news' && t ? [
    `THE STORY: ${t.title}. ${t.angle}`,
    t.date ? `When: ${t.date}` : '',
    t.facts?.length ? `Facts of the story (use only these):\n${t.facts.map(f => `- ${f}`).join('\n')}` : '',
    t.sources.length ? `Source (it goes in the first comment): ${t.sources[0].title}: ${t.sources[0].url}` : '',
  ].filter(Boolean).join('\n') : ''
  return [factSheetText(facts), offer ? offerText(offer) : '', story].filter(Boolean).join('\n\n')
}
