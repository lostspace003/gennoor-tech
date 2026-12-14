// The critic (owner, 14 December 2026: "can't we have a critique who can reevaluate and make it better and better in
// the autopilot ... and then give me over an email the post in a proper format and the rating that has been given to
// that post"). After a weekly-plan post passes the rules, a second reader scores it out of 10 against the rubric below,
// says why and what to fix; the post is rewritten with those fixes and scored again, a few rounds at most, and the
// best-scoring version that still passes every rule is the one that goes out. The owner gets one email per post with
// the post as it will appear, its score and the reasons.
//
// No imports beyond plain text helpers, so the loop and the gates can be tested with no model and no network.
import { cut } from '@/lib/safe-text'
import { escapeHtml } from '@/lib/escape-html'
import { SOURCE_LABEL, type MomentSource } from './moments'

/** What the critic says about one version of a post. */
export interface Critique {
  score: number; reasons: string[]; fixes: string[]
  /** The post uses the REAL MOMENT it was given, faithfully. Absent when the critic did not say. */
  usedMoment?: boolean
}

/** What is kept on the slot about the version that goes out, and shown on the Autopilot page and in the email. */
export interface Rating {
  /** Out of 10, the score of the version that goes out. */
  score: number
  /** The score aimed for (Config.critic.target). */
  target: number
  /** Every score in order: the first draft, then each rewrite that was scored. */
  scores: number[]
  /** How many rewrites were tried. */
  rewrites: number
  reasons: string[]
  /** What the critic would still change, when the target was not reached. */
  fixes: string[]
  /** The critic found the post uses its real moment (moments.ts). Absent when it did not say. */
  usedMoment?: boolean
  at: string
}

export interface CriticCfg {
  /** On by default. Off: posts go out as before, unscored, and no email is sent. */
  enabled: boolean
  /** Stop rewriting once a version scores this much (out of 10). */
  target: number
  /** The most rewrites for one post. */
  maxRewrites: number
  /** One email per post with the post, its score and the reasons. */
  email: boolean
}
export const DEFAULT_CRITIC: CriticCfg = { enabled: true, target: 8, maxRewrites: 3, email: true }

/** The settings as saved, made whole and kept inside sensible bounds (a saved setting may be old or typed by hand). */
export function criticCfg(saved: unknown): CriticCfg {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<CriticCfg>
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d)
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : DEFAULT_CRITIC.enabled,
    target: num(s.target, 5, 10, DEFAULT_CRITIC.target),
    maxRewrites: num(s.maxRewrites, 0, 4, DEFAULT_CRITIC.maxRewrites),
    email: typeof s.email === 'boolean' ? s.email : DEFAULT_CRITIC.email,
  }
}

/** The rubric the critic scores against: the house rules of `proPostRules`, weighed. Ten points in all. */
export const RUBRIC = `SCORE THE POST OUT OF 10, with these weights:
- First line, 2 points: under 12 words, concrete and a little surprising (a number from the facts, a decision, a small scene, a result). It makes a working professional stop scrolling. A greeting, a definition, "Excited to" or a vague claim scores 0.
- Proof, 2 points: one real fact from the FACTS given proves the point (an exam passed, a course built, a number). When a REAL MOMENT is given in the reference material (a learner's review, a learner's post, a real number from the owner's teaching) and the post uses it faithfully, that is the strongest proof: quoted words exactly as written and inside quotation marks, or retold with nothing added, the course named when the moment is about one, the person not named unless the material says they agreed. Anything not in the facts or the REAL MOMENT (a named or specific learner, a quote, a number, a result, a dated event, a detail added to the moment) scores 0 here AND counts as a broken house rule below.
- A clear opinion, 2 points: the post takes a position the writer would defend, and gives the reader something useful (a step, a check, a lesson) before any offer or link.
- The learner's side, 1 point: the post speaks to what students and learners preparing or building actually face, from the REAL MOMENT when one is given, or from the trainer's general experience ("learners often ask me ...", "the step most students skip is ..."), where that makes it more relevant. A general pattern is fine; a specific learner, a quote, a count or a result that is not in the facts or the REAL MOMENT is invented, and is a broken house rule.
- The ending, 1 point: it ends the way the editor's notes ask. When it ends on a question, the question is one a reader can answer from their own work in a sentence. "Agree?", "Thoughts?" and "What do you think?" score 0.
- Shape and house rules, 2 points: under 180 words (shorter is better), short lines, plain text (no bold letters, no emoji, no symbol bullets), 2 or 3 specific hashtags alone on the last line, no link in the body; the voice the notes ask for; nothing called "free" (say "complimentary"); no customer named; no promised result (a pass, a job, a salary); no price or offer that is not in the facts; the Claude Partner line, if used, word for word: "Gennoor is Certified in the Claude Partner Network." A broken house rule caps the whole score at 4.
Be strict and fair: 8 means a working AI professional or a student would read it to the end and know what to do next; 10 is rare.`

