import { listDrafts, mutateDraft } from '@/lib/social/studio'
import { commentAgain, publishNew } from '@/lib/social/publisher'
import { HELD } from '@/lib/social/rules-gate'
import { listBlogDrafts, mutateBlogDraft } from '@/lib/blog-studio'
import { sendAdminAlert, submitBlogPost } from '@/lib/blog-publish'
import { isSignInError } from '@/lib/linkedin-signin-watch'

const reconnectUrl = () => `${(process.env.NEXT_PUBLIC_SITE_URL || 'https://www.gennoor.com').replace(/\/$/, '')}/admin/linkedin`

// Posts and blogs the editor scheduled by hand. The heartbeat calls these every few minutes.
const BUSY_MS = 10 * 60_000
const SOCIAL_GRACE_MS = 30 * 60_000 // a LinkedIn post this much past its time is not sent late
const MAX_TRIES = 3

const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** Checks a time chosen in the studio: a real date, at least a minute ahead, at most 90 days out. */
export function parseScheduleAt(v: unknown, now = new Date()): Date {
  const t = typeof v === 'string' ? Date.parse(v) : NaN
  if (!Number.isFinite(t)) throw new Error('That date and time is not valid.')
  if (t < now.getTime() + 60_000) throw new Error('Pick a time at least a minute from now.')
  if (t > now.getTime() + 90 * 86_400_000) throw new Error('Pick a time within the next 90 days.')
  return new Date(t)
}

/** A first comment the owner typed is tried this many times in all (the first as the post goes out), over a day. */
const COMMENT_TRIES = 4
const COMMENT_WINDOW_MS = 24 * 3600_000

/**
 * A post from the Social studio that went out without the first comment the owner typed (LinkedIn often refuses a
 * comment on a post made a moment ago): the same words are tried again at the next heartbeats, and after four refusals
 * the owner is emailed the words to add by hand. The autopilot does the same for its own posts.
 */
export async function studioCommentCatchUp(now = new Date(), again: typeof commentAgain = commentAgain, alert: typeof sendAdminAlert = sendAdminAlert): Promise<string[]> {
  const out: string[] = []
  for (const d of await listDrafts()) {
    if (!d.firstComment) continue
    for (const p of d.published) {
      if (p.reshare || !p.commentError || (p.commentTries || 1) >= COMMENT_TRIES || now.getTime() - Date.parse(p.at) > COMMENT_WINDOW_MS) continue
      const r = await again(d.id, p.as, p.urn).catch((e: any) => ({ text: p.comment, error: String(e?.message || e).slice(0, 200) }))
      const tries = (p.commentTries || 1) + 1
      await mutateDraft(d.id, x => { const q = x.published.find(y => y.urn === p.urn && y.as === p.as); if (q) { q.commentTries = tries; q.commentError = r.error } })
      if (!r.error) { out.push(`${d.id}: first comment added on try ${tries}`); continue }
      out.push(`${d.id}: first comment refused again (${tries}/${COMMENT_TRIES})`)
      if (tries >= COMMENT_TRIES) await alert('A LinkedIn post went out without its first comment', `<p>"${esc(d.topic.slice(0, 80))}" is on the ${p.as === 'organization' ? 'company page' : 'profile'}, but LinkedIn refused its first comment ${COMMENT_TRIES} times (${esc(r.error)}). Please add it by hand:</p><pre style="white-space:pre-wrap;font-family:inherit;background:#f6f6f6;padding:12px;border-radius:8px">${esc(r.text || p.comment || '')}</pre>`, `studio-comment-${d.id}-${p.as}`).catch(() => {})
    }
  }
  return out
}

