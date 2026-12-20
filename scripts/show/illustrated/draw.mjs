// TEMPORARY (sample of an illustrated course video): draws the pictures listed in jobs.json with the Foundry image model.
// node scripts/show/illustrated/draw.mjs <outDir> [id ...]   needs FOUNDRY_API_KEY and FOUNDRY_OPENAI_BASE.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const spec = JSON.parse(readFileSync(join(here, process.env.JOBS || 'jobs.json'), 'utf8'))
const [out = 'illustrated-out', ...only] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const base = process.env.FOUNDRY_OPENAI_BASE, key = process.env.FOUNDRY_API_KEY
const dep = process.env.FOUNDRY_IMAGE_DEPLOYMENT || 'gpt-image-2'
const API = 'api-version=2025-04-01-preview'
const log = []

async function call(job, transparent) {
  const prompt = `${job.prompt}${transparent ? '' : job.transparent ? ' Use a plain, flat, pure white background instead of transparency.' : ''} ${spec.style}`
  let res
  if (job.editFrom) {
    const form = new FormData()
    form.append('image', new Blob([readFileSync(join(out, `${job.editFrom}.png`))], { type: 'image/png' }), 'from.png')
    form.append('prompt', prompt); form.append('size', job.size); form.append('quality', 'high'); form.append('n', '1')
    if (transparent) form.append('background', 'transparent')
    res = await fetch(`${base}/openai/deployments/${dep}/images/edits?${API}`, { method: 'POST', headers: { 'api-key': key }, body: form, signal: AbortSignal.timeout(400_000) })
  } else {
    const body = { prompt, size: job.size, quality: 'high', n: 1, ...(transparent ? { background: 'transparent', output_format: 'png' } : {}) }
    res = await fetch(`${base}/openai/deployments/${dep}/images/generations?${API}`, { method: 'POST', headers: { 'api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(400_000) })
  }
  const j = await res.json().catch(() => ({}))
  const b64 = j?.data?.[0]?.b64_json
  if (!res.ok || !b64) throw new Error(`${res.status} ${String(j?.error?.message || 'no image').slice(0, 300)}`)
  return { png: Buffer.from(b64, 'base64'), usage: j.usage || null }
}

async function run(job) {
  if (process.env.SKIP_EXISTING && existsSync(join(out, `${job.id}.png`))) { console.log('have', job.id); return }
  const t0 = Date.now()
  for (const transparent of job.transparent ? [true, false] : [false]) {
    for (let attempt = 1; attempt <= 6; attempt++) {
      try {
        const { png, usage } = await call(job, transparent)
        writeFileSync(join(out, `${job.id}.png`), png)
        log.push({ id: job.id, ok: true, transparent, attempt, secs: Math.round((Date.now() - t0) / 1000), usage })
        console.log('drew', job.id, transparent ? '(transparent)' : '(white)')
        return
      } catch (e) {
        log.push({ id: job.id, ok: false, transparent, attempt, error: String(e.message) })
        console.log('failed', job.id, transparent, attempt, e.message)
        if (String(e.message).startsWith('429')) { await new Promise(r => setTimeout(r, 70_000)); continue }
        if (attempt >= 2) break
      }
    }
  }
}

const jobs = spec.jobs.filter(j => !only.length || only.includes(j.id))
const first = jobs.filter(j => !j.editFrom), then = jobs.filter(j => j.editFrom)
let i = 0
await Promise.all(Array.from({ length: Number(process.env.DRAW_AT_ONCE || 1) }, async () => { while (i < first.length) await run(first[i++]) }))
for (const j of then) if (existsSync(join(out, `${j.editFrom}.png`))) await run(j)
writeFileSync(join(out, `log-${Date.now()}.json`), JSON.stringify(log, null, 1))
