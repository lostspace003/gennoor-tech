/**
 * The jobs with a set hour (src/lib/daily-runs.ts), on a made-up clock. Nothing is sent and nothing is read.
 *   npx tsx scripts/daily-runs-check.ts
 */
import { readFileSync } from 'fs'
import { dailyRunsTick, dueJobs, type DailyJobId, type DailyRunsDeps } from '../src/lib/daily-runs'

let bad = 0
const is = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'WRONG'} ${what}${ok ? '' : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}
const ist = (s: string) => Date.parse(`${s.replace(' ', 'T')}:00+05:30`)

function site(fail: DailyJobId[] = []) {
  const claims = new Set<string>(), ran: string[] = [], notes: string[] = []
  let now = 0
  const run = (id: DailyJobId) => async () => { ran.push(id); if (fail.includes(id)) throw new Error('no'); return 'done' }
  const d: DailyRunsDeps = {
    now: () => now,
    claim: async (day, job) => { const k = `${day}/${job}`; if (claims.has(k)) return false; claims.add(k); return true },
    finish: async (_d, job, ok) => { notes.push(`${job}:${ok}`) },
    run: { 'site-index': run('site-index'), 'crm-digest': run('crm-digest'), 'youtube-comments': run('youtube-comments'), 'daily-report': run('daily-report'), 'youtube-catch-up': run('youtube-catch-up') },
  }
  return { d, ran, notes, at: async (t: string) => { now = ist(t); return dailyRunsTick(d) } }
}

async function main() {
  is('the hours: nothing before 10:30, the morning jobs from 10:30, the evening jobs from 19:30', ['2026-12-15 10:29', '2026-12-15 10:30', '2026-12-15 19:29', '2026-12-15 19:30', '2026-12-15 23:59'].map((t) => dueJobs(ist(t)).jobs.length), [0, 2, 2, 2, 2])
  is('a trigger at 3:34 AM (GitHub, 17 hours late) finds nothing to do', dueJobs(ist('2026-12-15 03:34')).jobs, [])
  is('Sunday has no digest, but has the YouTube comments and the report', [dueJobs(ist('2026-12-20 11:00')).jobs, dueJobs(ist('2026-12-20 20:00')).jobs], [['youtube-comments'], ['daily-report', 'youtube-catch-up']])
  is('the day is the India day', dueJobs(Date.parse('2026-12-15T18:29:00Z')).day + ' ' + dueJobs(Date.parse('2026-12-15T18:31:00Z')).day, '2026-12-15 2026-12-16')

  const s = site()
  for (let m = 0; m < 24 * 60; m += 15) await s.at(`2026-12-15 ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  is('a whole day of heartbeats runs each job once', s.ran, ['site-index', 'crm-digest', 'youtube-comments', 'daily-report', 'youtube-catch-up'])
  await s.at('2026-12-16 10:40')
  is('the next day starts again', s.ran.slice(5), ['crm-digest', 'youtube-comments'])

  const two = site()
  await Promise.all([two.at('2026-12-15 10:31'), two.at('2026-12-15 10:31')])
  is('two triggers at the same moment run each job once', [...two.ran].sort(), ['crm-digest', 'youtube-comments'])

  const f = site(['crm-digest'])
  const first = await f.at('2026-12-15 10:31'); await f.at('2026-12-15 10:46')
  is('a job that fails does not stop the next one, is noted, and is not sent again that day', [f.ran, f.notes, first[0]], [['crm-digest', 'youtube-comments'], ['crm-digest:false', 'youtube-comments:true'], 'crm-digest: FAILED: no'])

  const down = site(); down.d.claim = async () => { throw new Error('storage down') }
  await down.at('2026-12-15 10:31')
  is('when the claim cannot be taken, nothing runs', down.ran, [])

  const wf = readFileSync('.github/workflows/scheduled.yml', 'utf8')
  const ifs = ['CRM morning digest', 'YouTube comments (read', 'YouTube comments, catch-up', 'Daily report'].map((n) => wf.slice(wf.indexOf(`- name: ${n}`)).split('\n')[1])
  is('in GitHub these jobs run only when started by hand', ifs.every((l) => l.includes("github.event_name == 'workflow_dispatch'")), true)

  console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
  process.exit(bad ? 1 : 0)
}
main()
