/**
 * The 30-day LinkedIn plan, made and scheduled by the heartbeat (owner, 15 December 2026: "Yes, build and schedule").
 *
 * Two days before each post's time (`LEAD_MS`; the posts of 9 to 14 January eight days before, so they are made one
 * extra a day from 1 to 6 January: owner, 15 December 2026), one post per heartbeat:
 *   1. a Social studio draft is made with the post's words and first comment exactly as written in the plan
 *      (`plan-posts.ts`); nothing rewrites them (owner, 15 December 2026: "All of the posts are written by you");
 *   2. its picture is the one drawn ahead of time and checked word by word (`plan-pictures/`, made with
 *      `scripts/plan-pictures.ts`; owner, 15 December 2026: "all the 28th post picture will be drawn by you"), so
 *      no model writes or draws anything here; the two GIFs are drawn by code;
 *   3. it is scheduled in the Social studio at its time, the page reposting it where the plan says so, only when the
 *      owner has turned "Schedule them by themselves" on; otherwise it waits as a draft.
 * The Social studio's own scheduler then posts it, checks the rules once more, and adds the first comment.
 *
 * Once a post is scheduled it is never touched again: an edit or a cancel made in the Social studio stands.
 * A post whose picture is missing three heartbeats in a row is left unscheduled and the owner is emailed once.
 * The autopilot keeps quiet on every day of the plan (`ensureQuietDays`), so there is one post a day at most.
 */
import { postProblems } from '@/lib/writing-rules'
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { PLAN, PLAN_FIRST, PLAN_LAST, type PlanPost } from './plan-posts'
import type { Draft } from './studio'
import { LOOKS, type Look } from './infographic'

export const LEAD_MS = 48 * 3600_000
/**
 * How long before its time a post is made. The posts of 9 to 14 January are made eight days before, from 1 to 6
 * January, one extra a day (owner, 15 December 2026: "The batch starting from 9th of Jan till 14th of Jan should be
 * written prior to 9th of Jan").
 */
export function leadMs(post: PlanPost): number {
  const day = post.at.slice(0, 10)
  return day >= '2027-01-09' && day <= '2027-01-14' ? 8 * 24 * 3600_000 : LEAD_MS
}
/** Too close to its time to make it now: the Social studio would miss its window. */
export const TOO_LATE_MS = 20 * 60_000
export const MAX_TRIES = 3
export const draftIdOf = (p: PlanPost) => `plan-${p.id}`

export interface NewsItem { title: string; date: string; what: string; source: string; url: string }

export interface PlanDeps {
  now: () => Date
  drafts: () => Promise<Draft[]>
  /** Adds a new draft. */
  create: (d: Draft) => Promise<void>
  mutate: (id: string, fn: (d: Draft) => void) => Promise<void>
  facts: () => Promise<string[]>
  news: (topic: string, spendId: string) => Promise<NewsItem[]>
  opening: (post: PlanPost, item: NewsItem, spendId: string) => Promise<string>
  /** The post's picture, drawn and checked ahead of time (`plan-pictures/<post id>.png`), or null when it is not there. */
  ownPicture: (postId: string) => Promise<Buffer | null>
  gif: (style: 'gif-levels' | 'gif-loop') => Promise<{ gif: string; seconds: number; scene: Record<string, unknown> }>
  saveImage: (id: string, png: Buffer) => Promise<void>
  saveGif: (id: string, gif: string, seconds: number, scene: Record<string, unknown>) => Promise<void>
  alert: (subject: string, html: string, key: string) => Promise<void>
  quiet: (dates: string[]) => Promise<number>
  /**
   * Whether the plan schedules its posts by itself. Off unless the owner turns it on (owner, 15 December 2026: "I
   * don't want you to schedule"): then each post is made two days ahead as a draft, words, picture and first comment
   * ready, and the owner approves and schedules it in the Social studio.
   */
  auto: () => Promise<boolean>
}

/** India dates from `from` to the last day of the plan. */
export function planDates(from: string): string[] {
  const out: string[] = []
  for (let d = new Date(`${from < PLAN_FIRST ? PLAN_FIRST : from}T12:00:00Z`); d.toISOString().slice(0, 10) <= PLAN_LAST; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10))
  return out
}

