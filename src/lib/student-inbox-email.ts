import { createHash, createHmac, timingSafeEqual } from 'crypto'
import type { InboxItem } from '@/lib/student-inbox'

/**
 * Approving a reply to a student from the email (owner, 13 December 2026: "You can send an email and I can approve,
 * and then it goes directly on Udemy via API").
 *
 * The link in the email is signed for ONE item and for the exact words of the reply that was emailed, and it expires.
 * Opening it only shows the question, the reply and a button; the reply is posted when that button is pressed (a
 * POST), so a mail scanner that opens every link never posts anything. If the reply was changed in the admin centre
 * after the email went, the link no longer matches and posts nothing. A reply that was already posted is never posted
 * twice. No secret configured = no button (never a guessable key). The same pattern as src/lib/autopilot/email-actions.ts.
 */
const TTL_MS = 72 * 3_600_000

const secret = () => process.env.AUTOPILOT_ACTION_SECRET || process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || null
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.gennoor.com').replace(/\/$/, '')

/** A short fingerprint of the words of a reply. */
export const replyHash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16)

const sign = (key: string, item: string, hash: string, exp: number) =>
  createHmac('sha256', key).update(`student-inbox|${item}|${hash}|${exp}`).digest('hex').slice(0, 40)

export interface ApprovalParams { k: string; h: string; e: string; t: string }

/** The link of the "Approve and post" button, or null when no secret is set. */
export function approveUrl(itemKey: string, reply: string, now = Date.now(), base = siteUrl()): string | null {
  const key = secret()
  if (!key) return null
  const exp = now + TTL_MS, h = replyHash(reply)
  return `${base}/api/inbox-approve?${new URLSearchParams({ k: itemKey, h, e: String(exp), t: sign(key, itemKey, h, exp) })}`
}

/** Checks the signature and the expiry. Whether the reply still has these words is checked against the store. */
export function verifyApproval(p: ApprovalParams, now = Date.now()): { ok: true } | { ok: false; why: string } {
  const key = secret()
  if (!key) return { ok: false, why: 'Approving from email is not set up.' }
  if (!/^[0-9a-f]{16}$/.test(p.h) || p.k.length > 140) return { ok: false, why: 'This link is not valid.' }
  const e = Number(p.e)
  if (!Number.isFinite(e) || e < now) return { ok: false, why: 'This link has expired. Open the Student inbox instead.' }
  const expected = sign(key, p.k, p.h, e), given = String(p.t || '')
  if (given.length !== expected.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(given))) return { ok: false, why: 'This link is not valid.' }
  return { ok: true }
}

export const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const para = (s: string) => esc(s).replace(/\n/g, '<br/>')

const WHERE: Record<InboxItem['source'], string> = {
  'udemy-question': 'A question on Udemy', 'udemy-review': 'A review on Udemy', 'studio-thread': 'A question in the Learning Studio', 'studio-review': 'A review in the Learning Studio',
}

/** The email about one item: what the student wrote, the drafted reply, and what to press. */
export function inboxEmail(it: InboxItem, now = Date.now(), base = siteUrl()): { subject: string; html: string } {
  const review = it.source.endsWith('review')
  const url = review || !it.draft ? null : approveUrl(it.key, it.draft, now, base)
  const edit = `${base}/admin/student-inbox?key=${encodeURIComponent(it.key)}`
  const btn = (href: string, text: string, bg: string) => `<a href="${esc(href)}" style="display:inline-block;margin:6px 8px 0 0;padding:10px 18px;border-radius:8px;background:${bg};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px">${esc(text)}</a>`
  const action = review
    ? `<p style="margin:16px 0 4px">${it.source === 'udemy-review'
      ? 'A review is not answered from here, so this one is yours to paste: copy the reply, then open your Udemy reviews (Instructor, Performance, Reviews) and paste it under this review.'
      : 'A review in the Learning Studio is answered by hand: copy the reply and add it on the course page.'}</p>${btn(edit, 'Open it in the Student inbox', '#2a78d6')}`
    : `${url ? btn(url, it.source === 'udemy-question' ? 'Approve and post on Udemy' : 'Approve and post in the Studio', '#0f7b3f') : ''}${btn(edit, 'Edit it first', '#2a78d6')}
<p style="margin:12px 0 0;font-size:13px;color:#555">The button opens a page that shows the reply once more; it is posted only when you press the button there. The link works for 72 hours and only for this reply as written here.</p>`
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d1d1f;max-width:640px">
<p style="margin:0 0 4px;color:#555;font-size:13px">${esc(WHERE[it.source])} · ${esc(it.course)} · ${esc(it.who)}</p>
${it.title && !review ? `<p style="margin:0 0 6px;font-weight:700">${esc(it.title)}</p>` : ''}${review && it.rating ? `<p style="margin:0 0 6px;font-weight:700">${Math.max(1, Math.min(5, Math.round(it.rating)))} of 5 stars</p>` : ''}
<div style="padding:12px 14px;background:#f5f5f7;border-radius:8px">${para(it.body)}</div>
<p style="margin:16px 0 4px;font-weight:700">The reply, drafted from the course</p>
<div style="padding:12px 14px;border:1px solid #d9dce3;border-radius:8px">${para(it.draft || '')}</div>
${action}
</div>`
  const subject = `${review ? 'Reply to paste' : 'Reply to approve'}: ${WHERE[it.source].toLowerCase()}, ${it.course}`.replace(/[\r\n]+/g, ' ').slice(0, 150)
  return { subject, html }
}
