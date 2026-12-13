import { randomBytes } from 'crypto'
import { hhmmToMinutes, isWeekend, localParts, zonedToUtc } from './time'
import { DEFAULT_CONFIG, PLAN_VERSION, type Audience, type Config, type DayPlan, type Slot, type State, type TargetKey, type TargetState, type TopicIdea } from './types'
import { echoedHook, firstLine, freshIdeas, ideaVendor, pillarOf, pillarsFor, planSlots, vendorCounts, type Embed } from './variety'
import { hasNewCourse, ownIdeas, restingKeys } from './own-ideas'
import { profileProblems } from '@/lib/writing-rules'

// The autopilot engine. Pure orchestration over injected dependencies, so every safeguard can be tested without
// touching LinkedIn or a model. `tick` is called every ~15 minutes by a scheduled job and is safe to call twice.
export interface Deps {
  now(): Date
  load(): Promise<State>
  save(s: State): Promise<void>
  research(ctx: { date: string; weekend: boolean; cfg: Config; recent: string[]; avoidVendors?: string[]; recentFormats?: string[]; pillars?: string[] }): Promise<TopicIdea[]>
  generate(ctx: { slot: Slot; cfg: Config; notes: string[]; recentHooks?: string[] }): Promise<{ draftId: string; text: string; verdict: 'pass' | 'revise'; notes: string[]; variant?: string }>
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
  lastLook?(ctx: { text: string; notes: string[]; voice?: 'company' | 'profile' }): Promise<{ ok: boolean; notes: string[] }>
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
export function slotsFor(date: string, cfg: Config): { at: Date; kind: Slot['kind']; weekend: boolean; audience: Audience }[] {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay()
  const weekend = isWeekend(dow)
  // A slot with `days` runs on those days of the week only (the plan of 13 December 2026 is a few posts a week).
  const list = [...(weekend ? cfg.weekendSlots : cfg.weekdaySlots)].filter(s => !s.days?.length || s.days.includes(dow)).sort((a, b) => hhmmToMinutes(a.time) - hhmmToMinutes(b.time))
  const out: { at: Date; kind: Slot['kind']; weekend: boolean; audience: Audience }[] = []
  for (const s of list) {
    const at = zonedToUtc(date, s.time, cfg.tz)
    const prev = out[out.length - 1]
    if (prev && (at.getTime() - prev.at.getTime()) / 60000 < cfg.minGapMinutes) continue
    out.push({ at, kind: s.kind, weekend, audience: s.audience === 'page' ? 'page' : 'profile' })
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
  const planned = slotsFor(today, cfg)
  // Most days of the plan of 13 December 2026 have no post at all: nothing to research.
  if (!planned.length) return []
  const past = [
    ...s.history.filter(h => Date.parse(h.at) > now.getTime() - 30 * 86_400_000),
    ...(d.pastPosts ? await d.pastPosts().catch(() => []) : []),
  ]
  const vendorWeek = vendorCounts(s.history, now, 7)
  const cap = cfg.companyWeeklyMax ?? 1
  const core = cfg.coreVendors ?? []
  // One stream for each slot, continuing from the streams of the profile's and the page's own recent posts.
  const recentOf = (a: Audience) => s.history.filter(h => h.audience === a && h.pillar).slice(-6).map(h => h.pillar!)
  const resting = restingKeys(s.history, now)
  const pillars = pillarsFor(today, planned, { profile: recentOf('profile'), page: recentOf('page'), newCourse: hasNewCourse(resting, now) })
  const recentFormats = s.history.filter(h => h.format).slice(-8).map(h => h.format!)
  // Our own streams (career, learning, a course, a lab) come from our record, never from the web. Only the news is researched.
  const own = [...new Set(pillars.filter(p => pillarOf(p)?.own))]
  const web = [...new Set(pillars.filter(p => !pillarOf(p)?.own))]
  const ownList = own.flatMap(p => ownIdeas(p, resting, now))
  let webList: TopicIdea[] = []
  if (web.length) {
    webList = await d.research({ date: today, weekend, cfg, recent: past.map(h => h.title), avoidVendors: Object.keys(vendorWeek).filter(v => vendorWeek[v] >= cap && !core.includes(v)), recentFormats, pillars: web })
    webList = await freshIdeas(webList, past, d.embed, now)
  }
  const ideas = [...ownList, ...webList]
  // The formats each pillar used on its last two days, so the pillar rotates formats.
  const pillarFormats: Record<string, string[]> = {}
  for (const h of s.history.filter(x => x.pillar && x.format && Date.parse(x.at) > now.getTime() - 2.5 * 86_400_000)) (pillarFormats[h.pillar!] ||= []).push(h.format!)
  const chosen = ideas.length >= planned.length ? planSlots(ideas, planned, { lastFormat: recentFormats[recentFormats.length - 1], vendorWeek, vendorCap: cap, pillars: pillars.length === planned.length ? pillars : undefined, core, pillarFormats }) : null
  if (!chosen) throw new Error(`Only ${ideas.length} fresh topics found for ${planned.length} slots`)
  const slots = planned.map((p, k): Slot => {
    // The profile posts first; the page reposts it after the stagger. A page slot is the page's own post.
    const targets: Slot['targets'] = {}
    if (p.audience === 'profile' && cfg.targets.member) {
      targets.member = { status: 'pending', at: iso(p.at), attempts: 0 }
      if (cfg.targets.organization) targets.organization = { status: 'pending', at: iso(new Date(p.at.getTime() + cfg.staggerMinutes * 60_000)), attempts: 0 }
    }
    if (p.audience === 'page' && cfg.targets.organization) targets.organization = { status: 'pending', at: iso(p.at), attempts: 0 }
    return {
      id: `${today}-${k + 1}`, date: today, at: iso(p.at), kind: p.kind, weekend: p.weekend, topic: chosen[k], audience: p.audience, pillar: pillars[k],
      status: 'planned', genAttempts: 0, regens: 0, updatedAt: iso(now), targets,
    }
  })
  s.history.push(...slots.map((sl, k) => ({ at: iso(now), title: sl.topic!.title, angle: sl.topic!.angle, vendor: ideaVendor(sl.topic!) || sl.topic!.vendor, format: sl.kind === 'poll' ? 'poll' : sl.topic!.format, pillar: pillars[k], slotId: sl.id, audience: sl.audience, key: sl.topic!.key })))
  s.history = s.history.slice(-200)
  return slots
}

/**
 * Does this slot wait for the owner's approval? Every profile post does, whatever the mode: it speaks in the owner's
 * name (owner, 13 December 2026). The page's own posts follow the mode.
 */
export const needsApproval = (slot: Pick<Slot, 'audience'>, cfg: Pick<Config, 'mode'>) => cfg.mode === 'review' || slot.audience === 'profile'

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

    // 1. Plan today: research the day's topics once the research time has passed.
    let day = s.days[today]
    if (!day && nowMin >= hhmmToMinutes(cfg.researchTime)) {
      day = s.days[today] = { date: today, researchAttempts: 0, slots: [] }
    }
    if (day && !day.researchedAt && day.researchAttempts < 4) {
      day.researchAttempts++
      const weekend = isWeekend(dow)
      try {
        day.slots = await planDay(d, s, today, weekend, now)
        // Planned once. Without this mark every tick planned the day again (four times), throwing away drafts and approvals.
        day.researchedAt = iso(now); day.researchError = undefined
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
        slot.status = 'drafting'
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
            // A profile post is plain, under 180 words, with 2 or 3 hashtags (owner, 13 December 2026). Code can see that.
            const shape = slot.audience === 'profile' ? profileProblems(result.text) : []
            if (shape.length) { notes.push(...shape); slot.regens = r + 1; result = { ...result, verdict: 'revise', notes: [...result.notes, ...shape] }; continue }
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
        const shape = slot.audience === 'profile' ? profileProblems(result.text) : []
        if (shape.length) result = { ...result, verdict: 'revise', notes: shape }
        let remarks: string[] = []
        if (result.verdict !== 'pass' && !banned && !repeats && !shape.length && slot.kind !== 'poll' && d.lastLook) {
          const asked = result.notes
          const look = await withRetry(() => d.lastLook!({ text: result!.text, notes: asked, voice: slot.audience === 'profile' ? 'profile' : 'company' }), { tries: 2, baseMs: 3000, sleep: d.sleep, retryable: isTransient }).catch(() => null)
          if (look?.ok) { remarks = asked.slice(0, 2); result = { ...result, verdict: 'pass' } }
          else if (look?.notes.length) result = { ...result, notes: look.notes }
        }
        if (result.verdict === 'pass' && !banned) {
          await d.approve(result.draftId)
          slot.status = 'ready'
          slot.reason = remarks.length ? `goes out as written: after ${slot.regens} rewrites the reviewer still asked for "${remarks.join(' | ').slice(0, 240)}", and no rule is broken` : undefined
          const h = s.history.find(x => x.slotId === slot.id); if (h) h.hook = firstLine(result.text)
          out.push(`${slot.id}: draft ready`)
          // A profile post, and in review mode every post, waits for you: email the draft with one-click buttons.
          if (needsApproval(slot, cfg) && d.links) await alertOnce(`Approve ${slot.audience === 'profile' ? 'your profile' : 'the page'} post for ${new Date(slot.at).toLocaleString('en-IN', { timeZone: cfg.tz, weekday: 'short', hour: '2-digit', minute: '2-digit' })}?`, `<p><b>${html(slot.topic?.title || '')}</b></p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links(slot.id, ['approve', 'skip'])}`, `approve-${slot.id}`)
        } else {
          slot.status = 'held'; slot.reason = `did not pass the quality check after ${slot.regens} rewrites: ${result.notes.slice(0, 2).join(' | ').slice(0, 300)}`
          for (const t of TARGETS) { const ts = slot.targets[t]; if (ts && ts.status === 'pending') ts.status = 'held' }
          await alertOnce('Autopilot held a post for your review', `<p>"${html(slot.topic?.title || '')}" did not pass the quality check and was <b>not</b> posted.</p><p>${html(slot.reason)}</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${html(result.text)}</pre>${d.links ? d.links(slot.id, ['release', 'skip']) : ''}<p>Or open the Autopilot page to edit it first.</p>`, `held-${slot.id}`)
          out.push(`${slot.id}: held by quality gate`)
        }
      }

      // 2c. Publish each target when its time comes.
      if (slot.status === 'ready' && !slot.manual && (!needsApproval(slot, cfg) || slot.approved) && slot.draftId) {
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
          let late = now.getTime() - due
          if (slot.audience === 'profile' && t === 'organization') {
            // The page reposts the owner's profile post with one line, so it waits for that post to exist. If the
            // profile post did not go out (skipped, held, posted by hand), the page has nothing to repost.
            const m = slot.targets.member
            if (m && ['pending', 'publishing'].includes(m.status)) continue
            if (!m || m.status !== 'done' || !m.urn) { ts.status = 'skipped'; ts.reason = 'the profile post did not go out from here, so the page had nothing to repost'; out.push(`${slot.id}: page repost skipped`); continue }
            const after = Date.parse(m.doneAt || m.at) + cfg.staggerMinutes * 60_000
            if (now.getTime() < after) continue
            late = Math.min(late, now.getTime() - after)
            reshareOf = m.urn
          } else if (!slot.audience) {
            // A slot of the old plan: the profile reposted the company page post, so it waited for that post to exist.
            const orgTs = slot.targets.organization
            const reshare = (cfg.profileMode ?? 'reshare') === 'reshare'
            reshareOf = t === 'member' && reshare && orgTs?.status === 'done' ? orgTs.urn : undefined
            if (t === 'member' && reshare && orgTs && ['pending', 'publishing'].includes(orgTs.status) && now.getTime() - due < cfg.missedGraceMinutes * 60_000 / 2) continue
          }
          if (late > cfg.missedGraceMinutes * 60_000) { ts.status = 'skipped'; ts.reason = 'missed its window, so it was not posted late'; out.push(`${slot.id}: ${t} missed window`); continue }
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
            const commentary = !slot.audience && t === 'member' && slot.variant ? slot.variant : undefined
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
      const rows = day.slots.map(sl => `<li style="margin-bottom:10px">${new Date(sl.at).toLocaleTimeString('en-IN', { timeZone: cfg.tz, hour: '2-digit', minute: '2-digit' })} · ${sl.audience === 'page' ? 'company page' : sl.audience === 'profile' ? 'your profile (needs your approval)' : sl.kind}${sl.topic?.format && sl.kind !== 'poll' ? ` · ${html(sl.topic.format)}` : ''} · ${html(sl.topic?.title || '')} <i>(${sl.status}${sl.reason ? `: ${html(sl.reason)}` : ''})</i>${d.links && ['planned', 'drafting', 'ready', 'held'].includes(sl.status) ? d.links(sl.id, ['skip']) : ''}</li>`).join('')
      await alertOnce(`Today's LinkedIn plan (${cfg.mode === 'auto' ? 'page posts go out by themselves, profile posts wait for you' : 'review only'})`, `<p>These are queued for ${today}. Open the Autopilot page to edit, post early or skip any of them. Anything you post yourself is skipped automatically.</p><ul>${rows}</ul>`, `digest-${today}`)
    }
    return out.length ? out : ['nothing to do']
  } finally {
    s.lock = undefined
    s.lastTickNote = out.join('; ').slice(0, 300)
    await d.save(s)
  }
}

// ---- Editor actions from the admin page -------------------------------------------------------------------------
/** Which account posts first: the profile for a slot of the new plan (the page reposts it), the page for an old one. */
const firstOf = (slot: Pick<Slot, 'audience'>): TargetKey => (slot.audience === 'profile' ? 'member' : 'organization')

/** An approved post whose time has passed goes out now (the second account after the usual stagger), never skipped as "late". */
function catchUp(slot: Slot, s: State, now: Date) {
  const late = Date.parse(slot.at) < now.getTime()
  for (const key of TARGETS) {
    const t = slot.targets[key]
    if (!t || !['pending', 'skipped', 'held'].includes(t.status)) continue
    if (t.status === 'skipped' && !/missed its window/.test(t.reason || '')) continue
    if (!late && t.status === 'pending') continue
    t.status = 'pending'; t.attempts = 0; t.reason = undefined
    t.at = iso(new Date(now.getTime() + (key !== firstOf(slot) ? (s.config.staggerMinutes ?? 0) * 60_000 : 0)))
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
    // The first account first; for a profile slot the page's repost then waits for the profile post anyway.
    for (const key of [firstOf(slot), ...TARGETS.filter(x => x !== firstOf(slot))]) { const t = slot.targets[key]; if (t && ['pending', 'held', 'failed'].includes(t.status)) { t.status = 'pending'; t.attempts = 0; t.reason = undefined; t.at = iso(new Date(now.getTime() + k++ * 5 * 60_000)) } }
  }
  slot.updatedAt = iso(now)
  return slot.status
}

/**
 * The plan of 13 December 2026, put in place once over the saved settings (which otherwise win over the defaults):
 * the profile posts first and needs the owner's approval, the page reposts it, the page's daily news stops. Slots of
 * the old plan that have not gone out are skipped, and a day of the old plan that posted nothing is planned again.
 * Called by `loadState()` in live.ts; pure, so the check can run it.
 */
export function toPlan2(s: State, now = new Date()) {
  const c = s.config
  c.weekdaySlots = DEFAULT_CONFIG.weekdaySlots.map(x => ({ ...x }))
  c.weekendSlots = DEFAULT_CONFIG.weekendSlots.map(x => ({ ...x }))
  c.profileMode = 'own'
  c.staggerMinutes = DEFAULT_CONFIG.staggerMinutes
  c.dailyMax = Math.max(c.dailyMax, DEFAULT_CONFIG.dailyMax)
  c.planVersion = PLAN_VERSION
  const today = localParts(now, c.tz).date
  for (const d of Object.values(s.days)) {
    for (const sl of d.slots) {
      if (sl.audience || !['planned', 'drafting', 'ready', 'held'].includes(sl.status)) continue
      sl.status = 'skipped'; sl.reason = 'the page\'s daily news stopped (owner, 13 December 2026)'
      for (const t of Object.values(sl.targets)) if (t && ['pending', 'held'].includes(t.status)) { t.status = 'skipped'; t.reason = sl.reason }
    }
    const postedAny = d.slots.some(sl => Object.values(sl.targets).some(t => t?.status === 'done' || t?.status === 'publishing'))
    if (d.date >= today && !postedAny) delete s.days[d.date]
  }
  s.log.push({ at: now.toISOString(), msg: 'Moved to the plan of 13 December 2026: the profile first, the page reposts it, no daily news on the page' })
}
