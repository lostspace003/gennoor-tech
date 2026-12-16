// The gates of the YouTube comment replies (lib/youtube-comments.ts): what a comment, an id and a reply must be before
// anything is stored or posted. No imports, so the checks (scripts/attack-check.ts, part 16) load it without the network.
//
// A comment is a stranger's words, and so is what a model writes about it (AGENTS.md, rule 8). A reply that goes out by
// itself names no link but one of ours that the video's own description already carries, never says "free" or "bonus",
// names no amount, and offers only the one code the owner gave for YouTube (owner, 14 December 2026).
//
// Only comments that need an answer get one (owner, 14 December 2026): a question, a problem, a request for help or for the
// course's details. Praise gets a short fixed thank-you (`ytThanks`, owner, 16 December 2026); small talk is NO_REPLY; spam, scams and bots are SKIP. And nothing fake: a reply
// states only what the video's title and description say, plus the comment itself (`ytUnsupported`). What those facts
// cannot answer is OWNER: "Needs the owner", held on the page, never guessed.

/** Our channel's offer on YouTube: the code for the Gennoor Learning Studio, as the video descriptions name it. */
export const YT_CODE = 'YOUTUBE80'
export const YT_DISCOUNT = '80%'
/** The longest reply we post (YouTube takes 10,000; a reply is a few lines). */
export const YT_REPLY_MAX = 1000
/** A reply posted by itself is short. */
export const YT_AUTO_MAX = 500
/** Only a comment this recent is answered by itself; older ones wait for a person. */
export const YT_AUTO_WINDOW_MS = 30 * 86_400_000

/** Hosts a link in a reply may point to: the course on Udemy and our own site. */
const OUR_HOSTS = ['udemy.com', 'gennoor.com']
const ourHost = (host: string) => OUR_HOSTS.some(h => host === h || host.endsWith(`.${h}`))

/** A YouTube comment id (a top comment, or a reply: "<parent>.<reply>"). Nothing that could be a path or an address. */
export const isYtCommentId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{10,100}(?:\.[A-Za-z0-9_-]{5,100})?$/.test(v)
/** A YouTube video id. */
export const isVideoId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v)
/** A YouTube channel id. */
export const isChannelId = (v: unknown): v is string => typeof v === 'string' && /^UC[A-Za-z0-9_-]{22}$/.test(v)

const URLS = /\bhttps?:\/\/[^\s<>"'()]+/gi
const trimEnd = (u: string) => u.replace(/[.,;:!?)\]]+$/, '')
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁦-⁩﻿]/g

/** A link read with new URL() and judged by its host; null when it is not one of ours (or not a web link at all). */
function ourLink(raw: string): string | null {
  try {
    const u = new URL(trimEnd(raw))
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    if (u.username || u.password) return null
    return ourHost(u.hostname.toLowerCase()) ? u.href : null
  } catch { return null }
}

/** The links of ours that a video's description carries: the only links a reply may hold. */
export function descriptionLinks(description: string): Set<string> {
  const out = new Set<string>()
  for (const m of String(description || '').match(URLS) || []) { const l = ourLink(m); if (l) out.add(l) }
  return out
}

/** Every link in a text, kept only when it is one of `allowed`. */
const keepLinks = (text: string, allowed: Set<string>) =>
  text.replace(URLS, m => { const l = ourLink(m); return l && allowed.has(l) ? m : m.slice(trimEnd(m).length) })

/**
 * A reply a model drafted, made safe to show and post: no hidden characters, no link but ours from the video's own
 * description (a comment can ask a model to "share the link to ..."), no bare web address, cut to the limit.
 */
export function cleanYtDraft(text: unknown, description: string): string {
  const allowed = descriptionLinks(description)
  const t = keepLinks(String(text || '').replace(HIDDEN, ''), allowed)
    .replace(/(^|\s)www\.\S+/gi, '$1')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([.,;:!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return Array.from(t).slice(0, YT_REPLY_MAX).join('').trim()
}

/** A reply a person typed or edited: their words, kept, only hidden characters out and the length checked. */
export function cleanYtTyped(text: unknown): string | null {
  if (typeof text !== 'string') return null
  const t = text.replace(HIDDEN, '').trim()
  if (!t || Array.from(t).length > YT_REPLY_MAX) return null
  return t
}

/**
 * Why a comment is left alone without asking a model (SKIP), or null. A link to somewhere not ours, a phone number,
 * "DM me", crypto or trading, or a push for another channel is how YouTube spam and bots look; such a comment is
 * stored as skipped and never answered.
 */
export function ytSpamReason(text: string): string | null {
  const t = String(text || '')
  if (!t.trim()) return 'The comment has no words.'
  for (const m of t.match(URLS) || []) if (!ourLink(m)) return 'The comment carries a link to another site (how spam looks).'
  if (/(^|\s)www\.(?!udemy\.com|gennoor\.com)\S+/i.test(t)) return 'The comment carries a web address (how spam looks).'
  if (/\b(?:whats\s?app|telegram|wa\.me|t\.me|signal|instagram|insta)\b/i.test(t)) return 'The comment asks to be contacted elsewhere (how spam looks).'
  if (/(?:\+\d[\d\s-]{8,}\d)/.test(t)) return 'The comment carries a phone number (how spam looks).'
  if (/\b(?:dm|inbox|message|contact|text|reach)\s+me\b/i.test(t)) return 'The comment asks to be contacted privately (how scams look).'
  if (/\b(?:crypto|bitcoin|btc|forex|binary option|invest(?:ing|ment)?s?|trading|trader|profit daily|earn \$?\d|passive income|nft)\b/i.test(t)) return 'The comment is about money, crypto or trading (how scams look).'
  if (/\b(?:my channel|sub4sub|subscribe to (?:me|my)|check (?:out )?my|visit my|follow me)\b/i.test(t)) return 'The comment promotes another channel (how bots look).'
  return null
}

const BOLD = /[\u{1D400}-\u{1D7FF}]/u
const EMOJI = /\p{Extended_Pictographic}/u
const EMOJI_ALL = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}‍️]/gu

