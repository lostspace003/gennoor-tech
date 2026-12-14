import { createHash, createHmac, timingSafeEqual } from 'crypto'
import { escapeHtml } from '@/lib/escape-html'
import { SOURCE_LABEL, type Moment, type MomentBank } from './moments'

// Approve or turn down a real moment from email (owner, 14 December 2026: "send to me over an email. I can tap it over
// the email and it will be approved"). When the daily search finds new moments, one email lists them, each with
// Approve and Not useful buttons.
//
// Each link is signed for one moment, one action, the moment's exact words and an expiry (7 days), so it cannot be
// edited to act on another moment, and it stops working once the words change. Opening the link only shows a page
// with the moment and a button; the action runs when that button is pressed (a POST), so a mail scanner that opens
// every link never approves anything. A link acts once: it works only while the moment still waits for approval.
// No secret configured = no buttons (never a guessable key). The same pattern as ./email-actions.ts.

export const MOMENT_ACTIONS = ['approve', 'reject'] as const
export type MomentAction = typeof MOMENT_ACTIONS[number]
export const MOMENT_LINK_DAYS = 7
const TTL_MS = MOMENT_LINK_DAYS * 86_400_000

const secret = () => process.env.AUTOPILOT_ACTION_SECRET || process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || null
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.gennoor.com').replace(/\/$/, '')

/** A short fingerprint of the moment's words: a link is for these words only. */
export const momentHash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16)
const sign = (key: string, id: string, action: string, hash: string, exp: number) =>
  createHmac('sha256', key).update(`moment|${id}|${action}|${hash}|${exp}`).digest('hex').slice(0, 40)

export interface MomentLinkParams { m: string; a: string; h: string; e: string; t: string }

/** The link of a button, or null when no secret is set. */
export function momentActionUrl(m: Pick<Moment, 'id' | 'text'>, action: MomentAction, now = Date.now(), base = siteUrl(), key = secret()): string | null {
  if (!key) return null
  const exp = now + TTL_MS, h = momentHash(m.text)
  return `${base}/api/moment-action?${new URLSearchParams({ m: m.id, a: action, h, e: String(exp), t: sign(key, m.id, action, h, exp) })}`
}

/** Checks the shape, the signature and the expiry. Whether the moment still waits, with these words, is checked against the bank. */
export function verifyMomentLink(p: MomentLinkParams, now = Date.now(), key = secret()): { ok: true; action: MomentAction } | { ok: false; why: string } {
  if (!key) return { ok: false, why: 'Approving from email is not set up.' }
  if (!/^[a-z0-9]{4,16}$/.test(p.m) || !/^[0-9a-f]{16}$/.test(p.h) || !(MOMENT_ACTIONS as readonly string[]).includes(p.a)) return { ok: false, why: 'This link is not valid.' }
  const e = Number(p.e)
  if (!/^\d{10,16}$/.test(p.e) || !Number.isFinite(e) || e < now) return { ok: false, why: 'This link has expired. Open the Autopilot page instead.' }
  const expected = sign(key, p.m, p.a, p.h, e), given = String(p.t || '')
  if (given.length !== expected.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(given))) return { ok: false, why: 'This link is not valid.' }
  return { ok: true, action: p.a as MomentAction }
}

/**
 * What a pressed button does to the bank. Only a moment that still waits for approval, with the same words the email
 * showed, is changed; anything else is left alone and said so. Approve: it may be used in posts from now on. Not
 * useful: it is removed and never suggested again.
 */
export function applyMomentAction(b: MomentBank, id: string, action: MomentAction, hash: string): { bank: MomentBank; changed: boolean; message: string } {
  const m = b.moments.find(x => x.id === id)
  if (!m) return { bank: b, changed: false, message: 'This moment is no longer in the list. It may have been removed on the Autopilot page.' }
  if (m.status !== 'suggested') return { bank: b, changed: false, message: m.status === 'approved' ? 'This moment is already approved and in use.' : 'This moment was already dealt with on the Autopilot page.' }
  if (momentHash(m.text) !== hash) return { bank: b, changed: false, message: 'This moment was edited after the email was sent. Open the Autopilot page to approve it as it is now.' }
  if (action === 'approve') return { bank: { ...b, moments: b.moments.map(x => (x.id === id ? { ...x, status: 'approved' } : x)) }, changed: true, message: 'Approved. Posts may use it from now on.' }
  return { bank: { ...b, moments: b.moments.filter(x => x.id !== id), dismissed: m.key ? [...b.dismissed, m.key] : b.dismissed }, changed: true, message: 'Turned down. It will not be suggested again.' }
}

const day = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '')

/** The email that lists new suggestions, each with its buttons. Every word of a moment is escaped: a learner wrote it. */
export function momentsEmail(found: Moment[], now = Date.now(), base = siteUrl(), key = secret()): { subject: string; html: string } {
  const list = found.filter(m => m.status === 'suggested').slice(0, 20)
  const page = `${base}/admin/autopilot`
  const btn = (href: string, text: string, bg: string) => `<a href="${escapeHtml(href)}" style="display:inline-block;margin:6px 8px 0 0;padding:8px 16px;border-radius:6px;background:${bg};color:#ffffff;text-decoration:none;font-weight:600;font-size:13px">${escapeHtml(text)}</a>`
  const rows = list.map(m => {
    const yes = momentActionUrl(m, 'approve', now, base, key), no = momentActionUrl(m, 'reject', now, base, key)
    return `<div style="margin:0 0 14px;padding:12px;border:1px solid #e5e5e5;border-radius:8px">
<p style="margin:0 0 6px">${escapeHtml(m.text)}</p>
<p style="margin:0;color:#555555;font-size:12px">${escapeHtml([SOURCE_LABEL[m.source], day(m.date), m.course].filter(Boolean).join(' · '))}</p>
${yes && no ? `<div>${btn(yes, 'Approve', '#0f7b3f')}${btn(no, 'Not useful', '#8a1c1c')}</div>` : ''}</div>`
  }).join('')
  const n = list.length
  return {
    subject: `${n} new real moment${n === 1 ? '' : 's'} found for your posts`,
    html: [
      `<p style="margin:0 0 10px">The autopilot found ${n === 1 ? 'a real moment' : `${n} real moments`} in your own sources. None is used in a post until you approve it.</p>`,
      rows,
      `<p style="margin:0 0 10px;font-size:13px;color:#555555">Each button opens a page that shows the moment once more; it is approved or turned down only when you press the button there. The links work for ${MOMENT_LINK_DAYS} days, once, and only for the words shown here.</p>`,
      `<p style="margin:0 0 10px">To edit one before approving it, open the Autopilot page, "Real moments": <a href="${escapeHtml(page)}">${escapeHtml(page)}</a></p>`,
    ].join(''),
  }
}
