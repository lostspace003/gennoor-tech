import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { getLinkedInState, updatePostText } from '@/lib/linkedin'
import { parseScheduleAt } from '@/lib/scheduled-publish'
import { getDraft, mutateDraft, textToPublish } from '@/lib/social/studio'
import { publishNew } from '@/lib/social/publisher'
import { commentHasLink } from '@/lib/social/first-comment'
import { HELD, ownerFacts, studioProblems, voiceOf } from '@/lib/social/rules-gate'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/** Pushes an approved draft (text + image) to LinkedIn as the member and/or the company page. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const { id } = await params
  const b = await req.json().catch(() => ({}))
  if (b.cancelSchedule === true) {
    const x = await mutateDraft(id, d => { d.scheduled = undefined })
    return x ? NextResponse.json({ cancelled: true }) : NextResponse.json({ error: 'Not found.' }, { status: 404 })
  }
  const targets: ('member' | 'organization')[] = (Array.isArray(b.as) ? b.as : []).filter((x: string) => x === 'member' || x === 'organization')
  if (!targets.length) return NextResponse.json({ error: 'Choose where to post.' }, { status: 400 })

  const d = await getDraft(id)
  if (!d) return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  if (d.status === 'draft') return NextResponse.json({ error: 'Approve the draft before publishing.' }, { status: 409 })
  if (d.kind === 'poll' && (!d.poll?.question.trim() || (d.poll?.options.length ?? 0) < 2)) {
    return NextResponse.json({ error: 'A poll needs a question and at least 2 options.' }, { status: 400 })
  }
  if (!d.text.trim()) return NextResponse.json({ error: 'The post is empty.' }, { status: 400 })

  if (b.scheduleAt) {
    let at: Date
    try { at = parseScheduleAt(b.scheduleAt) } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 400 }) }
    if (b.mode === 'update') return NextResponse.json({ error: 'Updating a live post cannot be scheduled.' }, { status: 400 })
    const media: 'gif' | 'still' = b.media === 'still' ? 'still' : d.motion ? 'gif' : 'still'
    // Not restyled any more: the words are checked against the writing rules when it goes out (lib/social/rules-gate.ts).
    await mutateDraft(id, x => { x.scheduled = { at: at.toISOString(), as: targets, media, state: 'pending', tries: 0 } })
    return NextResponse.json({ scheduled: { at: at.toISOString(), as: targets } })
  }
  const mode: 'new' | 'update' = b.mode === 'update' ? 'update' : 'new'
  const republish = b.republish === true
  const updated: ('member' | 'organization')[] = []
  const done: ('member' | 'organization')[] = []
  const errors: string[] = []

  if (mode === 'new') {
    // Every post follows the writing rules (owner, 13 December 2026): publishNew checks it in the voice of where it
    // goes, rewrites it if it breaks a rule, and refuses it if it still does. The profile goes first; the company page
    // then reposts it with one line. A page-only post is the page's own, in "we".
    const order = targets.includes('member') ? ['member' as const, ...targets.filter(x => x !== 'member')] : targets
    const media: 'gif' | 'still' = b.media === 'still' ? 'still' : d.motion ? 'gif' : 'still'
    for (const t of order) {
      const fresh = await getDraft(id)
      if (fresh?.published.some(p => p.as === t) && !republish) { errors.push(`${t}: already posted`); continue }
      const mine = done.includes('member') ? [...(fresh?.published || [])].reverse().find(p => p.as === 'member' && !p.reshare) : undefined
      try { await publishNew(id, t, { media, ...(t === 'organization' && mine ? { reshareOf: mine.urn } : {}) }); done.push(t) } catch (e: any) {
        const msg = String(e?.message || 'failed')
        if (msg.startsWith(HELD)) return NextResponse.json({ done, errors: [msg], held: true }, { status: done.length ? 200 : 422 })
        errors.push(`${t}: ${msg}`)
      }
    }
    return NextResponse.json({ done, updated, errors }, { status: done.length ? 200 : 502 })
  }

  const s = await getLinkedInState()
  if (!s.accessToken || !s.expiresAt || new Date(s.expiresAt) < new Date()) {
    return NextResponse.json({ error: 'LinkedIn is not connected or the token expired. Reconnect on the LinkedIn page.' }, { status: 409 })
  }
  // Changing the words of a live post: they must pass the rules for where it is, as they are (no rewrite of a live post).
  const text = await textToPublish({ plain: true }, d.text, id)
  const facts = [...(await ownerFacts()), d.topic, d.publishedText || '', d.text]
  for (const t of targets) {
    const problems = studioProblems(text, voiceOf(t), facts, commentHasLink(d))
    if (problems.length) return NextResponse.json({ error: `${HELD}: ${problems.join(' ')}`, held: true }, { status: 422 })
  }
  if (text !== d.text) await mutateDraft(id, x => { x.text = text })
  for (const t of targets) {
    const author = t === 'member' ? s.memberUrn : s.orgUrn
    const token = t === 'member' ? s.accessToken : (s.orgAccessToken && s.orgExpiresAt && new Date(s.orgExpiresAt) > new Date() ? s.orgAccessToken : '')
    if (!author || !token) { errors.push(`${t}: not available with this connection`); continue }
    const live = [...d.published].reverse().find(p => p.as === t)
    if (!live) { errors.push(`${t}: nothing to update yet, post it first`); continue }
    try {
      await updatePostText(token, live.urn, text)
      updated.push(t)
    } catch (e: any) {
      errors.push(`${t}: ${e?.message || 'failed'}`)
    }
  }
  if (updated.length) await mutateDraft(id, x => { x.publishedText = x.text })
  return NextResponse.json({ done, updated, errors }, { status: updated.length ? 200 : 502 })
}
