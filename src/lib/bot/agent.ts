import { chatCompletion } from '@/lib/crm/ai'
import { embedTexts } from '@/lib/crm/vector-service'
import { allPrograms } from '@/data/training-programs'
import { courses as academyCourses } from '@/data/academy/courses'
import { loadIndexMeta, loadVectors, topKScored, EMBED_DIM } from './store'
import { getStudioCourses, matchStudioCourses, type StudioCourse } from './studio-courses'
import { wordSearch } from './word-search'
import { answerProblems, placeProblems, codesIn, courseInPlay, mend, readDecision, searchText, wantsCall, wantsCallback, withoutProblems, type Decision, type Turn } from './policy'
import { STANDING_OFFERS, systemPrompt, type Known, type Offer } from './prompt'

/**
 * One answer of GennoorCare, step by step: find the course they mean, read our pages, let the model decide, check the
 * decision, and turn it into words, one real card and one next step. The address (/api/gennoorcare) does the limits,
 * the memory and the saving; this file does the thinking.
 */

const PAGES = 5
const PAGE_CHARS = 900
/** Below this our pages say nothing about the question (this model's scores are low: a right match is 0.30 to 0.40). */
export const WEAK_MATCH = Number(process.env.GENNOORCARE_WEAK_MATCH || 0.24)

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const studioOffer = (c: StudioCourse): Offer => ({
  title: c.title,
  url: c.url,
  kind: /claude/i.test(`${c.vendor} ${c.title}`) ? 'claude' : 'course',
  what: `Learning Studio course${c.level ? `, level: ${c.level}` : ''}${c.lessons ? `, ${c.lessons} lessons` : ''}. ${c.subtitle.slice(0, 130)}`,
})

/** Everything we have for one exam or course code: the self-paced course first, then live training. */
export function offersForCode(code: string, studio: StudioCourse[]): Offer[] {
  const same = (s?: string) => codesIn(s || '').includes(code)
  const academy = academyCourses.find((c) => same(c.title) && (c.status as string) === 'available')
  const program = allPrograms.find((p) => p.certCode === code)
  const out: Offer[] = studio.filter((c) => same(c.code) || same(c.title)).map(studioOffer)
  if (academy) out.push({ title: academy.title, url: (academy as { interactiveUrl?: string }).interactiveUrl || '/ai-academy', kind: 'course', what: 'Interactive self-paced course in AI Essentials, after signing in' })
  if (program) out.push({ title: `${code}: live training for a group`, url: `/services/training/${slugify(program.title)}`, kind: 'training', what: `Instructor-led, ${program.duration}, online or at your office` })
  return out
}

export interface Answer {
  reply: string
  offer: Offer | null
  ask: Decision['ask']
  next: Decision['next']
  intent: Decision['intent']
  who: Decision['who']
  need: string
  summary: string
}

export interface Thought extends Answer {
  tokens: number
  calls: number
  mended: boolean
  /** How well our pages match the question. */
  best: number
}

/** Shown when the model gives nothing usable twice: still an answer, still a next step. */
const FALLBACK: Answer = {
  reply: 'I want to get this right for you. Please pick a time for a short call, or leave your email and our team will answer you personally.',
  offer: null, ask: null, next: 'book', intent: 'other', who: 'unknown', need: '', summary: '',
}

