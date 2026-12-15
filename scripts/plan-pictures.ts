/**
 * Draws the pictures of the 30-day plan ahead of time, so the site only uses them (owner, 15 December 2026: "all the
 * 28th post picture will be drawn by you"). Each picture is drawn and checked word by word with the same code as the
 * samples (`makePicture`), in the post's planned look. Nothing is saved to the site and nothing is posted: the pictures
 * go to the folder given, with a list of what each cost and how it was judged. The ones that are kept are copied to
 * `plan-pictures/` by hand, after they have been looked at.
 *
 *   npx tsx --env-file=.env.local scripts/plan-pictures.ts <folder> [shard] [shards] [post ids...]
 */
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { makePicture } from '../src/lib/social/infographic'
import { planLooks } from '../src/lib/social/plan'
import { PLAN } from '../src/lib/social/plan-posts'

async function main() {
  const [out = 'samples/plan', shardArg = '0', shardsArg = '1', ...only] = process.argv.slice(2)
  const shard = Number(shardArg), shards = Number(shardsArg)
  mkdirSync(out, { recursive: true })
  const looks = planLooks()
  const stills = [...PLAN].sort((a, b) => a.at.localeCompare(b.at)).filter(p => p.style === 'clean' || p.style === 'notebook')
  const mine = stills.filter((p, i) => (only.length ? only.includes(p.id) : i % shards === shard))
  const log: Record<string, unknown>[] = []
  const recent: Buffer[] = []
  for (const p of mine) {
    const started = Date.now()
    const spent: { label: string; usd: number }[] = []
    try {
      // The image model allows only a few pictures a minute: a refusal for the rate is waited out and tried again.
      let r: Awaited<ReturnType<typeof makePicture>> | null = null
      for (let attempt = 1; !r; attempt++) {
        try {
          r = await makePicture(`plan-${p.id}`, p.picture, p.style as 'clean' | 'notebook', looks[p.id], recent.slice(-2), { spend: async (_id, label, usd) => { spent.push({ label, usd }) } })
        } catch (e: any) {
          if (!/\(429\)/.test(String(e?.message)) || attempt >= 8) throw e
          console.log(`${p.id}: rate limit, waiting (${attempt})`)
          await new Promise(res => setTimeout(res, 75_000))
        }
      }
      if (r.png) { writeFileSync(join(out, `${p.id}.png`), r.png); recent.push(r.png) }
      log.push({ id: p.id, at: p.at, look: looks[p.id], ok: !!r.png, note: r.note, pictures: r.pictures, usd: Number(r.usd.toFixed(3)), seconds: Math.round((Date.now() - started) / 1000), verdicts: r.verdicts, spent })
      console.log(`${p.id}: ${r.png ? 'ok' : 'NO PICTURE'} ${r.note} $${r.usd.toFixed(2)} ${Math.round((Date.now() - started) / 1000)}s`)
    } catch (e: any) {
      log.push({ id: p.id, ok: false, error: String(e?.message || e).slice(0, 300) })
      console.log(`${p.id}: ERROR ${String(e?.message || e).slice(0, 200)}`)
    }
    const file = join(out, `log-${shard}.json`)
    writeFileSync(file, JSON.stringify(log, null, 2))
  }
}

main().catch(e => { console.error(e); process.exit(1) })
