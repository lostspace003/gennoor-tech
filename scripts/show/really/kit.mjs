/**
 * The drawing kit for the news Shorts: numbers, colours, words measured in the real fonts, and the small
 * illustrated things the scenes are built from (people, agents, keys, doors, coins, documents...).
 * Everything returns SVG markup in the 1080 x 1920 frame's own units. Nothing here knows about time:
 * a scene passes in how far along a movement is.
 */
import opentype from 'opentype.js'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

// ---------- numbers ----------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const lerp = (a, b, k) => a + (b - a) * k
export const n2 = (x) => Math.round(x * 100) / 100
export const ease = {
  out: (x) => 1 - Math.pow(1 - clamp(x), 3),
  in: (x) => Math.pow(clamp(x), 3),
  inOut: (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 },
  back: (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2) },
  elastic: (x) => { x = clamp(x); if (x === 0 || x === 1) return x; return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1 },
}
/** 0 before `a`, 1 after `a + d`, eased between. */
export const step = (t, a, d = 0.4, e = ease.out) => e((t - a) / d)
export const wave = (t, speed = 1, amp = 1, phase = 0) => Math.sin(t * speed * Math.PI * 2 + phase) * amp
export function rand(seed) { // a small steady random, the same on every frame
  let s = (seed * 9301 + 49297) % 233280
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
}

