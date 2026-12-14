import { NextRequest, NextResponse } from 'next/server'
import { findLmsItem, getCodingProgress, getLmsCoding, saveLmsProgress } from '@/lib/lms'
import { noStore, requireEnrolled } from '@/lib/lms-guard'
import { cleanRunReport, cleanSubmittedFiles, readSavedFiles } from '@/lib/lms-coding'

/**
 * A coding exercise of a course.
 * Who may call it: a signed-in learner with full access to the course (requireEnrolled), for an item of that
 * course whose type is "coding". Everyone else gets 401/403/404.
 *
 *   GET  ?slug&item              instructions, starter files, tests, hints, the learner's saved code
 *   GET  ?slug&item&solution=1   the solution and its explanation, only after the tests were run once (or passed)
 *   POST { slug, item, files, result? }   keep the learner's code; with result { total, passed } it was a run
 *
 * The tests run in the learner's browser, so a reported pass is the browser's word: it marks the exercise done,
 * the way a quiz is, and nothing else depends on it. File names are only those of the exercise, and the code is
 * stored as text in the learner's own progress row (never shown to anyone else, never put into HTML).
 * The "Try it live" key never comes here: it stays in the browser.
 */

async function load(slug: string, id: string, course: Parameters<typeof findLmsItem>[0]) {
  const item = findLmsItem(course, id)
  if (!item || item.type !== 'coding') return null
  return (await getLmsCoding(slug))[id] ?? null
}

export async function GET(req: NextRequest) {
  const gate = await requireEnrolled(req.nextUrl.searchParams.get('slug'))
  if (gate instanceof NextResponse) return gate
  const id = req.nextUrl.searchParams.get('item') || ''
  const ex = await load(gate.course.slug, id, gate.course)
  if (!ex) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const row = await getCodingProgress(gate.learner.email, gate.course.slug, id)
  const unlocked = row.runs > 0 || row.passed

  if (req.nextUrl.searchParams.get('solution') === '1') {
    if (!unlocked) return NextResponse.json({ error: 'Run the tests once first' }, { status: 403, headers: noStore })
    return NextResponse.json({ solution: ex.solution, explanation: ex.explanation }, { headers: noStore })
  }

  return NextResponse.json(
    {
      title: ex.title,
      language: ex.language,
      instructions: ex.instructions,
      starter: ex.starter,
      tests: ex.tests,
      hints: ex.hints,
      live: ex.live ?? null,
      saved: readSavedFiles(row.code, ex.starter.map(f => f.name)),
      runs: row.runs,
      passed: row.passed,
      solutionUnlocked: unlocked,
    },
    { headers: noStore },
  )
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const gate = await requireEnrolled(typeof body.slug === 'string' ? body.slug : null)
  if (gate instanceof NextResponse) return gate
  const id = String(body.item || '')
  const ex = await load(gate.course.slug, id, gate.course)
  if (!ex) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const files = cleanSubmittedFiles(body.files, ex.starter.map(f => f.name))
  const report = body.result === undefined ? null : cleanRunReport(body.result)
  if (body.result !== undefined && !report) return NextResponse.json({ error: 'Bad result' }, { status: 400 })

  const row = await getCodingProgress(gate.learner.email, gate.course.slug, id)
  const patch: { code?: string; runs?: number; passed?: boolean; done?: boolean; score?: number } = {}
  // Too large to keep (one table value holds 32K characters): the run still counts, the code is not saved.
  if (files) patch.code = JSON.stringify(files)
  if (report) {
    const ok = report.total > 0 && report.passed === report.total
    const score = report.total ? Math.round((report.passed / report.total) * 100) : 0
    patch.runs = row.runs + 1
    // A pass stays a pass: trying the exercise again later never takes the tick away.
    patch.passed = row.passed || ok
    patch.done = row.passed || ok
    patch.score = Math.max(row.score ?? 0, score)
  }
  if (!Object.keys(patch).length) return NextResponse.json({ ok: true, saved: false }, { headers: noStore })
  await saveLmsProgress(gate.learner.email, gate.course.slug, id, patch)
  return NextResponse.json(
    { ok: true, saved: !!files, runs: patch.runs ?? row.runs, passed: patch.passed ?? row.passed, solutionUnlocked: (patch.runs ?? row.runs) > 0 || (patch.passed ?? row.passed) },
    { headers: noStore },
  )
}
