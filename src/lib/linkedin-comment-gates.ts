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