export async function socialScheduleTick(now = new Date()): Promise<string[]> {
  const out: string[] = []
  try { out.push(...await studioCommentCatchUp(now)) } catch (e: any) { out.push(`comment catch-up failed: ${String(e?.message || e).slice(0, 120)}`) }
  for (const d of await listDrafts()) {
    const s = d.scheduled
    if (!s || s.state === 'failed' || Date.parse(s.at) > now.getTime()) continue
    const name = d.topic.slice(0, 80)

    if (s.state === 'publishing') {
      // A run died mid-post. LinkedIn may or may not have it, so never post again without a human check.
      if (now.getTime() - Date.parse(s.busyAt || s.at) > BUSY_MS) {
        await mutateDraft(d.id, x => { if (x.scheduled) { x.scheduled.state = 'failed'; x.scheduled.error = 'The scheduled post was interrupted. Check LinkedIn before posting again.' } })
        await sendAdminAlert('Check LinkedIn for a scheduled post', `<p>Your scheduled post "${esc(name)}" was interrupted and may or may not have gone out. Check LinkedIn, then open the Social studio.</p>`, `sched-busy-${d.id}`)
        out.push(`${d.id}: interrupted, needs a look`)
      }
      continue
    }
    if (now.getTime() - Date.parse(s.at) > SOCIAL_GRACE_MS) {
      await mutateDraft(d.id, x => { if (x.scheduled) { x.scheduled.state = 'failed'; x.scheduled.error = 'The scheduled time passed before it could be posted, so it was not sent late. Pick a new time or post it now.' } })
      await sendAdminAlert('A scheduled LinkedIn post was missed', `<p>"${esc(name)}" was scheduled for ${new Date(s.at).toUTCString()} but could not go out in time. Open the Social studio to reschedule it or post it now.</p>`, `sched-missed-${d.id}`)
      out.push(`${d.id}: missed its window`)
      continue
    }

    await mutateDraft(d.id, x => { if (x.scheduled) { x.scheduled.state = 'publishing'; x.scheduled.busyAt = now.toISOString() } })
    const errors: string[] = []
    let held = ''
    // The profile first; the company page then reposts it with one line (owner, 13 December 2026: the page posts a
    // repost of the profile, nothing of its own). A page-only post goes out as the page's own, in "we".
    const order = s.as.includes('member') ? ['member' as const, ...s.as.filter(x => x !== 'member')] : s.as
    for (const t of order) {
      const fresh = (await listDrafts()).find(x => x.id === d.id)
      if (!fresh || fresh.published.some(p => p.as === t)) continue
      const mine = fresh.published.find(p => p.as === 'member' && !p.reshare)
      try { await publishNew(d.id, t, { media: s.media, ...(t === 'organization' && mine ? { reshareOf: mine.urn } : {}) }); out.push(`${d.id}: posted to ${t}`) } catch (e: any) {
        const msg = String(e?.message || e)
        if (msg.startsWith(HELD)) { held = msg.slice(0, 600); break }
        errors.push(`${t}: ${msg.slice(0, 160)}`)
      }
    }
    if (held) {
      // Held: not tried again. The editor fixes the words and schedules it again.
      await mutateDraft(d.id, x => { if (x.scheduled) { x.scheduled.state = 'failed'; x.scheduled.error = held; x.scheduled.busyAt = undefined } })
      await sendAdminAlert('A scheduled LinkedIn post was held', `<p>"${esc(name)}" was not posted: it breaks the writing rules even after a rewrite.</p><p>${esc(held)}</p><p>Open the Social studio to change it, then schedule it again.</p>`, `sched-held-${d.id}`)
      out.push(`${d.id}: held, breaks the rules`)
      continue
    }
    const tries = s.tries + 1
    await mutateDraft(d.id, x => {
      if (!errors.length) { x.scheduled = undefined; return }
      // Only the targets that did not go out are retried.
      x.scheduled = { ...s, as: s.as.filter(t => !x.published.some(p => p.as === t)), tries, state: tries >= MAX_TRIES ? 'failed' : 'pending', error: errors.join(' | '), busyAt: undefined }
    })
    if (errors.length) {
      out.push(`${d.id}: failed (${tries}/${MAX_TRIES}) ${errors.join(' | ')}`)
      // A refused sign-in does not mend itself between tries, so it is reported at the first one, with where to reconnect.
      if (tries < MAX_TRIES && errors.some(isSignInError)) await sendAdminAlert('LinkedIn refused the sign-in for a scheduled post', `<p>"${esc(name)}" could not go out: ${esc(errors.join(' | '))}.</p><p>Open <a href="${esc(reconnectUrl())}">LinkedIn publishing</a> in the admin centre and press <b>Reconnect</b>. It is tried again at the next runs, until ${new Date(Date.parse(s.at) + SOCIAL_GRACE_MS).toUTCString()}.</p>`, `sched-signin-${d.id}`)
      if (tries >= MAX_TRIES) await sendAdminAlert('A scheduled LinkedIn post failed', `<p>"${esc(name)}" failed ${tries} times: ${esc(errors.join(' | '))}.</p><p>${errors.some(isSignInError) ? `LinkedIn refused the sign-in: open <a href="${esc(reconnectUrl())}">LinkedIn publishing</a>, press <b>Reconnect</b>, then post it from the Social studio.` : 'Open the Social studio to fix it or post it now.'}</p>`, `sched-fail-${d.id}`)
    }
  }
  return out.length ? out : ['nothing to do']
}

export async function blogScheduleTick(now = new Date()): Promise<string[]> {
  const out: string[] = []
  for (const d of await listBlogDrafts()) {
    const s = d.scheduled
    if (!s || s.failed || d.status !== 'approved' || Date.parse(s.at) > now.getTime()) continue
    try {
      await submitBlogPost(d.id, { autoMerge: s.autoMerge, shareToLinkedIn: s.shareToLinkedIn })
      await mutateBlogDraft(d.id, x => { x.scheduled = undefined })
      out.push(`${d.meta.slug}: published as scheduled`)
    } catch (e: any) {
      const tries = s.tries + 1, msg = String(e?.message || e).slice(0, 200)
      await mutateBlogDraft(d.id, x => { if (x.scheduled) { x.scheduled.tries = tries; x.scheduled.error = msg; x.scheduled.failed = tries >= MAX_TRIES } })
      out.push(`${d.meta.slug}: scheduled publish failed (${tries}/${MAX_TRIES}): ${msg}`)
      if (tries >= MAX_TRIES) await sendAdminAlert('A scheduled blog post could not be published', `<p>"${esc(d.meta.title)}" failed ${tries} times: ${esc(msg)}.</p><p>Open the Blog studio to fix it or publish now.</p>`, `blog-sched-${d.id}`)
    }
  }
  return out.length ? out : ['nothing to do']
}
