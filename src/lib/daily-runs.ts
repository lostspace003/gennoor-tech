/**
 * The jobs that go once a day at a set hour: the CRM morning digest and the YouTube comments at 10:30, the daily
 * report and the YouTube catch-up at 19:30, India time (owner, 27 November 2026: two runs a day).
 *
 * Until 15 December 2026 only GitHub's schedule started them, and GitHub started them 15 to 17 hours late: the
 * morning digest went out at 3:34 AM. Now the site's own heartbeat starts them (lib/heartbeat.ts), and GitHub's
 * run, which calls the same heartbeat, is the backup.
 *
 * Two triggers never send twice: a job is CLAIMED for the India day before it starts, and only one caller can take a
 * claim. A job that fails is not tried again that day, because part of its emails may already have gone; the claim
 * keeps what happened. This file has no server parts, so scripts/daily-runs-check.ts can run it with a made-up clock.
 */

const IST_MS = 5.5 * 3_600_000
const at = (h: number, m: number) => h * 60 + m
const MORNING = at(10, 30)
const EVENING = at(19, 30)
const MIDNIGHT = at(24, 0)

export type DailyJobId = 'crm-digest' | 'youtube-comments' | 'daily-report' | 'youtube-catch-up' | 'site-index'

interface DailyJob {
  id: DailyJobId
  /** India time, in minutes after midnight: not before `from`, and not at or after `until`. */
  from: number
  until: number
  /** Not on a Sunday. */
  notSunday?: boolean
}

export const DAILY_JOBS: DailyJob[] = [
  // What the website's assistant knows, read again before the day starts (only changed pages cost anything)
  { id: 'site-index', from: at(5, 0), until: at(9, 0) },
  { id: 'crm-digest', from: MORNING, until: EVENING, notSunday: true },
  { id: 'youtube-comments', from: MORNING, until: EVENING },
  { id: 'daily-report', from: EVENING, until: MIDNIGHT },
  { id: 'youtube-catch-up', from: EVENING, until: MIDNIGHT },
]

/** The India day, and the jobs whose hour it is. A trigger that comes at 3:34 AM finds nothing to do. */
export function dueJobs(now: number): { day: string; jobs: DailyJobId[] } {
  const ist = new Date(now + IST_MS)
  const minute = ist.getUTCHours() * 60 + ist.getUTCMinutes()
  const sunday = ist.getUTCDay() === 0
  return {
    day: ist.toISOString().slice(0, 10),
    jobs: DAILY_JOBS.filter((j) => minute >= j.from && minute < j.until && !(j.notSunday && sunday)).map((j) => j.id),
  }
}

export interface DailyRunsDeps {
  now: () => number
  /** True for the one caller that may run this job on this day; false for everyone after. */
  claim: (day: string, job: DailyJobId) => Promise<boolean>
  /** Keeps how it went beside the claim. */
  finish: (day: string, job: DailyJobId, ok: boolean, note: string) => Promise<void>
  run: Record<DailyJobId, () => Promise<string>>
}

export async function dailyRunsTick(d: DailyRunsDeps): Promise<string[]> {
  const { day, jobs } = dueJobs(d.now())
  const out: string[] = []
  for (const job of jobs) {
    try {
      // A claim that cannot be taken (storage down) means no run: late is better than twice
      if (!(await d.claim(day, job))) continue
    } catch (e) {
      out.push(`${job}: could not be claimed, not run: ${e instanceof Error ? e.message : e}`)
      continue
    }
    let ok = true
    let note = ''
    try { note = await d.run[job]() } catch (e) { ok = false; note = e instanceof Error ? e.message : String(e) }
    out.push(`${job}: ${ok ? '' : 'FAILED: '}${note}`)
    await d.finish(day, job, ok, note).catch((e) => console.error(`[daily-runs] ${job}: the note could not be kept`, e))
  }
  return out.length ? out : ['nothing due']
}
