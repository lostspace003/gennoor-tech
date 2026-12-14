// The gates of the YouTube comment replies (lib/youtube-comments.ts): what a comment, an id and a reply must be before
// anything is stored or posted. No imports, so the checks (scripts/attack-check.ts, part 16) load it without the network.
//
// A comment is a stranger's words, and so is what a model writes about it (AGENTS.md, rule 8). A reply that goes out by
// itself names no link but one of ours that the video's own description already carries, never says "free" or "bonus",
// names no amount, and offers only the one code the owner gave for YouTube (owner, 14 December 2026).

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
 * Why a comment is left alone without asking a model, or null. A link to somewhere not ours, a phone number or a
 * "message me on WhatsApp" is how YouTube spam looks; such a comment is stored as skipped and never answered.
 */
export function ytSpamReason(text: string): string | null {
  const t = String(text || '')
  if (!t.trim()) return 'The comment has no words.'
  for (const m of t.match(URLS) || []) if (!ourLink(m)) return 'The comment carries a link to another site (how spam looks).'
  if (/(^|\s)www\.(?!udemy\.com|gennoor\.com)\S+/i.test(t)) return 'The comment carries a web address (how spam looks).'
  if (/\b(?:whats\s?app|telegram|wa\.me|t\.me)\b/i.test(t)) return 'The comment asks to be contacted elsewhere (how spam looks).'
  if (/(?:\+\d[\d\s-]{8,}\d)/.test(t)) return 'The comment carries a phone number (how spam looks).'
  return null
}

const BOLD = /[\u{1D400}-\u{1D7FF}]/u
const EMOJI = /\p{Extended_Pictographic}/u

/** What breaks the rules in a reply that would go out by itself. An empty list means it may go. */
export function ytReplyProblems(reply: string, description: string, comment = ''): string[] {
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
  if ((t.includes(YT_CODE) || pct.length) && !/gennoor/i.test(description)) out.push('It offers the code on a video whose description does not carry the Learning Studio.')
  if (/\b(?:I|I'm|I've|I'd|I'll|my|me|mine)\b/.test(t)) out.push('The channel speaks as "we", and the reply says "I".')
  return out
}
