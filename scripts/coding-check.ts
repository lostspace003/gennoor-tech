/**
 * Coding exercises (the "coding" lesson type), checked without a browser, a network or storage:
 *   1. the importer's checks of an item (parseCodingItem)
 *   2. what the browser may send back (saved code, run report)
 *   3. reading the test runner's answer and the live run's answer
 *   4. "Try it live": the providers agree in both files, every provider answer becomes a plain message, no key leaks
 *   5. the page's side of the worker: Python loads once, a stuck run is killed after the time limit, the key is not kept
 *   6. the screens, drawn in every state (server render of CodingLayout, RunResults, LivePanel)
 *   npx tsx scripts/coding-check.ts            ends with ALL OK or says what is wrong
 * The real Python run of a course's exercises is scripts/coding-pyodide-check.ts.
 */
import { readFileSync } from 'fs'
import { createRequire } from 'module'
import { resolve } from 'path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  CODING_LIMITS, LIVE_PROVIDERS, PYODIDE_INDEX_URL, cleanRunReport, cleanSubmittedFiles, parseCodingItem, parseLiveResult,
  parseRunResult, readSavedFiles, summaryLine, type CodingRunResult,
} from '../src/lib/lms-coding'
import { CodingRuntime, type WorkerLike } from '../src/lib/lms-coding-runtime'
import { CodingLayout, LivePanel, RunResults, type RunState } from '../src/components/academy/CodingPane'

const GennoorLive = createRequire(resolve('package.json'))(resolve('public/lms/coding-live.js'))

