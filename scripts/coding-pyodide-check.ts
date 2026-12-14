/**
 * Coding exercises of a course package, run in the SAME Python the learner's browser uses (Pyodide, pinned in
 * src/lib/lms-coding.ts), with the same runner and the same reading of its answer:
 *   - every item passes the importer's checks (parseCodingItem)
 *   - every solution passes all its tests, every starter fails (so the exercise really asks for work)
 *   - every "Try it live" block runs against the learner's solution with a FAKE provider (no network, no key):
 *     the request goes to the provider's own address with "Bearer <key>", and a wrong key, a rate limit and a
 *     network error come back as plain messages
 *
 *   npm install --no-save pyodide@314.0.8          (or give --pyodide <folder that holds pyodide.mjs>)
 *   npx tsx scripts/coding-pyodide-check.ts "<CODE> Studio/studio.json" [--samples "<CODE> Studio/_src/coding_live_samples.json"]
 *
 * The file may be a studio.json or a coding_items.json (Course Factory). Ends with ALL OK or says what is wrong.
 */
import { readFileSync, existsSync } from 'fs'
import { createRequire } from 'module'
import { join, resolve } from 'path'
import { pathToFileURL } from 'url'
import {
  CODING_RUNNER_PY, PYODIDE_VERSION, parseCodingItem, parseLiveResult, parseRunResult, runPayload,
  type CodingExercise, type CodingFile,
} from '../src/lib/lms-coding'
import { mapStudioSections } from '../src/lib/lms-studio-package'

const req = createRequire(resolve('package.json'))
const GennoorLive = req(resolve('public/lms/coding-live.js'))

