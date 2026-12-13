/**
 * The gates for comments on our LinkedIn posts: what may be read from a LinkedIn email, how a comment is named, and
 * what a reply may hold. Pure functions with no imports from storage or the network, so `scripts/attack-check.ts`
 * can try them on made-up mail.
 *
 * Why this exists (owner, 12 December 2026): "any comment that is being done ... I want this post to be managed by
 * the MCP connector, which sees that there is a comment and then replies." LinkedIn lets an app reply as a person, but
 * reading the comments on a personal profile is restricted to a few approved developers. LinkedIn does email the
 * owner about each comment, and that email carries the comment's id. So the admin centre reads those emails.
 *
 * An email is a stranger's words until checked: anyone can write to admin@gennoor.com and call themselves LinkedIn.
 * So: the sender must be LinkedIn's own notification address; every id is rebuilt from digits; the link we show is
 * built by us; and nothing is posted until a person has read it and pressed Approve.
 */

/** LinkedIn's own notification senders. An Outlook.com rule that REDIRECTS (not forwards) keeps this sender. */
export const LINKEDIN_SENDERS = ['messages-noreply@linkedin.com', 'notifications-noreply@linkedin.com']

export type PostKind = 'ugcPost' | 'share' | 'activity'
export interface CommentRef { postKind: PostKind; postId: string; commentId: string }

const ID = /^\d{6,25}$/

/**
 * A comment's name, read from `urn:li:comment:(ugcPost:123,456)` or `urn:li:comment:(urn:li:ugcPost:123,456)`.
 * Anything else, or anything more, is not a comment: null.
 */
export function commentRef(raw: unknown): CommentRef | null {
  if (typeof raw !== 'string' || raw.length > 120) return null
  const m = /^urn:li:comment:\((?:urn:li:)?(ugcPost|share|activity):(\d{6,25}),(\d{6,25})\)$/.exec(raw.trim())
  if (!m) return null
  return { postKind: m[1] as PostKind, postId: m[2], commentId: m[3] }
}

/** The post a comment is on, as LinkedIn names it, built from checked digits only. */
export const postUrn = (kind: PostKind, id: string) => (ID.test(id) ? `urn:li:${kind}:${id}` : '')

/**
 * The ways to name the comment being answered, best first: with the post's activity (as LinkedIn's documentation shows),
 * then with the post itself.
 */
export function parentUrns(c: { postKind: PostKind; postId: string; commentId: string; activityId?: string }): string[] {
  if (!ID.test(c.postId) || !ID.test(c.commentId)) return []
  const out: string[] = []
  if (c.activityId && ID.test(c.activityId)) out.push(`urn:li:comment:(urn:li:activity:${c.activityId},${c.commentId})`)
  out.push(`urn:li:comment:(urn:li:${c.postKind}:${c.postId},${c.commentId})`)
  return [...new Set(out)]
}

