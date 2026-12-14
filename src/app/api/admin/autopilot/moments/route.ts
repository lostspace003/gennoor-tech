import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { findMoments, loadMoments, saveMoments } from '@/lib/autopilot/moments-live'
import { cleanBank, momentProblems, type MomentBank } from '@/lib/autopilot/moments'
import { loadState } from '@/lib/autopilot/live'

/**
 * Real moments (admin centre, Autopilot): the bank of true moments from the owner's teaching that the LinkedIn
 * autopilot may use (lib/autopilot/moments.ts). Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone
 * else, CRM-only staff included, gets 401. What arrives is cleaned (`cleanBank`: known fields only, one line each, cut,
 * the list capped, ids of our own shape) and refused if it carries a link, the word "free", restyled letters or emoji,
 * or names a person who has not agreed (`momentProblems`). POST with {"action":"find"} runs the search of the owner's
 * own sources now (at most once a minute).
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 120

/** A whole bank is some tens of kilobytes; anything far bigger is not one. */
const MAX_BODY = 256 * 1024
let lastFind = 0

/** For each moment: how many posts used it, and when last. */
async function usage() {
  const s = await loadState().catch(() => null)
  const used: Record<string, { posts: number; last?: string }> = {}
  for (const h of s?.history || []) {
    if (!h.momentId) continue
    const u = (used[h.momentId] ||= { posts: 0 })
    u.posts++
    if (!u.last || h.at > u.last) u.last = h.at
  }
  return used
}

const answer = async (bank: MomentBank) => NextResponse.json({ bank, used: await usage() })

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  return answer(await loadMoments())
}

export async function PUT(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text().catch(() => '')
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'That is too long to be the list of moments.' }, { status: 413 })
  let body: unknown
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Could not read what was sent.' }, { status: 400 }) }
  const incoming = cleanBank(body)
  const problems = momentProblems(incoming)
  if (problems.length) return NextResponse.json({ error: 'Not saved. Please fix these first.', problems }, { status: 400 })
  // The search may have added suggestions since the page loaded: they are kept, unless the page turned them down.
  const now = await loadMoments()
  const ids = new Set(incoming.moments.map(m => m.id)), keys = new Set([...incoming.moments.map(m => m.key), ...incoming.dismissed].filter(Boolean))
  const arrived = now.moments.filter(m => m.status === 'suggested' && !ids.has(m.id) && !(m.key && keys.has(m.key)))
  // A suggestion approved or turned down from the email meanwhile keeps that answer; the page still showed it waiting.
  const before = new Map(now.moments.map(m => [m.id, m]))
  const answered = new Set(now.dismissed)
  const fromPage = incoming.moments
    .filter(m => !(m.status === 'suggested' && m.key && answered.has(m.key) && !before.has(m.id)))
    .map(m => (m.status === 'suggested' && before.get(m.id)?.status === 'approved' && before.get(m.id)?.text === m.text ? { ...m, status: 'approved' as const } : m))
  const saved = cleanBank({ ...incoming, moments: [...arrived, ...fromPage], dismissed: [...new Set([...now.dismissed, ...incoming.dismissed])], foundAt: now.foundAt, findNotes: now.findNotes, updatedAt: new Date().toISOString() })
  await saveMoments(saved)
  return answer(saved)
}

export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const body = await req.json().catch(() => ({})) as { action?: unknown }
  if (body?.action !== 'find') return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
  if (Date.now() - lastFind < 60_000) return NextResponse.json({ error: 'A search ran less than a minute ago. Please wait a moment.' }, { status: 429 })
  lastFind = Date.now()
  const notes = await findMoments(new Date()).catch((e: unknown) => [`The search failed: ${String((e as Error)?.message || e).slice(0, 160)}`])
  return NextResponse.json({ ...(await (await answer(await loadMoments())).json()), notes })
}
