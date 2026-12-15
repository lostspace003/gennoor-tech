import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { aiModels, loadModels, testModels, updateModels, viewOf } from '@/lib/ai-models'
import { rateLimit } from '@/lib/rate-limit'

/**
 * Models (admin centre, Autopilot): the Azure address, key and deployment names the autopilot uses
 * (src/lib/ai-models.ts). Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone else, CRM-only staff
 * included, gets 401. The key is written only, kept encrypted and never sent back: GET shows its last four characters.
 * What arrives is checked there (`cleanEndpoint`: https on an Azure AI host only; `cleanDeployment`; `cleanKey`).
 * POST runs one tiny call to each model; at most 6 tests in 10 minutes, as each one draws a small picture.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 300

const MAX_BODY = 8 * 1024

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  return NextResponse.json({ models: viewOf(await loadModels()) })
}

export async function PUT(req: NextRequest) {
  const { authorized, email } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text()
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'Too large.' }, { status: 413 })
  let body: Record<string, unknown>
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Not JSON.' }, { status: 400 }) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Not settings.' }, { status: 400 })
  const pick: Record<string, unknown> = {}
  for (const k of ['endpoint', 'text', 'review', 'image', 'key', 'clearKey']) if (k in body) pick[k] = body[k]
  const r = await updateModels(pick, email || 'admin')
  if (r.problems.length) return NextResponse.json({ error: r.problems.join(' '), problems: r.problems }, { status: 400 })
  return NextResponse.json({ models: r.view })
}

export async function POST(req: NextRequest) {
  const { authorized, email } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  if (!rateLimit(`models-test:${email}`, 6, 10 * 60_000)) return NextResponse.json({ error: 'Tested enough for now: try again in a few minutes.' }, { status: 429 })
  const m = await aiModels()
  return NextResponse.json({ source: m.source, base: m.base, results: await testModels(m) })
}