async function readPages(question: string) {
  const meta = await loadIndexMeta()
  if (!meta) return { pages: [], best: 0 }
  // By meaning; and when that service is away, by words, so the answer still stands on our own pages
  let byMeaning = true
  let wide: ReturnType<typeof topKScored>
  try {
    const vectors = await loadVectors(meta.updatedAt)
    if (!vectors || vectors.length < meta.chunks.length * EMBED_DIM) throw new Error('no vectors')
    const [qv] = await embedTexts([question], 'query')
    wide = topKScored(Float32Array.from(qv), vectors, meta.chunks, 40)
  } catch (e) {
    console.error('[gennoorcare] search by meaning failed, using words:', (e as Error)?.message)
    byMeaning = false
    wide = wordSearch(question, meta.chunks, 40)
  }
  // One extract a page, and at most two blog posts: the blog is a third of the index and crowds out what we offer
  const seen = new Set<string>()
  let posts = 0
  const pages = wide.filter(({ chunk }) => {
    if (seen.has(chunk.url)) return false
    if (/\/resources\/blog\//.test(chunk.url) && ++posts > 2) return false
    seen.add(chunk.url)
    return true
  }).slice(0, PAGES)
  return { pages, best: byMeaning ? wide[0]?.score ?? 0 : 0 }
}

export async function think(turns: Turn[], known: Known): Promise<Thought> {
  const question = turns[turns.length - 1]?.content || ''
  const look = searchText(turns)
  const code = courseInPlay(turns)
  const [studio, found] = await Promise.all([
    getStudioCourses(),
    // The search service being away must not cost the visitor their answer
    readPages(look).catch((e) => { console.error('[gennoorcare] search failed:', e?.message); return { pages: [], best: 0 } }),
  ])

  const forCode = code ? offersForCode(code, studio) : []
  const offers = [...forCode, ...matchStudioCourses(look, studio).map(studioOffer), ...studio.map(studioOffer), ...STANDING_OFFERS]
    .filter((o, i, a) => a.findIndex((x) => x.url === o.url) === i)
  const material = found.pages.map(({ chunk }) => `${chunk.title}: ${chunk.text.slice(0, PAGE_CHARS)}`).join('\n---\n')
  const history = turns.slice(-7).map((t) => ({ role: t.role === 'assistant' ? 'assistant' : 'user', content: t.content.slice(0, 600) }))

  let tokens = 0
  let calls = 0
  let fix: string[] = []
  let last: Decision | null = null
  while (calls < 2) {
    calls++
    const raw = await chatCompletion(
      [{ role: 'system', content: systemPrompt({ offers, material, code, known, fix }) }, ...history],
      { json: true, maxTokens: 450, onUsage: (n) => { tokens += n } },
    )
    const d = readDecision(raw, offers.length)
    if (!d) { fix = ['Reply with the one JSON object described above, and nothing else.']; continue }
    d.reply = mend(d.reply)
    last = d
    const card = d.offer !== null ? codesIn(offers[d.offer].title).join(' ') : ''
    fix = [
      ...answerProblems(`${d.reply} ${d.ask?.question || ''} ${card}`, code),
      ...placeProblems(d.reply, d.intent === 'off_topic', code, forCode.some((o) => o.url.startsWith('/studio/'))),
    ]
    if (!fix.length) break
  }
  // "Call me back" gets the form even when the model gave nothing usable
  const fallback: Answer = wantsCallback(question) ? { ...FALLBACK, reply: 'Of course. Leave your details below and a person from our team will write to you.', next: 'callback' } : FALLBACK
  if (!last) return { ...fallback, tokens, calls, mended: true, best: found.best }

  // A second try that still breaks a rule: the sentences that break it are left out
  const reply = fix.length ? withoutProblems(last.reply) : last.reply
  if (!reply) return { ...fallback, summary: last.summary, tokens, calls, mended: true, best: found.best }
  const ask = last.ask && !answerProblems(`${last.ask.question} ${last.ask.options.join(' ')}`).length ? last.ask : null
  // Asking for a call is never left to the model; and the course they named is what they are shown
  const next = wantsCallback(question) ? 'callback' : wantsCall(question) ? 'book' : last.next
  const offer = last.intent === 'off_topic' ? null : last.offer !== null ? offers[last.offer] : forCode[0] && next === 'none' ? forCode[0] : null
  return { reply, offer, ask, next, intent: last.intent, who: last.who, need: last.need, summary: last.summary, tokens, calls, mended: calls > 1, best: found.best }
}