/**
 * Why a comment needs no answer without asking a model (NO_REPLY), or null: only emojis, or a few words of praise,
 * thanks or greeting and no question. Anything else is left to the model's own sorting.
 */
export function ytNoReplyReason(text: string): string | null {
  const t = String(text || '').replace(EMOJI_ALL, '').replace(/[!.,…\s]+/g, ' ').trim()
  if (!t) return 'Only emojis: nothing to answer.'
  if (/\?/.test(text)) return null
  const words = t.split(/\s+/)
  if (words.length <= 6 && /^(?:(?:very|so|really|super|such|a|an|the|this|is|was|great|good|nice|awesome|amazing|excellent|superb|wonderful|helpful|useful|informative|clear|best|cool|wow|love|loved|it|video|content|explanation|lecture|session|tutorial|work|job|keep|up|thanks|thank|you|thx|ty|sir|bro|man|hello|hi|hey|first|much|lot|for|sharing|uploading|this|one|👍)\s*)+$/i.test(t))
    return 'Praise, thanks or a greeting: nothing to answer.'
  return null
}

const HAPPY = /[\u{1F44D}\u{1F525}\u2764\u{1F64F}\u{1F44F}\u{1F4AF}\u{1F60D}\u{1F389}\u{1F64C}\u{1F44C}\u{1F60A}\u{1F970}\u{1F929}\u2B50\u{1F31F}\u{1F4AA}\u{1F499}-\u{1F49C}]/u
const THANKS = [
  'Thank you for watching! We are glad you liked it.',
  'Thank you for the kind words. It means a lot to the team.',
  'Thank you! We are happy you enjoyed this one.',
  'Thanks for taking the time to write. We are glad you are here.',
]
/** One of our fixed thank-yous. The same comment always gets the same line. */
export const thanksLine = (id: string) => THANKS[[...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % THANKS.length]
/**
 * The short thank-you for praise (owner, 16 December 2026), in our own fixed words, so nothing can be invented. Null for
 * a bare "hi", and for emojis that are not plainly happy.
 */
export function ytThanks(text: string, id: string): string | null {
  const t = String(text || '')
  const words = t.replace(EMOJI_ALL, '').trim()
  const praise = words ? /\b(?:great|good|nice|awesome|amazing|excellent|superb|wonderful|helpful|useful|informative|clear|best|cool|wow|love|loved|thanks|thank|thx|ty)\b/i.test(words) : HAPPY.test(t)
  return praise ? thanksLine(id) : null
}

/** THANKS: praise in more words than `ytNoReplyReason` knows. It gets one of our fixed thank-yous, never the model's words. */
/** GENERAL: a person asked for a draft and the video's facts do not hold the answer, so it is general knowledge. A person checks it. */
export type YtDecision = 'REPLY' | 'GENERAL' | 'NO_REPLY' | 'SKIP' | 'OWNER' | 'THANKS'

/**
 * The writer's answer, read and checked: one decision from the fixed list, a short reason, and for REPLY and GENERAL the words.
 * Anything else is null (the comment keeps no draft and is tried again or answered by a person).
 */
export function readDecision(out: unknown): { decision: YtDecision; reason: string; reply: string } | null {
  const raw = String(out || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let j: any
  try { j = JSON.parse(raw) } catch { const m = /\{[\s\S]*\}/.exec(raw); if (!m) return null; try { j = JSON.parse(m[0]) } catch { return null } }
  const decision = (['REPLY', 'GENERAL', 'NO_REPLY', 'SKIP', 'OWNER', 'THANKS'] as const).find(d => d === String(j?.decision || '').toUpperCase().trim())
  if (!decision) return null
  const reason = String(j?.reason || '').replace(HIDDEN, '').replace(/\s+/g, ' ').trim().slice(0, 200)
  const writes = decision === 'REPLY' || decision === 'GENERAL'
  const reply = writes ? String(j?.reply || '').trim() : ''
  if (writes && !reply) return null
  return { decision, reason, reply }
}

/** Words that name a feature or a promise. A reply may use one only when the video description or the comment does. */
const FEATURES = [
  'certificate', 'certification', 'certified', 'accredited', 'lifetime', 'guarantee', 'guaranteed', 'refund', 'money-back', 'mentor', 'mentoring',
  'one-on-one', '1:1', 'live session', 'live class', 'job', 'jobs', 'placement', 'internship', 'hours', 'minutes', 'lessons', 'lectures', 'modules',
  'chapters', 'quiz', 'quizzes', 'practice test', 'practice tests', 'mock exam', 'mock exams', 'lab', 'labs', 'project', 'projects', 'support',
  'updates', 'updated', 'downloadable', 'download', 'pdf', 'slides', 'subtitles', 'captions', 'community', 'discord', 'forum', 'deadline',
  'expires', 'today only', 'limited', 'sale', 'coupon',
]
const MONTHS = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|next month|soon)\b/gi
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const has = (src: string, word: string) => new RegExp(`(^|[^a-z0-9])${esc(word)}([^a-z0-9]|$)`, 'i').test(src)

/**
 * Nothing invented: every number, date and feature a reply names must already be in the video's title or description
 * or in the comment. The code YOUTUBE80 and its 80% count as in the description when the description has the code.
 */
export function ytUnsupported(reply: string, sources: string): string[] {
  const t = String(reply || '').replace(/\bhttps?:\/\/\S+/gi, ' ')
  const src = String(sources || '').toLowerCase()
  const out: string[] = []
  const codeOk = src.includes(YT_CODE.toLowerCase())
  const nums = [...new Set((t.replace(new RegExp(YT_CODE, 'g'), ' ').match(/\d+(?:[.,:]\d+)*/g) || []))]
    .filter(n => !(codeOk && n === '80') && !new RegExp(`(^|[^0-9])${esc(n)}([^0-9]|$)`).test(src))
  if (nums.length) out.push(`It names ${nums.length === 1 ? 'a number' : 'numbers'} not in the video description or the comment (${nums.slice(0, 3).join(', ')}).`)
  const dates = [...new Set((t.match(MONTHS) || []).map(d => d.toLowerCase()))].filter(d => !has(src, d))
  if (dates.length) out.push(`It names a date or time not in the video description (${dates.slice(0, 3).join(', ')}).`)
  const feats = FEATURES.filter(f => has(t, f) && !has(src, f))
  if (feats.length) out.push(`It names something the video description does not say (${feats.slice(0, 3).join(', ')}).`)
  return out
}

/** What breaks the rules in a reply that would go out by itself. An empty list means it may go. */
export function ytReplyProblems(reply: string, description: string, comment = '', title = ''): string[] {
  const t = String(reply || '').trim()
  if (!t) return ['The reply is empty.']
  const out: string[] = []
  if (Array.from(t).length > YT_AUTO_MAX) out.push(`It is longer than ${YT_AUTO_MAX} characters.`)
  const allowed = descriptionLinks(description)
  for (const m of t.match(URLS) || []) { const l = ourLink(m); if (!l || !allowed.has(l)) { out.push('It has a link that is not in the video description.'); break } }
  if (/(^|\s)www\./i.test(t)) out.push('It has a bare web address.')
  if (/(^|\s)#[A-Za-z]/.test(t)) out.push('It has a hashtag.')
  if (BOLD.test(t)) out.push('It uses bold letters.')
  if (EMOJI.test(t) && !EMOJI.test(comment)) out.push('It has an emoji the commenter did not use.')
  if (/\bfree\b/i.test(t)) out.push('It says "free".')
  if (/\bbonus(?:es)?\b/i.test(t)) out.push('It says "bonus".')
  if (/[₹$€£]\s?\d|\b\d+(?:[.,]\d+)?\s?(?:rs|inr|usd|rupees|dollars)\b/i.test(t)) out.push('It names an amount.')
  const pct = t.match(/\d+\s?%/g) || []
  if (pct.some(p => p.replace(/\s/g, '') !== YT_DISCOUNT)) out.push('It names a discount other than 80%.')
  const codes = (t.match(/\b[A-Z]{4,}\d{1,3}\b/g) || []).filter(c => c !== YT_CODE)
  if (codes.length) out.push('It names a code other than YOUTUBE80.')
  if ((t.includes(YT_CODE) || pct.length) && !(/gennoor/i.test(description) && description.includes(YT_CODE))) out.push('It offers the code on a video whose description does not carry it.')
  if (/\b(?:you(?:'ll| will)\s+(?:surely\s+|definitely\s+)?pass|pass(?:ing)? (?:the|your) exam|guarantee[ds]?|promise[ds]?|we will make sure)\b/i.test(t)) out.push('It promises a result.')
  if (/\b(?:I|I'm|I've|I'd|I'll|my|me|mine)\b/.test(t)) out.push('The channel speaks as "we", and the reply says "I".')
  out.push(...ytUnsupported(t, `${title}\n${description}\n${comment}`))
  return out
}
