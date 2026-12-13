/**
 * The coming week's LinkedIn plan, as the autopilot would make it today, from the real sources: nothing is written by a
 * model, nothing is saved and nothing is posted.
 *
 *   npx tsx scripts/autopilot-week-preview.ts                       the website's own courses (and Udemy, if set)
 *   npx tsx --env-file=.env.local scripts/autopilot-week-preview.ts the same with the live Learning Studio and the saved settings
 */
import { emptyState } from '@/lib/autopilot/types'
import { placeWeek, assignPlan } from '@/lib/autopilot/plan'
import { mergeCourses, mergeCredentials } from '@/lib/autopilot/sources'
import { readSources, readCredentials } from '@/lib/autopilot/sources-live'
import { TYPE_LABEL } from '@/lib/autopilot/weekly'

async function main() {
  const s = emptyState()
  if (process.env.AZURE_STORAGE_CONNECTION_STRING) { const { loadState } = await import('@/lib/autopilot/live'); const saved = await loadState(); s.config = saved.config; s.catalog = saved.catalog; s.history = saved.history }
  const now = new Date()
  const r = await readSources(s.config)
  const m = mergeCourses(s.catalog?.courses, r.courses, now, { baseline: !s.catalog?.baseline, failed: r.failed })
  let creds = s.catalog?.credentials || []
  try { creds = mergeCredentials(creds, await readCredentials(), now).credentials } catch (e: any) { console.log(`(transcript not read: ${e?.message || e})`) }
  s.catalog = { courses: m.courses, credentials: creds, baseline: true }
  console.log(`Sources: ${m.courses.length} courses (${[...new Set(m.courses.map(c => c.source))].join(', ')})${r.errors.length ? `; not read: ${r.errors.join('; ')}` : ''}; ${creds.filter(c => c.isNew).length} certification(s) newer than the fact sheet\n`)
  placeWeek(s, now)
  assignPlan(s, now)
  for (const sl of Object.values(s.days).flatMap(d => d.slots).sort((a, b) => a.at.localeCompare(b.at))) {
    const when = new Date(sl.at).toLocaleString('en-IN', { timeZone: s.config.tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    console.log(`${when}  ${sl.channel === 'member' ? 'PROFILE (page reposts)' : 'PAGE'}  ${TYPE_LABEL[sl.type!]}${sl.offer ? ` [${sl.offer}]` : ''}`)
    console.log(`    ${sl.topic ? sl.topic.title : sl.status === 'skipped' ? `skipped: ${sl.reason}` : '(the story is found on the morning of the post)'}`)
    if (sl.topic) console.log(`    first comment link: ${sl.topic.sources[0]?.url}`)
  }
}
main().catch(e => { console.error(e); process.exit(1) })