/** What the critic is told. `ending` is what the editor's notes ask of the last line. */
export const criticInstructions = (voice: 'I' | 'we', ending: string) => `You are a demanding LinkedIn editor. You score one post before it is published, say why, and say exactly what to change. You do not rewrite it.
The post is ${voice === 'I' ? 'the owner\'s own, on their LinkedIn profile, written as "I"' : 'the Gennoor Tech company page\'s, written as "we"'}. The readers are working AI and Microsoft professionals and students: never ask for an exam code or a product name to be explained.
The editor's notes ask for this ending: ${ending}

${RUBRIC}

Reply as JSON only: {"score": number (0 to 10, whole or half points), "reasons": [string] (2 to 5 short lines: what earned or lost points, quoting the words), "fixes": [string] (up to 5 concrete changes, each naming the exact words to change and what to write instead; when a REAL MOMENT is given and the post does not use it where it would prove the point, a fix may ask for it; a fix may ask for the learner's side as a general pattern from teaching, but never for a fact, a specific story, a number or a particular learner that is not in the facts or the REAL MOMENT; empty when nothing needs to change), "usedMoment": boolean (true only when a REAL MOMENT is given and the post uses it faithfully; false otherwise)}`

/** What the rewriter is told, on top of the writer's own rules (`proPostRules`). */
export const IMPROVE_NOTES = `You are given a LinkedIn post, the critic's reasons and fixes, and the material the post was written from.
Apply the fixes. Keep what the critic did not object to. Where it makes the post more relevant, bring in the learner's side: first the REAL MOMENT when the reference material gives one (it is true: use it as its "How to use it" line says, quoting only its own words, exactly, inside quotation marks, adding nothing), otherwise what students and learners preparing or building usually face, said as the trainer's general experience ("learners often ask me ...", "the step most students skip is ..."). Use ONLY the facts and the REAL MOMENT supplied for anything specific: never invent a named or particular learner, a quote, a number, a name, an offer, a dated event or a result, and never add a detail to the moment, even if a fix seems to ask for one (then leave that part as it is). Keep the opening and the ending the editor's notes ask for. Plain text, under 180 words, 2 or 3 hashtags alone on the last line, no link in the post.
Reply as JSON only: {"text": string}`

/** The critic's reply, read as a stranger's words: a score kept between 0 and 10, short plain lines, nothing else. */
export function readCritique(reply: string): Critique | null {
  let j: unknown
  try { j = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const o = j as { score?: unknown; reasons?: unknown; fixes?: unknown }
  const raw = typeof o.score === 'number' ? o.score : typeof o.score === 'string' ? Number(o.score.trim().replace(/\s*\/\s*10$/, '')) : NaN
  if (!Number.isFinite(raw)) return null
  const score = Math.min(10, Math.max(0, Math.round(raw * 2) / 2))
  const lines = (v: unknown) => (Array.isArray(v) ? v : [])
    .filter((x): x is string => typeof x === 'string')
    // One line each, no hidden characters, cut short: these go into an email and onto the Autopilot page.
    .map(x => cut(x.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, ' ').replace(/\s+/g, ' ').trim(), 300))
    .filter(Boolean).slice(0, 5)
  return { score, reasons: lines(o.reasons), fixes: lines(o.fixes), ...(typeof (j as { usedMoment?: unknown }).usedMoment === 'boolean' ? { usedMoment: (j as { usedMoment: boolean }).usedMoment } : {}) }
}