const args = process.argv.slice(2)
const file = args.find(a => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'))
const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
if (!file) { console.error('usage: npx tsx scripts/coding-pyodide-check.ts <studio.json|coding_items.json> [--samples file] [--pyodide dir]'); process.exit(2) }

let bad = 0
const is = (what: string, ok: boolean, why = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${what}${ok ? '' : `: ${why}`}`) }

function itemsOf(raw: any): any[] {
  if (Array.isArray(raw?.sections)) return raw.sections.flatMap((s: any) => s.items).filter((i: any) => i.type === 'coding')
  if (Array.isArray(raw?.items)) return raw.items.map((p: any) => p.item ?? p)
  throw new Error('neither a studio.json nor a coding_items.json')
}

function withSolution(ex: CodingExercise): CodingFile[] {
  return ex.starter.map(f => ex.solution.find(s => s.name === f.name) ?? f)
}

/** a stand-in for XMLHttpRequest: answers with the next canned reply, records what was sent */
function fakeXhr(replies: string[], seen: { url: string; auth: string; body: string }[], status = 200, statusBody = '') {
  let n = 0
  return class {
    status = 0
    responseText = ''
    timeout = 0
    private url = ''
    private headers: Record<string, string> = {}
    open(_m: string, url: string) { this.url = url }
    setRequestHeader(k: string, v: string) { this.headers[k] = v }
    send(body: string) {
      seen.push({ url: this.url, auth: this.headers.Authorization || '', body })
      if (status === 0) throw Object.assign(new Error('NetworkError'), { name: 'NetworkError' })
      this.status = status
      if (status !== 200) { this.responseText = statusBody; return }
      const text = replies.length ? replies[Math.min(n, replies.length - 1)] : 'OK'
      n += 1
      this.responseText = JSON.stringify({ choices: [{ message: { content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } })
    }
  }
}

async function main() {
  const raw = JSON.parse(readFileSync(file!, 'utf8').replace(/^﻿/, ''))
  const samples: Record<string, string[]> = opt('--samples') && existsSync(opt('--samples')!) ? JSON.parse(readFileSync(opt('--samples')!, 'utf8')) : {}
  const items = itemsOf(raw)
  console.log(`${items.length} coding items in ${file}`)

  console.log('\nImporter checks (parseCodingItem)')
  const parsed: { id: string; ex: CodingExercise }[] = []
  for (const it of items) {
    try { const p = parseCodingItem(it); parsed.push({ id: p.item.id, ex: p.exercise }); is(`${p.item.id} valid (${p.item.testCount} tests${p.item.live ? ', live' : ''})`, true) }
    catch (e) { is(String(it?.id), false, (e as Error).message) }
  }
  const ids = parsed.map(p => p.id)
  is('item ids are unique', new Set(ids).size === ids.length, 'an id is used twice')
  if (Array.isArray(raw.sections)) {
    // the whole studio.json through the importer's own mapping (what /admin/lms stores)
    try {
      const m = mapStudioSections(raw)
      is(`studio.json maps like the importer: ${m.sections.length} sections, ${m.lectures} lessons, ${m.quizCount} quizzes, ${m.codingCount} coding exercises`, m.codingCount === items.length && Object.keys(m.coding).length === items.length, 'coding count differs')
      const leaked = JSON.stringify(m.sections).match(/"(starter|tests|solution|instructions)":/)
      is('the course JSON carries no files, tests or solutions (they go to the coding bank)', !leaked, leaked?.[0] ?? '')
    } catch (e) { is('studio.json maps like the importer', false, (e as Error).message) }
  }

  const dir = opt('--pyodide') ?? join('node_modules', 'pyodide')
  const mjs = resolve(dir, existsSync(join(dir, 'pyodide.mjs')) ? 'pyodide.mjs' : 'node_modules/pyodide/pyodide.mjs')
  const pkg = JSON.parse(readFileSync(join(mjs, '..', 'package.json'), 'utf8'))
  is(`Pyodide in the check is the pinned version ${PYODIDE_VERSION}`, pkg.version === PYODIDE_VERSION, `found ${pkg.version}`)
  const { loadPyodide } = await import(pathToFileURL(mjs).href)
  const quiet = () => {}
  const py = await loadPyodide({ indexURL: join(mjs, '..') + '/', stdout: quiet, stderr: quiet })
  py.setStdin({ error: true })
  py.runPython(CODING_RUNNER_PY)
  const call = (fn: string, payload: unknown) => { const f = py.globals.get(fn); try { return f(JSON.stringify(payload)) as string } finally { f.destroy() } }

  console.log(`\nIn Pyodide ${pkg.version} (Python ${py.runPython('import sys; sys.version.split()[0]')}): solution passes, starter fails`)
  let n = 0
  for (const { id, ex } of parsed) {
    const t0 = Date.now()
    const sol = parseRunResult(call('_gennoor_run', runPayload(withSolution(ex), ex.tests, ++n)))
    const st = parseRunResult(call('_gennoor_run', runPayload(ex.starter, ex.tests, ++n)))
    const failing = sol.tests.filter(t => t.status !== 'pass').map(t => `${t.name}: ${t.message}`).join(' | ')
    is(`${id} solution PASS ${sol.passed}/${sol.total}`, sol.ok, sol.error || failing)
    is(`${id} starter FAILS ${st.passed}/${st.total} (${Date.now() - t0} ms)`, !st.ok && st.total === sol.total && !st.error, st.error || `starter result ok=${st.ok}, ${st.total} vs ${sol.total} tests`)
  }

  console.log('\nTry it live, with a fake provider (no network, no real key)')
  const KEY = 'test-key-not-a-real-key'
  for (const { id, ex } of parsed.filter(p => p.ex.live)) {
    const seen: { url: string; auth: string; body: string }[] = []
    const X = fakeXhr(samples[id] ?? [], seen)
    ;(globalThis as any).gennoorLiveCall = (body: string) => JSON.stringify(GennoorLive.call({ provider: ex.live!.provider, key: KEY, body, XHR: X }))
    const r = parseLiveResult(call('_gennoor_live', { ...runPayload(withSolution(ex), [], ++n), model: ex.live!.model, code: ex.live!.code }))
    const sent = seen.every(s => s.url === GennoorLive.PROVIDERS[ex.live!.provider].endpoint && s.auth === `Bearer ${KEY}` && JSON.parse(s.body).model === ex.live!.model)
    is(`${id} live runs (${seen.length} call${seen.length === 1 ? '' : 's'}, ${r.stdout.split('\n').length} lines printed)`, !r.error && !r.liveError && seen.length > 0 && !!r.stdout.trim() && sent,
      r.error || r.liveError?.message || (sent ? 'nothing printed or no call made' : 'request went to the wrong place or without the key'))
    is(`${id} the key is not in what the learner sees`, !r.stdout.includes(KEY) && !(r.error ?? '').includes(KEY), 'key printed')
  }

  const first = parsed.find(p => p.ex.live)
  if (first) {
    const { ex } = first
    const cases: [string, number, string, string][] = [
      ['a wrong key (401)', 401, JSON.stringify({ error: { message: 'Incorrect API key provided: sk-abcd************wxyz' } }), 'key'],
      ['a rate limit (429)', 429, JSON.stringify({ error: { message: 'Rate limit reached' } }), 'rate'],
      ['a network or CORS error', 0, '', 'network'],
      ['an unknown model (404)', 404, '{}', 'model'],
    ]
    for (const [what, status, body, kind] of cases) {
      const seen: { url: string; auth: string; body: string }[] = []
      const X = fakeXhr([], seen, status, body)
      ;(globalThis as any).gennoorLiveCall = (b: string) => JSON.stringify(GennoorLive.call({ provider: ex.live!.provider, key: KEY, body: b, XHR: X }))
      const r = parseLiveResult(call('_gennoor_live', { ...runPayload(withSolution(ex), [], ++n), model: ex.live!.model, code: ex.live!.code }))
      is(`${what} comes back as a plain message (${kind})`, r.liveError?.kind === kind && !r.error && !/sk-abcd/.test(r.liveError?.message ?? ''), JSON.stringify(r))
    }
  }

  console.log(bad ? `\n${bad} problem(s)` : '\nALL OK')
  process.exit(bad ? 1 : 0)
}

main().catch(e => { console.error(e); process.exit(1) })
