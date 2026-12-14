import { describe, expect, it } from 'vitest'
import {
  checkCounts, currentStep, destKey, estimate, failStep, finishStep, formatEta, isJobId, jobView, newJob, planCopies,
  progressStep, resumeJob, startStep, stepForEntry, stepOf, type CopyEntry, type DestBlob, type JobStep,
} from '@/lib/lms-import-progress'

const T0 = 1_700_000_000_000
const job = () => newJob({ id: 'job-12345678', source: { account: 'acct', container: 'genai-eng' }, options: {}, now: T0 })

describe('step state transitions', () => {
  it('starts with seven waiting steps and the first one current', () => {
    const j = job()
    expect(j.steps.map(s => s.state)).toEqual(Array(7).fill('waiting'))
    expect(currentStep(j)?.key).toBe('read')
    expect(j.slug).toBe('genai-eng')
  })

  it('moves waiting -> running -> done, and the job is done after the last step', () => {
    const j = job()
    for (const s of j.steps) {
      startStep(j, s.key, T0 + 1)
      expect(stepOf(j, s.key).state).toBe('running')
      finishStep(j, s.key, T0 + 2)
      expect(stepOf(j, s.key).state).toBe('done')
    }
    expect(currentStep(j)).toBeNull()
    expect(j.status).toBe('done')
    expect(j.finishedAt).toBe(T0 + 2)
  })

  it('a failed step stops the job with its message; Continue puts it back to waiting and runs again', () => {
    const j = job()
    startStep(j, 'read', T0)
    finishStep(j, 'read', T0)
    startStep(j, 'outline', T0)
    failStep(j, 'outline', 'The SAS URL was refused', T0 + 5)
    expect(j.status).toBe('failed')
    expect(j.error).toBe('The SAS URL was refused')
    expect(stepOf(j, 'outline').state).toBe('failed')
    resumeJob(j, T0 + 10)
    expect(j.status).toBe('running')
    expect(j.error).toBeUndefined()
    expect(stepOf(j, 'outline').state).toBe('waiting')
    expect(stepOf(j, 'read').state).toBe('done')
    expect(currentStep(j)?.key).toBe('outline')
  })

  it('a step already running keeps its start when a later round starts it again', () => {
    const j = job()
    startStep(j, 'pieces', T0)
    progressStep(j, 'pieces', { done: 10, total: 100 }, T0 + 5_000)
    startStep(j, 'pieces', T0 + 90_000)
    expect(stepOf(j, 'pieces').runStartedAt).toBe(T0)
  })

  it('finishing a counted step fills its count', () => {
    const j = job()
    progressStep(j, 'keys', { total: 235, done: 230 }, T0)
    finishStep(j, 'keys', T0)
    expect(stepOf(j, 'keys').done).toBe(235)
  })

  it('a done job is not reopened by Continue', () => {
    const j = job()
    for (const s of j.steps) finishStep(j, s.key, T0)
    resumeJob(j, T0 + 1)
    expect(j.status).toBe('done')
  })
})

describe('progress and time left', () => {
  const running = (o: Partial<JobStep>): JobStep => ({ key: 'pieces', label: 'Video pieces', state: 'running', done: 0, total: 5200, runStartedAt: T0, runStartDone: 0, progressAt: T0, ...o })

  it('per cent of the step, never 100 until done', () => {
    expect(estimate(running({ done: 2600 }), T0).pct).toBe(50)
    expect(estimate(running({ done: 5199 }), T0).pct).toBe(99)
    expect(estimate({ ...running({ done: 5200 }), state: 'done' }, T0).pct).toBe(100)
    expect(estimate(running({ total: 0 }), T0).pct).toBeNull()
  })

  it('hides the time left until enough has been measured', () => {
    // 3 s in: too early
    expect(estimate(running({ done: 300, progressAt: T0 + 3_000 }), T0 + 3_000).etaSec).toBeNull()
    // 20 s in but only 3 files: too little
    expect(estimate(running({ done: 3, progressAt: T0 + 20_000 }), T0 + 20_000).etaSec).toBeNull()
  })

  it('time left = what is left at the measured rate', () => {
    // 1300 files in 60 s -> 3900 left at 21.67/s = 180 s
    const e = estimate(running({ done: 1300, progressAt: T0 + 60_000 }), T0 + 60_000)
    expect(e.etaSec).toBe(180)
    expect(formatEta(e.etaSec)).toBe('about 3 min left')
  })

  it('files found already in place do not count as speed', () => {
    // run started with 4000 in place; 600 more in 60 s -> 600 left = 60 s
    const e = estimate(running({ done: 4600, runStartDone: 4000, progressAt: T0 + 60_000 }), T0 + 60_000)
    expect(e.etaSec).toBe(60)
  })

  it('counts down between readings', () => {
    const e = estimate(running({ done: 1300, progressAt: T0 + 60_000 }), T0 + 90_000)
    expect(e.etaSec).toBe(150)
  })

  it('says it in plain words', () => {
    expect(formatEta(null)).toBe('')
    expect(formatEta(20)).toBe('less than a minute left')
    expect(formatEta(61)).toBe('about 2 min left')
    expect(formatEta(3600 + 1200)).toBe('about 1 h 20 min left')
  })

  it('the view hides the lock and the options and adds bytes, elapsed and the summary', () => {
    const j = job()
    j.lockUntil = T0 + 100_000
    j.lockId = 'secret'
    j.options = { slug: 'x' }
    progressStep(j, 'pieces', { bytesDone: 500, bytesTotal: 1000 }, T0)
    progressStep(j, 'docs', { bytesDone: 100, bytesTotal: 200 }, T0)
    j.result = { lessons: 40, quizzes: 9, coding: 12, files: 5600, protected: true }
    const v = jobView(j, T0 + 30_000) as any
    expect(v.lockId).toBeUndefined()
    expect(v.options).toBeUndefined()
    expect(v.working).toBe(true)
    expect(v.bytesDone).toBe(600)
    expect(v.bytesTotal).toBe(1200)
    expect(v.elapsedMs).toBe(30_000)
    expect(v.container).toBe('genai-eng')
    expect(v.summary).toBe('Imported: 40 lessons, 9 quizzes, 12 coding exercises, 5600 files - now press Publish.')
    expect(v.steps[0].runStartedAt).toBeUndefined()
  })
})