/**
 * Each picture post's look. A kind of picture takes its looks in turn, so two posts in a row never look alike
 * (owner, 15 December 2026: "Fresh idea fresh design will be created rather then repetitive?").
 */
export function planLooks(posts: PlanPost[] = PLAN): Record<string, Look> {
  const turn: Record<string, number> = {}, out: Record<string, Look> = {}
  let last: Look | null = null
  for (const p of [...posts].sort((a, b) => a.at.localeCompare(b.at))) {
    if (p.style !== 'clean' && p.style !== 'notebook') continue
    const list = LOOKS[p.style]
    let i = turn[p.style] || 0
    if (list[i % list.length] === last) i++
    out[p.id] = list[i % list.length]
    turn[p.style] = i + 1
    last = out[p.id]
  }
  return out
}

/** The draft ids of the last two picture posts before this one: the reviewer compares the new picture with them. */
export function recentPictureIds(post: PlanPost, posts: PlanPost[] = PLAN): string[] {
  return posts.filter(p => p.at < post.at && (p.style === 'clean' || p.style === 'notebook')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 2).map(draftIdOf)
}

const wordSet = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9][a-z0-9-]{3,}/g) || [])
/** Two lines are too close when half their longer words are the same: a reader would feel they read it before. */
export function tooClose(a: string, b: string): boolean {
  const x = wordSet(a), y = wordSet(b)
  if (x.size < 3 || y.size < 3) return false
  let both = 0
  for (const w of x) if (y.has(w)) both++
  return both / (x.size + y.size - both) >= 0.5
}
const firstLine = (t: string) => t.trim().split('\n')[0]

const HOSTS = ['microsoft.com', 'azure.com', 'github.blog', 'github.com', 'anthropic.com', 'claude.com', 'openai.com']
/** A news item is used only from a known publisher's own site, dated in the last two weeks, never in the future. */
export function usableNews(items: unknown, now: Date): NewsItem[] {
  const today = now.toISOString().slice(0, 10)
  const since = new Date(now.getTime() - 14 * 86_400_000).toISOString().slice(0, 10)
  const out: NewsItem[] = []
  for (const x of Array.isArray(items) ? items : []) {
    if (!x || typeof x !== 'object') continue
    const n = x as Record<string, unknown>
    const date = String(n.date || ''), title = String(n.title || '').trim(), what = String(n.what || '').trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < since || date > today || !title || !what) continue
    let host = ''
    try { const u = new URL(String(n.url || '')); if (u.protocol === 'https:') host = u.hostname.toLowerCase() } catch { continue }
    if (!HOSTS.some(h => host === h || host.endsWith(`.${h}`))) continue
    out.push({ title: title.slice(0, 200), date, what: what.slice(0, 400), source: String(n.source || host).slice(0, 80), url: String(n.url) })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
}

const partOf = (s: string) => s.match(/Part \d of 5/)?.[0] || ''

/**
 * The opening may change to this week's news; the rest of the post stays as approved. The new post must pass the
 * writing rules with the owner's facts and the news item as its only facts, and keep its series part, or the approved
 * words are kept.
 */
export async function freshOpening(post: PlanPost, deps: PlanDeps, spendId: string): Promise<{ text: string; note: string }> {
  if (!post.news) return { text: post.text, note: 'personal story, kept as written' }
  let items: NewsItem[] = []
  try { items = await deps.news(post.news, spendId) } catch (e: any) { return { text: post.text, note: `news check failed (${String(e?.message || e).slice(0, 80)}), kept as written` } }
  if (!items.length) return { text: post.text, note: 'no news from a known source in the last two weeks, kept as written' }
  const item = items[0]
  let opening = ''
  try { opening = (await deps.opening(post, item, spendId)).trim() } catch { return { text: post.text, note: 'the new opening could not be written, kept as written' } }
  if (!opening) return { text: post.text, note: `news found (${item.title}) but it does not fit, kept as written` }
  const [first, ...rest] = post.text.split(/\n\s*\n/)
  if (partOf(first) && !opening.includes(partOf(first))) return { text: post.text, note: 'the new opening dropped the series part, kept as written' }
  const since = deps.now().getTime() - 21 * 86_400_000
  const recent = [
    ...PLAN.filter(p => p.id !== post.id).map(p => p.text),
    ...(await deps.drafts()).filter(d => d.id !== draftIdOf(post) && Date.parse(d.createdAt) >= since).map(d => d.text || ''),
  ]
  if (recent.some(t => tooClose(firstLine(opening), firstLine(t)))) return { text: post.text, note: 'the new opening read like a recent post, kept as written' }
  const text = plainForLinkedIn([opening, ...rest].join('\n\n'))
  const facts = [...(await deps.facts()), post.text, `${item.date}, ${item.source}: ${item.title}. ${item.what}`].join('\n')
  const problems = postProblems(text, { voice: 'I', facts, hasLink: true })
  if (problems.length) return { text: post.text, note: `the new opening broke the rules (${problems[0]}), kept as written` }
  return { text, note: `opens from ${item.source}, ${item.date}: ${item.title}` }
}

