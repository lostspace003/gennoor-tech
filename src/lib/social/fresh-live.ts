/**
 * The Social studio's "Fresh picture post" (owner, 15 December 2026: "Same process" as the autopilot, and nothing
 * scheduled): one post from this week's news, linked to one of our courses, with its picture and first comment, saved
 * as a draft that the owner approves and schedules himself. The checks are in fresh-post.ts.
 */
import { randomBytes } from 'crypto'
import { UNI_COURSES } from '@/lib/crm/universities-types'
import { writeFreshPost, type Course, type RecentPost } from './fresh-post'
import { planLooks } from './plan'
import { PLAN } from './plan-posts'
import { ownerFacts } from './rules-gate'
import { listDrafts, readBlob, recordSpend, saveDrafts, writeBlob, type Draft } from './studio'

/** The course pages a first comment may link, and nothing else. */
export const FRESH_COURSES: Course[] = [
  ...UNI_COURSES.map(c => ({ title: c.title, url: `https://gennoor.com/studio/${c.slug}` })),
  { title: 'CCAR-F: Claude Certified Architect, Foundations (exam prep)', url: 'https://gennoor.com/studio/ccar-f' },
  { title: 'AB-620: Copilot Studio agents (exam prep)', url: 'https://gennoor.com/studio/ab-620' },
]

const TOPICS = [
  'Microsoft Foundry, Azure AI and Microsoft Copilot announcements, Microsoft certification exam changes',
  'Anthropic Claude releases and Claude Code, GitHub Copilot updates, AI agents in the enterprise',
]

/** The posts a fresh one must not repeat, newest first: the last 21 days of drafts, then the plan's posts. */
export function recentPosts(drafts: Draft[], now = Date.now()): RecentPost[] {
  const looks = planLooks()
  const since = now - 21 * 86_400_000
  const mine = drafts.filter(d => Date.parse(d.createdAt) >= since && (d.text || '').trim())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(d => {
      const p = d.plan ? PLAN.find(x => x.id === d.plan!.postId) : undefined
      return { text: d.text, format: d.fresh?.format || p?.format.toLowerCase(), hook: d.fresh?.hook, look: (d.fresh?.look || (p ? looks[p.id] : undefined)) as RecentPost['look'] }
    })
  const plan = [...PLAN].sort((a, b) => b.at.localeCompare(a.at)).map(p => ({ text: p.text, format: p.format.toLowerCase(), look: looks[p.id] }))
  return [...mine, ...plan.filter(p => !mine.some(m => m.text === p.text))]
}

export async function makeFreshDraft(onStep: (line: string) => void, brief = ''): Promise<{ draft: Draft | null; problems: string[]; usd: number }> {
  const drafts = await listDrafts()
  const id = randomBytes(6).toString('hex')
  const withPicture = drafts.filter(d => d.hasImage && !d.motion).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2)
  const pictures = (await Promise.all(withPicture.map(d => readBlob(`social/${d.id}.png`).catch(() => null)))).filter((b): b is Buffer => !!b)
  const fresh = drafts.filter(d => d.fresh).length
  const topics = `${TOPICS[fresh % TOPICS.length]}${brief ? `. The owner adds: ${brief.slice(0, 300)}` : ''}`
  onStep('Looking for this week\'s news')
  const r = await writeFreshPost(id, {
    facts: await ownerFacts(), courses: FRESH_COURSES, recent: recentPosts(drafts), recentPictures: pictures, topics,
    today: new Date().toISOString().slice(0, 10),
    spend: async (draftId, label, usd, tokens) => { onStep(label); await recordSpend(draftId, label, usd, tokens) },
  })
  if (!r.post || !r.picture?.png) return { draft: null, problems: r.problems.length ? r.problems : ['No post was made.'], usd: r.usd }
  await writeBlob(`social/${id}.png`, r.picture.png, 'image/png')
  const at = new Date().toISOString()
  const p = r.post
  const draft: Draft = {
    id, kind: 'post', status: 'draft', topic: `Fresh: ${p.text.split('\n')[0]}`.slice(0, 200),
    text: p.text, plain: true, firstComment: p.firstComment, imagePrompt: p.picture, hasImage: true,
    createdAt: at, updatedAt: at, published: [],
    trace: [
      { agent: 'fresh', label: 'News', output: `${p.news.date}, ${p.news.source}: ${p.news.title}. ${p.news.what}`, usd: 0 },
      { agent: 'fresh', label: 'Idea', output: `${p.idea} (${p.format}; opening: ${p.hook}; ${p.look} look)`, usd: 0 },
      { agent: 'fresh', label: 'Checks', output: r.log.join('\n'), usd: r.usd },
    ],
    fresh: { format: p.format, hook: p.hook, look: p.look, news: p.news.title, newsUrl: p.news.url },
  }
  await saveDrafts([draft, ...(await listDrafts())])
  return { draft, problems: [], usd: r.usd }
}
