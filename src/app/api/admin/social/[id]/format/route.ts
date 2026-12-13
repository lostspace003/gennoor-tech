import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { getDraft, mutateDraft } from '@/lib/social/studio'
import { ownerFacts, rewriteToRules } from '@/lib/social/rules-gate'

export const dynamic = 'force-dynamic'
export const maxDuration = 90

/**
 * "Format for LinkedIn": puts the post under the writing rules, in the owner's voice (owner, 13 December 2026: no bold
 * letters, no symbols, under 180 words, 2 or 3 hashtags). Says what still breaks a rule, if anything.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const { id } = await params
  const d = await getDraft(id)
  if (!d) return NextResponse.json({ error: 'Not found.' }, { status: 404 })
  if (!d.text.trim()) return NextResponse.json({ error: 'Write the post first.' }, { status: 400 })
  const r = await rewriteToRules(d.text, 'I', [...(await ownerFacts()), d.topic, d.text], !!(d.firstLink?.url || d.sourceUrls?.length), id)
  const draft = await mutateDraft(id, x => { x.text = r.text.slice(0, 3000); if (!r.problems.length) x.plain = true })
  return NextResponse.json({ draft, ...(r.problems.length ? { errors: [`Still breaks the writing rules: ${r.problems.join(' ')}`] } : {}) })
}
