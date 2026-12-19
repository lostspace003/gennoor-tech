/**
 * Draws a news Short ("This Really Happened" / "What's Coming") from its narration. No browser: every frame is an
 * SVG made by frame.mjs and drawn by resvg, with the fonts from .work/fonts.
 *
 *   node scripts/show/really/render.mjs fonts                -> fetches the open fonts the looks use
 *   node scripts/show/really/render.mjs stills really-01     -> .work/really/really-01/*.png and a contact sheet
 *   node scripts/show/really/render.mjs film   really-01     -> .work/really/really-01.silent.mp4 (1080 x 1920, 30 fps),
 *                                                               .cover.png and .events.json (the sounds, for finish.py)
 *
 * The narration is scripts/show/narration/<name>.json; the timing is house_voice.py's (.work/<name>.timing.json),
 * or a stand-in of 0.36 s a word when there is none yet. Needs ffmpeg, and the packages @resvg/resvg-js, opentype.js
 * and lucide-react where node can find them (a node_modules folder beside this file works).
 * WORK=... puts the output elsewhere; FONTS=... reads the fonts from another folder.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FONT_DIR, FONT_FILES, fontFileList } from './kit.mjs'

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const SHOW = path.resolve(HERE, '..')
const ROOT = path.resolve(SHOW, '..', '..')
const WORK = process.env.WORK || path.join(SHOW, '.work')
const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const [cmd = 'stills', name = 'really-01', ...rest] = process.argv.slice(2)

const FONT_URLS = {
  'DMSerifDisplay-Regular.ttf': 'ofl/dmserifdisplay', 'ArchivoBlack-Regular.ttf': 'ofl/archivoblack', 'Poppins-Black.ttf': 'ofl/poppins', 'Poppins-SemiBold.ttf': 'ofl/poppins',
  'Poppins-Medium.ttf': 'ofl/poppins', 'BebasNeue-Regular.ttf': 'ofl/bebasneue', 'Anton-Regular.ttf': 'ofl/anton', 'Barlow-SemiBold.ttf': 'ofl/barlow', 'Barlow-Medium.ttf': 'ofl/barlow',
  'BarlowCondensed-ExtraBold.ttf': 'ofl/barlowcondensed', 'LilitaOne-Regular.ttf': 'ofl/lilitaone', 'AbrilFatface-Regular.ttf': 'ofl/abrilfatface', 'ChakraPetch-Bold.ttf': 'ofl/chakrapetch',
  'VT323-Regular.ttf': 'ofl/vt323', 'SpaceMono-Regular.ttf': 'ofl/spacemono', 'SpaceMono-Bold.ttf': 'ofl/spacemono', 'Staatliches-Regular.ttf': 'ofl/staatliches', 'Audiowide-Regular.ttf': 'ofl/audiowide',
  'InstrumentSerif-Regular.ttf': 'ofl/instrumentserif', 'AlfaSlabOne-Regular.ttf': 'ofl/alfaslabone',
  'Kalam-Regular.ttf': 'ofl/kalam', 'Kalam-Bold.ttf': 'ofl/kalam', 'PressStart2P-Regular.ttf': 'ofl/pressstart2p',
}
if (cmd === 'fonts') {
  mkdirSync(FONT_DIR, { recursive: true })
  for (const [file, dir] of Object.entries(FONT_URLS)) {
    const to = path.join(FONT_DIR, file)
    if (existsSync(to)) continue
    const r = await fetch(`https://raw.githubusercontent.com/google/fonts/main/${dir}/${file}`)
    if (!r.ok) throw new Error(`Could not fetch ${file}: ${r.status}`)
    writeFileSync(to, Buffer.from(await r.arrayBuffer()))
    console.log('fetched', file)
  }
  for (const f of Object.values(FONT_FILES.Inter)) {
    const to = path.join(FONT_DIR, f)
    if (existsSync(to)) continue
    const sys = ['/usr/share/fonts/opentype/inter', '/usr/share/fonts/truetype/inter'].map((d) => path.join(d, f)).find(existsSync)
    if (!sys) throw new Error(`Inter is not installed (${f}); install the fonts-inter package`)
    writeFileSync(to, readFileSync(sys))
  }
  console.log('fonts ready in', FONT_DIR)
  process.exit(0)
}

if (!/^really-\d\d$/.test(name)) throw new Error(`Not a news Short: ${name}`)
const { Resvg } = require('@resvg/resvg-js')
const { makeFilm } = await import('./frame.mjs')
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

// without the lucide-react package (a machine with only the drawing packages), the same icons are read from lucide's own
// SVG files, fetched once into .work/icons
async function lucideSvgIcons(names) {
  const dir = path.join(WORK, 'icons')
  mkdirSync(dir, { recursive: true })
  const out = {}
  for (const n of names) {
    const file = path.join(dir, `${n}.svg`)
    if (!existsSync(file)) {
      const r = await fetch(`https://raw.githubusercontent.com/lucide-icons/lucide/0.577.0/icons/${n}.svg`)
      if (!r.ok) throw new Error(`No lucide icon called ${n}`)
      writeFileSync(file, await r.text())
    }
    const src = readFileSync(file, 'utf8')
    out[n] = [...src.matchAll(/<(path|circle|rect|line|polyline|polygon|ellipse)\b([^>]*?)\/?>/g)].map(([, tag, attrs]) => `<${tag}${attrs.replace(/\s+/g, ' ').replace(/\s*$/, '')}/>`).join('')
  }
  return out
}
function hasLucide() { try { require.resolve('lucide-react/package.json'); return true } catch { return false } }
function lucideIcons(names) {
  const dir = path.join(path.dirname(require.resolve('lucide-react/package.json')), 'dist', 'esm', 'icons')
  const out = {}
  for (const n of names) {
    const file = path.join(dir, `${n}.js`)
    if (!existsSync(file)) throw new Error(`No lucide icon called ${n}`)
    const src = readFileSync(file, 'utf8')
    const at = src.indexOf('const __iconNode = ')
    if (at < 0) throw new Error(`Cannot read the lucide icon ${n}`)
    const body = src.slice(at + 'const __iconNode = '.length, src.indexOf('];', at) + 1)
    const nodes = new Function(`return ${body}`)()
    out[n] = nodes.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')
  }
  return out
}
// every icon a scene may use, read once
const ICON_NAMES = ['bell-ring', 'wrench', 'layout-grid', 'banknote', 'brain', 'user-check', 'bot', 'search', 'lock', 'landmark', 'credit-card', 'message-circle', 'mail', 'key-round',
  'file-code', 'bug', 'power', 'database', 'server', 'eye', 'shield-check', 'triangle-alert', 'hand', 'zap', 'clipboard-check', 'trash-2', 'calendar', 'globe', 'smartphone', 'camera',
  'music', 'shopping-cart', 'map-pin', 'gamepad-2', 'list-checks', 'sparkles', 'headset', 'id-card', 'rocket', 'radio', 'cpu', 'terminal', 'file-text', 'user-x', 'phone', 'wallet', 'coins', 'sun', 'moon', 'chart-line', 'scan-search', 'lock-keyhole', 'lock-open',
  'mouse-pointer-2', 'send', 'inbox', 'file-pen', 'gavel', 'monitor', 'circle-pause', 'building-2', 'store', 'ban', 'scale', 'keyboard', 'clock', 'door-open', 'message-circle-x',
  'list', 'cloud', 'crown', 'mic', 'shield', 'audio-lines', 'funnel', 'siren', 'skull']
// and every icon the narration itself names (the explainers draw their own diagrams)
for (const m of JSON.stringify(spec).matchAll(/"icon":"([a-z0-9-]+)"/g)) if (!ICON_NAMES.includes(m[1])) ICON_NAMES.push(m[1])
const timing = existsSync(timingFile) ? JSON.parse(readFileSync(timingFile, 'utf8')) : standIn()
const logo = 'data:image/png;base64,' + readFileSync(path.join(ROOT, 'public', 'logos', 'gennoor-tech-horizontal-white_1200x410_email-signature.png')).toString('base64')
const film = makeFilm(spec, timing, { logo, icons: hasLucide() ? lucideIcons(ICON_NAMES) : await lucideSvgIcons(ICON_NAMES) })
const fontFiles = fontFileList()
const draw = (svg, width = 1080) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Inter' }, imageRendering: 0, shapeRendering: 2, textRendering: 1 }).render().asPng()
console.log(`${name}: ${timing.standIn ? 'stand-in timing' : 'voice timing'}, ${film.duration.toFixed(1)}s, theme ${spec.theme}`)

const out = path.join(WORK, 'really')
mkdirSync(out, { recursive: true })
if (timing.standIn) writeFileSync(path.join(out, `${name}.standin-timing.json`), JSON.stringify(timing))
writeFileSync(path.join(out, `${name}.events.json`), JSON.stringify({ film: name, duration: film.duration, events: film.events }, null, 1))

if (cmd === 'check') {
  // builds every frame's picture without drawing it: a scene that breaks shows up in seconds
  const frames = Math.round(film.duration * 30)
  for (let f = 0; f < frames; f++) film.frame(f / 30)
  console.log(`${name}: all ${frames} frames build`)
}

if (cmd === 'stills') {
  const dir = path.join(out, name)
  mkdirSync(dir, { recursive: true })
  spawnSync('sh', ['-c', `rm -f "${dir}"/*.png`])
  const shots = [['00-cover', null]]
  for (const [i, l] of film.lines.entries()) {
    const id = `${String(i + 1).padStart(2, '0')}-${l.id}`
    if (rest.includes('--more')) { shots.push([`${id}a`, l.start + 0.35]); shots.push([`${id}b`, l.start + (l.end - l.start) * 0.55]) }
    shots.push([id, Math.max(l.start + 0.1, l.end - 0.1)])
  }
  shots.push(['99-end', film.duration - 0.3])
  for (const [file, t] of shots) writeFileSync(path.join(dir, `${file}.png`), draw(t === null ? film.cover() : film.frame(t), 540))
  const r = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(dir, '*.png'),
    '-vf', `scale=270:480,tile=8x${Math.ceil(shots.length / 8)}:padding=6:color=black`, '-frames:v', '1', path.join(out, `${name}-sheet.jpg`)], { stdio: 'inherit' })
  if (r.status) throw new Error('contact sheet failed')
  console.log(`${shots.length} stills in ${dir}`)
}

if (cmd === 'film') {
  const FPS = 30
  const file = path.join(out, `${name}.silent.mp4`)
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  const frames = Math.round(film.duration * FPS)
  const started = Date.now()
  const [from = 0, to = frames] = (process.env.RANGE || '').split('-').filter(Boolean).map(Number)
  for (let f = from; f < Math.min(to, frames); f++) {
    const png = draw(film.frame(f / FPS))
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r))
    if (f % 300 === 0) console.log(`  ${f}/${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s`)
  }
  ff.stdin.end()
  await new Promise((r) => ff.on('close', r))
  writeFileSync(path.join(out, `${name}.cover.png`), draw(film.cover()))
  console.log(`${file}  ${film.duration.toFixed(1)}s, ${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s to draw`)
}