// ---------- colours ----------
const hx = (c) => { c = c.replace('#', ''); if (c.length === 3) c = [...c].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) }
const toHex = (r) => '#' + r.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
export const mix = (a, b, k) => { const x = hx(a), y = hx(b); return toHex(x.map((v, i) => lerp(v, y[i], clamp(k)))) }
export const lighten = (c, k) => mix(c, '#ffffff', k)
export const darken = (c, k) => mix(c, '#000000', k)
export const lum = (c) => { const [r, g, b] = hx(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const onColor = (c, dark = '#111111', light = '#ffffff') => (lum(c) > 0.42 ? dark : light)

// ---------- defs gathered while a frame is drawn ----------
let DEFS = new Map()
export function resetDefs() { DEFS = new Map() }
export function defsMarkup() { return [...DEFS.values()].join('') }
export function def(id, markup) { if (!DEFS.has(id)) DEFS.set(id, markup); return id }
/** A soft top-to-bottom gradient of one colour, as fill="url(#...)". */
export function grad(c, k = 0.14, dir = 'v') {
  const id = `g${dir}${c.replace('#', '')}${Math.round(k * 100)}`
  const [x2, y2] = dir === 'v' ? [0, 1] : [1, 0]
  def(id, `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${lighten(c, k)}"/><stop offset="1" stop-color="${darken(c, k * 0.8)}"/></linearGradient>`)
  return `url(#${id})`
}
export function grad2(a, b, dir = 'v') {
  const id = `h${dir}${a.replace('#', '')}${b.replace('#', '')}`
  const [x2, y2] = dir === 'v' ? [0, 1] : dir === 'd' ? [1, 1] : [1, 0]
  def(id, `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)
  return `url(#${id})`
}
export function radial(c, op = 0.6) {
  const id = `r${c.replace('#', '')}${Math.round(op * 100)}`
  def(id, `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${op}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`)
  return `url(#${id})`
}
export function shadow(op = 0.28, blur = 18, dy = 14) {
  const id = `s${Math.round(op * 100)}_${blur}_${dy}`
  def(id, `<filter id="${id}" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="#000" flood-opacity="${op}"/></filter>`)
  return `url(#${id})`
}
export function glow(c, blur = 16) {
  const id = `w${c.replace('#', '')}${blur}`
  def(id, `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${blur}" result="b"/><feFlood flood-color="${c}" flood-opacity="0.9"/><feComposite in2="b" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`)
  return `url(#${id})`
}
export function blurF(b = 8) { const id = `bl${b}`; def(id, `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${b}"/></filter>`); return `url(#${id})` }

// ---------- words, measured in the fonts that draw them ----------
export const FONT_FILES = {
  'DM Serif Display': { 400: 'DMSerifDisplay-Regular.ttf' },
  'Archivo Black': { 400: 'ArchivoBlack-Regular.ttf' },
  Poppins: { 500: 'Poppins-Medium.ttf', 600: 'Poppins-SemiBold.ttf', 900: 'Poppins-Black.ttf' },
  'Bebas Neue': { 400: 'BebasNeue-Regular.ttf' },
  Anton: { 400: 'Anton-Regular.ttf' },
  Barlow: { 500: 'Barlow-Medium.ttf', 600: 'Barlow-SemiBold.ttf' },
  'Barlow Condensed': { 800: 'BarlowCondensed-ExtraBold.ttf' },
  'Lilita One': { 400: 'LilitaOne-Regular.ttf' },
  'Abril Fatface': { 400: 'AbrilFatface-Regular.ttf' },
  'Chakra Petch': { 700: 'ChakraPetch-Bold.ttf' },
  VT323: { 400: 'VT323-Regular.ttf' },
  'Space Mono': { 400: 'SpaceMono-Regular.ttf', 700: 'SpaceMono-Bold.ttf' },
  Staatliches: { 400: 'Staatliches-Regular.ttf' },
  Audiowide: { 400: 'Audiowide-Regular.ttf' },
  'Instrument Serif': { 400: 'InstrumentSerif-Regular.ttf' },
  'Alfa Slab One': { 400: 'AlfaSlabOne-Regular.ttf' },
  Kalam: { 400: 'Kalam-Regular.ttf', 700: 'Kalam-Bold.ttf' },
  'Press Start 2P': { 400: 'PressStart2P-Regular.ttf' },
  Inter: { 400: 'Inter-Regular.otf', 500: 'Inter-Medium.otf', 600: 'Inter-SemiBold.otf', 700: 'Inter-Bold.otf', 800: 'Inter-ExtraBold.otf', 900: 'Inter-Black.otf' },
}
export const FONT_DIR = process.env.FONTS || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '.work', 'fonts')
const FONTS = new Map()
function fontOf(family, weight = 400) {
  const files = FONT_FILES[family]
  if (!files) throw new Error(`No font called ${family}`)
  const w = files[weight] ? weight : +Object.keys(files).sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0]
  const key = `${family}|${w}`
  if (!FONTS.has(key)) {
    const file = path.join(FONT_DIR, files[w])
    if (!existsSync(file)) throw new Error(`Missing font file ${file}: run "node render.mjs fonts"`)
    const buf = readFileSync(file)
    FONTS.set(key, opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)))
  }
  return FONTS.get(key)
}
export function fontFileList() {
  return Object.values(FONT_FILES).flatMap((o) => Object.values(o)).map((f) => path.join(FONT_DIR, f))
}
const MEASURED = new Map()
export function measure(text, family, size, weight = 400, spacing = 0) {
  const key = `${family}|${weight}|${text}`
  if (!MEASURED.has(key)) MEASURED.set(key, fontOf(family, weight).getAdvanceWidth(text, 1000, { kerning: true }) / 1000)
  return MEASURED.get(key) * size + spacing * size * Math.max(0, text.length - 1)
}
/** Breaks words into lines no wider than maxW. Words are strings or {w} objects (kept as they are). */
export function wrap(words, family, size, maxW, weight = 400, spacing = 0) {
  const space = measure(' ', family, size, weight)
  const lines = []
  let cur = [], width = 0
  for (const w of words) {
    const text = typeof w === 'string' ? w : w.w
    const ww = measure(text, family, size, weight, spacing)
    if (cur.length && width + space + ww > maxW) { lines.push({ words: cur, width }); cur = []; width = 0 }
    width += (cur.length ? space : 0) + ww
    cur.push(w)
  }
  if (cur.length) lines.push({ words: cur, width })
  return lines
}
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Text that fits a width: shrinks the size until every line fits in maxLines. Returns {lines,size}. */
export function fit(text, family, size, maxW, maxLines = 2, weight = 400, min = 18) {
  let s = size
  while (s > min) {
    const lines = wrap(text.split(/\s+/), family, s, maxW, weight)
    if (lines.length <= maxLines && lines.every((l) => l.width <= maxW)) return { lines, size: s }
    s -= 2
  }
  return { lines: wrap(text.split(/\s+/), family, min, maxW, weight), size: min }
}
/** Plain text lines drawn left, centre or right of x. */
export function textBlock(text, { x = 0, y = 0, family = 'Inter', size = 32, weight = 400, fill = '#111', maxW = 600, maxLines = 3, lh = 1.18, anchor = 'start', spacing = 0, op = 1, upper = false }) {
  const t = upper ? String(text).toUpperCase() : String(text)
  const { lines, size: s } = fit(t, family, size, maxW, maxLines, weight)
  const ls = spacing ? ` letter-spacing="${n2(spacing * s)}"` : ''
  return lines.map((l, i) => `<text x="${n2(x)}" y="${n2(y + i * s * lh)}" font-family="${family}" font-weight="${weight}" font-size="${s}" fill="${fill}" text-anchor="${anchor}"${ls}${op < 1 ? ` opacity="${n2(op)}"` : ''}>${esc(l.words.join(' '))}</text>`).join('')
}
export function txt(x, y, s, { family = 'Inter', size = 30, weight = 600, fill = '#111', anchor = 'middle', spacing = 0, op = 1 } = {}) {
  return `<text x="${n2(x)}" y="${n2(y)}" font-family="${family}" font-weight="${weight}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${n2(spacing * size)}"` : ''}${op < 1 ? ` opacity="${n2(op)}"` : ''}>${esc(s)}</text>`
}

// ---------- groups ----------
export function g(inner, { x = 0, y = 0, s = 1, r = 0, op = 1, filter = '', sx = null } = {}) {
  if (op <= 0.001) return ''
  const tr = [x || y ? `translate(${n2(x)} ${n2(y)})` : '', r ? `rotate(${n2(r)})` : '', sx !== null ? `scale(${n2(sx)} ${n2(s)})` : s !== 1 ? `scale(${n2(s)})` : ''].filter(Boolean).join(' ')
  return `<g${tr ? ` transform="${tr}"` : ''}${op < 1 ? ` opacity="${n2(op)}"` : ''}${filter ? ` filter="${filter}"` : ''}>${inner}</g>`
}
export const rect = (x, y, w, h, r, fill, extra = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(Math.max(0, w))}" height="${n2(Math.max(0, h))}" rx="${n2(r)}" fill="${fill}" ${extra}/>`
export const circle = (x, y, r, fill, extra = '') => `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(Math.max(0, r))}" fill="${fill}" ${extra}/>`
export const line = (x1, y1, x2, y2, stroke, w = 4, extra = '') => `<line x1="${n2(x1)}" y1="${n2(y1)}" x2="${n2(x2)}" y2="${n2(y2)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`
export const pathD = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`

// ---------- lucide icons, drawn as strokes ----------
let ICONS = {}
export function setIcons(icons) { ICONS = icons }
export function icon(name, x, y, size, color, sw = 2) {
  const body = ICONS[name]
  if (!body) return ''
  return `<g transform="translate(${n2(x - size / 2)} ${n2(y - size / 2)}) scale(${n2(size / 24)})" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
}