/** The post's time as the owner reads it, India time, like "Tue 16 Dec, 9:00 AM". */
export const istLabel = (at: string) => new Date(at).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ (am|pm)$/i, m => m.toUpperCase())

function newDraft(post: PlanPost, now: Date, auto: boolean): Draft {
  const at = now.toISOString()
  return {
    id: draftIdOf(post), kind: 'post', status: auto ? 'approved' : 'draft', topic: `Plan, ${auto ? '' : 'suggested for '}${istLabel(post.at)}${post.page ? ', page reposts' : ''}: ${post.text.split('\n')[0]}`.slice(0, 200),
    text: post.text, plain: true, firstComment: post.firstComment, imagePrompt: post.picture, hasImage: false,
    createdAt: at, updatedAt: at, published: [], trace: [], plan: { postId: post.id, state: 'making', tries: 0 },
  }
}

/** Makes the next plan post that is due, and schedules it only when the owner has turned that on. One a heartbeat, so a run never takes long. */
export async function planTick(deps: PlanDeps): Promise<string[]> {
  const now = deps.now()
  const out: string[] = []
  let auto = false
  try { auto = (await deps.auto()) === true } catch { auto = false }
  // The autopilot keeps quiet on plan days only while the plan posts by itself; drafts take no day from it.
  if (auto) try { const n = await deps.quiet(planDates(now.toISOString().slice(0, 10))); if (n) out.push(`autopilot kept quiet on ${n} more plan day(s)`) } catch (e: any) { out.push(`quiet days not set: ${String(e?.message || e).slice(0, 100)}`) }
  const drafts = await deps.drafts()
  // A draft whose opening an earlier version changed to the week's news gets the plan's own words back, unless it
  // has been posted (owner, 15 December 2026: the posts are the plan's, used as written).
  for (const post of PLAN) {
    const id = draftIdOf(post), d = drafts.find(x => x.id === id)
    if (!d || d.published.length || !d.plan?.news?.startsWith('opens from') || d.text === post.text) continue
    await deps.mutate(id, x => {
      x.text = post.text
      x.firstComment = post.firstComment
      x.trace = [...(x.trace || []), { agent: 'plan', label: 'Words', output: "the plan's own words put back", usd: 0 }]
      x.plan = { ...x.plan!, news: "the plan's own words" }
    })
    d.text = post.text
    out.push(`${post.id}: the plan's own words put back`)
  }
  // A draft made before the pictures were drawn ahead of time gets the one drawn ahead in place of the picture the
  // site drew, unless it has been posted (owner, 15 December 2026: "all the 28th post picture will be drawn by you").
  for (const post of PLAN) {
    const id = draftIdOf(post), d = drafts.find(x => x.id === id)
    if (!d || d.published.length || !d.plan || d.plan.picture === 'ahead' || (post.style !== 'clean' && post.style !== 'notebook')) continue
    if (d.plan.state !== 'ready' && d.plan.state !== 'scheduled') continue
    const png = await deps.ownPicture(post.id).catch(() => null)
    if (!png) continue
    await deps.saveImage(id, png)
    await deps.mutate(id, x => {
      x.hasImage = true
      x.trace = [...(x.trace || []), { agent: 'plan', label: 'Picture', output: 'the picture drawn ahead of time put in', usd: 0 }]
      x.plan = { ...x.plan!, picture: 'ahead' }
    })
    out.push(`${post.id}: the picture drawn ahead of time put in`)
  }
  // Switched on later (owner, 15 December 2026: "other post, all the posts that we have, you can put it in the
  // daytime"): a post already made as a draft while the switch was off is scheduled for its own time, if that time is
  // still ahead and nobody has scheduled, posted or set it aside.
  if (auto) for (const post of PLAN) {
    const id = draftIdOf(post), at = Date.parse(post.at)
    const d = drafts.find(x => x.id === id)
    if (!d || d.plan?.state !== 'ready' || d.scheduled || d.published.length || at - now.getTime() < TOO_LATE_MS) continue
    await deps.mutate(id, x => {
      x.status = 'approved'
      x.scheduled = { at: new Date(at).toISOString(), as: post.page ? ['member', 'organization'] : ['member'], media: x.motion ? 'gif' : 'still', state: 'pending', tries: 0 }
      x.plan = { ...x.plan!, state: 'scheduled' }
    })
    out.push(`${post.id}: made earlier, now scheduled for ${post.at}`)
  }
  for (const post of PLAN) {
    const at = Date.parse(post.at), id = draftIdOf(post)
    if (at - now.getTime() > leadMs(post) || at - now.getTime() < TOO_LATE_MS) continue
    const d = drafts.find(x => x.id === id)
    // Scheduled, failed or posted: never touched again (an edit or a cancel in the Social studio stands).
    if (d && (!d.plan || d.plan.state !== 'making' || d.published.length)) continue
    if (!d) await deps.create(newDraft(post, now, auto))
    const tries = (d?.plan?.tries || 0) + 1
    try {
      const fresh = { text: post.text, note: "the plan's own words" }
      let media: 'gif' | 'still' = 'still', note = ''
      if (post.style === 'gif-levels' || post.style === 'gif-loop') {
        const g = await deps.gif(post.style)
        await deps.saveGif(id, g.gif, g.seconds, g.scene)
        media = 'gif'; note = 'GIF drawn by code'
      } else {
        const png = await deps.ownPicture(post.id)
        if (!png) throw new Error('picture: the picture drawn ahead of time is not there')
        await deps.saveImage(id, png)
        note = `picture drawn ahead of time, ${planLooks()[post.id]} look`
      }
      await deps.mutate(id, x => {
        x.text = fresh.text
        x.firstComment = post.firstComment
        x.hasImage = media === 'still' || x.hasImage
        x.trace = [...(x.trace || []), { agent: 'plan', label: 'Words', output: fresh.note, usd: 0 }, { agent: 'plan', label: 'Picture', output: note, usd: 0 }]
        if (auto) {
          x.scheduled = { at: new Date(at).toISOString(), as: post.page ? ['member', 'organization'] : ['member'], media, state: 'pending', tries: 0 }
          x.plan = { postId: post.id, state: 'scheduled', tries, news: fresh.note, picture: media === 'still' ? 'ahead' : undefined }
        } else {
          x.status = 'draft'
          x.plan = { postId: post.id, state: 'ready', tries, news: fresh.note, picture: media === 'still' ? 'ahead' : undefined }
        }
      })
      out.push(`${post.id}: ${auto ? `scheduled for ${post.at}` : `ready to schedule for ${post.at}`} (${fresh.note}; ${note})`)
    } catch (e: any) {
      const msg = String(e?.message || e).slice(0, 300)
      const failed = tries >= MAX_TRIES
      await deps.mutate(id, x => { x.plan = { postId: post.id, state: failed ? 'failed' : 'making', tries, error: msg } })
      out.push(`${post.id}: not made (${tries}/${MAX_TRIES}): ${msg}`)
      if (failed) await deps.alert('A post of the 30-day LinkedIn plan could not be made', `<p>The post for ${post.at.slice(0, 16).replace('T', ' ')} India time ("${post.text.split('\n')[0].replace(/[&<>]/g, '')}") could not be made after ${MAX_TRIES} tries: ${msg.replace(/[&<>]/g, '')}.</p><p>It is in the Social studio as a draft. Add a picture there, or post it without one.</p>`, `plan-failed-${post.id}`).catch(() => {})
    }
    break
  }
  return out.length ? out : ['nothing due']
}