let bad = 0
const is = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'BAD '} ${what}${ok ? '' : `: got ${JSON.stringify(got)?.slice(0, 400)}, wanted ${JSON.stringify(want)?.slice(0, 400)}`}`)
}
const part = (t: string) => console.log(`\n${t}`)
const refused = (raw: unknown): string => { try { parseCodingItem(raw); return 'accepted' } catch (e) { return (e as Error).message } }

const GOOD = {
  id: 'code-m01-1', type: 'coding', title: 'Coding exercise 1.1: Trim', description: 'Trim a chat.', language: 'python',
  instructions: 'Write `trim(x)`.',
  starter: [{ name: 'exercise.py', content: 'def trim(x):\n    pass\n' }],
  tests: [{ name: 'test_exercise.py', content: 'import unittest\nfrom exercise import trim\nclass T(unittest.TestCase):\n    def test_a(self):\n        self.assertEqual(trim(1), 1)\n    def test_b(self):\n        pass\n' }],
  solution: [{ name: 'exercise.py', content: 'def trim(x):\n    return x\n' }],
  hints: ['Return the input.'],
  explanation: 'It returns `x`.',
  live: { note: 'One real call.', provider: 'openai', model: 'gpt-4o-mini', code: 'import gennoor_live\nprint(gennoor_live.chat("hi"))\n' },
}

async function main() {
  part('1. The importer checks an item')
  const p = parseCodingItem(GOOD)
  is('a good item: the course JSON gets no files, only the counts', p.item, { id: 'code-m01-1', type: 'coding', title: 'Coding exercise 1.1: Trim', description: 'Trim a chat.', language: 'python', testCount: 2, live: 'openai' })
  is('a good item: the bank keeps files, hints, explanation, live block', [p.exercise.starter.length, p.exercise.tests.length, p.exercise.solution.length, p.exercise.hints, !!p.exercise.live], [1, 1, 1, ['Return the input.'], true])
  is('no live block is fine', parseCodingItem({ ...GOOD, live: undefined }).item.live, undefined)
  const cases: [string, unknown, RegExp][] = [
    ['language other than python', { ...GOOD, language: 'javascript' }, /language must be "python"/],
    ['no tests', { ...GOOD, tests: [] }, /tests: at least one file/],
    ['a test file not named test*.py', { ...GOOD, tests: [{ name: 'check.py', content: '' }] }, /not an allowed file name/],
    ['a path as a file name', { ...GOOD, starter: [{ name: '../exercise.py', content: '' }] }, /not an allowed file name/],
    ['a solution for a file the learner does not have', { ...GOOD, solution: [{ name: 'other.py', content: '' }] }, /not one of the starter files/],
    ['a test with the name of a starter file', { ...GOOD, tests: [{ name: 'test_x.py', content: '' }], starter: [{ name: 'test_x.py', content: '' }], solution: [{ name: 'test_x.py', content: '' }] }, /same name as a starter file/],
    ['a bad id', { ...GOOD, id: 'a b/c' }, /id "a b\/c"/],
    ['no instructions', { ...GOOD, instructions: '  ' }, /instructions/],
    ['a file that is too long', { ...GOOD, starter: [{ name: 'exercise.py', content: 'x'.repeat(CODING_LIMITS.maxFileChars + 1) }] }, /longer than/],
    ['an unknown live provider', { ...GOOD, live: { ...GOOD.live, provider: 'acme' } }, /live.provider/],
    ['a key written into a live block', { ...GOOD, live: { ...GOOD.live, code: 'KEY = "sk-proj-abcdefghijklmnopqrstuvwxyz"' } }, /API key/],
    ['a live block without code', { ...GOOD, live: { ...GOOD.live, code: '' } }, /live.code/],
    ['hints that are not texts', { ...GOOD, hints: [1, 2] }, /hints must be a list/],
  ]
  for (const [what, raw, rx] of cases) is(`refused: ${what}`, rx.test(refused(raw)), true)
  is('the error names the item', refused({ ...GOOD, language: 'js' }).startsWith('Coding item "Coding exercise 1.1: Trim"'), true)

  part('2. What the browser sends back')
  is('saved files: only names of the exercise', cleanSubmittedFiles([{ name: 'exercise.py', content: 'a' }, { name: 'x.py', content: 'b' }], ['exercise.py']), [{ name: 'exercise.py', content: 'a' }])
  is('saved files: too big for a table value is not kept', cleanSubmittedFiles([{ name: 'exercise.py', content: 'a'.repeat(CODING_LIMITS.maxSavedChars) }], ['exercise.py']), null)
  is('saved code read back: broken JSON is nothing', [readSavedFiles('{', ['exercise.py']), readSavedFiles(undefined, ['exercise.py'])], [null, null])
  is('saved code read back: a renamed exercise drops the old file', readSavedFiles(JSON.stringify([{ name: 'old.py', content: 'x' }]), ['exercise.py']), null)
  is('run report', [cleanRunReport({ total: 6, passed: 6 }), cleanRunReport({ total: 6, passed: -1 }), cleanRunReport(null)], [{ total: 6, passed: 6 }, null, null])

  part('3. Reading the runner\'s answer')
  const row = (status: string, extra = {}) => ({ id: `t.${status}`, name: `test_${status}`, doc: '', status, message: status === 'pass' ? '' : 'boom', traceback: 'Traceback', stdout: '', ms: 1, ...extra })
  const all = parseRunResult(JSON.stringify({ tests: [row('pass'), row('pass')], stdout: '', error: null }))
  is('all passed', [all.ok, all.total, all.passed, all.failed, summaryLine(all)], [true, 2, 2, 0, 'All 2 tests passed.'])
  const some = parseRunResult({ tests: [row('pass'), row('fail'), row('error'), row('skip')], stdout: 'x', error: null })
  is('a failure, an error and a skip', [some.ok, some.passed, some.failed, some.skipped, summaryLine(some)], [false, 1, 2, 1, '1 of 4 tests passed.'])
  is('no tests is not a pass', [parseRunResult({ tests: [], error: null }).ok, summaryLine(parseRunResult({ tests: [] }))], [false, 'No tests were found.'])
  is('a broken answer becomes an error, never a pass', [parseRunResult('not json').ok, !!parseRunResult('not json').error, parseRunResult('null').ok], [false, true, false])
  is('an unknown status counts as an error', parseRunResult({ tests: [row('weird')] }).tests[0].status, 'error')
  is('the runner\'s own error means not passed', parseRunResult({ tests: [row('pass')], error: 'Traceback...' }).ok, false)
  is('live answer', parseLiveResult(JSON.stringify({ stdout: 'hi', error: null, liveError: { kind: 'key', message: 'm' } })), { stdout: 'hi', error: null, liveError: { kind: 'key', message: 'm' } })
  is('live answer, broken', !!parseLiveResult('x').error, true)

  part('4. Try it live: providers and plain messages')
  is('the providers in the page and in the worker are the same', Object.keys(LIVE_PROVIDERS), Object.keys(GennoorLive.PROVIDERS))
  for (const [k, v] of Object.entries(LIVE_PROVIDERS)) is(`${k}: the worker calls ${v.host} over https`, new URL(GennoorLive.PROVIDERS[k].endpoint).host + new URL(GennoorLive.PROVIDERS[k].endpoint).protocol, `${v.host}https:`)
  const ok = GennoorLive.classify('openai', 200, JSON.stringify({ choices: [{ message: { content: 'Hello' }, finish_reason: 'stop' }], usage: { prompt_tokens: 3, completion_tokens: 1 } }), 'm')
  is('200: the reply text, finish reason and token counts', ok, { ok: true, text: 'Hello', finish_reason: 'stop', usage: { prompt_tokens: 3, completion_tokens: 1 } })
  const leak = JSON.stringify({ error: { message: 'Incorrect API key provided: sk-proj-abcd****wxyz. Bearer sk-live-123' } })
  const kinds = [[401, leak], [403, leak], [404, '{}'], [429, leak], [500, ''], [504, ''], [400, leak], [0, '']].map(([s, b]) => GennoorLive.classify('openai', s, b, 'gpt-x'))
  is('every failure has a kind', kinds.map((k: { kind: string }) => k.kind), ['key', 'forbidden', 'model', 'rate', 'provider', 'timeout', 'request', 'network'])
  is('no message carries any part of a key', kinds.some((k: { message: string }) => /sk-|Bearer s/.test(k.message)), false)
  is('a network failure mentions CORS and blocking in plain words', /CORS/.test(kinds[7].message) && /connection/.test(kinds[7].message), true)
  is('no key, no call', GennoorLive.call({ provider: 'openai', key: '', body: '{}' }).kind, 'key')
  is('an unknown provider is never called', GennoorLive.call({ provider: 'evil', key: 'k', body: '{}' }).kind, 'provider')
  class Timeout { open() {} setRequestHeader() {} send() { throw Object.assign(new Error('t'), { name: 'TimeoutError' }) } }
  is('a provider that does not answer in time: timeout', GennoorLive.call({ provider: 'openai', key: 'k', body: '{}', XHR: Timeout }).kind, 'timeout')

  part('5. The page\'s side of the worker')
  type Sent = { type: string; id?: number; key?: string; indexURL?: string }
  const made: FakeWorker[] = []
  class FakeWorker implements WorkerLike {
    onmessage: ((e: { data: any }) => void) | null = null
    onerror: ((e: unknown) => void) | null = null
    sent: Sent[] = []
    terminated = false
    constructor(private mode: 'ok' | 'hang' | 'broken') { made.push(this) }
    postMessage(m: Sent) {
      this.sent.push(m)
      const reply = (data: unknown) => setTimeout(() => this.onmessage?.({ data }), 1)
      if (m.type === 'load') reply(this.mode === 'broken' ? { type: 'load-error', message: 'x' } : { type: 'ready' })
      else if (m.type === 'run' && this.mode === 'ok') reply({ type: 'result', id: m.id, json: JSON.stringify({ tests: [row('pass')], stdout: '', error: null }) })
      else if (m.type === 'live' && this.mode === 'ok') reply({ type: 'live-result', id: m.id, json: JSON.stringify({ stdout: 'answer', error: null, liveError: null }) })
    }
    terminate() { this.terminated = true }
  }
  let mode: 'ok' | 'hang' | 'broken' = 'ok'
  const rt = new CodingRuntime(() => new FakeWorker(mode), { load: 200, run: 60, live: 60 })
  const f1 = [{ name: 'exercise.py', content: 'x' }]
  const r1 = await rt.run(f1, GOOD.tests)
  is('a run: Python loaded from the pinned address, then the result', [r1.kind, made.length, made[0].sent[0].indexURL], ['done', 1, PYODIDE_INDEX_URL])
  await rt.run(f1, GOOD.tests)
  is('Python is loaded once for many runs', [made.length, made[0].sent.filter(s => s.type === 'load').length], [1, 1])
  mode = 'hang'
  rt.kill()
  const r2 = await rt.run(f1, GOOD.tests)
  is('a run that never ends is stopped and its worker killed', [r2.kind, made[1].terminated], ['timeout', true])
  mode = 'ok'
  const r3 = await rt.run(f1, GOOD.tests)
  is('the next run starts a new worker and works', [r3.kind, made.length, made[2].terminated], ['done', 3, false])
  const l1 = await rt.live(f1, { provider: 'openai', model: 'gpt-4o-mini', code: 'print(1)' }, 'sk-test-0000')
  is('a live run passes the key to the worker for that run only', [l1.kind, made[2].sent.find(s => s.type === 'live')?.key], ['done', 'sk-test-0000'])
  is('the runtime itself keeps no key', JSON.stringify({ ...rt, worker: null, makeWorker: null }).includes('sk-test-0000'), false)
  mode = 'broken'
  const rb = new CodingRuntime(() => new FakeWorker(mode), { load: 200, run: 60, live: 60 })
  const r4 = await rb.run(f1, GOOD.tests)
  is('Python that cannot load: a plain message, and the next press tries again', [r4.kind, (r4 as { message: string }).message.startsWith('Python could not be loaded'), rb.loaded], ['failed', true, false])
  rt.kill()

  part('6. The screens, in every state')
  const result = (o: boolean): CodingRunResult => parseRunResult({ tests: o ? [row('pass')] : [row('pass'), row('fail', { message: 'with 12 tokens keep the two newest', stdout: 'debug line' })], stdout: '', error: null })
  const states: [string, RunState, RegExp[]][] = [
    ['before a run', { phase: 'idle' }, [/press Run tests/]],
    ['loading Python', { phase: 'loading' }, [/Loading Python in your browser/]],
    ['running', { phase: 'running' }, [/Running the tests/]],
    ['all passed', { phase: 'done', result: result(true) }, [/All 1 tests passed\. Well done\./]],
    ['some failed', { phase: 'done', result: result(false) }, [/1 of 2 tests passed\./, /test_fail/, /Failed/, /with 12 tokens keep the two newest/, /debug line/, /Traceback/]],
    ['stopped after the time limit', { phase: 'timeout', seconds: 10 }, [/more than 10 seconds/, /loop that never ends/]],
    ['could not start', { phase: 'failed', message: 'Python could not be loaded in this browser.' }, [/could not be loaded/]],
  ]
  for (const [what, state, rxs] of states) {
    const html = renderToStaticMarkup(h(RunResults, { state }))
    is(`results: ${what}`, rxs.every(rx => rx.test(html)) && /aria-live="polite"/.test(html), true)
  }
  const noop = () => {}
  const layout = (over: Record<string, unknown>) => renderToStaticMarkup(h(CodingLayout, {
    title: 'Coding exercise 1.1: Trim', instructions: 'Write `trim`.\n\n```python\ntrim(1)\n```', testCount: 6, fileNames: ['exercise.py'], active: 'exercise.py',
    onActive: noop, editor: h('div', { id: 'editor' }), run: { phase: 'idle' }, runs: 0, passed: false, unlocked: false, hints: ['First hint', 'Second hint'], hintsShown: 0,
    onHint: noop, onRun: noop, onReset: noop, onSolution: noop, solutionOpen: false, solution: null, note: '', live: GOOD.live as never, liveState: { phase: 'idle' },
    apiKey: '', onKey: noop, remember: false, onRemember: noop, onLive: noop, next: { title: 'Next', onNext: noop }, ...over,
  }))
  const fresh = layout({})
  is('fresh: instructions as markdown, code block, the editor, three buttons', [/<code[^>]*>trim<\/code>/.test(fresh), /<pre/.test(fresh), /id="editor"/.test(fresh), /Run tests/.test(fresh), /Reset/.test(fresh), /Show solution/.test(fresh)], [true, true, true, true, true, true])
  is('fresh: Show solution is locked until a run, and says why', /<button[^>]*disabled=""[^>]*aria-expanded="false"[^>]*title="Run the tests once to unlock the solution"/.test(fresh) && /opens after your first run/.test(fresh), true)
  is('fresh: no live panel before the tests have run', /Try it live/.test(fresh), false)
  is('fresh: hints are hidden until asked', [/First hint/.test(fresh), /Show a hint/.test(fresh)], [false, true])
  is('one hint asked: the first shows, the button offers another', [/First hint/.test(layout({ hintsShown: 1 })), /Second hint/.test(layout({ hintsShown: 1 })), /Another hint/.test(layout({ hintsShown: 1 }))], [true, false, true])
  const running = layout({ run: { phase: 'running' } })
  is('running: Run and Reset are disabled', (running.match(/disabled=""/g) || []).length >= 3 && /Running…/.test(running), true)
  const ran = layout({ runs: 1, unlocked: true, run: { phase: 'done', result: result(false) } })
  is('after a run: solution unlocked, the live panel shows', [/title="Run the tests once/.test(ran), /Try it live \(optional\)/.test(ran)], [false, true])
  const passedHtml = layout({ runs: 2, unlocked: true, passed: true, run: { phase: 'done', result: result(true) }, solutionOpen: true, solution: { files: GOOD.solution, explanation: 'It returns `x`.' } })
  is('passed: badge, next lesson, the solution and its explanation', [/Passed/.test(passedHtml), /Next lesson/.test(passedHtml), /return x/.test(passedHtml), /Hide solution/.test(passedHtml)], [true, true, true, true])
  is('several files: tabs', /role="tablist"/.test(layout({ fileNames: ['exercise.py', 'helpers.py'] })), true)
  const live = (over: Record<string, unknown>) => renderToStaticMarkup(h(LivePanel, { live: GOOD.live as never, state: { phase: 'idle' }, apiKey: '', onKey: noop, remember: false, onRemember: noop, onRun: noop, ...over }))
  const lv = live({})
  is('live: a password field, the one line about the key, remember-for-this-tab, Run live off without a key',
    [/type="password"/.test(lv), /Your key stays in this browser and is sent only to OpenAI\./.test(lv), /Remember it for this browser tab/.test(lv), /<button type="submit" disabled=""/.test(lv), /autoComplete="off"|autocomplete="off"/.test(lv)], [true, true, true, true, true])
  is('live: not part of the grade, says so', /Not part of the grade/.test(lv), true)
  is('live: output, a provider message, a Python error, a stop', [
    /answer text/.test(live({ state: { phase: 'done', result: { stdout: 'answer text', error: null, liveError: null } } })),
    /did not accept the key/.test(live({ state: { phase: 'done', result: { stdout: '', error: null, liveError: { kind: 'key', message: 'OpenAI did not accept the key.' } } } })),
    /Python stopped with an error/.test(live({ state: { phase: 'done', result: { stdout: '', error: 'Traceback', liveError: null } } })),
    /No answer after 60 seconds/.test(live({ state: { phase: 'timeout', seconds: 60 } })),
  ], [true, true, true, true])

  part('7. The catalog never reads the coding bank as a course')
  const lms = readFileSync('src/lib/lms.ts', 'utf8')
  is('loadDynamic skips <slug>.coding.json', /endsWith\('\.coding\.json'\)\) continue/.test(lms), true)
  is('deleting a course deletes its coding bank', /\$\{slug\}\.coding\.json`\)\.deleteIfExists/.test(lms), true)

  console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
  process.exit(bad ? 1 : 0)
}

main().catch(e => { console.error(e); process.exit(1) })
