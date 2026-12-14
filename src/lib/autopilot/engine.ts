import { randomBytes } from 'crypto'
import { hhmmToMinutes, isWeekend, localParts, zonedToUtc } from './time'
import type { Config, DayPlan, Slot, State, TargetKey, TargetState, TopicIdea } from './types'
import { echoedHook, firstLine, freshIdeas, ideaVendor, pillarsFor, planSlots, vendorCounts, type Embed } from './variety'
import { addDays, blogSubject, mondayOf, nextEnding, nextPageType, nextProfileType, nextShape, pageTypesIn, pageWeekMax, pickSubject, profileTypesIn, repeatsPost, subjectsFor, timesOn, type Catalogue } from './weekly'
import { postProblems } from '@/lib/writing-rules'
import { criticCfg, ratingEmail, sharpen, type Critique } from './critic'
import { momentFact, namesWithoutConsent, pickMoment, toSlotMoment, usesMoment, type Moment } from './moments'

// The autopilot engine. Pure orchestration over injected dependencies, so every safeguard can be tested without
// touching LinkedIn or a model. `tick` is called every ~15 minutes by a scheduled job and is safe to call twice.
export interface Deps {
  now(): Date
  load(): Promise<State>
  save(s: State): Promise<void>
  research(ctx: { date: string; weekend: boolean; cfg: Config; recent: string[]; avoidVendors?: string[]; recentFormats?: string[]; pillars?: string[]; courses?: string[] }): Promise<TopicIdea[]>
  generate(ctx: { slot: Slot; cfg: Config; notes: string[]; recentHooks?: string[] }): Promise<{ draftId: string; text: string; verdict: 'pass' | 'revise'; notes: string[]; variant?: string; angle?: string }>
  /** null when the draft was deleted. publishedAs lists targets it was already posted to (by hand or by us). */
  draft(id: string): Promise<{ text: string; publishedAs: TargetKey[] } | null>
  approve(id: string): Promise<void>
  publish(id: string, target: TargetKey, opts: { commentary?: string; reshareOf?: string; weekly?: boolean }): Promise<{ urn: string; commentError?: string }>
  /** Tries a post's first comment again, with the words already written. */
  commentAgain?(id: string, target: TargetKey, urn: string): Promise<{ text?: string; error?: string }>
  tokens(): Promise<Record<TargetKey, { ok: boolean; days: number }>>
  alert(subject: string, html: string, dedupeKey: string): Promise<void>
  sleep(ms: number): Promise<void>
  /** Embeddings for the meaning-based repeat check. Optional: without it, the word-overlap check is used alone. */
  embed?: Embed
  /** Posts made outside the autopilot (Social Studio, blog shares) in the last 30 days, so they are not repeated either. */
  pastPosts?(): Promise<{ at: string; title: string; hook?: string; text?: string }[]>
  /** HTML buttons for an alert email that act on a slot without signing in (signed, expiring links). */
  links?(slotId: string, actions: EmailAction[]): string
  /**
   * The last look at a post the reviewer is still not satisfied with after every rewrite: would publishing it break
   * a rule that matters (something untrue, something of ours called free, a customer named), or is it only not as
   * good as it could be? `ok` means publish. See "A remark is not a reason to hold" in src/lib/writing-rules.ts.
   * Optional: without it such a post is held, as it always was.
   */
  lastLook?(ctx: { text: string; notes: string[]; slot?: Slot }): Promise<{ ok: boolean; notes: string[] }>
  /** The weekly plan: what can be written about (the owner's record, the courses, the partner services). */
  catalogue?(): Promise<Catalogue>
  /**
   * The critic (owner, 14 December 2026): scores a weekly-plan post out of 10 with reasons and fixes (critic.ts, RUBRIC).
   * null when its reply cannot be read. Optional: without it posts go out unscored, as before.
   */
  critique?(ctx: { slot: Slot; text: string }): Promise<Critique | null>
  /** Rewrites a post with the critic's fixes, from the same facts and rules. Returns the new words; nothing is saved. */
  improve?(ctx: { slot: Slot; text: string; critique: Critique }): Promise<string | null>
  /** Puts the chosen words into the draft (the critic's rewrite replaces the writer's). */
  setText?(draftId: string, text: string): Promise<void>
  /**
   * The bank of real moments (moments.ts, owner 14 December 2026): every moment, whatever its status. A post is offered
   * only an approved one. Optional: without it posts are written as before.
   */
  moments?(): Promise<Moment[]>
  /** Searches the owner's own sources for new moments and keeps them as suggestions (moments-live.ts). Once a day. */
  findMoments?(now: Date): Promise<string[]>
}

export type EmailAction = 'approve' | 'release' | 'skip'
const TARGETS: TargetKey[] = ['organization', 'member']
const STUCK_MS = 10 * 60_000
const iso = (d: Date) => d.toISOString()

export async function withRetry<T>(fn: () => Promise<T>, o: { tries?: number; baseMs?: number; sleep: (ms: number) => Promise<void>; retryable?: (e: any) => boolean }): Promise<T> {
  const tries = o.tries ?? 3
  let last: any
  for (let i = 0; i < tries; i++) {
    try { return await fn() } catch (e: any) {
      last = e
      const retry = o.retryable ? o.retryable(e) : true
      if (!retry || i === tries - 1) break
      await o.sleep((o.baseMs ?? 2000) * 2 ** i + Math.floor(Math.random() * 500))
    }
  }
  throw last
}

/** Errors worth retrying: rate limits, server errors, timeouts and network problems. Validation errors are not. */
export const isTransient = (e: any) => /429|5\d\d|timeout|timed out|ECONN|ETIMEDOUT|fetch failed|network|rate limit|temporar|overloaded|busy/i.test(String(e?.message || e))

const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3))
export function similar(a: string, b: string) {
  const x = words(a), y = words(b)
  if (!x.size || !y.size) return 0
  let n = 0
  x.forEach(w => { if (y.has(w)) n++ })
  return n / (x.size + y.size - n)
}

/** Hard screen: the first configured keyword the text contains, or null. Deliberately plain and conservative. */
export function mentionsAvoided(text: string, keywords: string[]): string | null {
  const t = text.toLowerCase()
  // Matches at the START of a word, so "election" catches "elections" but not "selection", and "politic" catches "political".
  return keywords.map(k => k.trim().toLowerCase()).filter(Boolean).find(k => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) ?? null
}

/** The day's slot times from config: validated for spacing and the daily cap. */
export function slotsFor(date: string, cfg: Config): { at: Date; kind: Slot['kind']; weekend: boolean }[] {
  const weekend = isWeekend(new Date(`${date}T00:00:00Z`).getUTCDay())
  const list = [...(weekend ? cfg.weekendSlots : cfg.weekdaySlots)].sort((a, b) => hhmmToMinutes(a.time) - hhmmToMinutes(b.time))
  const out: { at: Date; kind: Slot['kind']; weekend: boolean }[] = []
  for (const s of list) {
    const at = zonedToUtc(date, s.time, cfg.tz)
    const prev = out[out.length - 1]
    if (prev && (at.getTime() - prev.at.getTime()) / 60000 < cfg.minGapMinutes) continue
    out.push({ at, kind: s.kind, weekend })
    if (out.length >= cfg.dailyMax) break
  }
  return out
}