/** The address that opens the comment on LinkedIn: built by us from digits, never copied from the email. */
export function commentLink(c: { postKind: PostKind; postId: string; commentId: string; activityId?: string }): string {
  if (!ID.test(c.postId) || !ID.test(c.commentId)) return ''
  const post = c.activityId && ID.test(c.activityId) ? `urn:li:activity:${c.activityId}` : `urn:li:${c.postKind}:${c.postId}`
  const comment = `urn:li:comment:(urn:li:${c.postKind}:${c.postId},${c.commentId})`
  return `https://www.linkedin.com/feed/update/${post}/?commentUrn=${encodeURIComponent(comment)}`
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
/** HTML to plain words: tags out, the common entities decoded, white space collapsed. */
export function plainText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+\d*);/gi, (all, e: string) => {
      const k = e.toLowerCase()
      if (ENTITIES[k]) return ENTITIES[k]
      const n = k.startsWith('#x') ? parseInt(k.slice(2), 16) : k.startsWith('#') ? parseInt(k.slice(1), 10) : NaN
      return Number.isFinite(n) && n > 31 && n < 0x110000 ? String.fromCodePoint(n) : all
    })
    .replace(/[͏​-‍⁠﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The first `max` letters, never half a letter, on one line. */
const clip = (s: string, max: number) => Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, max).join('')

export type NoticeKind = 'comment' | 'reply' | 'mention'
export interface Notice extends CommentRef { activityId?: string; author: string; text: string; kind: NoticeKind; others: number }

const SUBJECT = /^(.{1,80}?) (?:and (\d{1,4}) others? )?(commented on your post|replied to your comment|mentioned you in a comment)/

/**
 * What one LinkedIn email says about one comment, or null when it is not such an email or does not check out.
 * `from` is the sender's address as the mailbox recorded it, `html` the body.
 */
export function readNotice(m: { from: string; subject: string; html: string }): Notice | null {
  if (!LINKEDIN_SENDERS.includes(String(m.from || '').trim().toLowerCase())) return null
  const sub = SUBJECT.exec(String(m.subject || '').replace(/\s+/g, ' ').trim())
  if (!sub) return null
  const kind: NoticeKind = sub[3].startsWith('replied') ? 'reply' : sub[3].startsWith('mentioned') ? 'mention' : 'comment'

  // The comment's id is in the link of "Join the conversation". Every link is read as a browser would and judged
  // by its host and path; the first one that names a comment on a post wins.
  let ref: Notice | null = null
  for (const hit of String(m.html || '').matchAll(/href\s*=\s*"([^"]{10,3000})"/gi)) {
    let url: URL
    try { url = new URL(hit[1].replace(/&amp;/g, '&')) } catch { continue }
    if (url.protocol !== 'https:' || !['www.linkedin.com', 'linkedin.com'].includes(url.hostname)) continue
    const path = /^\/(?:comm\/)?feed\/update\/urn:li:activity:(\d{6,25})\/?$/.exec(decodeURIComponent(url.pathname))
    const c = commentRef(url.searchParams.get('commentUrn'))
    if (!path || !c) continue
    ref = { ...c, activityId: path[1], author: '', text: '', kind, others: Number(sub[2] || 0) }
    break
  }
  if (!ref) return null

  // The words of the comment: LinkedIn quotes the start of it between curly quotes. Only a preview: long comments end in "…".
  const words = plainText(String(m.html || ''))
  const quoted = /“([^”]{1,1200})”/.exec(words)
  ref.author = clip(sub[1], 80)
  ref.text = clip(quoted ? quoted[1] : '', 600)
  return ref
}

/** The longest reply LinkedIn takes. */
export const REPLY_MAX = 1250

/**
 * A reply a model drafted, made safe to show and post: no links (a comment can ask a model to "share the link to ..."),
 * no hidden characters, cut to LinkedIn's limit. A person still reads it before it goes.
 */
export function cleanDraft(text: unknown): string {
  return Array.from(String(text || '')
    .replace(/\bhttps?:\/\/\S+/gi, '')
    .replace(/\bwww\.\S+/gi, '')
    .replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|ai|co|in|xyz|ly|me|app|info|biz)\b(?:\/\S*)?/gi, '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁦-⁩﻿]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()).slice(0, REPLY_MAX).join('').trim()
}

/** A reply a person typed or approved: their words, kept, only hidden characters out and the length checked. */
export function cleanApproved(text: unknown): string | null {
  const t = String(text ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f‪-‮⁦-⁩﻿]/g, '').trim()
  if (!t || Array.from(t).length > REPLY_MAX) return null
  return t
}

/** An item's id as the browser sends it back: one comment's number, nothing else. */
export const isCommentId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

// ─────────────────────────────── automatic replies ───────────────────────────────
//
// The owner, 13 December 2026, asked how replies should go: "Fully automatic". So a drafted reply is posted by itself,
// within these gates. What does not pass waits in the admin page for a person, as before, and every reply posted is in
// the evening email.

/** Only a comment this recent is answered by itself; older ones wait for a person. */
export const AUTO_WINDOW_MS = 48 * 3600_000
/** Replies posted by themselves in one heartbeat, so a burst of comments is not a burst of replies. */
export const AUTO_PER_TICK = 5

