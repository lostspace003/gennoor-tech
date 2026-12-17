/**
 * Draws a red news Short ("This Really Happened" / "What's Coming") from its narration.
 *
 *   node scripts/show/really/render.mjs stills really-01   -> .work/really/really-01/*.png and a contact sheet
 *   node scripts/show/really/render.mjs film   really-01   -> .work/really/really-01.silent.mp4 (1080 x 1920, 30 fps)
 *
 * The narration is scripts/show/narration/<name>.json; the timing is the one house_voice.py wrote
 * (.work/<name>.timing.json), or a stand-in of 0.36 s a word when there is none yet.
 * Needs Chrome (CHROME=...), ffmpeg, the Inter and Kalam fonts, and node_modules (lucide-react, puppeteer-core).
 */
import puppeteer from 'puppeteer-core'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SHOW = path.resolve(HERE, '..')
const ROOT = path.resolve(SHOW, '..', '..')
const WORK = path.join(SHOW, '.work')
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const [cmd = 'stills', name = 'really-01'] = process.argv.slice(2)
if (!/^really-\d\d$/.test(name)) throw new Error(`Not a red news Short: ${name}`)

const spec = JSON.parse(readFileSync(path.join(SHOW, 'narration', `${name}.json`), 'utf8'))
const timingFile = path.join(WORK, `${name}.timing.json`)

function standIn() {
  let t = spec.lead ?? 0.7
  const lines = spec.lines.map((ln) => {
    const words = (ln.words || ln.text).split(/\s+/).filter(Boolean)
    const start = t
    const out = words.map((w, i) => ({ w, start: +(start + i * 0.36).toFixed(3), end: +(start + i * 0.36 + 0.3).toFixed(3) }))
    t = start + words.length * 0.36
    const end = t
    t += ln.pad ?? 0.35
    return { id: ln.id, text: ln.words || ln.text, start, end, words: out }
  })
  return { film: name, duration: +(t + (spec.tail ?? 3)).toFixed(3), lines, standIn: true }
}

function lucide(n) {
  const file = path.join(ROOT, 'node_modules', 'lucide-react', 'dist', 'esm', 'icons', `${n}.js`)
  if (!existsSync(file)) throw new Error(`No lucide icon called ${n}`)
  const src = readFileSync(file, 'utf8')
  const nodes = new Function(`return ${src.slice(src.indexOf('['), src.indexOf('];', src.indexOf('__iconNode')) + 1)}`)()
  return nodes.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')
}

const timing = existsSync(timingFile) ? JSON.parse(readFileSync(timingFile, 'utf8')) : standIn()
const icons = Object.fromEntries([...new Set(spec.lines.map((l) => l.prop && l.prop.icon).filter(Boolean))].map((n) => [n, lucide(n)]))
const logo = 'data:image/png;base64,' + readFileSync(path.join(ROOT, 'public', 'logos', 'gennoor-tech-horizontal-transparent_1200x410_email-signature.png')).toString('base64')
const EP = { series: spec.series, num: spec.num, course: spec.course, subscribe: spec.subscribe, lines: spec.lines, timing, logo, icons }

const W = 720, H = 1280
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files', '--force-color-profile=srgb', '--font-render-hinting=none'] })
const page = await browser.newPage()
page.on('pageerror', (e) => { console.error('page error:', e.message); process.exitCode = 1 })
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1.5 })
await page.evaluateOnNewDocument((ep) => { window.EP = ep }, EP)
await page.goto(pathToFileURL(path.join(HERE, 'stage.html')).href, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))
console.log(`${name}: ${timing.standIn ? 'stand-in timing' : 'voice timing'}, ${timing.duration}s; fonts loaded: ${[...new Set(fonts)].join(', ') || '(system)'}`)

const out = path.join(WORK, 'really')
mkdirSync(out, { recursive: true })

if (cmd === 'stills') {
  const dir = path.join(out, name)
  mkdirSync(dir, { recursive: true })
  const shots = [['00-cover', null]]
  const lines = await page.evaluate(() => window.LINES)
  for (const [i, l] of lines.entries()) shots.push([`${String(i + 1).padStart(2, '0')}-${l.id}`, Math.max(l.start + 0.1, l.end - 0.15)])
  shots.push(['99-end', timing.duration - 0.4])
  for (const [file, t] of shots) {
    if (t === null) await page.evaluate(() => window.cover())
    else await page.evaluate((x) => window.seek(x), t)
    await page.screenshot({ path: path.join(dir, `${file}.png`), clip: { x: 0, y: 0, width: W, height: H } })
  }
  // one sheet to look at all of it at once
  const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(dir, '*.png'),
    '-vf', `scale=270:480,tile=6x${Math.ceil(shots.length / 6)}:padding=6:color=black`, '-frames:v', '1', path.join(out, `${name}-sheet.jpg`)], { stdio: 'inherit' })
  if (r.status) throw new Error('contact sheet failed')
  console.log(`${shots.length} stills in ${dir}`)
}

if (cmd === 'film') {
  const FPS = 30
  const total = timing.duration
  const file = path.join(out, `${name}.silent.mp4`)
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  const frames = Math.round(total * FPS)
  const started = Date.now()
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.seek(t), f / FPS)
    const shot = await page.screenshot({ type: 'jpeg', quality: 95, optimizeForSpeed: true, clip: { x: 0, y: 0, width: W, height: H } })
    if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once('drain', r))
    if (f % 300 === 0) console.log(`  ${f}/${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s`)
  }
  ff.stdin.end()
  await new Promise((r) => ff.on('close', r))
  // the cover, drawn on its own
  await page.evaluate(() => window.cover())
  await page.screenshot({ path: path.join(out, `${name}.cover.png`), clip: { x: 0, y: 0, width: W, height: H } })
  console.log(`${file}  ${total.toFixed(1)}s, ${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s to draw`)
}
await browser.close()