function note(s: State, now: Date, msg: string) {
  s.log.push({ at: iso(now), msg })
  if (s.log.length > 300) s.log = s.log.slice(-300)
}

const html = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/**
 * Researches and plans one day's slots, and records them in the history (so later days avoid them). Used by `tick`
 * and by dry runs. Throws when there are not enough fresh ideas to fill the day.
 */
export async function planDay(d: Deps, s: State, today: string, weekend: boolean, now: Date): Promise<Slot[]> {
  const cfg = s.config
  const past = [
    ...s.history.filter(h => Date.parse(h.at) > now.getTime() - 30 * 86_400_000),
    ...(d.pastPosts ? await d.pastPosts().catch(() => []) : []),
  ]
  const planned = slotsFor(today, cfg)
  const vendorWeek = vendorCounts(s.history, now, 7)
  const cap = cfg.companyWeeklyMax ?? 1
  const core = cfg.coreVendors ?? []
  // One stream for each slot, changing with the day of the week (the saved `slotPillars` is no longer read)
  const pillars = pillarsFor(today, planned)
  const recentFormats = s.history.filter(h => h.format).slice(-8).map(h => h.format!)
  let ideas = await d.research({ date: today, weekend, cfg, recent: past.map(h => h.title), avoidVendors: Object.keys(vendorWeek).filter(v => vendorWeek[v] >= cap && !core.includes(v)), recentFormats, pillars })
  ideas = await freshIdeas(ideas, past, d.embed, now)
  // The formats each pillar used on its last two days, so the pillar rotates formats.
  const pillarFormats: Record<string, string[]> = {}
  for (const h of s.history.filter(x => x.pillar && x.format && Date.parse(x.at) > now.getTime() - 2.5 * 86_400_000)) (pillarFormats[h.pillar!] ||= []).push(h.format!)
  const chosen = ideas.length >= planned.length ? planSlots(ideas, planned, { lastFormat: recentFormats[recentFormats.length - 1], vendorWeek, vendorCap: cap, pillars: pillars.length === planned.length ? pillars : undefined, core, pillarFormats }) : null
  if (!chosen) throw new Error(`Only ${ideas.length} fresh topics found for ${planned.length} slots`)
  const slots = planned.map((p, k): Slot => ({
    id: `${today}-${k + 1}`, date: today, at: iso(p.at), kind: p.kind, weekend: p.weekend, topic: chosen[k],
    status: 'planned', genAttempts: 0, regens: 0, updatedAt: iso(now),
    targets: Object.fromEntries(TARGETS.filter(t => cfg.targets[t]).map(t => [t, { status: 'pending', at: iso(new Date(p.at.getTime() + (t === 'member' ? cfg.staggerMinutes * 60_000 : 0))), attempts: 0 } as TargetState])),
  }))
  s.history.push(...slots.map(sl => ({ at: iso(now), title: sl.topic!.title, angle: sl.topic!.angle, vendor: ideaVendor(sl.topic!) || sl.topic!.vendor, format: sl.kind === 'poll' ? 'poll' : sl.topic!.format, pillar: pillars[slots.indexOf(sl)], slotId: sl.id })))
  s.history = s.history.slice(-200)
  return slots
}

// ---- The weekly plan (owner, 13 December 2026) ------------------------------------------------------------------------

/** Everything the writer of a weekly-plan post was allowed to use: the fact sheet, the subject and, for news, the story. */
export const factsOf = (slot: Slot, factSheet: string[]) => [
  ...factSheet, ...(slot.subject?.facts || []), ...(slot.topic?.facts || []), slot.topic?.angle || '', slot.topic?.why || '', slot.topic?.date || '',
  ...(slot.context || []).flatMap(c => [...(c.facts || []), c.angle || '', c.date || '']),
  slot.moment ? momentFact(slot.moment) : '',
].join('\n')

/** What breaks the rules in a weekly-plan post. Empty for the old daily slots, which the reviewer alone checks. */
export const ruleProblems = (slot: Slot, text: string, factSheet: string[]) =>
  slot.stream ? [
    ...postProblems(text, { voice: slot.stream === 'profile' ? 'I' : 'we', facts: factsOf(slot, factSheet), news: slot.postType === 'news', questionOpening: slot.shape === 'question', hasLink: !!(slot.subject?.link?.url || slot.topic?.sources?.length) }),
    // A learner who has not agreed to be named is never named, whatever the writer or the critic did.
    ...(slot.moment?.withhold && namesWithoutConsent(text, slot.moment.withhold).length ? ['It names the learner of the real moment, who has not agreed to be named. Say "a learner" instead.'] : []),
  ] : []

/**
 * The company page posts once a week, and that post is a repost of one of the owner's profile posts with one line
 * (owner, 13 December 2026: "Once a week, repost of what is presented via the profile should be good enough"). No page
 * posts of its own: on Sunday 13 December the page's own Sunday 12:00 post went out, and the owner did not want it.
 * The profile post most about what the page offers is the one reposted: a course, then Claude Partner work, then the
 * owner's career, then news.
 */
