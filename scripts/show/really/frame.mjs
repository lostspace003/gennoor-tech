/**
 * Draws one frame of a news Short as SVG (1080 x 1920), as a pure function of the time.
 * The look comes from themes.mjs, the illustrated objects from scenes.mjs, the words and their times from the
 * narration and house_voice.py's timing. render.mjs turns frames into pictures and film.
 *
 * Layout, top to bottom: the series chip; the words, built up phrase by phrase as they are spoken; the picture,
 * which changes with the story; the source. Then the question on its own coloured page, then the end: what the
 * course is called, that it is on the Gennoor Tech channel, Subscribe, and the playlist.
 */
import * as K from './kit.mjs'
import { THEMES } from './themes.mjs'
import { SCENES } from './scenes.mjs'

import { moreVis } from './vis-more.mjs'
import { moreVis2 } from './vis-more2.mjs'
import { explainVis } from './vis-explain.mjs'
const { clamp, lerp, ease, step, mix, n2, esc, g, rect, circle, line, txt, measure, wrap, grad, grad2, radial, shadow, glow } = K
export const W = 1080, H = 1920
const TEXT_X = 72, TEXT_Y = 246, TEXT_W = 920, VIS_Y = 690, VIS_H = 760, SRC_Y = 1468

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9%$.,]/g, '').replace(/[.,]+$/, '')