/**
 * The loop: score the post, rewrite it with the fixes, score again; stop at the target or after `maxRewrites`.
 * A rewrite is kept only if it breaks no rule (`problems` is the same code check every post passes) and scores higher
 * than the best so far, so the post that goes out is never worse than the one that passed the rules.
 * A critic that cannot be read or does not answer leaves the post as it was, unscored: it never stops a post.
 */
export async function sharpen(text: string, o: {
  cfg: CriticCfg
  critique(text: string): Promise<Critique | null>
  improve(text: string, c: Critique): Promise<string | null>
  problems(text: string): string[]
  now: Date
  log?: (line: string) => void
}): Promise<{ text: string; rating: Rating | null }> {
  const first = await o.critique(text).catch(e => { o.log?.(`critic did not answer: ${String(e?.message || e).slice(0, 120)}`); return null })
  if (!first) return { text, rating: null }
  let best = { text, c: first }
  const scores = [first.score]
  let rewrites = 0
  while (best.c.score < o.cfg.target && rewrites < o.cfg.maxRewrites) {
    rewrites++
    const next = await o.improve(best.text, best.c).catch(() => null)
    const t = (next || '').trim()
    if (!t || t === best.text.trim()) { o.log?.(`rewrite ${rewrites}: nothing new`); continue }
    const broken = o.problems(t)
    if (broken.length) { o.log?.(`rewrite ${rewrites} broke a rule, not kept: ${broken[0].slice(0, 120)}`); continue }
    const c = await o.critique(t).catch(() => null)
    if (!c) { o.log?.(`rewrite ${rewrites}: the critic did not answer`); continue }
    scores.push(c.score)
    if (c.score > best.c.score) best = { text: t, c }
  }
  return {
    text: best.text,
    rating: { score: best.c.score, target: o.cfg.target, scores, rewrites, reasons: best.c.reasons, fixes: best.c.score >= o.cfg.target ? [] : best.c.fixes, ...(typeof best.c.usedMoment === 'boolean' ? { usedMoment: best.c.usedMoment } : {}), at: o.now.toISOString() },
  }
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.gennoor.com').replace(/\/$/, '')
/** Where the post is edited: the Autopilot page of the admin centre. */
export const autopilotPage = () => `${site()}/admin/autopilot`

/**
 * The email to the owner for one post: when it goes out (India time), the score and the reasons, and the post exactly
 * as it will appear, line breaks kept. Every word from a model is escaped.
 */
export function ratingEmail(o: {
  text: string; rating: Rating | null; at: string; tz: string; repostAt?: string; title?: string; mode: 'auto' | 'review'; buttons?: string
  /** The real moment the post was offered, and whether the post uses it (moments.ts). null: none fitted. */
  moment?: { text: string; source: MomentSource; date: string; course: string; used: boolean } | null
  /** Moments the autopilot found that wait for the owner's approval. */
  suggestions?: { text: string; source: MomentSource; date: string }[]
}): { subject: string; html: string } {
  const when = (iso: string, withDay: boolean) => new Date(iso).toLocaleString('en-IN', { timeZone: o.tz, ...(withDay ? { weekday: 'long', day: 'numeric', month: 'long' } : {}), hour: 'numeric', minute: '2-digit', hour12: true })
  const short = new Date(o.at).toLocaleString('en-IN', { timeZone: o.tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
  const r = o.rating
  const subject = r ? `Rated ${r.score}/10: your LinkedIn post for ${short}` : `Your LinkedIn post for ${short} (not rated)`
  const p = (s: string) => `<p style="margin:0 0 10px">${s}</p>`
  const day = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '')
  const list = (items: string[]) => `<ul style="margin:0 0 12px;padding-left:20px">${items.map(x => `<li style="margin:0 0 4px">${escapeHtml(x)}</li>`).join('')}</ul>`
  const tone = !r ? '#555555' : r.score >= r.target ? '#0f7b3f' : r.score >= 6 ? '#9a6700' : '#8a1c1c'
  const route = r && r.scores.length > 1 ? `The critic scored the first draft ${r.scores[0]}, and it was rewritten ${r.rewrites === 1 ? 'once' : `${r.rewrites} times`} (scores in order: ${r.scores.join(', ')}). This is the best version that still passes every rule.` : r && r.rewrites ? `The critic scored the first draft ${r.scores[0]}. ${r.rewrites === 1 ? 'A rewrite was' : `${r.rewrites} rewrites were`} tried and none scored higher while keeping every rule, so the first draft stays.` : ''
  const html = [
    o.title ? p(`<b>${escapeHtml(o.title)}</b>`) : '',
    p(`It goes out on your LinkedIn profile on <b>${escapeHtml(when(o.at, true))}</b> (India time)${o.repostAt ? `, and the company page reposts it at ${escapeHtml(when(o.repostAt, false))}` : ''}.`),
    r
      ? `<p style="margin:0 0 6px;font-size:18px;color:${tone}"><b>${r.score} out of 10</b> <span style="font-size:13px;color:#555555">(target ${r.target})</span></p>${route ? p(escapeHtml(route)) : ''}`
      : p('The critic could not score this post, so it goes out as it passed the rules.'),
    r?.reasons.length ? `<p style="margin:0 0 4px"><b>Why this score</b></p>${list(r.reasons)}` : '',
    r?.fixes.length ? `<p style="margin:0 0 4px"><b>What the critic would still change</b></p>${list(r.fixes)}` : '',
    o.moment === undefined ? '' : o.moment
      ? `<p style="margin:0 0 4px"><b>${o.moment.used ? 'The real moment this post uses' : 'The real moment offered (the post does not use it)'}</b></p>${p(`${escapeHtml(o.moment.text)} <span style="color:#555555">(${escapeHtml(SOURCE_LABEL[o.moment.source] || '')}, ${escapeHtml(day(o.moment.date))}${o.moment.course ? `, ${escapeHtml(o.moment.course)}` : ''})</span>`)}`
      : p('<b>Real moment:</b> none fitted this post, so it uses no learner story. Add one on the Autopilot page, under "Real moments".'),
    o.suggestions?.length
      ? `<p style="margin:0 0 4px"><b>New real moments found for you (${o.suggestions.length}), waiting for your OK</b></p>${list(o.suggestions.slice(0, 5).map(x => `${x.text} (${SOURCE_LABEL[x.source] || ''}, ${day(x.date)})`))}${o.suggestions.length > 5 ? p(`And ${o.suggestions.length - 5} more.`) : ''}${p(`None is used in a post until you approve it: Autopilot page, "Real moments", Approve. <a href="${escapeHtml(autopilotPage())}">${escapeHtml(autopilotPage())}</a>`)}`
      : '',
    `<p style="margin:14px 0 4px"><b>The post, exactly as it will appear</b></p>`,
    `<pre style="white-space:pre-wrap;word-wrap:break-word;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;background:#f6f6f6;padding:12px;border-radius:8px;margin:0 0 12px">${escapeHtml(o.text)}</pre>`,
    o.buttons || '',
    p(o.mode === 'auto'
      ? `It goes out by itself at that time. To change it, open the Autopilot page (admin centre, LinkedIn, Autopilot), find this post and press "Open &amp; edit"; "Skip" or "I'll handle it" keep it from going out: <a href="${escapeHtml(autopilotPage())}">${escapeHtml(autopilotPage())}</a>`
      : `Nothing goes out until you approve it. To change it first, open the Autopilot page (admin centre, LinkedIn, Autopilot) and press "Open &amp; edit" on this post: <a href="${escapeHtml(autopilotPage())}">${escapeHtml(autopilotPage())}</a>`),
  ].filter(Boolean).join('')
  return { subject, html }
}