export const PAGE_REPOST_ORDER = ['courses', 'partner', 'career', 'news']
/** A day the autopilot keeps out of: a post of the owner's own is booked for it (Config.quietDates). */
export const QUIET = 'a post of yours is already booked that day, so the autopilot stays quiet (Settings, Quiet days)'
export const isQuiet = (cfg: Config, date: string) => (cfg.quietDates || []).includes(date)
export const ONE_A_WEEK = 'the page reposts one profile post a week'
export const NO_OWN_PAGE_POSTS = 'the page no longer posts its own (one repost a week instead)'
export function assignPageReposts(s: State, now: Date): void {
  const cfg = s.config
  const weeks = new Map<string, Slot[]>()
  for (const day of Object.values(s.days)) {
    if (!day.weekly) continue
    for (const sl of day.slots) {
      // A page post of its own that has not gone out is set aside.
      if (sl.stream === 'page') {
        if (!['done', 'skipped'].includes(sl.status)) { sl.status = 'skipped'; sl.reason = NO_OWN_PAGE_POSTS }
        for (const t of Object.values(sl.targets) as TargetState[]) if (['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = NO_OWN_PAGE_POSTS }
        continue
      }
      if (sl.stream === 'profile') weeks.set(mondayOf(sl.date), [...(weeks.get(mondayOf(sl.date)) || []), sl])
    }
  }
  const out = (t?: TargetState) => !!t && (t.status === 'done' || t.status === 'manual')
  for (const list of weeks.values()) {
    const ordered = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    let keep = ordered.find(sl => out(sl.targets.organization))
    if (!keep && cfg.targets.organization && cfg.targets.member) {
      const open = (sl: Slot) => !isQuiet(cfg, sl.date) && sl.status !== 'skipped' && !!sl.targets.member && ['pending', 'held'].includes(sl.targets.member.status) && Date.parse(sl.targets.member.at) > now.getTime()
      const rank = (sl: Slot) => { const i = PAGE_REPOST_ORDER.indexOf(String(sl.postType)); return i < 0 ? 9 : i }
      // Once chosen, a post keeps the repost (so the choice does not move about), unless it can no longer go out.
      keep = ordered.find(sl => !isQuiet(cfg, sl.date) && sl.status !== 'skipped' && !!sl.targets.member && !['skipped', 'failed'].includes(sl.targets.member.status) && !!sl.targets.organization && ['pending', 'held'].includes(sl.targets.organization.status))
        || ordered.filter(open).sort((a, b) => rank(a) - rank(b))[0]
      if (keep) {
        const t = keep.targets.organization
        if (!t || (t.status === 'skipped' && t.reason === ONE_A_WEEK)) keep.targets.organization = { status: 'pending', at: iso(new Date(Date.parse(keep.targets.member!.at) + cfg.week.repostAfterMinutes * 60_000)), attempts: 0 }
      }
    }
    for (const sl of ordered) {
      const t = sl.targets.organization
      if (sl !== keep && t && ['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = ONE_A_WEEK }
    }
  }
}

/** What the weekly plan's posts said in the last four weeks, for the repeat check. */
const recentTexts = async (d: Deps, s: State, now: Date) => [
  ...s.history.filter(h => h.text && Date.parse(h.at) > now.getTime() - 28 * 86_400_000).map(h => h.text!),
  ...(d.pastPosts ? (await d.pastPosts().catch(() => [])).filter(p => p.text && Date.parse(p.at) > now.getTime() - 28 * 86_400_000).map(p => p.text!) : []),
]

/**
 * The market side of a post's angle: what is changing this week for AI and Microsoft professionals (a release, an
 * exam that is new or retiring, a shift in hiring). Found as the post is drafted; a story another recent post
 * already leaned on is left out. Failing to find any is fine: the subject is then the angle.
 */
async function marketFor(d: Deps, s: State, slot: Slot, now: Date): Promise<Slot['context']> {
  const used = Object.values(s.days).flatMap(x => x.slots).filter(x => x.context?.length && Date.parse(x.at) > now.getTime() - 14 * 86_400_000).flatMap(x => x.context!.map(c => c.title))
  const ideas = await d.research({ date: slot.date, weekend: slot.weekend, cfg: s.config, recent: used, pillars: ['market'] })
  const fresh = await freshIdeas(ideas, used.map(title => ({ title })), undefined, now)
  return fresh.filter(i => i.facts?.length).slice(0, 2).map(i => ({ ...i, facts: i.facts!.slice(0, 5) }))
}

/**
 * Plans the coming days (today and `aheadDays - 1` more) that have no weekly plan yet: one slot for each post time of
 * the week, the kind of each post taking turns, and what it is about. A news post gets its story on the day (news
 * must be fresh). An older daily plan for a date is set aside where it has not gone out: the page's daily news stops.
 * Returns how many slots it planned.
 */
export async function planWeek(d: Deps, s: State, now: Date): Promise<number> {
  const cfg = s.config
  if (cfg.plan !== 'weekly' || !d.catalogue) return 0
  const today = localParts(now, cfg.tz).date
  let cat: Catalogue | null = null
  let planned = 0
  for (let k = 0; k < Math.max(1, cfg.week.aheadDays); k++) {
    const date = addDays(today, k)
    const old = s.days[date]
    if (old?.weekly) continue
    if (isQuiet(cfg, date)) continue
    cat = cat || await d.catalogue()
    for (const sl of old?.slots || []) {
      if (sl.stream || ['done', 'skipped'].includes(sl.status)) continue
      sl.status = 'skipped'; sl.reason = 'replaced by the weekly plan'
      for (const t of Object.values(sl.targets) as TargetState[]) if (['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = 'replaced by the weekly plan' }
    }
    const slots: Slot[] = []
    for (const [n, w] of timesOn(date, cfg.week).entries()) {
      const at = zonedToUtc(date, w.time, cfg.tz)
      if (at.getTime() <= now.getTime()) continue
      const hist = s.history.filter(h => h.postType)
      // The page writes nothing of its own any more (assignPageReposts): only the profile's times are planned.
      if (w.stream !== 'profile') continue
      const type: string | null = nextProfileType(hist.filter(h => !h.postType!.startsWith('page:')).map(h => h.postType!), profileTypesIn(cat))
      if (!type) continue
      const subject = type === 'news' ? undefined : pickSubject(subjectsFor(cat, type), hist.map(h => h.subjectKey || '').filter(Boolean)) || undefined
      if (type !== 'news' && !subject) continue
      // The page's repost is given to one post a week, afterwards (assignPageReposts).
      const targets: Slot['targets'] = {}
      if (cfg.targets.member) targets.member = { status: 'pending', at: iso(at), attempts: 0 }
      if (!Object.keys(targets).length) continue
      const slot: Slot = {
        id: `${date}-p${n + 1}`, date, at: iso(at), kind: 'post', weekend: isWeekend(new Date(`${date}T12:00:00Z`).getUTCDay()),
        stream: w.stream, postType: type as Slot['postType'], subject: subject ? { key: subject.key, title: subject.title, facts: subject.facts, link: subject.link } : undefined,
        status: 'planned', genAttempts: 0, regens: 0, updatedAt: iso(now), targets,
      }
      slots.push(slot)
      s.history.push({ at: iso(now), title: subject?.title || 'News, with what I would do about it', postType: type, subjectKey: subject?.key, slotId: slot.id })
    }
    s.history = s.history.slice(-200)
    s.days[date] = { date, weekly: true, researchedAt: iso(now), researchAttempts: 0, slots: [...(old?.slots || []), ...slots] }
    planned += slots.length
  }
  assignPageReposts(s, now)
  if (planned) note(s, now, `Planned ${planned} posts for the days ahead`)
  // What the owner still has to give is asked for by email, once a week.
  if (cat?.missing.length && (!s.askedAt || now.getTime() - Date.parse(s.askedAt) > 7 * 86_400_000)) {
    s.askedAt = iso(now)
    await d.alert('The autopilot needs a few facts from you', `<p>Course posts and career posts use only what you have given. These are still missing, so those posts leave them out:</p><ul>${cat.missing.map(m => `<li>${html(m)}</li>`).join('')}</ul><p>Add them yourself in the admin centre: <b>Autopilot, My record</b> (gennoor.com/admin/autopilot). The autopilot uses them from its next check.</p>`, 'ask-record')
  }
  return planned
}

/** A news slot gets its story on the day, from today's top stories, never one already posted. */
async function newsFor(d: Deps, s: State, slot: Slot, now: Date, cat: Catalogue | null = null): Promise<boolean> {
  const cfg = s.config
  const past = [...s.history.filter(h => Date.parse(h.at) > now.getTime() - 30 * 86_400_000), ...(d.pastPosts ? await d.pastPosts().catch(() => []) : [])]
  const recent = past.map(h => h.title)
  // First what changed for the courses we teach (an exam's skills, a retired exam, a release, a security notice), found
  // in primary sources and tied to the course; then today's top story (owner, 13 December 2026: the course-update
  // findings "can also be used to generate some post, if there is something really good").
  const courses = courseTitles(cat)
  if (courses.length) {
    const watch = await d.research({ date: slot.date, weekend: slot.weekend, cfg, recent, pillars: ['course-watch'], courses }).catch(() => [] as TopicIdea[])
    const fresh = await freshIdeas(watch.filter(i => i.course && courses.includes(i.course) && i.facts?.length && i.sources.length), past, d.embed, now)
    const hit = fresh[0]
    if (hit) {
      slot.topic = hit
      // Tied to the course, with no link of its own: the first comment is the source
      slot.subject = { key: `watch-${slot.id}`, title: hit.title, facts: [`This matters to people taking my course "${hit.course}".`] }
      slot.ending = 'question'
      const h = s.history.find(x => x.slotId === slot.id); if (h) { h.title = hit.title; h.angle = hit.angle }
      return true
    }
  }
  const ideas = await freshIdeas(await d.research({ date: slot.date, weekend: slot.weekend, cfg, recent, pillars: ['top-story'] }), past, d.embed, now)
  const idea = ideas.find(i => i.facts?.length) || ideas[0]
  if (!idea) return false
  slot.topic = idea
  const h = s.history.find(x => x.slotId === slot.id); if (h) { h.title = idea.title; h.angle = idea.angle }
  return true
}

/** The titles of the courses we teach, as the catalogue knows them (Studio and Udemy). */
export const courseTitles = (cat: Catalogue | null): string[] =>
  [...new Set([...(cat?.courses || []), ...(cat?.pageCourse || [])].map(c => c.title.trim()).filter(t => t && t.length < 120))].slice(0, 30)

export async function tick(d: Deps, opts: { force?: boolean } = {}): Promise<string[]> {
  const out: string[] = []
  const now = d.now()
  const s = await d.load()
  const cfg = s.config
  if (!cfg.enabled && !opts.force) return ['autopilot is off']

  // One tick at a time. A lease that expires on its own so a crash cannot block the schedule forever.
  if (s.lock && Date.parse(s.lock.until) > now.getTime()) return ['another tick is running']
  const me = randomBytes(4).toString('hex')
  s.lock = { until: iso(new Date(now.getTime() + 14 * 60_000)), by: me }
  await d.save(s)
  // Storage has no compare-and-swap, so after a short pause confirm the lock is still ours. Two ticks that started at
  // the same instant cannot both pass this check, so a slot is never published twice.
  await d.sleep(1200 + Math.floor(Math.random() * 800))
  if ((await d.load()).lock?.by !== me) return ['another tick won the lock']

  try {
    const { date: today, minutes: nowMin, dow } = localParts(now, cfg.tz)
    // One email per problem per day: the dedupe record lives in the same state this tick saves.
    const alertOnce = async (subject: string, body: string, key: string) => {
      if (s.alerted[key] === today) return
      s.alerted[key] = today
      for (const k of Object.keys(s.alerted)) if (s.alerted[k] < localParts(new Date(now.getTime() - 7 * 86_400_000), cfg.tz).date) delete s.alerted[k]
      await d.alert(subject, body, key)
    }
    s.lastTick = iso(now)

    // Once a day, the autopilot looks in the owner's own sources for real moments, and keeps what it finds as
    // suggestions that wait for the owner's approval on the Autopilot page (moments-live.ts). A failure is only noted.
    if (d.findMoments && s.momentsFoundOn !== today && nowMin >= hhmmToMinutes(cfg.researchTime)) {
      s.momentsFoundOn = today
      const found = await d.findMoments(now).catch((e: any) => [`failed: ${String(e?.message || e).slice(0, 160)}`])
      note(s, now, `real moments: ${found.join('; ').slice(0, 300)}`)
      out.push(`moments: ${found.join('; ').slice(0, 200)}`)
    }

    // 0. The weekly plan: the days ahead are planned, so today is already planned and needs no research.
    const weekly = await planWeek(d, s, now).catch((e: any) => { out.push(`weekly plan failed: ${String(e?.message || e).slice(0, 200)}`); return 0 })
    if (weekly) out.push(`planned ${weekly} posts ahead`)
    const catalogue = cfg.plan === 'weekly' && d.catalogue ? await d.catalogue().catch(() => null) : null
    const factSheet = catalogue ? [...catalogue.factSheet, ...(catalogue.recentWork || [])] : []

    // 1. Plan today: research the day's topics once the research time has passed.
    let day = s.days[today]
    if (!day && nowMin >= hhmmToMinutes(cfg.researchTime)) {
      day = s.days[today] = { date: today, researchAttempts: 0, slots: [] }
    }
    if (day && !day.weekly && cfg.plan !== 'weekly' && !day.researchedAt && day.researchAttempts < 4) {
      day.researchAttempts++
      const weekend = isWeekend(dow)
      try {
        day.slots = await planDay(d, s, today, weekend, now)
        note(s, now, `Planned ${day.slots.length} slots for ${today}`)
        out.push(`planned ${day.slots.length} slots`)
      } catch (e: any) {
        day.researchError = String(e?.message || e).slice(0, 300)
        out.push(`research failed (${day.researchAttempts}/4): ${day.researchError}`)
        if (day.researchAttempts >= 4) await alertOnce('Autopilot could not plan today', `<p>Research failed 4 times for ${today}: ${html(day.researchError)}</p><p>Nothing will be posted automatically today. You can post manually from the Social studio.</p>`, `research-${today}`)
      }
    }
    if (!day) { await d.save(s); return [...out, 'before research time'] }

    // 2. Each slot: manual takeover, drafting, quality gate, publishing.
    const tok = await d.tokens().catch(() => null)
    // Drafts you approved after their day (review mode) are still posted: they join today's loop until settled.
    const weekAgo = localParts(new Date(now.getTime() - 7 * 86_400_000), cfg.tz).date
    const approvedEarlier = Object.values(s.days).filter(x => x.date < today && x.date >= weekAgo)
      .flatMap(x => x.slots.filter(sl => sl.approved && sl.status === 'ready' && !sl.manual))
    // 2e. A first comment that failed as the post went out is tried again on the next checks, for a day, four times
    // in all; then the owner gets its words by email to add by hand (owner's page, 13 December 2026: "Link in the first
    // comment" and no comment). It runs for a slot that is already done too: a post that went out is usually done.
    const retryFirstComment = async (slot: Slot) => {
      if (d.commentAgain && slot.draftId) for (const t of TARGETS) {
        const ts = slot.targets[t]
        if (!ts || ts.status !== 'done' || !ts.commentError || !ts.urn || (ts.commentTries || 0) >= 4) continue
        if (now.getTime() - Date.parse(ts.doneAt || ts.at) > 86_400_000) continue
        const r = await d.commentAgain(slot.draftId, t, ts.urn).catch((e: any) => ({ text: undefined as string | undefined, error: String(e?.message || e).slice(0, 200) }))
        ts.commentTries = (ts.commentTries || 1) + 1
        if (!r.error) { ts.commentError = undefined; note(s, now, `${slot.id}: the first comment on ${t} is posted now`); out.push(`${slot.id}: first comment on ${t} added`) }
        else {
          ts.commentError = r.error
          if (ts.commentTries >= 4) await alertOnce('Autopilot: a post went out without its first comment', `<p>"${html(slot.subject?.title || slot.topic?.title || '')}" is on the ${t === 'organization' ? 'company page' : 'profile'}, but LinkedIn refused its first comment four times (${html(r.error)}). The post says the link is in the first comment, so please add it by hand:</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(r.text || '')}</pre>`, `comment-${slot.id}-${t}`)
        }
        await d.save(s)
      }
    }
    const yesterday = s.days[localParts(new Date(now.getTime() - 86_400_000), cfg.tz).date]
    for (const slot of [...(yesterday?.slots || []), ...day.slots]) await retryFirstComment(slot)
    for (const slot of [...day.slots, ...approvedEarlier]) {
      if (slot.status === 'done' || slot.status === 'skipped') continue
      // A quiet day (a post of the owner's own is booked): nothing is drafted or posted, and nothing is posted late
      // the next day either. Taken off the list in time, the slot carries on as before.
      if (isQuiet(cfg, slot.date) && !slot.manual) {
        if (slot.reason !== QUIET) { slot.reason = QUIET; out.push(`${slot.id}: quiet day, not posted`) }
        continue
      }
      if (slot.reason === QUIET) slot.reason = undefined
      const slotAt = Date.parse(slot.at)

      // 2a. Did the editor already post it? Then that target is theirs and we step aside.
      if (slot.draftId) {
        const dr = await d.draft(slot.draftId)
        if (!dr) { slot.status = 'skipped'; slot.reason = 'draft was deleted'; for (const t of TARGETS) { const ts = slot.targets[t]; if (ts && ts.status === 'pending') { ts.status = 'skipped'; ts.reason = 'draft deleted' } } continue }
        for (const t of TARGETS) {
          const ts = slot.targets[t]
          if (ts && ts.status === 'pending' && dr.publishedAs.includes(t)) { ts.status = 'manual'; ts.reason = 'you posted it'; out.push(`${slot.id}: ${t} posted by you, skipping`) }
        }
      }

      // 2b. Draft ahead of time, with the quality gate.
      if (slot.status === 'planned' && !slot.manual && now.getTime() >= slotAt - cfg.draftLeadMinutes * 60_000) {
        if (now.getTime() > slotAt + cfg.missedGraceMinutes * 60_000) { slot.status = 'skipped'; slot.reason = 'missed its window before it was ready'; continue }
        slot.status = 'drafting'
        // A news post of the weekly plan finds its story now.
        // First a blog article of ours that went live lately and no post has used: the post takes its topic and the
        // article is its first comment ("the comment can be a blog link", owner, 13 December 2026).
        if (slot.postType === 'news' && !slot.topic && !slot.subject) {
          const b = blogSubject(catalogue, s.history.map(h => h.subjectKey || '').filter(Boolean))
          if (b) {
            slot.subject = { key: b.key, title: b.title, facts: b.facts, link: b.link }
            const h = s.history.find(x => x.slotId === slot.id)
            if (h) { h.subjectKey = b.key; h.title = b.title }
          }
        }
        if (slot.postType === 'news' && !slot.topic && !slot.subject) {
          const found = await newsFor(d, s, slot, now, catalogue).catch((e: any) => { slot.reason = `no news story yet: ${String(e?.message || e).slice(0, 160)}`; return false })
          if (!found) {
            slot.status = 'planned'; slot.genAttempts++
            if (slot.genAttempts >= 3) { slot.status = 'skipped'; slot.reason = 'no fresh news story worth posting today' }
            out.push(`${slot.id}: ${slot.reason || 'no news story yet'}`)
            continue
          }
        }
        // The weekly plan: the angle's market context, and how this post opens and ends (never as the last one did).
        if (slot.stream && slot.postType !== 'news' && !slot.context) slot.context = await marketFor(d, s, slot, now).catch(() => [])
        if (slot.stream && !slot.shape) {
          const shaped = s.history.filter(h => h.shape)
          slot.shape = nextShape(shaped.map(h => h.shape!), (catalogue?.career || []).some(c => c.key.startsWith('training-')))
          slot.ending = nextEnding(shaped.map(h => h.ending || ''))
        }
        // A real moment the post may draw on (owner, 14 December 2026): approved, not used in the last month, and about
        // this post's course when the post is about one. Taken once, as a copy, so an edit of the bank later does not
        // change a post being written.
        if (slot.stream && slot.kind !== 'poll' && !slot.moment && d.moments) {
          const bank = await d.moments().catch(() => [] as Moment[])
          const used: Record<string, string> = {}
          for (const h of s.history) if (h.momentId && (!used[h.momentId] || h.at > used[h.momentId])) used[h.momentId] = h.at
          const about = [slot.subject?.title || '', ...(slot.subject?.facts || []), slot.topic?.title || '', ...(slot.topic?.facts || [])].join('\n')
          const m = pickMoment(bank, { postType: slot.postType, about, used, now })
          if (m) slot.moment = toSlotMoment(m)
        }
        const pastTexts = slot.stream ? await recentTexts(d, s, now) : []
        const notes: string[] = []
        // Oldest first, newest last, each opening once: the writer is shown the newest of these (it used to get the oldest).
        const openings = [...s.history.map(h => ({ at: h.at, hook: h.hook || '' })), ...(d.pastPosts ? (await d.pastPosts().catch(() => [])).map(p => ({ at: p.at, hook: p.hook || '' })) : [])]
          .filter(x => x.hook).sort((a, b) => a.at.localeCompare(b.at))
        const recentHooks = [...new Set(openings.map(x => x.hook))].slice(-30)
        let result: Awaited<ReturnType<Deps['generate']>> | null = null
        try {
          for (let r = 0; r <= cfg.maxRegens; r++) {
            result = await withRetry(() => d.generate({ slot, cfg, notes, recentHooks }), { tries: 3, baseMs: 4000, sleep: d.sleep, retryable: isTransient })
            const hit = mentionsAvoided(result.text, cfg.avoidKeywords)
            if (hit) { notes.push(`The post touches a topic we never post about (${hit}). Remove it.`); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...result.notes, `avoided topic: ${hit}`] }; continue }
            const echo = slot.kind === 'poll' ? null : echoedHook(result.text, recentHooks)
            if (echo) { notes.push(`The opening line repeats a recent post ("${echo}"). Open with a completely different hook.`); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...result.notes, 'opening repeats a recent post'] }; continue }
            // The weekly plan's rules, checked by code: whatever the reviewer said, a post that breaks one is rewritten.
            const broken = ruleProblems(slot, result.text, factSheet)
            if (broken.length) { notes.push(...broken); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: broken }; continue }
            // No repeats: a post too close in wording to one of the last four weeks is written again.
            if (repeatsPost(result.text, pastTexts)) { const n = 'The post repeats the wording of a recent post. Write it with a different angle, opening and words.'; notes.push(n); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [n] }; continue }
            if (result.verdict === 'pass') break
            notes.push(...result.notes.slice(0, 4))
            slot.regens = r + 1
          }
        } catch (e: any) {
          slot.genAttempts++
          slot.status = 'planned'
          slot.reason = `drafting failed: ${String(e?.message || e).slice(0, 200)}`
          out.push(`${slot.id}: ${slot.reason}`)
          if (slot.genAttempts >= 4) {
            slot.status = 'held'
            await alertOnce(`Autopilot could not write the ${slot.kind} for ${new Date(slot.at).toUTCString()}`, `<p>Drafting failed ${slot.genAttempts} times: ${html(slot.reason)}</p><p>"${html(slot.topic?.title || '')}" will not be posted automatically.</p>`, `gen-${slot.id}`)
          }
          continue
        }
        if (!result) continue
        slot.draftId = result.draftId
        slot.variant = result.variant
        if (result.angle) slot.angle = result.angle.slice(0, 300)
        // "They can do posting automatically" (owner, 20 November 2026, on a post held for a remark about style).
        // A post the reviewer still questions after every rewrite is held only if something a rule can name is
        // wrong with it. What code can see (a banned topic, an opening that repeats a recent post, a poll that is
        // not a poll) holds it as before. Otherwise the last look decides: a remark about style lets it go out,
        // and what the reviewer still asked for is kept on the slot for the Autopilot page.
        const banned = mentionsAvoided(result.text, cfg.avoidKeywords)
        const repeats = slot.kind === 'poll' ? null : echoedHook(result.text, recentHooks)
        // A broken rule of the weekly plan is never waved through by the last look: the post is held.
        const broken = ruleProblems(slot, result.text, factSheet)
        if (slot.stream && repeatsPost(result.text, pastTexts)) broken.push('It repeats the wording of a recent post.')
        if (broken.length) result = { ...result, verdict: 'revise', notes: broken }
        let remarks: string[] = []
        if (result.verdict !== 'pass' && !banned && !repeats && !broken.length && slot.kind !== 'poll' && d.lastLook) {
          const asked = result.notes
          const look = await withRetry(() => d.lastLook!({ text: result!.text, notes: asked, slot }), { tries: 2, baseMs: 3000, sleep: d.sleep, retryable: isTransient }).catch(() => null)
          if (look?.ok) { remarks = asked.slice(0, 2); result = { ...result, verdict: 'pass' } }
          else if (look?.notes.length) result = { ...result, notes: look.notes }
        }
        if (result.verdict === 'pass' && !banned) {
          // The critic (owner, 14 December 2026): score it, rewrite it with the fixes, keep the best version that still
          // passes every rule, and email the owner the post with its score. A critic that fails never stops the post.
          const critic = criticCfg(cfg.critic)
          let rated = false
          if (slot.stream && slot.kind !== 'poll' && critic.enabled && d.critique && d.improve) {
            const passed = result
            const sharp = await sharpen(passed.text, {
              cfg: critic,
              critique: text => d.critique!({ slot, text }),
              improve: (text, c) => d.improve!({ slot, text, critique: c }),
              problems: text => [
                ...(mentionsAvoided(text, cfg.avoidKeywords) ? ['It touches a topic we never post about.'] : []),
                ...(echoedHook(text, recentHooks) ? ['The opening repeats a recent post.'] : []),
                ...ruleProblems(slot, text, factSheet),
                ...(repeatsPost(text, pastTexts) ? ['It repeats the wording of a recent post.'] : []),
                ...(text.trim().length < 120 ? ['It is too short.'] : []),
              ],
              now,
              log: line => out.push(`${slot.id}: ${line}`),
            }).catch(() => ({ text: passed.text, rating: null }))
            if (sharp.text !== passed.text && d.setText) {
              const saved = await d.setText(passed.draftId, sharp.text).then(() => true).catch(() => false)
              if (saved) result = { ...passed, text: sharp.text }
              else if (sharp.rating) sharp.rating = null
            }
            if (sharp.rating) { slot.rating = sharp.rating; out.push(`${slot.id}: rated ${sharp.rating.score}/10 after ${sharp.rating.rewrites} rewrite(s)`) }
            rated = true
          }
          await d.approve(result.draftId)
          slot.status = 'ready'
          slot.reason = remarks.length ? `goes out as written: after ${slot.regens} rewrites the reviewer still asked for "${remarks.join(' | ').slice(0, 240)}", and no rule is broken` : undefined
          // Did the post as it goes out use its real moment? The critic says so when it scored it; otherwise the words tell.
          if (slot.moment) slot.momentUsed = typeof slot.rating?.usedMoment === 'boolean' ? slot.rating.usedMoment : usesMoment(result.text, slot.moment)
          const h = s.history.find(x => x.slotId === slot.id); if (h) { h.hook = firstLine(result.text); if (slot.stream) { h.shape = slot.shape; h.ending = slot.ending; h.text = result.text.slice(0, 1500) } if (slot.moment && slot.momentUsed) h.momentId = slot.moment.id }
          out.push(`${slot.id}: draft ready`)
          // One email per post with the post, its score and the reasons (in review mode it carries the buttons too).
          if (rated && critic.email) {
            const repost = slot.targets.organization && slot.targets.organization.status === 'pending' ? slot.targets.organization.at : undefined
            const waiting = d.moments ? (await d.moments().catch(() => [] as Moment[])).filter(m => m.status === 'suggested') : []
            const mail = ratingEmail({ text: result.text, rating: slot.rating || null, at: slot.targets.member?.at || slot.at, tz: cfg.tz, repostAt: repost, title: slot.subject?.title || slot.topic?.title, mode: cfg.mode, buttons: cfg.mode === 'review' && d.links ? d.links(slot.id, ['approve', 'skip']) : '', moment: slot.moment ? { ...slot.moment, used: !!slot.momentUsed } : null, suggestions: waiting.map(m => ({ text: m.text, source: m.source, date: m.date })) })
            await alertOnce(mail.subject, mail.html, `rated-${slot.id}`)
          } else if (cfg.mode === 'review' && d.links) await alertOnce(`Approve today's ${new Date(slot.at).toLocaleTimeString('en-IN', { timeZone: cfg.tz, hour: '2-digit', minute: '2-digit' })} post?`, `<p><b>${html(slot.topic?.title || '')}</b></p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links(slot.id, ['approve', 'skip'])}`, `approve-${slot.id}`)
        } else {
          slot.status = 'held'; slot.reason = `did not pass the quality check after ${slot.regens} rewrites: ${result.notes.slice(0, 2).join(' | ').slice(0, 300)}`
          for (const t of TARGETS) { const ts = slot.targets[t]; if (ts && ts.status === 'pending') ts.status = 'held' }
          await alertOnce('Autopilot held a post for your review', `<p>"${html(slot.topic?.title || slot.subject?.title || '')}" did not pass the quality check and was <b>not</b> posted.</p><p>${html(slot.reason)}</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links ? d.links(slot.id, ['release', 'skip']) : ''}<p>Or open the Autopilot page to edit it first.</p>`, `held-${slot.id}`)
          out.push(`${slot.id}: held by quality gate`)
        }
      }

      // 2c. Publish each target when its time comes.
      if (slot.status === 'ready' && !slot.manual && (cfg.mode === 'auto' || slot.approved) && slot.draftId) {
        for (const t of TARGETS) {
          const ts = slot.targets[t]
          if (!ts || ts.status !== 'pending' && ts.status !== 'publishing') continue
          const due = Date.parse(ts.at)
          if (now.getTime() < due) continue
          if (ts.status === 'publishing') {
            // A previous tick died mid-publish. We cannot know whether LinkedIn accepted it, so never retry blindly.
            if (now.getTime() - Date.parse(slot.updatedAt) > STUCK_MS) {
              ts.status = 'held'; ts.reason = 'outcome unknown after an interruption: check LinkedIn before posting again'
              await alertOnce('Autopilot needs you to check LinkedIn', `<p>A post to ${t} was interrupted and may or may not have gone out. Please check LinkedIn, then mark it on the Autopilot page.</p>`, `stuck-${slot.id}-${t}`)
            }
            continue
          }
          let reshareOf: string | undefined
          if (slot.stream === 'profile' && t === 'organization') {
            // The weekly plan: the owner's profile posts first, and the page reposts that post with one line.
            const mem = slot.targets.member
            if (mem && ['pending', 'publishing'].includes(mem.status)) continue
            if (mem?.status !== 'done' || !mem.urn) { ts.status = 'skipped'; ts.reason = mem?.status === 'manual' ? 'you posted it on your profile yourself: repost it from the page by hand' : 'the profile post did not go out, so there is nothing to repost'; out.push(`${slot.id}: ${t} ${ts.reason}`); continue }
            reshareOf = mem.urn
          } else if (!slot.stream) {
            // The old daily plan: the profile reposts the company page post, so it waits for that post to exist (or fails over to its own post).
            const orgTs = slot.targets.organization
            const reshare = (cfg.profileMode ?? 'reshare') === 'reshare'
            reshareOf = t === 'member' && reshare && orgTs?.status === 'done' ? orgTs.urn : undefined
            if (t === 'member' && reshare && orgTs && ['pending', 'publishing'].includes(orgTs.status) && now.getTime() - due < cfg.missedGraceMinutes * 60_000 / 2) continue
          }
          if (now.getTime() - due > cfg.missedGraceMinutes * 60_000) { ts.status = 'skipped'; ts.reason = 'missed its window, so it was not posted late'; out.push(`${slot.id}: ${t} missed window`); continue }
          if (!tok || !tok[t].ok) {
            ts.reason = `LinkedIn ${t === 'organization' ? 'company page' : 'profile'} connection has expired or is missing`
            await alertOnce('Autopilot cannot post: reconnect LinkedIn', `<p>The ${t === 'organization' ? 'company page' : 'profile'} LinkedIn token is expired or missing, so scheduled posts are not going out. Reconnect on the LinkedIn page.</p>`, `token-${t}-${today}`)
            continue
          }
          // Re-check right before sending: the editor may have posted it a moment ago.
          const fresh = await d.draft(slot.draftId)
          if (fresh?.publishedAs.includes(t)) { ts.status = 'manual'; ts.reason = 'you posted it'; continue }
          // Every weekly-plan post passes the rules as it goes out, even after an edit on the Autopilot page.
          const stillBroken = fresh && !reshareOf ? ruleProblems(slot, fresh.text, factSheet) : []
          if (stillBroken.length) {
            ts.status = 'held'; ts.reason = `breaks a rule: ${stillBroken.slice(0, 2).join(' | ').slice(0, 240)}`
            await alertOnce('Autopilot held a post: it breaks a rule', `<p>"${html(slot.subject?.title || slot.topic?.title || '')}" was <b>not</b> posted.</p><p>${html(ts.reason)}</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(fresh!.text)}</pre>`, `rules-${slot.id}-${t}`)
            continue
          }
          ts.status = 'publishing'; slot.updatedAt = iso(now)
          await d.save(s) // record intent first, so an interruption is detectable and never double-posts
          try {
            const commentary = !slot.stream && t === 'member' && slot.variant ? slot.variant : undefined
            const res = await withRetry(() => d.publish(slot.draftId!, t, { commentary, reshareOf, weekly: !!slot.stream }), { tries: 3, baseMs: 5000, sleep: d.sleep, retryable: isTransient })
            ts.status = 'done'; ts.urn = res.urn; ts.doneAt = iso(d.now()); ts.reason = undefined
            if (res.commentError) { ts.commentError = res.commentError; ts.commentTries = 1 }
            note(s, now, `Published ${slot.id} to ${t}${res.commentError ? ` (the first comment failed: ${res.commentError}; it is tried again on the next checks)` : ''}`)
            out.push(`${slot.id}: published to ${t}`)
          } catch (e: any) {
            ts.attempts++
            ts.status = ts.attempts >= 3 ? 'held' : 'pending'
            ts.reason = String(e?.message || e).slice(0, 250)
            out.push(`${slot.id}: ${t} publish failed (${ts.attempts}/3): ${ts.reason}`)
            if (ts.status === 'held') await alertOnce('Autopilot could not publish a post', `<p>Posting to ${t} failed ${ts.attempts} times: ${html(ts.reason)}</p><p>Topic: ${html(slot.topic?.title || '')}</p>`, `pub-${slot.id}-${t}`)
          }
          await d.save(s)
        }
      }

      // 2d. Close the slot once every target is settled.
      const ts = Object.values(slot.targets) as TargetState[]
      if (slot.status === 'ready' && ts.length && ts.every(x => ['done', 'manual', 'skipped', 'failed', 'held'].includes(x.status))) slot.status = ts.some(x => x.status === 'held') ? 'held' : 'done'
      slot.updatedAt = iso(now)
    }

    // 3. Token expiry warning: LinkedIn tokens cannot renew themselves.
    if (tok) for (const t of TARGETS) if (cfg.targets[t] && tok[t].ok && tok[t].days <= 7) await alertOnce('LinkedIn connection expires soon', `<p>The ${t === 'organization' ? 'company page' : 'profile'} LinkedIn token expires in ${tok[t].days} day(s). Reconnect on the LinkedIn page or scheduled posts will stop.</p>`, `expiry-${t}-${today}`)

    // 4. Morning digest.
    if (!day.digestSent && day.slots.length && nowMin >= hhmmToMinutes(cfg.digestTime)) {
      day.digestSent = true
      const rows = day.slots.map(sl => `<li style="margin-bottom:10px">${new Date(sl.at).toLocaleTimeString('en-IN', { timeZone: cfg.tz, hour: '2-digit', minute: '2-digit' })} · ${sl.stream ? `${sl.stream === 'profile' ? 'your profile, then the page reposts' : 'company page'} · ${html(sl.postType || '')}` : `${sl.kind}${sl.topic?.format && sl.kind !== 'poll' ? ` · ${html(sl.topic.format)}` : ''}`} · ${html(sl.topic?.title || sl.subject?.title || '')} <i>(${sl.status}${sl.reason ? `: ${html(sl.reason)}` : ''})</i>${d.links && ['planned', 'drafting', 'ready', 'held'].includes(sl.status) ? d.links(sl.id, ['skip']) : ''}</li>`).join('')
      await alertOnce(`Today's LinkedIn plan (${cfg.mode === 'auto' ? 'auto-publish on' : 'review only'})`, `<p>These are queued for ${today}. Open the Autopilot page to edit, post early or skip any of them. Anything you post yourself is skipped automatically.</p><ul>${rows}</ul>`, `digest-${today}`)
    }
    return out.length ? out : ['nothing to do']
  } finally {
    s.lock = undefined
    s.lastTickNote = out.join('; ').slice(0, 300)
    await d.save(s)
  }
}

