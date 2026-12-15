/**
 * Two fresh picture posts made for real by the autopilot's own code (src/lib/social/fresh-post.ts), on the Azure
 * models, to look at before anything is scheduled. Nothing is saved to the site and nothing is posted: the costs go
 * to a list in this script, the posts and pictures to the folder given.
 *
 *   npx tsx --env-file=.env.local scripts/fresh-sample.ts <folder>
 *
 * The recent posts it must not repeat: the 28 posts of the 30-day plan and the two earlier test samples; the second
 * sample also sees the first.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import { writeFreshPost, type RecentPost } from '../src/lib/social/fresh-post'
import { planLooks } from '../src/lib/social/plan'
import { PLAN } from '../src/lib/social/plan-posts'
import { FACT_SHEET } from '../src/data/autopilot-record'
import { UNI_COURSES } from '../src/lib/crm/universities-types'
import { aiModels, testModels } from '../src/lib/ai-models'

async function main() {
  const out = process.argv[2] || 'samples/fresh'
  mkdirSync(out, { recursive: true })
  const courses = [
    ...UNI_COURSES.map(c => ({ title: c.title, url: `https://gennoor.com/studio/${c.slug}` })),
    { title: 'CCAR-F: Claude Certified Architect, Foundations (exam prep)', url: 'https://gennoor.com/studio/ccar-f' },
    { title: 'AB-620: Copilot Studio agents (exam prep)', url: 'https://gennoor.com/studio/ab-620' },
  ]
  const looks = planLooks()
  const recent: RecentPost[] = [
    // The two earlier test samples, then the plan, newest first.
    { text: 'Defender now watches local AI agents.', format: 'checklist one-pager', hook: 'the news itself, in one line', look: 'paper' },
    { text: 'GitHub Copilot now configures and deploys Foundry agents.', format: 'cheat sheet of terms', hook: 'the news itself, in one line', look: 'white' },
    ...[...PLAN].sort((a, b) => b.at.localeCompare(a.at)).map(p => ({ text: p.text, format: p.format.toLowerCase(), look: looks[p.id] })),
  ]
  const earlier = ['samples-out/agent/model-branded/S2-securing-agents-notes.png', 'samples-out/agent/model-branded/S1-ai500-one-page.png'].filter(existsSync).map(f => readFileSync(f))
  const spendLog: { sample: number; label: string; usd: number; tokens?: number }[] = []
  const today = new Date().toISOString().slice(0, 10)
  const topics = [
    'Microsoft Foundry, Azure AI and Microsoft Copilot announcements, Microsoft certification exam changes',
    'Anthropic Claude releases and Claude Code, GitHub Copilot updates, AI agents in the enterprise',
  ]
  // The Models section's Test connection, with the settings in use (no page settings here, so the site's own).
  const m = await aiModels()
  const tests = await testModels(m)
  console.log(`Models (${m.source}): ${tests.map(t => `${t.model} ${t.deployment}: ${t.ok ? `ok ${(t.ms / 1000).toFixed(1)} s` : t.note}`).join(' | ')}`)
  const results = []
  for (let i = 0; i < 2; i++) {
    const r = await writeFreshPost(`fresh-sample-${i + 1}`, {
      facts: FACT_SHEET, courses, recent, recentPictures: earlier.slice(0, 2), topics: topics[i], today,
      spend: async (_id, label, usd, tokens) => { spendLog.push({ sample: i + 1, label, usd, tokens }) },
    })
    console.log(`\n=== Sample ${i + 1}: ${r.post ? 'made' : 'NOT made'} in ${r.seconds.toFixed(0)} s, $${r.usd.toFixed(3)}`)
    r.log.forEach(l => console.log(`  ${l}`))
    if (r.problems.length) console.log(`  problems: ${r.problems.join(' / ')}`)
    if (r.picture?.png) writeFileSync(join(out, `sample-${i + 1}.png`), r.picture.png)
    results.push({ ...r, picture: r.picture ? { pictures: r.picture.pictures, verdicts: r.picture.verdicts, usd: r.picture.usd, note: r.picture.note } : undefined })
    if (r.post) {
      recent.unshift({ text: r.post.text, format: r.post.format, hook: r.post.hook, look: r.post.look })
      if (r.picture?.png) earlier.unshift(r.picture.png)
    }
  }
  writeFileSync(join(out, 'samples.json'), JSON.stringify({ today, tests, results, spend: spendLog }, null, 2))
  console.log(`\nTotal: $${spendLog.reduce((a, s) => a + s.usd, 0).toFixed(3)}`)
}

main().catch(e => { console.error(e); process.exit(1) })