describe('resume skips files already there', () => {
  const e = (to: string, size = 100, container = 'genai-eng-hls'): CopyEntry => ({ from: `GENAI Studio/hls/${to}`, container, to, size })

  it('skips same size, copies missing, different size and failed copies; a copy still running counts as there', () => {
    const entries = [e('a.ts'), e('b.ts'), e('c.ts'), e('d.ts'), e('f.ts')]
    const dest = new Map<string, DestBlob>([
      [destKey('genai-eng-hls', 'a.ts'), { size: 100, status: 'success' }],
      [destKey('genai-eng-hls', 'b.ts'), { size: 40, status: 'success' }],
      [destKey('genai-eng-hls', 'c.ts'), { size: 100, status: 'failed' }],
      [destKey('genai-eng-hls', 'd.ts'), { size: 0, status: 'pending' }],
    ])
    const p = planCopies(entries, dest)
    expect(p.present).toBe(2)
    expect(p.presentBytes).toBe(200)
    expect(p.todo.map(x => x.to)).toEqual(['b.ts', 'c.ts', 'f.ts'])
  })

  it('a second run after everything was started copies nothing', () => {
    const entries = [e('a.ts'), e('b.ts')]
    const dest = new Map<string, DestBlob>(entries.map(x => [destKey(x.container, x.to), { size: 100, status: 'success' }]))
    expect(planCopies(entries, dest).todo).toEqual([])
  })

  it('the same name in another container is not the same file', () => {
    const dest = new Map<string, DestBlob>([[destKey('other-hls', 'a.ts'), { size: 100, status: 'success' }]])
    expect(planCopies([e('a.ts')], dest).todo).toHaveLength(1)
  })

  it('the check counts finished, still copying and missing files', () => {
    const entries = [e('a.ts'), e('b.ts'), e('c.ts')]
    const dest = new Map<string, DestBlob>([
      [destKey('genai-eng-hls', 'a.ts'), { size: 100, status: 'success' }],
      [destKey('genai-eng-hls', 'b.ts'), { size: 100, status: 'pending' }],
    ])
    const c = checkCounts(entries, dest)
    expect([c.success, c.pending, c.missing.map(x => x.to), c.bytes]).toEqual([1, 1, ['c.ts'], 100])
  })

  it('sorts each file into its step', () => {
    const k = 'lms-keys'
    expect(stepForEntry({ from: 'x', container: k, to: 'genai-eng/l1.key' }, k)).toBe('keys')
    expect(stepForEntry({ from: 'x', container: 'genai-eng-hls', to: 'l1/seg001.ts' }, k)).toBe('pieces')
    expect(stepForEntry({ from: 'x', container: 'genai-eng', to: '_public/promo.mp4' }, k)).toBe('promo')
    expect(stepForEntry({ from: 'x', container: 'genai-eng', to: '_public/thumbnail.png' }, k)).toBe('promo')
    expect(stepForEntry({ from: 'x', container: 'genai-eng', to: '_public/badge.png' }, k)).toBe('docs')
    expect(stepForEntry({ from: 'x', container: 'genai-eng', to: 'docs/Lab 1.pdf' }, k)).toBe('docs')
    expect(stepForEntry({ from: 'x', container: 'ai-103', to: 'AI-103 Udemy/L1.mp4' }, k)).toBe('pieces')
  })

  it('a job id can never name another blob', () => {
    expect(['job-12345678', '../lms-catalog/x', 'a', 'ABCDEFGH1', 'x'.repeat(65)].map(isJobId)).toEqual([true, false, false, false, false])
  })
})