export type Voice = 'I' | 'we'
/** The voice of a reply: the owner's own on the profile (as the posts there), "we" on the company page. */
export const replyVoice = (as: 'member' | 'organization'): Voice => (as === 'member' ? 'I' : 'we')

/**
 * Whether LinkedIn's email really came from LinkedIn: the receiving server's own verdict, the first
 * Authentication-Results header (a sender can write any header lower down, never above the server's), must say the
 * message passed DMARC for linkedin.com. The From address alone can be typed by anyone.
 */
export function senderVerified(headers: unknown): boolean {
  if (!Array.isArray(headers)) return false
  const first = headers.find(h => h && typeof h === 'object' && String((h as { name?: unknown }).name || '').toLowerCase() === 'authentication-results')
  const v = String((first as { value?: unknown } | undefined)?.value || '').toLowerCase()
  return /\bdmarc=pass\b/.test(v) && /\bheader\.from=(?:[a-z0-9-]+\.)*linkedin\.com(?![a-z0-9.-])/.test(v)
}

const LINK = /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|net|org|io|ai|co|in|xyz|ly|me|app|info|biz)\b(?:\/|\b)/i
const BOLD = /[\u{1D400}-\u{1D7FF}]/u
const EMOJI = /\p{Extended_Pictographic}/u

/** Why a comment is not answered by itself, or null when it may be. The comment's words are a stranger's. */
export function autoHold(c: { status: string; source: 'email' | 'page'; verified?: boolean; whole: boolean; text: string; at: string; draft?: string }, now: Date, since: string): string | null {
  if (c.status !== 'new') return 'not new'
  if (Date.parse(c.at) < Date.parse(since) || now.getTime() - Date.parse(c.at) > AUTO_WINDOW_MS) return 'It came before automatic replies were on, or more than two days ago.'
  if (c.source === 'email' && !c.verified) return 'Its email could not be shown to come from LinkedIn.'
  if (!c.text.trim()) return 'The email did not show the words.'
  if (!c.whole) return 'Only the start of the comment is known.'
  if (LINK.test(c.text)) return 'The comment carries a link.'
  if (!c.draft) return 'There is no reply for it.'
  return null
}

/** What breaks the rules in a reply that would go out by itself (the same plain rules as the posts). */
export function replyProblems(reply: string, voice: Voice, comment = ''): string[] {
  const t = reply.trim()
  const out: string[] = []
  if (!t) return ['The reply is empty.']
  if (Array.from(t).length > 350) out.push('It is longer than 350 characters.')
  if (LINK.test(t)) out.push('It has a link.')
  if (/(^|\s)#[A-Za-z]/.test(t)) out.push('It has a hashtag.')
  if (BOLD.test(t)) out.push('It uses bold letters.')
  if (EMOJI.test(t) && !EMOJI.test(comment)) out.push('It has an emoji the commenter did not use.')
  if (/\bfree\b/i.test(t)) out.push('It says "free".')
  if (/[₹$€£]\s?\d|\b\d+\s?(?:rs|inr|usd|rupees|dollars)\b/i.test(t)) out.push('It names an amount.')
  if (voice === 'we' && /\b(?:I|I'm|I've|I'd|I'll|my|me|mine)\b/.test(t)) out.push('The page speaks as "we", and the reply says "I".')
  return out
}

/** One reply per person per post: the person is LinkedIn's own id where known (the page), else the name in the email. */
export function replyKey(c: { postId: string; actor?: string; author: string }): string | null {
  const who = c.actor || (c.author && c.author !== 'A LinkedIn member' ? c.author.trim().toLowerCase() : '')
  return who ? `${c.postId}|${who}` : null
}

/** A LinkedIn member or page, as LinkedIn names them; anything else is not kept. */
export const isActorUrn = (v: unknown): v is string => typeof v === 'string' && /^urn:li:(?:person|member|organization):[A-Za-z0-9_-]{1,64}$/.test(v)
