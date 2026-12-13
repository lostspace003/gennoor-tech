import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { loadRecord, saveRecord } from '@/lib/autopilot/catalogue'
import { cleanRecord, recordProblems } from '@/lib/autopilot/record'

/**
 * My record (admin centre, Autopilot): trainings delivered, new certifications, upcoming courses, for the LinkedIn
 * autopilot to write from. Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone else, CRM-only staff
 * included, gets 401. What arrives is cleaned (`cleanRecord`: known fields only, one line each, cut, lists capped)
 * and refused if it carries a link, the word "free" or restyled letters (`recordProblems`).
 */
export const dynamic = 'force-dynamic'

/** A whole record is a few kilobytes; anything far bigger is not one. */
const MAX_BODY = 64 * 1024

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  return NextResponse.json({ record: await loadRecord() })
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
  return NextResponse.json({ record: saved })
}