export function makeFilm(spec, timing, { logo, icons = {} }) {
  const th = THEMES[spec.theme]
  if (!th) throw new Error(`No theme called ${spec.theme}`)
  K.setIcons(icons)
  const light = K.lum(th.bg[0]) > 0.4
  const darkInk = K.lum(th.dark[0]) < 0.25 ? '#F6F4F0' : th.ink
  const L = spec.lines.map((ln, i) => {
    const tm = timing.lines.find((x) => x.id === ln.id)
    if (!tm) throw new Error(`No timing for line ${ln.id}`)
    return { ...ln, ...tm, i, closing: ln.end === true }
  })
  const qIdx = L.findIndex((l) => l.style === 'question')
  const endIdx = L.findIndex((l) => l.closing)
  const D = timing.duration
  // a line without a picture keeps the one before it; the same picture over several lines keeps moving
  let last = null
  for (const l of L) { if (l.vis) last = l.vis; else l.vis = last; l.visKey = JSON.stringify(l.vis) }
  for (const l of L) {
    let a = l.i
    while (a > 0 && L[a - 1].visKey === l.visKey && L[a - 1].i < (qIdx < 0 ? 1e9 : qIdx)) a--
    let b = l.i
    while (b < L.length - 1 && L[b + 1].visKey === l.visKey && b + 1 < (qIdx < 0 ? 1e9 : qIdx)) b++
    l.visStart = L[a].start
    l.visEnd = L[b].end + (L[b + 1] ? L[b + 1].start - L[b].end : 0)
  }
  // a time inside a picture can be given as a line's start ("line": "l02") plus seconds
  const atOf = (l, x) => (x && typeof x === 'object' ? (x.line ? (L.find((y) => y.id === x.line)?.start ?? l.visStart) - l.visStart : 0) + (x.at || 0) : x || 0)
  for (const l of L) {
    if (!l.vis) continue
    l.vis = JSON.parse(JSON.stringify(l.vis))
    for (const m of l.vis.msgs || []) m.at = atOf(l, m.at)
    if (l.vis.button) { const b = l.vis.button; b.at = atOf(l, b.at); if (b.onLine) b.onAt = atOf(l, { line: b.onLine, at: b.onAt || 0 }); else b.onAt = atOf(l, b.onAt) }
    if (l.vis.marks) l.vis.marks = l.vis.marks.map((m) => ({ ...m, at: atOf(l, m.at) }))
    for (const k of ['afterAt', 'moreAt', 'factAt', 'timerAt']) if (l.vis[k] !== undefined) l.vis[k] = atOf(l, l.vis[k])
    // and anywhere deeper (items, entries, cards, their lines): every { line, at } becomes seconds
    const walk = (o) => { for (const [k, x] of Object.entries(o)) { if (x && typeof x === 'object') { if (typeof x.line === 'string' && !Array.isArray(x)) o[k] = atOf(l, x); else walk(x) } } }
    walk(l.vis)
  }


  // ---------- words: phrases, and pages that fit ----------
  function phrases(words) {
    const out = []
    let cur = []
    for (const w of words) {
      cur.push(w)
      const s = cur.map((x) => x.w).join(' ')
      if (cur.length >= 3 || s.length >= 18 || /[.,:;?!]$/.test(w.w)) { out.push(cur); cur = [] }
    }
    if (cur.length) out.push(cur)
    return out
  }
  const fam = th.display, dw = th.dw || 400
  const shown = (s) => (th.upper ? s.toUpperCase() : s)
  for (const l of L) {
    const hook = l.i === 0
    const size0 = l.i >= endIdx && endIdx >= 0 ? Math.round(th.dsize * 0.72) : l.style === 'question' ? th.dsize : hook ? th.hook : th.dsize
    const maxLines = l.i >= endIdx && endIdx >= 0 ? 3 : 4
    const keys = new Set((l.key || []).map(norm))
    const words = l.words.map((w) => ({ ...w, w: w.w, key: keys.has(norm(w.w)) }))
    const groups = phrases(words)
    groups.forEach((gr, gi) => gr.forEach((w) => { w.g = gi; w.gStart = gr[0].start }))
    const pages = []
    let cur = []
    const room = (size) => Math.min(maxLines, Math.floor((VIS_Y - 24 - TEXT_Y) / (size * 1.06)))
    const fits = (ws, size) => K.wrap(ws.map((w) => shown(w.w)), fam, size, TEXT_W, dw).length <= room(size)
    let size = size0
    // the whole line on one page if it fits at a size not much smaller than the house size
    while (!fits(words, size) && size > size0 * 0.84) size -= 2
    if (fits(words, size)) pages.push(words)
    else {
      size = size0
      for (const gr of groups) {
        if (cur.length && !fits([...cur, ...gr], size)) { pages.push(cur); cur = [] }
        cur.push(...gr)
      }
      if (cur.length) pages.push(cur)
    }
    l.pages = pages.map((ws) => {
      const lines = K.wrap(ws.map((w) => shown(w.w)), fam, size, TEXT_W, dw)
      let k = 0
      const placed = lines.map((ln, li) => { let x = 0; return ln.words.map((s) => { const w = ws[k++]; const o = { ...w, s, x, li }; x += measure(s, fam, size, dw) + measure(' ', fam, size, dw); return o }) }).flat()
      return { start: ws[0].start, words: placed, size, lines: lines.length }
    })
  }

  // ---------- sounds: when each thing happens, for finish.py ----------
  const events = []
  const ev = (t, kind, gain = 1) => { if (t >= 0 && t <= D) events.push({ t: +t.toFixed(3), kind, gain }) }
  L.forEach((l, i) => {
    if (i >= (qIdx < 0 ? L.length : qIdx)) return
    const prev = L[i - 1]
    if (i > 0 && prev.visKey !== l.visKey) ev(l.start - 0.12, 'whoosh', 0.8)
    if (l.mood === 'dark' && !(prev && prev.mood === 'dark')) ev(l.start, 'boom', 1)
    for (const p of l.pages) for (const w of p.words) if (w.gStart === w.start && w.g > 0) ev(w.start, 'blip', 0.35)
    if (l.visStart === l.start && l.vis) {
      const v = l.vis, s0 = l.start
      if (v.kind === 'count') { const cd = countDur(v); for (let x = 0; x < cd; x += 0.075) ev(s0 + 0.15 + x, 'tick', 0.5); ev(s0 + 0.15 + cd, 'ding', 0.9) }
      if (v.kind === 'stamp') ev(s0 + 0.08, 'stamp', 1)
      if (v.kind === 'rows') v.rows.forEach((_, ri) => ev(s0 + rowAt(v, ri, l.visEnd - l.visStart), 'tick', 0.8))
      if (v.kind === 'chat') (v.msgs || []).forEach((m) => { ev(s0 + m.at, 'pop', 1); if (m.from === 'bot') ev(s0 + m.at - 0.6, 'type', 0.6) })
      if (v.kind === 'bars') ev(s0 + 0.1, 'swell', 0.8)
      if (v.kind === 'forecast') { ev(s0 + 0.1, 'riser', 0.6); ev(s0 + 1.45, 'ding', 0.9) }
      if (v.kind === 'quote') ev(s0 + 0.05, 'paper', 0.8)
      if (v.kind === 'timeline') ev(s0 + 0.2, 'swell', 0.7)
      if (v.kind === 'versus') { if (v.show === 'fact') { ev(s0 + 0.1, 'stamp', 0.8); ev(s0 + 0.55, 'ding', 0.9) } else ev(s0 + 0.1, 'stamp', 1) }
      if (v.kind === 'quiz') { (v.options || []).forEach((_, oi) => ev(s0 + 0.5 + oi * 0.35, 'tick', 0.8)); if (v.timer) for (let x = 0; x < v.timer; x += 1) ev(s0 + (v.timerAt ?? 1.9) + x, 'tick', 0.5) }
      if (v.kind === 'compare') { ev(s0 + 0.1, 'swell', 0.6); ev(s0 + (v.afterAt ?? 0.9), 'ding', 0.9) }
      if (v.kind === 'diagram') {
        for (const n of v.nodes || []) { ev(s0 + (n.at || 0), 'pop', 0.7); for (const st of n.states || []) ev(s0 + st.at, 'tick', 0.8) }
        for (const lk of v.links || []) ev(s0 + (lk.at || 0), 'whoosh', 0.35)
        for (const tk of v.tokens || []) ev(s0 + (tk.at || 0), 'blip', 0.6)
        for (const m of v.marks || []) ev(s0 + (m.at || 0), m.kind === 'check' ? 'ding' : m.kind === 'cross' ? 'stamp' : 'tick', m.kind === 'cross' ? 0.7 : 0.8)
      }
      if (v.kind === 'recap') (v.items || []).forEach((it, ri) => ev(s0 + (it.at ?? 0.2 + ri * 0.9), 'pop', 0.9))
      if (v.kind === 'jobcard') { (v.less || []).forEach((_, ri) => ev(s0 + 0.6 + ri * 0.4, 'tick', 0.6)); (v.more || []).forEach((_, ri) => ev(s0 + (v.moreAt ?? 1.8) + ri * 0.4, 'pop', 0.9)) }
    }
    for (const [kind, at, gain] of l.sfx || []) ev(l.start + at, kind, gain ?? 1)
  })
  if (qIdx >= 0) { ev(L[qIdx].start - 1.1, 'riser', 0.9); ev(L[qIdx].start, 'whoosh', 1) }
  if (endIdx >= 0) {
    ev(L[endIdx].start, 'chime', 1)
    const fin = L[endIdx + 1]
    if (fin) {
      const tap = tapTime(fin)
      ev(tap, 'click', 1); ev(tap + 0.12, 'bell', 0.9)
      ev(playTime(fin), 'whoosh', 0.7)
    }
  }
  events.sort((a, b) => a.t - b.t)
  function tapTime(fin) { const w = fin.words.find((x) => /^subscribe/i.test(x.w)); return (w ? w.start : fin.start) + 0.35 }
  function playTime(fin) { const w = fin.words.find((x) => /playlist/i.test(x.w)); return w ? w.start : fin.start + 1.6 }

  // ---------- the background ----------
  function background(t, moodK, qK) {
    const b0 = mix(mix(th.bg[0], th.dark[0], moodK), th.qbg[0], qK), b1 = mix(mix(th.bg[1], th.dark[1], moodK), th.qbg[1], qK)
    let o = `<rect width="${W}" height="${H}" fill="${grad2(b0, b1, 'v')}"/>`
    const pc = mix(mix(th.pat, K.lum(th.dark[0]) < 0.25 ? '#FFFFFF' : th.pat, moodK), th.qink, qK)
    const op = th.patOp * (1 - qK * 0.4)
    o += pattern(th.pattern, t, pc, op)
    // a soft light behind the picture, and a darker edge
    o += `<ellipse cx="540" cy="1080" rx="620" ry="520" fill="${radial(light ? '#FFFFFF' : th.acc, light ? 0.55 : 0.16)}" opacity="${n2(1 - qK)}"/>`
    o += `<rect width="${W}" height="${H}" fill="${vignette()}"/>`
    return o
  }
  function vignette() {
    return `url(#${K.def('vig', `<radialGradient id="vig" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${light ? 0.1 : 0.42}"/></radialGradient>`)})`
  }
  function pattern(kind, t, col, op) {
    const id = `pat-${kind}`
    const dx = n2((t * 14) % 240), dy = n2((t * 9) % 240)
    if (kind === 'grid') { K.def(id, `<pattern id="${id}" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M 80 0 L 0 0 0 80" fill="none" stroke="${col}" stroke-width="2"/></pattern>`) }
    else if (kind === 'rules') { K.def(id, `<pattern id="${id}" width="1080" height="64" patternUnits="userSpaceOnUse"><rect y="62" width="1080" height="2" fill="${col}"/></pattern>`) }
    else if (kind === 'dots') { K.def(id, `<pattern id="${id}" width="48" height="48" patternUnits="userSpaceOnUse"><circle cx="24" cy="24" r="3" fill="${col}"/></pattern>`) }
    else if (kind === 'diag') { K.def(id, `<pattern id="${id}" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="3" height="60" fill="${col}"/></pattern>`) }
    else if (kind === 'zig') { K.def(id, `<pattern id="${id}" width="60" height="120" patternUnits="userSpaceOnUse"><path d="M 0 60 L 30 30 L 60 60" fill="none" stroke="${col}" stroke-width="5"/></pattern>`) }
    else if (kind === 'scan') { K.def(id, `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="2" fill="${col}"/></pattern>`) }
    else if (kind === 'hex') { K.def(id, `<pattern id="${id}" width="104" height="180" patternUnits="userSpaceOnUse"><path d="M 52 0 L 104 30 L 104 90 L 52 120 L 0 90 L 0 30 Z M 52 120 L 52 180" fill="none" stroke="${col}" stroke-width="2"/></pattern>`) }
    else if (kind === 'diamond') { K.def(id, `<pattern id="${id}" width="90" height="90" patternUnits="userSpaceOnUse"><path d="M 45 0 L 90 45 L 45 90 L 0 45 Z" fill="none" stroke="${col}" stroke-width="2"/></pattern>`) }
    if (['grid', 'rules', 'dots', 'diag', 'zig', 'scan', 'hex', 'diamond'].includes(kind)) {
      let o = `<rect x="-240" y="-240" width="${W + 480}" height="${H + 480}" fill="url(#${id})" opacity="${n2(op)}" transform="translate(${kind === 'rules' || kind === 'scan' ? 0 : dx} ${dy})"/>`
      if (kind === 'scan') { const y = ((t * 260) % (H + 400)) - 200; o += `<rect x="0" y="${n2(y)}" width="${W}" height="180" fill="${radial(col, 0.18)}"/>` }
      return o
    }
    const R = K.rand(kind.length * 31)
    let o = ''
    if (kind === 'stars') {
      for (let i = 0; i < 140; i++) { const x = R() * W, y = R() * H, r = 0.8 + R() * 2.6, ph = R() * 6; const yy = (y + t * (6 + r * 6)) % H; o += circle(x, yy, r, col, `opacity="${n2(op * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 + ph))))}"`) }
    } else if (kind === 'confetti') {
      const cs = [th.acc, th.acc2, th.ink]
      for (let i = 0; i < 46; i++) { const x = R() * W, y0 = R() * H, s = 10 + R() * 18, rot = R() * 360 + t * (20 + R() * 40); const y = (y0 + t * 22) % H; o += g(i % 3 === 0 ? circle(0, 0, s / 2, cs[i % 3]) : i % 3 === 1 ? rect(-s / 2, -s / 4, s, s / 2, s / 4, cs[i % 3]) : `<path d="M 0 ${-s / 2} L ${s / 2} ${s / 2} L ${-s / 2} ${s / 2} Z" fill="${cs[i % 3]}"/>`, { x, y, r: rot, op: op * 1.6 }) }
    } else if (kind === 'bubbles') {
      for (let i = 0; i < 22; i++) { const x = R() * W, y0 = R() * H, r = 30 + R() * 90; const y = H - ((H - y0 + t * (14 + R() * 18)) % (H + 200)) + 100; o += circle(x, y, r, col, `opacity="${n2(op)}"`) }
    }
    return o
  }

  // ---------- the words ----------
  function words(l, t, { all = false, x0 = TEXT_X, y0 = TEXT_Y, ink, accent, anchor = 'start' } = {}) {
    if (!l || !l.pages) return ''
    const pg = all ? l.pages[0] : [...l.pages].reverse().find((p) => p.start <= t + 0.05) || l.pages[0]
    const size = pg.size
    let o = ''
    const lineW = []
    for (const w of pg.words) lineW[w.li] = Math.max(lineW[w.li] || 0, w.x + measure(w.s, fam, size, dw))
    for (const w of pg.words) {
      const k = all ? 1 : clamp((t - w.gStart + 0.08) / 0.2)
      if (k <= 0) continue
      const kk = ease.out(k)
      const x = anchor === 'middle' ? x0 - lineW[w.li] / 2 + w.x : x0 + w.x
      const y = y0 + size * 0.86 + w.li * size * 1.06 + (1 - kk) * 22
      o += `<text x="${n2(x)}" y="${n2(y)}" font-family="${fam}" font-weight="${dw}" font-size="${size}" fill="${w.key ? accent : ink}"${kk < 1 ? ` opacity="${n2(kk)}"` : ''}>${esc(w.s)}</text>`
    }
    return o
  }

  // ---------- the generic pictures ----------
  function countDur(v) { return v.dur ?? 1.3 }
  function rowAt(v, i, vdur) { return 0.25 + Math.min(0.55, (vdur * 0.55) / Math.max(1, v.rows.length)) * i }
  const fmt = (v, x) => {
    const d = v.decimals || 0
    const s = d ? x.toFixed(d) : Math.round(x).toLocaleString('en-US')
    return (v.prefix || '') + s + (v.suffix || '')
  }
  const C = () => ({ th, light, ink: th.ink, sub: th.sub, acc: th.acc, acc2: th.acc2, paper: th.paper, pink: th.pink, faint: mix(th.ink, th.bg[1], 0.78) })

  const VIS = {
    count(v, vt, vdur, c, mood) {
      const k = v.count === false ? 1 : ease.out((vt - 0.15) / countDur(v))
      const val = v.count === false ? v.text || fmt(v, v.value) : fmt(v, v.value * k)
      const ink = mood ? darkInk : c.ink
      const enter = ease.back(clamp(vt / 0.45))
      let o = ''
      const style = v.style || 'field'
      if (style === 'ring') {
        o += g(K.ring(250, (v.value / (v.of || 100)) * k, { track: mix(ink, mood ? th.dark[1] : th.bg[1], 0.82), fill: c.acc, w: 48 }), { x: 540, y: 350, s: enter })
        const f = K.fit(val, fam, 190, 400, 1, dw, 60)
        o += txt(540, 350 + f.size * 0.34, val, { family: fam, size: f.size, weight: dw, fill: ink })
        o += K.textBlock(v.label, { x: 540, y: 690, family: th.text, size: 40, weight: 600, fill: mood ? darkInk : c.sub, maxW: 860, maxLines: 2, anchor: 'middle' })
        return o
      }
      const f = K.fit(val.replace(/\d/g, '0'), fam, v.size || 240, 900, 1, dw, 80)
      o += g(txt(0, 0, val, { family: fam, size: f.size, weight: dw, fill: c.acc }), { x: 540, y: 60 + f.size * 0.78, s: lerp(0.7, 1, enter), op: clamp(vt / 0.2) })
      const ly = 60 + f.size * 0.78 + 70
      o += K.textBlock(v.label, { x: 540, y: ly, family: th.text, size: 40, weight: th.tw || 600, fill: mood ? darkInk : c.sub, maxW: 880, maxLines: 2, anchor: 'middle', op: clamp((vt - 0.2) / 0.3) })
      if (style === 'rise') {
        const top = ly + 150, hmax = 760 - top
        const h = hmax * k * (v.value / (v.of || 100))
        o += rect(380, 760 - hmax, 320, hmax, 26, mix(ink, th.bg[1], 0.86))
        o += rect(380, 760 - h, 320, h, 26, grad(c.acc, 0.16))
        o += g(`<path d="M 0 -50 L 50 6 L 18 6 L 18 60 L -18 60 L -18 6 L -50 6 Z" fill="${K.onColor(c.acc)}" opacity="0.9"/>`, { x: 540, y: 760 - h + 70, op: k })
        return o
      }
      if (style === 'field' && v.n) {
        const n = v.n, cols = v.cols || (n <= 6 ? n : n <= 10 ? 5 : n <= 24 ? 6 : n <= 50 ? 10 : Math.ceil(Math.sqrt(n * 1.6)))
        const rows = Math.ceil(n / cols)
        const top = ly + 90, bottom = 740
        const cell = Math.min(900 / cols, (bottom - top) / rows)
        const x0 = 540 - (cols * cell) / 2 + cell / 2
        const litN = Math.round((v.lit ?? 0) * clamp((vt - 0.15) / (countDur(v) * 1.1)))
        for (let i = 0; i < n; i++) {
          const cx = x0 + (i % cols) * cell, cy = top + Math.floor(i / cols) * cell + cell * 0.88
          const isLit = v.from === 'end' ? i >= n - litN : i < litN
          const pop = isLit ? ease.back(clamp((vt - 0.15 - (v.from === 'end' ? n - 1 - i : i) * (countDur(v) * 1.1) / Math.max(1, v.lit)) / 0.25)) : 1
          o += g(token(v.litToken && isLit ? v.litToken : v.token || 'person', cell * 0.84, isLit ? c.acc : v.ghost ? ink : c.faint, { ghost: v.ghost && isLit, c }), { x: cx, y: cy, s: isLit ? lerp(1.25, 1, pop) : 1 })
        }
      }
      return o
    },
    // What's coming: a report's forecast. A beam runs from today to the year, the number counts up, the report is named.
    forecast(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink, sub = mood ? darkInk : c.sub
      const hot = c.acc2 === th.ink || c.acc2 === c.acc ? mix(c.acc, '#FFFFFF', 0.35) : c.acc2
      const k = ease.out(clamp((vt - 0.2) / 1.3))
      let o = ''
      // the pill
      const pill = (v.head || "What's coming").toUpperCase()
      const pw = measure(pill, th.text, 30, 800) + 2.4 * pill.length + 120
      const pk = ease.back(clamp(vt / 0.35))
      o += g(rect(-pw / 2, -36, pw, 72, 36, grad(hot, 0.12)) +
        g(`<path d="M -18 -2 L 8 -2 L 8 -14 L 26 4 L 8 22 L 8 10 L -18 10 Z" fill="${K.onColor(hot)}"/>`, { x: -pw / 2 + 40, y: -4 }) +
        txt(22, 11, pill, { family: th.text, size: 30, weight: 800, fill: K.onColor(hot), spacing: 0.08 }), { x: 540, y: 44, s: lerp(0.6, 1, pk), op: clamp(vt / 0.2) })
      // the beam, from now to the year
      const x0 = 150, x1 = 930, y = 196
      o += rect(x0, y - 5, x1 - x0, 10, 5, mix(ink, mood ? th.dark[1] : th.bg[1], 0.8))
      const xe = lerp(x0, x1, k)
      o += rect(x0, y - 7, xe - x0, 14, 7, grad2(hot, c.acc, 'h'))
      for (let i = 0; i < 5; i++) { const ph = (vt * 0.7 + i / 5) % 1, px = lerp(x0, xe, ph); if (px < xe - 20) o += circle(px, y, 7 * (1 - ph * 0.5), '#FFFFFF', `opacity="${n2(0.75 * (1 - ph))}"`) }
      o += circle(x0, y, 18, hot) + circle(x0, y, 8, mood ? th.dark[0] : th.bg[0])
      o += txt(x0, y - 44, v.fromLabel || 'Today', { family: th.text, size: 32, weight: 700, fill: sub, anchor: 'start', op: clamp(vt / 0.3) })
      const arrive = clamp((vt - 1.2) / 0.4)
      const pulse = 1 + 0.12 * Math.sin(vt * 4)
      o += circle(x1, y, 120 * pulse, radial(c.acc, 0.55), `opacity="${n2(arrive)}"`)
      o += circle(x1, y, lerp(14, 26, ease.back(arrive)), c.acc) + circle(x1, y, 10, '#FFFFFF', `opacity="${n2(arrive)}"`)
      o += txt(x1, y - 50, v.year, { family: fam, size: Math.min(88, K.fit(v.year, fam, 88, 300, 1, dw, 40).size), weight: dw, fill: c.acc, anchor: 'end', op: clamp((vt - 0.9) / 0.3) })
      // the number
      const val = v.count === false ? v.text : v.text && k >= 0.999 ? v.text : fmt(v, (v.start || 0) + (v.value - (v.start || 0)) * k)
      const f = K.fit(String(v.text || fmt(v, v.value)).replace(/\d/g, '0'), fam, v.size || 200, 900, 1, dw, 70)
      const ny = 290 + f.size * 0.78
      o += g(txt(0, 0, val, { family: fam, size: f.size, weight: dw, fill: c.acc }), { x: 540, y: ny, s: lerp(0.8, 1, ease.out(clamp(vt / 0.5))), op: clamp(vt / 0.25) })
      o += K.textBlock(v.label, { x: 540, y: ny + 72, family: th.text, size: 42, weight: th.tw || 600, fill: ink, maxW: 880, maxLines: 2, anchor: 'middle', op: clamp((vt - 0.35) / 0.3) })
      // the report it comes from
      if (v.by) {
        const bk = ease.out(clamp((vt - 0.6) / 0.35))
        const bw = Math.min(900, measure(v.by, th.text, 32, 700) + 140)
        o += g(rect(-bw / 2, -40, bw, 80, 40, mood ? mix(th.dark[1], '#FFFFFF', 0.12) : c.paper, `filter="${shadow(0.22, 14, 8)}"`) +
          g(rect(-14, -18, 28, 36, 4, hot) + rect(-8, -8, 16, 3, 1.5, K.onColor(hot)) + rect(-8, 0, 16, 3, 1.5, K.onColor(hot)) + rect(-8, 8, 10, 3, 1.5, K.onColor(hot)), { x: -bw / 2 + 52 }) +
          txt(-bw / 2 + 90, 11, v.by, { family: th.text, size: 32, weight: 700, fill: mood ? darkInk : c.pink, anchor: 'start' }), { x: 540, y: 690, op: bk, s: lerp(0.9, 1, bk) })
      }
      return o
    },
    bars(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      let o = v.head ? txt(84, 40, v.head, { family: th.text, size: 36, weight: 700, fill: c.acc, anchor: 'start', spacing: 0.04 }) : ''
      const max = v.max || Math.max(...v.items.map((i) => i.value))
      v.items.forEach((it, i) => {
        const k = ease.out((vt - 0.15 - i * 0.45) / 0.9)
        const y = 110 + i * 250
        o += txt(84, y + 40, it.label, { family: th.text, size: 40, weight: th.tw || 600, fill: ink, anchor: 'start', op: clamp((vt - i * 0.45) / 0.25) })
        o += rect(84, y + 70, 860, 96, 48, mix(ink, mood ? th.dark[1] : th.bg[1], 0.85))
        const w = Math.max(96, 860 * (it.value / max) * k)
        o += rect(84, y + 70, w, 96, 48, grad(it.hot ? c.acc : c.acc2 === th.ink ? mix(c.ink, th.bg[1], 0.45) : c.acc2, 0.14))
        const val = it.display ? it.display : String(Math.round(it.value * k))
        const inside = w > 300
        o += txt(inside ? 84 + w - 32 : 84 + w + 24, y + 140, val, { family: fam, size: 64, weight: dw, fill: inside ? K.onColor(it.hot ? c.acc : c.acc2) : ink, anchor: inside ? 'end' : 'start', op: clamp((vt - 0.3 - i * 0.45) / 0.3) })
      })
      return o
    },
    quote(v, vt, vdur, c) {
      const k = ease.out(clamp(vt / 0.5))
      const lines = K.wrap(v.text.split(/\s+/), th.text, 52, 780, 600)
      const qs = lines.length > 5 ? 44 : 52
      const ls = K.wrap(v.text.split(/\s+/), th.text, qs, 780, 600)
      const h = 120 + ls.length * qs * 1.28 + 110
      let o = rect(0, 0, 900, h, 36, c.paper, `filter="${shadow(0.3, 22, 16)}"`)
      o += txt(60, 170, '\u201C', { family: 'DM Serif Display', size: 240, fill: c.acc, anchor: 'start' })
      if (v.head) o += txt(200, 76, v.head.toUpperCase(), { family: th.text, size: 28, weight: 700, fill: c.acc, anchor: 'start', spacing: 0.08 })
      ls.forEach((ln, i) => { o += txt(70, 160 + i * qs * 1.28, ln.words.join(' '), { family: th.text, size: qs, weight: 600, fill: c.pink, anchor: 'start', op: clamp((vt - 0.2 - i * 0.18) / 0.3) }) })
      o += rect(70, h - 92, 60, 6, 3, c.acc)
      o += K.textBlock(v.by, { x: 150, y: h - 78, family: th.text, size: 30, weight: 600, fill: mix(c.pink, c.paper, 0.35), maxW: 700, maxLines: 2, anchor: 'start' })
      return g(o, { x: 90, y: lerp(120, 60, k) + Math.max(0, (640 - h) / 2), op: k })
    },
    rows(v, vt, vdur, c) {
      const k = ease.out(clamp(vt / 0.45))
      const rh = 118, h = 130 + v.rows.length * rh + 20
      let o = rect(0, 0, 900, h, 36, c.paper, `filter="${shadow(0.3, 22, 16)}"`)
      o += rect(0, 0, 900, 110, 36, mix(c.acc, c.paper, 0.86)) + rect(0, 74, 900, 36, 0, mix(c.acc, c.paper, 0.86))
      o += txt(56, 72, v.head, { family: th.text, size: 38, weight: 800, fill: K.lum(c.paper) > 0.5 ? darkenSafe(c.acc) : c.acc, anchor: 'start' })
      v.rows.forEach(([a, b, hot], i) => {
        const rk = ease.out((vt - rowAt(v, i, vdur)) / 0.35)
        const y = 130 + i * rh
        if (i > 0) o += rect(56, y, 788, 2, 1, mix(c.pink, c.paper, 0.85))
        const lab = K.fit(a, th.text, 40, 500, 1, 600, 26)
        o += g(txt(56, y + 74, a, { family: th.text, size: lab.size, weight: 600, fill: c.pink, anchor: 'start' }) +
          txt(844, y + 76, b, { family: fam, size: Math.min(58, K.fit(b, fam, 58, 300, 1, dw, 30).size), weight: dw, fill: hot ? c.acc : c.pink, anchor: 'end' }) +
          (hot ? circle(844 - measure(b, fam, Math.min(58, K.fit(b, fam, 58, 300, 1, dw, 30).size), dw) - 30, y + 58, 10, c.acc) : ''), { x: (1 - rk) * 40, op: rk })
      })
      return g(o, { x: 90, y: lerp(110, 50, k), op: k })
    },
    chat(v, vt, vdur, c, mood) {
      const enter = ease.out(clamp(vt / 0.45))
      const userCol = v.userCol || c.acc, botCol = v.botCol || c.acc2
      let o = rect(0, 0, 900, 740, 44, c.paper, `filter="${shadow(0.3, 24, 18)}"`)
      o += `<path d="M 0 44 Q 0 0 44 0 L 856 0 Q 900 0 900 44 L 900 110 L 0 110 Z" fill="${mix(botCol, c.paper, 0.85)}"/>`
      o += g(K.robot(70, botCol, { eye: '#9EF0FF' }), { x: 70, y: 96 }) + txt(130, 66, v.title || 'Support chat', { family: th.text, size: 34, weight: 700, fill: c.pink, anchor: 'start' })
      o += txt(130, 98, v.status || 'online', { family: th.text, size: 24, weight: 500, fill: mix(c.pink, c.paper, 0.45), anchor: 'start' })
      // messages stack from the bottom up
      const shownMsgs = (v.msgs || []).filter((m) => vt >= m.at)
      let y = 740 - 40 - (v.button ? 130 : 0)
      const items = []
      for (const m of [...shownMsgs].reverse()) {
        const b = K.bubble(m.text, { w: 620, side: m.from === 'user' ? 'right' : 'left', fill: m.from === 'user' ? userCol : botCol, ink: '#FFFFFF', family: th.text, size: 40, weight: 600 })
        y -= b.h + 28
        if (y < 130) break
        const pk = ease.back(clamp((vt - m.at) / 0.3))
        items.push(g(b.svg, { x: m.from === 'user' ? 860 : 40, y: y + (1 - pk) * 30, op: clamp((vt - m.at) / 0.15), s: lerp(0.9, 1, pk) }))
      }
      o += items.join('')
      const typing = (v.msgs || []).find((m) => m.from === 'bot' && vt >= m.at - 0.65 && vt < m.at)
      if (typing) { const ty = 740 - 40 - (v.button ? 130 : 0) - 84; o += rect(40, ty, 150, 72, 36, mix(botCol, c.paper, 0.75)); for (let i = 0; i < 3; i++) o += circle(80 + i * 35, ty + 36, 10, botCol, `opacity="${n2(0.35 + 0.65 * Math.abs(Math.sin(vt * 6 + i)))}"`) }
      if (v.button) {
        const bk = clamp((vt - (v.button.at || 0)) / 0.3)
        const on = v.button.on && vt >= (v.button.onAt ?? 0)
        o += g(rect(-300, -50, 600, 100, 50, on ? grad('#16A34A', 0.12) : mix(c.pink, c.paper, 0.82)) + txt(0, 14, v.button.text, { family: th.text, size: 38, weight: 700, fill: on ? '#FFFFFF' : mix(c.pink, c.paper, 0.45) }) +
          (v.button.off ? line(-260, 0, 260, 0, c.acc, 8) : ''), { x: 450, y: 660, op: bk })
      }
      return g(o, { x: 90, y: lerp(70, 10, enter), op: enter })
    },
    stamp(v, vt, vdur, c, mood) {
      const k = clamp(vt / 0.24)
      const f = K.fit(shown(v.word), fam, v.size || 210, 900, 2, dw, 70)
      const ink = mood ? darkInk : c.ink
      let o = f.lines.map((ln, i) => txt(0, (i - (f.lines.length - 1) / 2) * f.size * 1.02 + f.size * 0.34, ln.words.join(' '), { family: fam, size: f.size, weight: dw, fill: i === f.lines.length - 1 ? c.acc : ink })).join('')
      const uw = Math.max(...f.lines.map((l) => l.width))
      o += rect(-uw / 2, f.lines.length * f.size * 0.55 + 10, uw * ease.out((vt - 0.2) / 0.35), 16, 8, c.acc2 === th.ink ? c.acc : c.acc2)
      const shake = vt < 0.45 ? Math.sin(vt * 90) * (0.45 - vt) * 22 : 0
      if (v.sub) o += txt(0, f.lines.length * f.size * 0.55 + 110, v.sub, { family: th.text, size: 40, weight: 600, fill: mood ? darkInk : c.sub, op: clamp((vt - 0.3) / 0.3) })
      return g(o, { x: 540 + shake, y: 330, s: lerp(1.6, 1, ease.out(k)), r: v.r ?? -3, op: k })
    },
    timeline(v, vt, vdur, c, mood) {
      const k = ease.inOut((vt - 0.2) / 1.6)
      const ink = mood ? darkInk : c.ink
      const [h1, m1] = v.from.split(':').map(Number), [h2, m2] = v.to.split(':').map(Number)
      const mins = (h2 * 60 + m2 - (h1 * 60 + m1)) * k + h1 * 60 + m1
      let o = g(K.clockFace(150, Math.floor(mins / 60), mins % 60, { face: c.paper, ink: c.pink, hand: c.acc2 }), { x: 540, y: 250 })
      const hh = String(Math.floor(mins / 60)).padStart(2, '0'), mm = String(Math.floor(mins % 60)).padStart(2, '0')
      o += txt(540, 500, `${hh}:${mm}${v.unit ? ' ' + v.unit : ''}`, { family: fam, size: 96, weight: dw, fill: c.acc })
      o += rect(120, 560, 840, 28, 14, mix(ink, th.bg[1], 0.85)) + rect(120, 560, 840 * k, 28, 14, grad(c.acc2, 0.1))
      o += txt(120, 640, v.fromLabel || v.from, { family: th.text, size: 32, weight: 600, fill: ink, anchor: 'start' }) + txt(960, 640, v.toLabel || v.to, { family: th.text, size: 32, weight: 600, fill: ink, anchor: 'end', op: k })
      if (v.label) o += txt(540, 720, v.label, { family: th.text, size: 40, weight: 700, fill: c.acc2, op: clamp((vt - 1.4) / 0.3) })
      return o
    },
    icon(v, vt, vdur, c) {
      const k = ease.back(clamp(vt / 0.45))
      let o = g(rect(-200, -200, 400, 400, 96, grad(c.acc, 0.16), `filter="${shadow(0.3, 24, 16)}"`) + K.icon(v.icon, 0, 0, 220, K.onColor(c.acc), 2), { x: 540, y: 330, s: k })
      if (v.label) o += txt(540, 640, v.label, { family: th.text, size: 44, weight: 700, fill: c.ink })
      return o
    },
    // Myth vs fact: the belief on a card, then crossed out, and what the report says under it.
    versus(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const red = '#E5484D', green = '#16A34A'
      const card = (label, text, { w = 900, size = 64, fill, inkC, tagC, tagInk = '#FFFFFF', tickC = green, k = 1, cross = 0, tick = 0 }) => {
        const f = K.fit(text, fam, size, w - 120, 4, dw, 34)
        const h = 150 + f.lines.length * f.size * 1.08 + 40
        let o = rect(0, 0, w, h, 40, fill, `filter="${shadow(0.28, 22, 14)}"`)
        const tw = measure(label, 'Inter', 30, 800, 0.12) + 70
        o += rect(48, 40, tw, 62, 31, tagC) + txt(48 + tw / 2, 82, label, { family: 'Inter', size: 30, weight: 800, fill: tagInk, spacing: 0.12 })
        f.lines.forEach((ln, i) => { o += txt(60, 150 + f.size * 0.82 + i * f.size * 1.08, shown(ln.words.join(' ')), { family: fam, size: f.size, weight: dw, fill: inkC, anchor: 'start' }) })
        if (cross > 0) { const ck = ease.out(cross); f.lines.forEach((ln, i) => { const yy = 150 + f.size * 0.5 + i * f.size * 1.08; o += rect(54, yy - 5, (ln.width + 16) * clamp(ck * f.lines.length - i), 10, 5, red) }) }
        if (tick > 0) o += g(K.check(96, tickC, ease.back(clamp(tick))), { x: w - 90, y: 72 })
        else if (cross > 0) o += g(K.cross(96, red, ease.back(clamp(cross))), { x: w - 90, y: 72 })
        return { svg: g(o, { s: k }), h }
      }
      const paperInk = K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0'
      if (v.show !== 'fact') {
        const k = ease.back(clamp(vt / 0.4))
        const m = card('MYTH', v.myth, { fill: c.paper, inkC: paperInk, tagC: red, size: 74 })
        const wob = Math.sin(vt * 2.2) * 1.2
        return g(m.svg, { x: 90, y: Math.max(20, (700 - m.h) / 2), s: lerp(0.85, 1, k), r: wob - 1.5, op: clamp(vt / 0.2) })
      }
      const ck = clamp((vt - 0.05) / 0.45)
      const m = card('MYTH', v.myth, { w: 900, fill: mix(c.paper, mood ? th.dark[1] : th.bg[1], 0.35), inkC: mix(paperInk, c.paper, 0.4), tagC: red, size: 44, cross: ck })
      const fk = ease.back(clamp((vt - 0.35) / 0.45))
      const f = card('FACT', v.fact, { fill: '#13704A', inkC: '#FFFFFF', tagC: '#FFFFFF', tagInk: '#13704A', tickC: '#22C55E', size: 60, tick: clamp((vt - 0.6) / 0.4) })
      const top = Math.max(0, (720 - m.h * 0.8 - 30 - f.h) / 2)
      return g(m.svg, { x: 180, y: top, s: 0.8, r: -2 }) + g(f.svg, { x: 90, y: top + m.h * 0.8 + 30 + (1 - fk) * 60, op: clamp((vt - 0.35) / 0.2), s: lerp(0.92, 1, fk) })
    },
    // Exam question: the question, four answers coming in one by one, and a clock to think.
    quiz(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const paperInk = K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0'
      let o = ''
      const hk = ease.back(clamp(vt / 0.35))
      const head = (v.head || 'EXAM QUESTION').toUpperCase()
      const hw = measure(head, 'Inter', 28, 800, 0.1) + 70
      o += g(rect(-hw / 2, -32, hw, 64, 32, c.acc) + txt(0, 10, head, { family: 'Inter', size: 28, weight: 800, fill: K.onColor(c.acc), spacing: 0.1 }), { x: 540, y: 10, s: lerp(0.7, 1, hk), op: clamp(vt / 0.2) })
      const opts = v.options || []
      opts.forEach((op, i) => {
        const k = ease.out(clamp((vt - 0.5 - i * 0.35) / 0.35))
        const y = 80 + i * 142
        const hot = v.pick === i && vt >= (v.pickAt ?? 0)
        const fill = hot ? c.acc : c.paper
        const letter = 'ABCD'[i]
        o += g(rect(0, 0, 900, 118, 34, fill, `filter="${shadow(0.22, 14, 8)}"`) + circle(68, 59, 38, hot ? K.onColor(c.acc) : c.acc) +
          txt(68, 73, letter, { family: 'Inter', size: 40, weight: 800, fill: hot ? c.acc : K.onColor(c.acc) }) +
          K.textBlock(op, { x: 130, y: 72, family: th.text, size: 42, weight: 700, fill: hot ? K.onColor(c.acc) : paperInk, maxW: 740, maxLines: 1, anchor: 'start' }), { x: 90 + (1 - k) * 80, y, op: k })
      })
      if (v.timer) {
        const t0 = v.timerAt ?? 1.9
        const tk = clamp((vt - t0) / v.timer)
        const left = Math.max(0, Math.ceil(v.timer * (1 - tk)))
        const y = 80 + opts.length * 142 + 70
        o += g(K.ring(54, 1 - tk, { track: mix(ink, mood ? th.dark[1] : th.bg[1], 0.8), fill: c.acc2 === th.ink ? c.acc : c.acc2, w: 14 }) + txt(0, 16, String(left), { family: fam, size: 50, weight: dw, fill: ink }), { x: 540, y, op: clamp((vt - t0 + 0.3) / 0.3) })
      }
      return o
    },
    // Before vs after: the same task, the old way and with AI, side by side, with what it saves.
    compare(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const paperInk = K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0'
      let o = ''
      if (v.head) o += txt(540, 30, v.head, { family: th.text, size: 36, weight: 700, fill: c.acc, spacing: 0.02 })
      const col = (side, d, k, hot) => {
        const x = side === 0 ? 70 : 560
        const fill = hot ? c.acc : c.paper
        const fg = hot ? K.onColor(c.acc, '#141416', '#FFFFFF') : paperInk
        let s = rect(0, 0, 450, 560, 40, fill, `filter="${shadow(0.26, 18, 12)}"`)
        s += txt(225, 74, d.label.toUpperCase(), { family: 'Inter', size: 30, weight: 800, fill: hot ? fg : mix(fg, fill, 0.35), spacing: 0.1 })
        s += K.icon(d.icon || (hot ? 'bot' : 'clock'), 225, 170, 110, fg, 1.8)
        const vf = K.fit(d.value, fam, 110, 400, 1, dw, 50)
        s += txt(225, 300 + vf.size * 0.4, d.value, { family: fam, size: vf.size, weight: dw, fill: fg })
        s += K.textBlock(d.note || '', { x: 225, y: 420, family: th.text, size: 32, weight: 600, fill: hot ? fg : mix(fg, fill, 0.3), maxW: 390, maxLines: 3, anchor: 'middle' })
        return g(s, { x, y: 70 + (1 - k) * 60, op: k, s: lerp(0.94, 1, k) })
      }
      const bk = ease.out(clamp(vt / 0.4))
      const ak = ease.back(clamp((vt - (v.afterAt ?? 0.9)) / 0.45))
      o += col(0, v.before, bk, false)
      o += col(1, v.after, ak, true)
      o += g(circle(0, 0, 44, ink) + `<path d="M -14 -18 L 12 0 L -14 18 Z" fill="${mood ? th.dark[0] : th.bg[0]}"/>`, { x: 540, y: 350, op: clamp((vt - (v.afterAt ?? 0.9)) / 0.3) })
      if (v.delta) {
        const dk = ease.back(clamp((vt - (v.afterAt ?? 0.9) - 0.6) / 0.4))
        const dw2 = measure(v.delta, th.text, 40, 800) + 90
        const dc = c.acc2 === th.ink ? c.acc : c.acc2
        o += g(rect(-dw2 / 2, -44, dw2, 88, 44, dc, `filter="${shadow(0.25, 12, 8)}"`) + txt(0, 14, v.delta, { family: th.text, size: 40, weight: 800, fill: K.onColor(dc) }), { x: 540, y: 700, s: dk, op: clamp(dk) })
      }
      return o
    },
    // Your job in 2030: the role, what it does less of and what it does more of.
    jobcard(v, vt, vdur, c, mood) {
      const paperInk = K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0'
      const k = ease.out(clamp(vt / 0.45))
      let o = rect(0, 0, 900, 720, 44, c.paper, `filter="${shadow(0.3, 22, 16)}"`)
      o += rect(0, 0, 900, 150, 44, c.acc) + rect(0, 110, 900, 40, 0, c.acc)
      o += g(circle(0, 0, 50, K.onColor(c.acc)) + K.icon(v.icon || 'user-check', 0, 0, 56, c.acc, 2.2), { x: 100, y: 75 })
      const rf = K.fit(shown(v.role), fam, 64, 520, 1, dw, 34)
      o += txt(180, 75 + rf.size * 0.34, shown(v.role), { family: fam, size: rf.size, weight: dw, fill: K.onColor(c.acc), anchor: 'start' })
      o += g(rect(-80, -34, 160, 68, 34, K.onColor(c.acc)) + txt(0, 14, v.year || '2030', { family: 'Inter', size: 36, weight: 800, fill: c.acc }), { x: 790, y: 75 })
      const sec = (title, items, y, at, minus) => {
        let s = txt(60, y, title, { family: 'Inter', size: 28, weight: 800, fill: minus ? mix(paperInk, c.paper, 0.4) : c.acc, anchor: 'start', spacing: 0.1, op: clamp((vt - at + 0.3) / 0.3) })
        items.forEach((it, i) => {
          const ik = ease.out(clamp((vt - at - i * 0.4) / 0.35))
          const yy = y + 34 + i * 74
          const col = minus ? mix(paperInk, c.paper, 0.45) : paperInk
          const mark = minus ? rect(-16, -4, 32, 8, 4, '#E5484D') : rect(-16, -4, 32, 8, 4, '#16A34A') + rect(-4, -16, 8, 32, 4, '#16A34A')
          const f = K.fit(it, th.text, 40, 700, 1, 600, 26)
          s += g(g(mark, { x: 80, y: 28 }) + txt(120, 42, it, { family: th.text, size: f.size, weight: 600, fill: col, anchor: 'start' }) +
            (minus ? rect(116, 26, f.lines[0].width * ease.out(clamp((vt - at - i * 0.4 - 0.3) / 0.4)), 5, 2.5, mix(col, c.paper, 0.2)) : ''), { y: yy, x: (1 - ik) * 40, op: ik })
        })
        return s
      }
      const less = v.less || [], more = v.more || []
      o += sec('LESS OF', less, 210, 0.6, true)
      o += sec('MORE OF', more, 210 + 60 + less.length * 74 + 20, v.moreAt ?? 1.8, false)
      return g(o, { x: 90, y: lerp(60, 20, k), op: k })
    },
    hero(v, vt, vdur, c, mood) {
      const sc = { ...(SCENES.common || {}), ...(SCENES[spec.theme] || {}) }
      if (!sc[v.state]) throw new Error(`No scene ${spec.theme}.${v.state}`)
      return sc[v.state](vt, vdur, { ...c, mood, darkInk, ink: mood ? darkInk : c.ink, K, fam, dw, shown, t: 0 }, v)
    },
  }
  Object.assign(VIS, moreVis({ th, K, fam, dw, darkInk }), moreVis2({ th, K, fam, dw, darkInk }), explainVis({ th, K, fam, dw, darkInk }))
  const darkenSafe = (cc) => (K.lum(cc) > 0.35 ? K.darken(cc, 0.35) : cc)

  function token(kind, s, col, { ghost = false, c } = {}) {
    if (kind === 'person') return K.person(s * 0.9, col, { ghost })
    if (kind === 'robot') return K.robot(s * 0.9, col, { eye: '#B9F6FF', glowEye: false })
    if (kind === 'dot') return circle(0, -s * 0.4, s * 0.32, col)
    if (kind === 'square') return rect(-s * 0.38, -s * 0.78, s * 0.76, s * 0.76, s * 0.12, col)
    if (kind === 'building') return K.building(s * 0.7, col, { lit: 0.6 })
    if (kind === 'app') return g(K.appIcon(s * 0.74, col, 'layout-grid'), { y: -s * 0.4 })
    if (kind === 'folder') return g(K.folder(s * 0.8, col), { x: -s * 0.4, y: -s * 0.75 })
    if (kind === 'store') return g(rect(-s * 0.4, -s * 0.62, s * 0.8, s * 0.62, s * 0.06, grad(col, 0.1)) + pathD3(s, col) + rect(-s * 0.12, -s * 0.34, s * 0.24, s * 0.34, 4, K.darken(col, 0.35)), {})
    if (kind === 'chair') return g(rect(-s * 0.3, -s * 0.8, s * 0.6, s * 0.4, s * 0.1, col) + rect(-s * 0.36, -s * 0.42, s * 0.72, s * 0.14, s * 0.06, col) + rect(-s * 0.04, -s * 0.3, s * 0.08, s * 0.24, 2, col) + rect(-s * 0.26, -s * 0.08, s * 0.52, s * 0.08, 3, col), {})
    return circle(0, -s * 0.4, s * 0.3, col)
  }
  const pathD3 = (s, col) => K.pathD(`M ${-s * 0.46} ${-s * 0.62} L ${-s * 0.38} ${-s * 0.86} L ${s * 0.38} ${-s * 0.86} L ${s * 0.46} ${-s * 0.62} Z`, K.darken(col, 0.15))

  function drawVis(l, t, mood) {
    if (!l || !l.vis) return ''
    const vt = t - l.visStart, vdur = l.visEnd - l.visStart
    const kind = VIS[l.vis.kind]
    if (!kind) throw new Error(`No picture kind ${l.vis.kind}`)
    return kind(l.vis, vt, vdur, C(), mood)
  }

  // ---------- the chips ----------
  function seriesChip(qK, endK) {
    const label = `${spec.series.toUpperCase()}  \u00B7  ${String(spec.num).padStart(2, '0')}`
    const w = measure(label, 'Inter', 28, 800, 0.08) + 70
    const bg = mix(th.acc, th.qink, qK), ink = K.onColor(bg, '#111111', '#FFFFFF')
    return g(rect(0, 0, w, 60, 30, bg) + circle(32, 30, 8, ink) + txt(54, 40, label, { family: 'Inter', size: 28, weight: 800, fill: ink, anchor: 'start', spacing: 0.08 }), { x: TEXT_X, y: 148 })
  }
  function sourceChip(l, t) {
    let src = null
    for (let i = l.i; i >= 0; i--) { if (L[i].source === false) return ''; if (L[i].source) { src = L[i]; break } }
    if (!src || l.i - src.i > 3) return ''
    const k = clamp((t - src.start - 0.3) / 0.3)
    const label = `Source: ${src.source}`
    const f = K.fit(label, 'Inter', 26, 860, 1, 600, 18)
    const w = f.lines[0].width + 44
    const bg = light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.1)'
    return g(rect(0, 0, w, 52, 26, bg) + txt(22, 35, label, { family: 'Inter', size: f.size, weight: 600, fill: light && !l.mood ? th.sub : mix(th.sub, '#FFFFFF', 0.3), anchor: 'start' }), { x: TEXT_X, y: SRC_Y, op: k })
  }

  // ---------- the question and the end ----------
  function question(l, t) {
    const lt = t - l.start
    const k = ease.inOut(clamp(lt / 0.5))
    let o = `<rect x="0" y="${n2(H * (1 - k))}" width="${W}" height="${H}" fill="${grad2(th.qbg[0], th.qbg[1], 'v')}"/>`
    o += txt(820, 1500 + (1 - k) * 300, '?', { family: fam, size: 900, weight: dw, fill: th.qink, op: 0.1 * k })
    o += g(txt(0, 0, spec.qHead || 'ASK YOURSELF', { family: 'Inter', size: 30, weight: 800, fill: th.qink, anchor: 'start', spacing: 0.14 }), { x: TEXT_X, y: 560, op: clamp((lt - 0.3) / 0.3) })
    o += rect(TEXT_X, 590, 90 * ease.out((lt - 0.35) / 0.4), 8, 4, th.qink)
    o += words(l, t, { y0: 640, ink: th.qink, accent: th.qink })
    return o
  }
  function endCard(t) {
    const l0 = L[endIdx], fin = L[endIdx + 1]
    const lt = t - l0.start
    let o = ''
    const cur = fin && t >= fin.start - 0.05 ? fin : l0
    o += words(cur, t, { ink: th.ink, accent: th.acc })
    // the course card
    const ck = ease.out(clamp((lt - 0.15) / 0.5))
    const cf = K.fit(spec.courseName, fam, th.upper ? 96 : 84, 780, 3, dw, 44)
    const ch = 140 + cf.lines.length * cf.size * 1.04 + 30
    let card = rect(0, 0, 900, ch, 40, th.paper, `filter="${shadow(0.3, 24, 16)}"`) + rect(0, 0, 18, ch, 9, th.acc)
    card += txt(60, 74, 'FULL COURSE ON THE GENNOOR TECH CHANNEL', { family: 'Inter', size: 26, weight: 800, fill: K.lum(th.paper) > 0.5 ? darkenSafe(th.acc) : th.acc, anchor: 'start', spacing: 0.06 })
    card += cf.lines.map((ln, i) => txt(60, 130 + cf.size * 0.8 + i * cf.size * 1.04, shown(ln.words.join(' ')), { family: fam, size: cf.size, weight: dw, fill: th.pink, anchor: 'start' })).join('')
    o += g(card, { x: 90, y: lerp(640, 600, ck), op: ck })
    // Subscribe, pressed
    const tap = fin ? tapTime(fin) : D
    const sk = ease.back(clamp((lt - 0.6) / 0.4))
    const pressed = t >= tap
    const pk = t < tap ? 1 : t < tap + 0.12 ? 0.93 : 1
    const by = 600 + ch + 70
    const bw = 470
    let btn = rect(-bw / 2, -62, bw, 124, 62, pressed ? '#2A2A2A' : '#E62117', `filter="${shadow(0.3, 14, 10)}"`)
    btn += pressed ? txt(30, 18, 'Subscribed', { family: 'Inter', size: 48, weight: 800, fill: '#F1F1F1' }) + K.icon('bell-ring', -150, 0, 56, '#F1F1F1', 2.4) : txt(0, 18, 'Subscribe', { family: 'Inter', size: 52, weight: 800, fill: '#FFFFFF' })
    o += g(btn, { x: 540, y: by, s: sk * pk, op: clamp((lt - 0.6) / 0.2) })
    if (fin) {
      const hk = clamp((t - (tap - 0.7)) / 0.6), hand = ease.inOut(hk)
      if (t > tap - 0.7 && t < tap + 1.2) o += g(K.cursor('#FFFFFF'), { x: lerp(860, 600, hand), y: lerp(by + 200, by + 4, hand) + (t >= tap && t < tap + 0.12 ? 6 : 0), op: t > tap + 0.9 ? 1 - (t - tap - 0.9) / 0.3 : 1 })
      // then the playlist
      const pt = playTime(fin)
      const plk = ease.out(clamp((t - pt + 0.2) / 0.45))
      const py = by + 130
      let pl = rect(0, 0, 900, 150, 34, mix(th.paper, th.acc, 0.08 * plk), `filter="${shadow(0.25, 18, 12)}"` + (plk > 0 ? ` stroke="${th.acc}" stroke-width="${n2(6 * plk)}"` : ''))
      pl += g(rect(0, 16, 110, 78, 12, mix(th.acc, th.paper, 0.55)) + rect(10, 6, 110, 78, 12, mix(th.acc, th.paper, 0.3)) + rect(20, -4, 110, 78, 12, th.acc) + `<path d="M 66 16 L 66 52 L 96 34 Z" fill="${K.onColor(th.acc)}"/>`, { x: 40, y: 36 })
      pl += txt(210, 66, 'Open the playlist', { family: 'Inter', size: 40, weight: 800, fill: th.pink, anchor: 'start' })
      pl += K.textBlock(spec.courseName, { x: 210, y: 112, family: 'Inter', size: 30, weight: 600, fill: mix(th.pink, th.paper, 0.35), maxW: 640, maxLines: 1, anchor: 'start' })
      o += g(pl, { x: 90, y: py + (1 - plk) * 30, op: clamp((lt - 0.9) / 0.4) * (0.5 + 0.5 * plk) })
    }
    // the logo
    const lk = clamp((lt - 1.0) / 0.5)
    o += g(rect(-250, -82, 500, 164, 82, '#FFFFFF', `filter="${shadow(0.25, 14, 10)}"`) + `<image href="${logo}" x="-200" y="-68" width="400" height="137"/>`, { x: 540, y: Math.min(1500, by + 130 + 150 + 120), op: lk })
    return o
  }

  // ---------- one frame ----------
  function lineAt(t) { let cur = L[0]; for (const l of L) if (l.start - 0.12 <= t) cur = l; return cur }
  function frame(t, { cover = false } = {}) {
    K.resetDefs()
    const l = lineAt(t)
    const isQ = qIdx >= 0 && l.i === qIdx
    const isEnd = endIdx >= 0 && l.i >= endIdx
    const prev = L[l.i - 1]
    // the mood: darker ground for the bad news, eased in and out
    const moodOf = (x) => (x && x.mood === 'dark' ? 1 : 0)
    let moodK = moodOf(l)
    if (prev && moodOf(prev) !== moodK) moodK = lerp(moodOf(prev), moodK, ease.inOut((t - l.start + 0.12) / 0.5))
    if (isQ || isEnd) moodK = 0
    let qK = 0
    if (isQ) qK = ease.inOut(clamp((t - l.start) / 0.5))
    let body = ''
    if (isEnd) {
      const ek = ease.inOut(clamp((t - L[endIdx].start) / 0.5))
      body += background(t, 0, 0)
      body += `<g opacity="${n2(1)}">${endCard(t)}</g>`
      if (ek < 1) body += `<rect x="0" y="${n2(-H * ek)}" width="${W}" height="${H}" fill="${grad2(th.qbg[0], th.qbg[1], 'v')}"/>`
      body += seriesChip(0, 1)
    } else {
      body += background(t, moodK, 0)
      // the picture: the current one, and the one before fading out
      const lt = t - l.start
      const ink = lerp(0, 1, moodK) > 0.5 ? darkInk : th.ink
      let vis = ''
      const vk = ease.out(clamp((t - l.visStart) / 0.38))
      if (prev && prev.visKey !== l.visKey && t - l.visStart < 0.38 && !isQ) {
        vis += g(drawVis(prev, Math.min(t, prev.visEnd), moodOf(prev)), { x: -90 * vk, op: 1 - vk })
      }
      const cam = 1 + 0.025 * clamp((t - l.visStart) / Math.max(1, l.visEnd - l.visStart))
      if (!isQ) vis += g(g(drawVis(l, t, moodK > 0.5 ? 1 : 0), { op: prev && prev.visKey !== l.visKey ? vk : 1, s: prev && prev.visKey !== l.visKey ? lerp(0.94, 1, vk) : 1, x: prev && prev.visKey !== l.visKey ? (1 - vk) * 540 * 0.06 : 0, y: prev && prev.visKey !== l.visKey ? (1 - vk) * VIS_H * 0.03 : 0 }), { x: 540 * (1 - cam), y: VIS_H * 0.5 * (1 - cam), s: cam })
      body += g(vis, { y: VIS_Y })
      if (isQ) {
        body += g(drawVis(prev, Math.min(t, prev ? prev.visEnd : t), moodOf(prev)), { y: VIS_Y, op: 1 - qK })
        body += question(l, t)
      } else {
        body += words(l, cover ? l.end : t, { all: cover, ink, accent: th.acc })
        body += sourceChip(l, cover ? D : t)
      }
      body += seriesChip(qK, 0)
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${K.defsMarkup()}</defs>${body}</svg>`
  }
  function coverFrame() {
    const l = L[0]
    return frame(Math.max(l.start + 0.1, Math.min(l.end, l.start + 2.2)), { cover: true })
  }
  return { duration: D, lines: L, events, frame, cover: coverFrame, theme: th }
}
