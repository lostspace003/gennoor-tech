import { randomBytes } from 'crypto'
import { hhmmToMinutes, isWeekend, localParts, zonedToUtc } from './time'
import type { Config, DayPlan, Fact, Offer, Slot, State, TargetKey, TargetState, TopicIdea, Voice } from './types'
import { echoedHook, firstLine, freshIdeas, ideaVendor, pillarsFor, planSlots, vendorCounts, type Embed } from './variety'
import { ANGLES, STREAM_LABEL, angleOf, planWeek, weekDates, weekStart, type PlannedPost } from './week'
import { newOffers, offerTopic, standingOffers, writerMaterial } from './offers'
import { checkPost } from './gate'

// The autopilot engine. Pure orchestration over injected dependencies, so every safeguard can be tested without
// touching LinkedIn or a model. `tick` is called every ~15 minutes by a scheduled job and is safe to call twice.
export interface Deps {
  now(): Date
  load(): Promise<State>
  save(s: State): Promise<void>
  research(ctx: { date: string; weekend: boolean; cfg: Config; recent: string[]; avoidVendors?: string[]; recentFormats?: string[]; pillars?: string[] }): Promise<TopicIdea[]>
  generate(ctx: { slot: Slot; cfg: Config; notes: string[]; recentHooks?: string[]; material?: string }): Promise<{ draftId: string; text: string; verdict: 'pass' | 'revise'; notes: string[]; variant?: string }>
  /** null when the draft was deleted. publishedAs lists targets it was already posted to (by hand or by us). */
  draft(id: string): Promise<{ text: string; publishedAs: TargetKey[] } | null>
  approve(id: string): Promise<void>
  publish(id: string, target: TargetKey, opts: { commentary?: string; reshareOf?: string }): Promise<{ urn: string }>
  tokens(): Promise<Record<TargetKey, { ok: boolean; days: number }>>
  alert(subject: string, html: string, dedupeKey: string): Promise<void>
  sleep(ms: number): Promise<void>
  /** Embeddings for the meaning-based repeat check. Optional: without it, the word-overlap check is used alone. */
  embed?: Embed
  /** Posts made outside the autopilot (Social Studio, blog shares) in the last 30 days, so they are not repeated either. */
  pastPosts?(): Promise<{ at: string; title: string; hook?: string }[]>
  /** HTML buttons for an alert email that act on a slot without signing in (signed, expiring links). */
  links?(slotId: string, actions: EmailAction[]): string
  /**
   * The last look at a post the reviewer is still not satisfied with after every rewrite: would publishing it break
   * a rule that matters (something untrue, something of ours called free, a customer named), or is it only not as
   * good as it could be? `ok` means publish. See "A remark is not a reason to hold" in src/lib/writing-rules.ts.
   * Optional: without it such a post is held, as it always was.
   */
  lastLook?(ctx: { text: string; notes: string[]; voice?: Voice; material?: string }): Promise<{ ok: boolean; notes: string[] }>
  /**
   * Reads our own sources (the Learning Studio, AI Academy, the website's sitemap, Udemy, Microsoft Learn): the offer
   * book and the founder's fact sheet. Optional: without it the plan uses the last book read, or the standing offers.
   */
  watch?(ctx: { cfg: Config; pageCache: State['pageCache'] }): Promise<{ book: Offer[]; facts: Fact[]; note: string; pageCache: State['pageCache'] }>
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

// ---- The weekly plan (planVersion 2, owner, 13 December 2026) -------------------------------------------------------

export const weekly = (cfg: Config) => (cfg.planVersion ?? 1) >= 2

const hhmm = (d: Date, tz: string) => { const m = localParts(d, tz).minutes; return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}` }

/** A news post's story is found on the morning it goes out; until then it carries this topic. */
export const NEWS_PENDING = 'news-pending'

/** The topic of a planned post (news: a placeholder until its morning). */
export function topicFor(p: { stream: PlannedPost['stream']; angle: string; offerId?: string }, book: Offer[]): TopicIdea {
  const offer = p.offerId ? book.find(o => o.id === p.offerId) : undefined
  const guide = angleOf(p.stream, p.angle)?.guide || ''
  if (p.stream === 'news') return { title: 'This week\'s AI news, and what I would do about it (found on the morning it goes out)', angle: guide, format: NEWS_PENDING, pillar: 'news', sources: [] }
  return offerTopic({ stream: p.stream, angle: p.angle, guide, offer, label: p.stream === 'proof' ? 'Career and certification proof' : STREAM_LABEL[p.stream] })
}

/** A planned post as a slot of its day: the profile posts and, when set, the page reposts it; a page post is the page's alone. */
export function slotOf(p: PlannedPost, cfg: Config, book: Offer[], now: Date): Slot {
  const targets: Slot['targets'] = {}
  if (p.voice === 'profile' && cfg.targets.member) {
    targets.member = { status: 'pending', at: iso(p.at), attempts: 0 }
    if (cfg.targets.organization && cfg.pageRepostMinutes > 0) targets.organization = { status: 'pending', at: iso(new Date(p.at.getTime() + cfg.pageRepostMinutes * 60_000)), attempts: 0 }
  }
  if (p.voice === 'page' && cfg.targets.organization) targets.organization = { status: 'pending', at: iso(p.at), attempts: 0 }
  return {
    id: `${p.date}-${p.voice === 'profile' ? 'me' : 'page'}-${hhmm(p.at, cfg.tz)}`, date: p.date, at: iso(p.at), kind: 'post', weekend: isWeekend(new Date(`${p.date}T00:00:00Z`).getUTCDay()),
    voice: p.voice, stream: p.stream, offerId: p.offerId, angle: p.angle, topic: topicFor(p, book),
    status: 'planned', genAttempts: 0, regens: 0, targets, updatedAt: iso(now),
  }
}

/** Plans the given dates of one week into the state's days, and records them in the history. Returns the new slots. */
export function planDates(s: State, dates: string[], now: Date, week: number): Slot[] {
  const cfg = s.config
  const book = s.book?.length ? s.book : standingOffers()
  const { posts, announced } = planWeek({ dates, tz: cfg.tz, profileSlots: cfg.profileSlots, pageSlots: cfg.pageSlots, book, history: s.history, announce: s.announce, notBefore: now, week })
  const slots = posts.map(p => slotOf(p, cfg, book, now)).filter(sl => Object.keys(sl.targets).length)
  for (const sl of slots) {
    const day = s.days[sl.date] ||= { date: sl.date, researchedAt: iso(now), researchAttempts: 0, slots: [] }
    day.researchedAt ||= iso(now)
    if (!day.slots.some(x => x.id === sl.id)) day.slots.push(sl)
    day.slots.sort((a, b) => a.at.localeCompare(b.at))
  }
  for (const a of announced) { const w = s.announce?.find(x => x.id === a.id); if (w) w.voices = w.voices.filter(v => v !== a.voice) }
  s.announce = (s.announce || []).filter(a => a.voices.length)
  s.history.push(...slots.map(sl => ({ at: iso(now), date: sl.date, title: sl.topic?.title || '', voice: sl.voice, stream: sl.stream, offerId: sl.offerId, format: sl.angle, slotId: sl.id })))
  s.history = s.history.slice(-200)
  return slots
}

/**
 * A new offer found mid-week takes the next planned post of its kind (each voice) that has not been written yet;
 * otherwise it waits for the next weekly plan.
 */
export function placeAnnouncements(s: State, now: Date): string[] {
  const out: string[] = []
  const book = s.book || []
  const lead = s.config.draftLeadMinutes * 60_000
  for (const a of s.announce || []) {
    const offer = book.find(o => o.id === a.id)
    if (!offer) continue
    for (const voice of [...a.voices]) {
      const slot = Object.values(s.days).flatMap(d => d.slots)
        .filter(sl => sl.voice === voice && sl.stream === offer.stream && sl.status === 'planned' && !sl.manual && !sl.draftId && Date.parse(sl.at) - lead > now.getTime())
        .sort((x, y) => x.at.localeCompare(y.at))[0]
      if (!slot) continue
      const angle = ANGLES[slot.stream!].find(g => g.key === (offer.status === 'upcoming' ? 'coming' : 'new'))?.key || slot.angle!
      slot.offerId = offer.id; slot.angle = angle; slot.topic = topicFor({ stream: slot.stream!, angle, offerId: offer.id }, book); slot.updatedAt = iso(now)
      const h = s.history.find(x => x.slotId === slot.id); if (h) { h.offerId = offer.id; h.format = angle; h.title = offer.title }
      a.voices = a.voices.filter(v => v !== voice)
      out.push(`${slot.id}: now announces "${offer.title}"`)
    }
  }
  s.announce = (s.announce || []).filter(a => a.voices.length)
  return out
}

/**
 * 13 December 2026: the weekly plan replaces the daily news (owner: "original posts, not reshares", "stop the daily
 * news"). A saved setting wins over a default, so a state saved before is moved once: the profile posts its own posts,
 * and what the old plan still had waiting is not posted. `savedVersion` is the version the state was saved with.
 */
export function upgradeToWeekly(s: State, savedVersion: number | undefined, now: Date): boolean {
  if ((savedVersion ?? 1) >= 2) return false
  s.config.planVersion = 2
  s.config.profileMode = 'own'
  for (const d of Object.values(s.days)) for (const sl of d.slots) {
    if (sl.voice || !['planned', 'drafting', 'ready', 'held'].includes(sl.status) || Date.parse(sl.at) + 6 * 3_600_000 < now.getTime()) continue
    sl.status = 'skipped'; sl.reason = 'replaced by the weekly plan (13 December 2026)'; sl.updatedAt = iso(now)
    for (const t of Object.values(sl.targets)) if (t && ['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = 'replaced by the weekly plan' }
  }
  return true
}

/** What the writer of a slot is given as fact. */
export const materialOf = (s: State, slot: Slot) => writerMaterial(slot, s.facts || [], slot.offerId ? (s.book || []).find(o => o.id === slot.offerId) : undefined)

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

    // 1. The weekly plan: read our sources once a day, plan this week (and next week, on Saturday), and give a new
    //    offer the next post of its kind. Before 13 December 2026 each day was researched and planned on its own.
    if (weekly(cfg) && nowMin >= hhmmToMinutes(cfg.researchTime)) {
      if (s.watchedOn !== today && d.watch) {
        s.watchedOn = today
        try {
          const r = await d.watch({ cfg, pageCache: s.pageCache })
          s.book = r.book; s.facts = r.facts; s.pageCache = r.pageCache; s.watchNote = r.note || undefined
          const { fresh, seen } = newOffers(r.book, s.seen || {}, today)
          s.seen = seen
          for (const o of fresh) (s.announce ||= []).push({ id: o.id, voices: ['profile', 'page'], since: today })
          note(s, now, `Read our sources: ${r.book.length} offers, ${r.facts.length} facts${fresh.length ? `, new: ${fresh.map(o => o.title).join('; ')}` : ''}${r.note ? ` (${r.note})` : ''}`)
          if (fresh.length) await alertOnce('New on our sites: added to the LinkedIn plan', `<p>The autopilot found ${fresh.length === 1 ? 'something new' : `${fresh.length} new things`} and will post about ${fresh.length === 1 ? 'it' : 'them'} next:</p><ul>${fresh.map(o => `<li>${html(o.title)} (${o.status === 'upcoming' ? 'coming soon' : 'available'}): ${html(o.url)}</li>`).join('')}</ul>`, `new-offers-${today}`)
        } catch (e: any) {
          s.watchNote = `reading our sources failed: ${String(e?.message || e).slice(0, 200)}`
          out.push(s.watchNote)
        }
      }
      const monday = weekStart(today)
      const plans: [string, string[]][] = [[monday, weekDates(monday).filter(x => x >= today)]]
      if (dow === 6) { const next = weekDates(monday)[7 - 1]; const nextMonday = new Date(Date.parse(`${next}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10); plans.push([nextMonday, weekDates(nextMonday)]) }
      for (const [wk, dates] of plans) {
        if ((s.weeks ||= {})[wk]) continue
        s.weeks[wk] = iso(now)
        const made = planDates(s, dates, now, Math.floor(Date.parse(`${wk}T12:00:00Z`) / (7 * 86_400_000)))
        note(s, now, `Planned the week of ${wk}: ${made.length} posts`)
        out.push(`planned the week of ${wk}: ${made.length} posts`)
        if (made.length) await alertOnce(`The LinkedIn plan for the week of ${wk}`, `<p>${cfg.mode === 'auto' ? 'Each post is written ahead, checked against the rules, and published at its time.' : 'Review mode: nothing is published until you approve it.'} The company page reposts each of your posts with one line. Anything you post yourself is skipped.</p><ul>${made.map(sl => `<li style="margin-bottom:8px">${new Date(sl.at).toLocaleString('en-IN', { timeZone: cfg.tz, weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${sl.voice === 'profile' ? 'your profile' : 'company page'} · ${html(STREAM_LABEL[sl.stream!])} · ${html(sl.topic?.title || '')}</li>`).join('')}</ul>`, `week-${wk}`)
      }
      out.push(...placeAnnouncements(s, now))
    }

    // The day's own plan. In the weekly plan a day holds what the week gave it (possibly nothing).
    let day = s.days[today]
    if (!day && weekly(cfg) && nowMin >= hhmmToMinutes(cfg.researchTime)) day = s.days[today] = { date: today, researchedAt: iso(now), researchAttempts: 0, slots: [] }
    if (!day && nowMin >= hhmmToMinutes(cfg.researchTime)) {
      day = s.days[today] = { date: today, researchAttempts: 0, slots: [] }
    }
    if (day && !day.researchedAt && day.researchAttempts < 4 && !weekly(cfg)) {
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
    for (const slot of [...day.slots, ...approvedEarlier]) {
      if (slot.status === 'done' || slot.status === 'skipped') continue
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
        // A news post finds its story on its own morning; if none can be found it becomes a post of proof instead.
        if (slot.stream === 'news' && slot.topic?.format === NEWS_PENDING) {
          try {
            const past = s.history.filter(h => Date.parse(h.at) > now.getTime() - 30 * 86_400_000)
            const ideas = await freshIdeas(await d.research({ date: today, weekend: slot.weekend, cfg, recent: past.map(h => h.title), pillars: ['top-story'] }), past, d.embed, now)
            if (!ideas.length) throw new Error('no fresh AI story found')
            slot.topic = { ...ideas[0], format: 'news-take', pillar: 'news' }
            const h = s.history.find(x => x.slotId === slot.id); if (h) { h.title = ideas[0].title; h.angle = ideas[0].angle; h.vendor = ideaVendor(ideas[0]) || ideas[0].vendor }
          } catch (e: any) {
            slot.genAttempts++
            slot.reason = `news research failed: ${String(e?.message || e).slice(0, 160)}`
            if (slot.genAttempts >= 2) {
              slot.stream = 'proof'; slot.angle = 'latest-cert'; slot.topic = topicFor({ stream: 'proof', angle: 'latest-cert' }, s.book || []); slot.genAttempts = 0
              slot.reason = 'no fresh news story could be found, so this became a post of proof'
              const h = s.history.find(x => x.slotId === slot.id); if (h) { h.stream = 'proof'; h.format = 'latest-cert'; h.title = slot.topic.title }
            }
            out.push(`${slot.id}: ${slot.reason}`)
            continue
          }
        }
        slot.status = 'drafting'
        const notes: string[] = []
        const material = slot.voice ? materialOf(s, slot) : undefined
        const gate = (text: string) => (slot.voice ? checkPost(text, { voice: slot.voice, facts: material || '' }) : [])
        // Oldest first, newest last, each opening once: the writer is shown the newest of these (it used to get the oldest).
        const openings = [...s.history.map(h => ({ at: h.at, hook: h.hook || '' })), ...(d.pastPosts ? (await d.pastPosts().catch(() => [])).map(p => ({ at: p.at, hook: p.hook || '' })) : [])]
          .filter(x => x.hook).sort((a, b) => a.at.localeCompare(b.at))
        const recentHooks = [...new Set(openings.map(x => x.hook))].slice(-30)
        let result: Awaited<ReturnType<Deps['generate']>> | null = null
        try {
          for (let r = 0; r <= cfg.maxRegens; r++) {
            result = await withRetry(() => d.generate({ slot, cfg, notes, recentHooks, material }), { tries: 3, baseMs: 4000, sleep: d.sleep, retryable: isTransient })
            const hit = mentionsAvoided(result.text, cfg.avoidKeywords)
            if (hit) { notes.push(`The post touches a topic we never post about (${hit}). Remove it.`); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...result.notes, `avoided topic: ${hit}`] }; continue }
            const echo = slot.kind === 'poll' ? null : echoedHook(result.text, recentHooks)
            if (echo) { notes.push(`The opening line repeats a recent post ("${echo}"). Open with a completely different hook.`); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...result.notes, 'opening repeats a recent post'] }; continue }
            // The rules code can check (plain text, length, hashtags, voice, no link, the partner line, no invented price).
            const broken = gate(result.text)
            if (broken.length) { notes.push(...broken); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...broken, ...result.notes] }; continue }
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
        // "They can do posting automatically" (owner, 20 November 2026, on a post held for a remark about style).
        // A post the reviewer still questions after every rewrite is held only if something a rule can name is
        // wrong with it. What code can see (a banned topic, an opening that repeats a recent post, a poll that is
        // not a poll) holds it as before. Otherwise the last look decides: a remark about style lets it go out,
        // and what the reviewer still asked for is kept on the slot for the Autopilot page.
        const banned = mentionsAvoided(result.text, cfg.avoidKeywords)
        const repeats = slot.kind === 'poll' ? null : echoedHook(result.text, recentHooks)
        // A rule code can check is never waved through by the last look: the post is held.
        const broken = gate(result.text)
        if (broken.length) result = { ...result, verdict: 'revise', notes: [...broken, ...result.notes.filter(n => !broken.includes(n))] }
        let remarks: string[] = []
        if (result.verdict !== 'pass' && !banned && !repeats && !broken.length && slot.kind !== 'poll' && d.lastLook) {
          const asked = result.notes
          const look = await withRetry(() => d.lastLook!({ text: result!.text, notes: asked, voice: slot.voice, material }), { tries: 2, baseMs: 3000, sleep: d.sleep, retryable: isTransient }).catch(() => null)
          if (look?.ok) { remarks = asked.slice(0, 2); result = { ...result, verdict: 'pass' } }
          else if (look?.notes.length) result = { ...result, notes: look.notes }
        }
        if (result.verdict === 'pass' && !banned && !broken.length) {
          await d.approve(result.draftId)
          slot.status = 'ready'
          slot.reason = remarks.length ? `goes out as written: after ${slot.regens} rewrites the reviewer still asked for "${remarks.join(' | ').slice(0, 240)}", and no rule is broken` : undefined
          const h = s.history.find(x => x.slotId === slot.id); if (h) h.hook = firstLine(result.text)
          out.push(`${slot.id}: draft ready`)
          // In review mode nothing posts until you say so: email the draft with one-click buttons.
          if (cfg.mode === 'review' && d.links) await alertOnce(`Approve today's ${new Date(slot.at).toLocaleTimeString('en-IN', { timeZone: cfg.tz, hour: '2-digit', minute: '2-digit' })} post?`, `<p><b>${html(slot.topic?.title || '')}</b></p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links(slot.id, ['approve', 'skip'])}`, `approve-${slot.id}`)
        } else {
          slot.status = 'held'; slot.reason = `did not pass the quality check after ${slot.regens} rewrites: ${result.notes.slice(0, 2).join(' | ').slice(0, 300)}`
          for (const t of TARGETS) { const ts = slot.targets[t]; if (ts && ts.status === 'pending') ts.status = 'held' }
          await alertOnce('Autopilot held a post for your review', `<p>"${html(slot.topic?.title || '')}" did not pass the quality check and was <b>not</b> posted.</p><p>${html(slot.reason)}</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links ? d.links(slot.id, ['release', 'skip']) : ''}<p>Or open the Autopilot page to edit it first.</p>`, `held-${slot.id}`)
          out.push(`${slot.id}: held by quality gate`)
        }
      }

      // 2c. Publish each target when its time comes.
      if (slot.status === 'ready' && !slot.manual && (cfg.mode === 'auto' || slot.approved) && slot.draftId) {
        // The founder's post first; the page reposts it afterwards.
        for (const t of slot.voice === 'profile' ? (['member', 'organization'] as TargetKey[]) : TARGETS) {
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
          // The profile reposts the company page post, so it waits for that post to exist (or fails over to its own post).
          // In the weekly plan it is the other way round: the page reposts the founder's post, with one line.
          const orgTs = slot.targets.organization
          const memTs = slot.targets.member
          const reshare = !slot.voice && (cfg.profileMode ?? 'reshare') === 'reshare'
          let reshareOf = t === 'member' && reshare && orgTs?.status === 'done' ? orgTs.urn : undefined
          if (t === 'member' && reshare && orgTs && ['pending', 'publishing'].includes(orgTs.status) && now.getTime() - due < cfg.missedGraceMinutes * 60_000 / 2) continue
          if (slot.voice === 'profile' && t === 'organization') {
            if (memTs && ['pending', 'publishing'].includes(memTs.status)) continue
            if (memTs?.status !== 'done' || !memTs.urn) { ts.status = 'skipped'; ts.reason = 'the profile post did not go out, so there is nothing to repost'; continue }
            reshareOf = memTs.urn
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
          ts.status = 'publishing'; slot.updatedAt = iso(now)
          await d.save(s) // record intent first, so an interruption is detectable and never double-posts
          try {
            const commentary = t === 'member' && slot.variant ? slot.variant : undefined
            const res = await withRetry(() => d.publish(slot.draftId!, t, { commentary, reshareOf }), { tries: 3, baseMs: 5000, sleep: d.sleep, retryable: isTransient })
            ts.status = 'done'; ts.urn = res.urn; ts.doneAt = iso(d.now()); ts.reason = undefined
            note(s, now, `Published ${slot.id} to ${t}`)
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
      const rows = day.slots.map(sl => `<li style="margin-bottom:10px">${new Date(sl.at).toLocaleTimeString('en-IN', { timeZone: cfg.tz, hour: '2-digit', minute: '2-digit' })} · ${sl.voice ? `${sl.voice === 'profile' ? 'your profile' : 'company page'} · ${html(STREAM_LABEL[sl.stream!])}` : `${sl.kind}${sl.topic?.format && sl.kind !== 'poll' ? ` · ${html(sl.topic.format)}` : ''}`} · ${html(sl.topic?.title || '')} <i>(${sl.status}${sl.reason ? `: ${html(sl.reason)}` : ''})</i>${d.links && ['planned', 'drafting', 'ready', 'held'].includes(sl.status) ? d.links(sl.id, ['skip']) : ''}</li>`).join('')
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