// ---- Editor actions from the admin page -------------------------------------------------------------------------
/** An approved post whose time has passed goes out now (profile after the usual stagger), never skipped as "late". */
function catchUp(slot: Slot, s: State, now: Date) {
  const late = Date.parse(slot.at) < now.getTime()
  for (const key of TARGETS) {
    const t = slot.targets[key]
    if (!t || !['pending', 'skipped', 'held'].includes(t.status)) continue
    if (t.status === 'skipped' && !/missed its window/.test(t.reason || '')) continue
    if (!late && t.status === 'pending') continue
    t.status = 'pending'; t.attempts = 0; t.reason = undefined
    t.at = iso(new Date(now.getTime() + (key === 'member' ? (s.config.staggerMinutes ?? 0) * 60_000 : 0)))
  }
  if (slot.status === 'skipped' && slot.draftId) slot.status = 'ready'
}
export type Action = 'skip' | 'manual' | 'resume' | 'release' | 'retry' | 'post-now' | 'link' | 'remove' | 'approve'
export function applyAction(s: State, slotId: string, action: Action, now: Date, draftId?: string): string {
  const slot = Object.values(s.days).flatMap(d => d.slots).find(x => x.id === slotId)
  if (!slot) throw new Error('Slot not found.')
  if (action === 'remove') {
    // Deletes the slot from the queue. A draft already written for it stays in Social Studio.
    for (const d of Object.values(s.days)) { const i = d.slots.findIndex(x => x.id === slotId); if (i >= 0) { d.slots.splice(i, 1); break } }
    return 'removed'
  }
  const targets = Object.values(slot.targets) as TargetState[]
  if (action === 'skip') { slot.status = 'skipped'; slot.reason = 'skipped by you'; for (const t of targets) if (['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = 'skipped by you' } }
  if (action === 'manual') {
    // Taking over settles the slot: nothing here needs the editor any more, so no "needs you" badge and no reopening later.
    slot.manual = true; slot.status = 'done'; slot.reason = 'handled by you'
    for (const t of targets) if (['pending', 'held', 'failed'].includes(t.status)) { t.status = 'manual'; t.reason = 'you are handling this one' }
  }
  if (action === 'link') {
    // A slot you took over gets the draft you wrote for it in Social Studio, so both pages show the same post.
    if (!slot.manual) throw new Error('Take this slot over first.')
    if (slot.draftId) throw new Error('This slot already has a draft.')
    if (!draftId) throw new Error('No draft given.')
    slot.draftId = draftId; slot.ownDraft = true
  }
  if (action === 'resume') {
    // Your own Social Studio draft is posted from there; handing it back could post it twice.
    if (slot.ownDraft) throw new Error('You wrote this post in Social Studio. Post it from there.')
    // Handing back puts the slot in the queue again. Targets that were handed over become pending; the usual
    // missed-window rule still stops anything from posting late.
    slot.manual = false; slot.reason = undefined
    if (slot.status === 'done' && targets.every(t => t.status === 'manual' && t.reason === 'you are handling this one')) {
      slot.status = slot.draftId ? 'ready' : 'planned'; slot.genAttempts = 0
      for (const t of targets) { t.status = 'pending'; t.attempts = 0; t.reason = undefined; t.at = iso(now) }
    }
  }
  if (action === 'approve') {
    // Review mode: you approved the draft. Before its time it posts at its time; if its time has passed (even days
    // ago) it posts straight away, because you chose to post it.
    if (!slot.draftId || slot.status !== 'ready') throw new Error(slot.status === 'held' ? 'This post was held by the quality check: release it instead.' : 'This slot has no finished draft to approve.')
    slot.approved = true
    catchUp(slot, s, now)
  }
  if (action === 'release' || action === 'retry') {
    if (action === 'release') slot.approved = true
    if (!slot.draftId) { slot.status = 'planned'; slot.genAttempts = 0; slot.reason = undefined }
    else { slot.status = 'ready'; slot.reason = undefined; for (const t of targets) if (t.status === 'held' || t.status === 'failed') { t.status = 'pending'; t.attempts = 0; t.reason = undefined; t.at = iso(now) }; if (action === 'release') catchUp(slot, s, now) }
  }
  if (action === 'post-now') {
    if (!slot.draftId) throw new Error('This slot has no draft yet.')
    slot.manual = false; slot.status = 'ready'; slot.approved = true
    let k = 0
    for (const key of TARGETS) { const t = slot.targets[key]; if (t && ['pending', 'held', 'failed'].includes(t.status)) { t.status = 'pending'; t.attempts = 0; t.reason = undefined; t.at = iso(new Date(now.getTime() + k++ * 5 * 60_000)) } }
  }
  slot.updatedAt = iso(now)
  return slot.status
}
