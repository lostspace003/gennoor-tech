import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { loadRecord, saveRecord } from '@/lib/autopilot/catalogue'
import { cleanRecord, entryKey, recordProblems } from '@/lib/autopilot/record'
import { loadState } from '@/lib/autopilot/live'

/**
 * My record (admin centre, Autopilot): trainings delivered, certifications, upcoming courses and milestones, for the
 * LinkedIn autopilot to write from. Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone else, CRM-only
 * staff included, gets 401. What arrives is cleaned (`cleanRecord`: known fields only, one line each, cut, the list
 * capped, ids of our own shape) and refused if it carries a link, the word "free" or restyled letters
 * (`recordProblems`).
 */
export const dynamic = 'force-dynamic'

/** A whole record is a few kilobytes; anything far bigger is not one. */
const MAX_BODY = 128 * 1024

/** For each entry: the posts planned from it, the last one posted, and the next one planned. */
async function usage(keys: Map<string, string>) {
  const s = await loadState().catch(() => null)
  const used: Record<string, { posts: number; lastPosted?: string; nextPlanned?: string }> = {}
  const today = new Date().toISOString().slice(0, 10)
  for (const day of Object.values(s?.days || {})) for (const slot of day.slots) {
    const key = slot.subject?.key?.replace(/^new-/, '')
    const id = key ? keys.get(key) : undefined
    if (!id) continue
    const u = (used[id] ||= { posts: 0 })
    if (slot.status === 'done') { u.posts++; if (!u.lastPosted || day.date > u.lastPosted) u.lastPosted = day.date }
    else if (slot.status !== 'skipped' && day.date >= today && (!u.nextPlanned || day.date < u.nextPlanned)) u.nextPlanned = day.date
  }
  return used
}

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const record = await loadRecord()
  return NextResponse.json({ record, used: await usage(new Map(record.entries.map(e => [entryKey(e), e.id]))) })
}

export async function PUT(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text().catch(() => '')
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'That is too long to be a record.' }, { status: 413 })
  let body: unknown
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Could not read what was sent.' }, { status: 400 }) }
  const record = cleanRecord(body)
  const problems = recordProblems(record)
  if (problems.length) return NextResponse.json({ error: 'Not saved. Please fix these first.', problems }, { status: 400 })
  const saved = { ...record, updatedAt: new Date().toISOString() }
  await saveRecord(saved)
  return NextResponse.json({ record: saved, used: await usage(new Map(saved.entries.map(e => [entryKey(e), e.id]))) })
}