// ---------- the things scenes are made of (each drawn around its own origin) ----------
/** A person, feet at (0,0), h tall. */
export function person(h, col, { ghost = false, op = 1, wave: wv = 0, head = null } = {}) {
  const r = h * 0.16, bw = h * 0.5, top = -h * 0.6
  const body = `M ${-bw / 2} 0 L ${-bw / 2} ${top + bw * 0.42} Q ${-bw / 2} ${top} 0 ${top} Q ${bw / 2} ${top} ${bw / 2} ${top + bw * 0.42} L ${bw / 2} 0 Z`
  if (ghost) return g(`<path d="${body}" fill="none" stroke="${col}" stroke-width="${n2(h * 0.025)}" stroke-dasharray="${n2(h * 0.05)} ${n2(h * 0.04)}"/>` + circle(0, -h + r, r, 'none', `stroke="${col}" stroke-width="${n2(h * 0.025)}" stroke-dasharray="${n2(h * 0.05)} ${n2(h * 0.04)}"`), { op })
  return g(pathD(body, grad(col, 0.12)) + (head || circle(0, -h + r + wv, r, grad(col, 0.1))), { op })
}
/** An AI agent: a rounded head with an aerial and two eyes, body below, feet at (0,0). */
export function robot(h, col, { eye = '#7CF5FF', op = 1, blink = 0, look = 0, glowEye = true } = {}) {
  const hw = h * 0.46, hh = h * 0.34, top = -h
  const bw = h * 0.52, btop = -h * 0.56
  const eyeH = n2(Math.max(1.5, h * 0.06 * (1 - blink)))
  const ex = h * 0.1
  return g(
    line(0, top - h * 0.02, 0, top - h * 0.12, darken(col, 0.2), h * 0.025) + circle(0, top - h * 0.13, h * 0.04, eye) +
    rect(-bw / 2, btop, bw, -btop, h * 0.12, grad(col, 0.12)) +
    rect(-bw * 0.2, btop + h * 0.12, bw * 0.4, h * 0.14, h * 0.04, darken(col, 0.18)) +
    rect(-hw / 2, top, hw, hh, h * 0.1, grad(col, 0.16)) +
    rect(-hw / 2 + h * 0.05, top + h * 0.06, hw - h * 0.1, hh - h * 0.12, h * 0.07, darken(col, 0.55)) +
    `<rect x="${n2(-ex - h * 0.04 + look * h * 0.04)}" y="${n2(top + hh / 2 - eyeH / 2)}" width="${n2(h * 0.08)}" height="${eyeH}" rx="${n2(h * 0.03)}" fill="${eye}"${glowEye ? ` filter="${glow(eye, h * 0.02)}"` : ''}/>` +
    `<rect x="${n2(ex - h * 0.04 + look * h * 0.04)}" y="${n2(top + hh / 2 - eyeH / 2)}" width="${n2(h * 0.08)}" height="${eyeH}" rx="${n2(h * 0.03)}" fill="${eye}"${glowEye ? ` filter="${glow(eye, h * 0.02)}"` : ''}/>`,
    { op })
}
/** A sheet of paper, top-left at (0,0). */
export function paper(w, h, { fill = '#fff', ink = '#1a1a1a', title = '', lines = 5, hot = -1, hotCol = '#e11', stamp = '', stampCol = '#c00', stampK = 1, fold = true, family = 'Inter', lineW = null } = {}) {
  let s = rect(0, 0, w, h, 14, fill, `filter="${shadow(0.22, 14, 10)}"`)
  if (fold) s += pathD(`M ${w - 46} 0 L ${w} 46 L ${w - 46} 46 Z`, darken(fill, 0.08))
  let y = 54
  if (title) { s += txt(36, y + 8, title, { family, size: 34, weight: 700, fill: ink, anchor: 'start' }); y += 52 }
  for (let i = 0; i < lines; i++) {
    const lw = (lineW ? lineW[i % lineW.length] : [0.82, 0.68, 0.76, 0.58, 0.72, 0.64][i % 6]) * (w - 72)
    s += rect(36, y + i * 34, lw, 14, 7, i === hot ? hotCol : mix(ink, fill, 0.82))
  }
  if (stamp && stampK > 0) {
    const k = ease.back(stampK)
    s += g(rect(-170, -48, 340, 96, 12, 'none', `stroke="${stampCol}" stroke-width="8"`) + txt(0, 20, stamp, { family: 'Inter', size: 50, weight: 900, fill: stampCol, spacing: 0.06 }), { x: w / 2, y: h * 0.62, r: -12, s: lerp(1.8, 1, k), op: clamp(stampK * 3) })
  }
  return s
}
export function key(len, col, { teeth = 3, glowC = null } = {}) {
  const r = len * 0.2
  return g(circle(0, 0, r, grad(col, 0.2)) + circle(0, 0, r * 0.42, 'rgba(0,0,0,0.35)') +
    rect(r * 0.8, -len * 0.045, len - r * 0.8, len * 0.09, len * 0.03, grad(col, 0.2)) +
    Array.from({ length: teeth }, (_, i) => rect(len - (i + 1) * len * 0.11, len * 0.04, len * 0.06, len * (0.08 + (i % 2) * 0.05), 3, darken(col, 0.06))).join(''),
  { filter: glowC ? glow(glowC, 10) : '' })
}
export function padlock(s, col, { open = 0, crack = 0, body = null, shackle = null, glyphs = '' } = {}) {
  const w = s, h = s * 0.8, sh = s * 0.32
  const lift = open * s * 0.22
  const shCol = shackle || darken(col, 0.25)
  let o = `<path d="M ${-w * 0.3} ${-h * 0.05 - lift} L ${-w * 0.3} ${-h * 0.32 - lift} A ${w * 0.3} ${w * 0.3} 0 0 1 ${w * 0.3} ${-h * 0.32 - lift} L ${w * 0.3} ${-h * 0.05 - lift * (1 - open * 0.0) - (open ? 0 : 0)}" fill="none" stroke="${shCol}" stroke-width="${n2(sh * 0.42)}" stroke-linecap="round"/>`
  o += rect(-w / 2, -h * 0.08, w, h * 0.8, s * 0.1, body || grad(col, 0.16), `filter="${shadow(0.25, 16, 12)}"`)
  o += glyphs
  o += circle(0, h * 0.25, s * 0.07, darken(col, 0.45)) + rect(-s * 0.025, h * 0.27, s * 0.05, s * 0.14, 3, darken(col, 0.45))
  if (crack > 0) {
    const pts = [[-0.05, -0.08], [0.06, 0.08], [-0.04, 0.2], [0.08, 0.36], [-0.02, 0.5], [0.07, 0.72]]
    const n = Math.max(2, Math.round(pts.length * crack))
    o += `<polyline points="${pts.slice(0, n).map(([a, b]) => `${n2(a * w)},${n2(b * h)}`).join(' ')}" fill="none" stroke="#ffffff" stroke-width="${n2(s * 0.018)}" stroke-linejoin="round"/>`
    o += `<polyline points="${pts.slice(0, n).map(([a, b]) => `${n2(a * w + 3)},${n2(b * h + 2)}`).join(' ')}" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="${n2(s * 0.012)}" stroke-linejoin="round"/>`
  }
  return o
}
/** A door in its frame, bottom-left at (0,0); open 0..1 swings it, light spills out. */
export function door(w, h, col, { open = 0, light = '#FFB547', frame = '#000' } = {}) {
  let o = rect(-10, -h - 10, w + 20, h + 10, 6, darken(frame, 0.1))
  o += rect(0, -h, w, h, 4, open > 0.02 ? light : darken(col, 0.4))
  if (open > 0.02) o += `<polygon points="0,0 ${w},0 ${w + 160 * open},${60} ${-160 * open},${60}" fill="${light}" opacity="${n2(0.35 * open)}"/>`
  const dw = w * (1 - open * 0.82)
  o += `<polygon points="0,${-h} ${n2(dw)},${n2(-h + open * 26)} ${n2(dw)},${n2(-open * 26)} 0,0" fill="${grad(col, 0.12)}"/>`
  o += circle(dw - w * 0.14 * (1 - open * 0.7), -h * 0.48, w * 0.05, darken(col, 0.5))
  return o
}
export function coin(r, col, { label = '' } = {}) {
  return circle(0, r * 0.12, r, darken(col, 0.35)) + circle(0, 0, r, grad(col, 0.22)) + circle(0, 0, r * 0.72, 'none', `stroke="${darken(col, 0.15)}" stroke-width="${n2(r * 0.08)}"`) +
    (label ? txt(0, r * 0.32, label, { size: r * 0.9, weight: 900, fill: darken(col, 0.4) }) : '')
}
export function bubble(text, { w = 520, side = 'left', fill = '#fff', ink = '#111', family = 'Inter', size = 40, weight = 600, tail = true } = {}) {
  const lines = wrap(text.split(/\s+/), family, size, w - 64, weight)
  const bw = Math.min(w, Math.max(...lines.map((l) => l.width)) + 64), bh = lines.length * size * 1.25 + 44
  const x0 = side === 'left' ? 0 : -bw
  let o = rect(x0, 0, bw, bh, 32, fill, `filter="${shadow(0.18, 12, 8)}"`)
  if (tail) o += side === 'left' ? pathD(`M ${x0 + 18} ${bh - 26} L ${x0 - 14} ${bh + 6} L ${x0 + 46} ${bh - 8} Z`, fill) : pathD(`M ${-18} ${bh - 26} L ${14} ${bh + 6} L ${-46} ${bh - 8} Z`, fill)
  o += lines.map((l, i) => txt(x0 + 32, 22 + size * 0.95 + i * size * 1.25, l.words.join(' '), { family, size, weight, fill: ink, anchor: 'start' })).join('')
  return { svg: o, w: bw, h: bh }
}
export function folder(s, col, { label = '' } = {}) {
  return pathD(`M 0 ${s * 0.12} Q 0 0 ${s * 0.1} 0 L ${s * 0.38} 0 L ${s * 0.46} ${s * 0.1} L ${s * 0.9} ${s * 0.1} Q ${s} ${s * 0.1} ${s} ${s * 0.2} L ${s} ${s * 0.72} Q ${s} ${s * 0.8} ${s * 0.9} ${s * 0.8} L ${s * 0.1} ${s * 0.8} Q 0 ${s * 0.8} 0 ${s * 0.7} Z`, grad(col, 0.14)) +
    rect(0, s * 0.2, s, s * 0.6, s * 0.08, lighten(col, 0.08)) + (label ? txt(s / 2, s * 0.6, label, { size: s * 0.16, weight: 700, fill: darken(col, 0.6) }) : '')
}
export function clockFace(r, hour, minute, { face = '#fff', ink = '#111', hand = '#e33', ticks = true } = {}) {
  let o = circle(0, 0, r, face, `filter="${shadow(0.2, 12, 8)}"`) + circle(0, 0, r, 'none', `stroke="${ink}" stroke-width="${n2(r * 0.06)}"`)
  if (ticks) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; o += line(Math.sin(a) * r * 0.78, -Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.88, -Math.cos(a) * r * 0.88, ink, r * 0.04) }
  const ha = ((hour % 12) + minute / 60) / 12 * Math.PI * 2, ma = minute / 60 * Math.PI * 2
  o += line(0, 0, Math.sin(ha) * r * 0.48, -Math.cos(ha) * r * 0.48, ink, r * 0.07) + line(0, 0, Math.sin(ma) * r * 0.72, -Math.cos(ma) * r * 0.72, hand, r * 0.045) + circle(0, 0, r * 0.06, hand)
  return o
}
export function phone(w, h, { body = '#111', screen = '#fff', inner = '' } = {}) {
  return rect(-w / 2, 0, w, h, w * 0.12, body, `filter="${shadow(0.35, 24, 18)}"`) + rect(-w / 2 + 16, 16, w - 32, h - 32, w * 0.1, screen) +
    rect(-w * 0.14, 30, w * 0.28, 22, 11, body) + inner
}
export function windowCard(w, h, { fill = '#fff', bar = '#e5e7eb', title = '', ink = '#111', dots = true } = {}) {
  let o = rect(0, 0, w, h, 22, fill, `filter="${shadow(0.24, 16, 12)}"`) + `<path d="M 0 22 Q 0 0 22 0 L ${w - 22} 0 Q ${w} 0 ${w} 22 L ${w} 56 L 0 56 Z" fill="${bar}"/>`
  if (dots) o += ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => circle(30 + i * 28, 28, 9, c)).join('')
  if (title) o += txt(dots ? 120 : 24, 38, title, { size: 26, weight: 700, fill: ink, anchor: 'start' })
  return o
}
export function check(s, col, k = 1) { // a round tick badge
  const t = ease.back(k)
  return g(circle(0, 0, s / 2, col, `filter="${shadow(0.25, 8, 5)}"`) + `<path d="M ${-s * 0.2} 0 L ${-s * 0.04} ${s * 0.16} L ${s * 0.22} ${-s * 0.14}" fill="none" stroke="#fff" stroke-width="${n2(s * 0.1)}" stroke-linecap="round" stroke-linejoin="round"/>`, { s: t, op: clamp(k * 3) })
}
export function cross(s, col, k = 1) {
  const t = ease.back(k)
  return g(circle(0, 0, s / 2, col, `filter="${shadow(0.25, 8, 5)}"`) + line(-s * 0.17, -s * 0.17, s * 0.17, s * 0.17, '#fff', s * 0.1) + line(s * 0.17, -s * 0.17, -s * 0.17, s * 0.17, '#fff', s * 0.1), { s: t, op: clamp(k * 3) })
}
export function cursor(col = '#fff', label = '', { labelBg = '#111', labelInk = '#fff', s = 1 } = {}) {
  let o = `<path d="M 0 0 L 0 54 L 14 41 L 25 64 L 35 59 L 24 37 L 43 37 Z" fill="${col}" stroke="${darken(col, 0.6)}" stroke-width="3" stroke-linejoin="round" filter="${shadow(0.3, 6, 4)}"/>`
  if (label) { const w = measure(label, 'Inter', 26, 700) + 32; o += rect(30, 58, w, 44, 22, labelBg) + txt(30 + w / 2, 89, label, { size: 26, weight: 700, fill: labelInk }) }
  return g(o, { s })
}
export function server(w, h, col, { lights = '#39FF88', on = 1, t = 0, units = 4 } = {}) {
  let o = rect(0, 0, w, h, 18, grad(col, 0.12), `filter="${shadow(0.3, 16, 12)}"`)
  const uh = (h - 40) / units
  for (let i = 0; i < units; i++) {
    o += rect(20, 20 + i * uh, w - 40, uh - 12, 10, darken(col, 0.3))
    for (let j = 0; j < 3; j++) { const blink = on * (0.4 + 0.6 * ((Math.sin(t * 7 + i * 1.7 + j * 2.3) + 1) / 2)); o += circle(w - 60 + j * 0 - j * 30, 20 + i * uh + (uh - 12) / 2, 7, mix(darken(col, 0.4), lights, blink)) }
    o += rect(40, 20 + i * uh + (uh - 12) / 2 - 4, w * 0.4, 8, 4, darken(col, 0.45))
  }
  return o
}
export function shieldShape(s, col, { tick = 0 } = {}) {
  return pathD(`M 0 ${-s * 0.5} L ${s * 0.42} ${-s * 0.34} L ${s * 0.42} ${s * 0.02} Q ${s * 0.42} ${s * 0.36} 0 ${s * 0.55} Q ${-s * 0.42} ${s * 0.36} ${-s * 0.42} ${s * 0.02} L ${-s * 0.42} ${-s * 0.34} Z`, grad(col, 0.16), `filter="${shadow(0.25, 14, 10)}"`) +
    (tick > 0 ? `<path d="M ${-s * 0.17} 0 L ${-s * 0.03} ${s * 0.14} L ${s * 0.2} ${-s * 0.14}" fill="none" stroke="#fff" stroke-width="${n2(s * 0.08)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${n2(s * 0.62)}" stroke-dashoffset="${n2(s * 0.62 * (1 - ease.out(tick)))}"/>` : '')
}
export function hazard(w, h, a = '#FFD60A', b = '#111') {
  const id = def(`hz${a.replace('#', '')}${b.replace('#', '')}`, `<pattern id="hz${a.replace('#', '')}${b.replace('#', '')}" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="40" height="40" fill="${a}"/><rect width="20" height="40" fill="${b}"/></pattern>`)
  return rect(0, 0, w, h, 6, `url(#${id})`)
}
export function building(s, col, { lit = 1, win = '#FFE08A' } = {}) {
  let o = rect(-s * 0.4, -s, s * 0.8, s, s * 0.04, grad(col, 0.1)) + pathD(`M ${-s * 0.48} ${-s} L 0 ${-s * 1.22} L ${s * 0.48} ${-s} Z`, darken(col, 0.12))
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o += rect(-s * 0.3 + j * s * 0.22, -s * 0.86 + i * s * 0.24, s * 0.14, s * 0.15, 3, mix(darken(col, 0.4), win, lit))
  return o
}
export function appIcon(s, col, glyph, ink = '#fff') {
  return rect(-s / 2, -s / 2, s, s, s * 0.26, grad(col, 0.18), `filter="${shadow(0.22, 10, 8)}"`) + icon(glyph, 0, 0, s * 0.52, ink, 2.4)
}
export function gaugeArc(r, v, { track = '#ddd', fill = '#e33', w = 34, from = -120, to = 120 } = {}) {
  const pt = (deg, rr) => [Math.sin(deg * Math.PI / 180) * rr, -Math.cos(deg * Math.PI / 180) * rr]
  const arc = (a, b, col) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `<path d="M ${n2(x1)} ${n2(y1)} A ${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${n2(x2)} ${n2(y2)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>` }
  return arc(from, to, track) + (v > 0.002 ? arc(from, from + (to - from) * clamp(v), fill) : '')
}
export function ring(r, v, { track = '#ddd', fill = '#e33', w = 40 } = {}) {
  const c = 2 * Math.PI * r
  return circle(0, 0, r, 'none', `stroke="${track}" stroke-width="${w}"`) + `<circle cx="0" cy="0" r="${r}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-dasharray="${n2(c * clamp(v))} ${n2(c)}" stroke-linecap="${v > 0.995 ? 'butt' : 'round'}" transform="rotate(-90)"/>`
}
export function wallet(s, col, { open = 0 } = {}) {
  return rect(-s / 2, -s * 0.36, s, s * 0.72, s * 0.1, grad(col, 0.14), `filter="${shadow(0.3, 16, 12)}"`) +
    rect(-s / 2, -s * 0.36 - open * s * 0.08, s * 0.92, s * 0.16, s * 0.06, lighten(col, 0.12)) +
    rect(s * 0.18, -s * 0.12, s * 0.36, s * 0.24, s * 0.06, darken(col, 0.18)) + circle(s * 0.3, 0, s * 0.045, lighten(col, 0.5))
}
export function moon(r, col, bg) { return circle(0, 0, r, col) + circle(r * 0.42, -r * 0.28, r * 0.86, bg) }
export function sunShape(r, col) {
  let o = circle(0, 0, r, col)
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; o += line(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, Math.cos(a) * r * 1.65, Math.sin(a) * r * 1.65, col, r * 0.16) }
  return o
}
export function eyeShape(w, col, { open = 1, pupil = '#111', irisCol = '#2563EB', look = 0 } = {}) {
  const h = w * 0.55 * open
  return `<path d="M ${-w / 2} 0 Q 0 ${-h} ${w / 2} 0 Q 0 ${h} ${-w / 2} 0 Z" fill="${col}" filter="${shadow(0.2, 10, 6)}"/>` +
    (open > 0.15 ? `<clipPath id="ec${Math.round(w)}"><path d="M ${-w / 2} 0 Q 0 ${-h} ${w / 2} 0 Q 0 ${h} ${-w / 2} 0 Z"/></clipPath><g clip-path="url(#ec${Math.round(w)})">${circle(look * w * 0.12, 0, w * 0.2, irisCol)}${circle(look * w * 0.12, 0, w * 0.09, pupil)}${circle(look * w * 0.12 + w * 0.05, -w * 0.05, w * 0.03, '#fff')}</g>` : '')
}
export function hand(s, col) { // a pointing hand, finger tip at (0,0) pointing up
  return g(pathD(`M -14 0 Q -14 -10 0 -10 Q 14 -10 14 0 L 14 70 L 40 62 Q 56 60 60 74 L 64 120 Q 66 160 40 178 L -20 178 Q -50 170 -56 140 L -64 96 Q -66 82 -52 80 Q -40 80 -36 92 L -30 110 L -14 112 Z`, grad(col, 0.14), `filter="${shadow(0.25, 10, 8)}"`), { s: s / 180, y: s * 0.06 })
}
export function scene(inner) { return inner }
