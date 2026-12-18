/**
 * Scenes any look can use (18 December 2026, the second set of 15 Shorts: Myth vs Fact, Your Job in 2030, One Number,
 * Exam Question, Before vs After AI). Drawn in the picture's space (1080 x 760) in the look's own colours; a look's own
 * scene of the same name wins. v is the line's settings.
 */
import * as K from './kit.mjs'
import { tag } from './scenes-a.mjs'
const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, grad, shadow, radial, wave } = K

const ground = (y = 690, op = 0.3) => `<ellipse cx="540" cy="${y}" rx="470" ry="34" fill="${radial('#000000', 0.5)}" opacity="${op}"/>`
const second = (c) => (c.acc2 === c.th.ink ? mix(c.acc, '#FFFFFF', 0.3) : c.acc2)
const paperInk = (c) => (K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0')

function laptop(s, c, { screen = '#DCEBFF', lines = 4, k = 1, hot = null } = {}) {
  let o = rect(-120, -150, 240, 150, 12, '#1F2430') + rect(-110, -140, 220, 130, 6, screen)
  for (let i = 0; i < lines; i++) o += rect(-96, -126 + i * 26, 190 * (i === lines - 1 ? 0.55 : 0.92) * clamp(k * lines - i), 12, 6, i === lines - 1 && hot ? hot : mix(screen, '#1F2430', 0.45))
  o += `<path d="M -150 0 L 150 0 L 130 18 L -130 18 Z" fill="#3A4152"/>`
  return g(o, { s })
}

export const COMMON = {
  // agents at work: a row of robots, and a person watching over them (or not)
  robots(vt, vd, c, v) {
    const n = v.n || 4
    let o = ground(700)
    for (let i = 0; i < n; i++) {
      const x = 540 + (i - (n - 1) / 2) * (860 / n)
      const k = ease.back(clamp((vt - i * 0.18) / 0.4))
      const bob = wave(vt, 0.8, 6, i)
      o += g(K.robot(230, i === v.hot ? c.acc : second(c), { eye: '#B9F6FF', blink: (vt + i) % 3 < 0.12 ? 1 : 0 }), { x, y: 640 + bob, s: k, op: clamp(k) })
      if (v.stop && vt > v.stop + i * 0.25) o += g(K.cross(70, '#E5484D', clamp((vt - v.stop - i * 0.25) / 0.3)), { x, y: 360 })
    }
    if (v.boss) { const bk = ease.out(clamp((vt - 0.8) / 0.4)); o += g(K.person(300, c.acc, {}), { x: 540, y: 740, s: lerp(0.6, 1, bk), op: bk }) + tag(v.boss, 540, 410, c, { size: 30, op: bk }) }
    if (v.label) o += tag(v.label, 540, 120, c, { bg: second(c), size: 32, op: clamp((vt - 0.5) / 0.3) })
    return o
  },
  // project folders, some stamped
  folders(vt, vd, c, v) {
    const n = v.n || 10, stamped = v.stamped || 4
    let o = ''
    const cols = 5
    for (let i = 0; i < n; i++) {
      const x = 170 + (i % cols) * 185, y = 160 + Math.floor(i / cols) * 230
      const k = ease.back(clamp((vt - i * 0.06) / 0.35))
      o += g(K.folder(150, second(c), { label: '' }), { x: x - 75, y, s: k })
      const sAt = 0.9 + (v.order ? v.order.indexOf(i) : i) * 0.25
      if (v.order ? v.order.includes(i) : i < stamped) {
        const sk = clamp((vt - sAt) / 0.2)
        if (sk > 0) o += g(rect(-88, -26, 176, 52, 8, 'none', `stroke="#E5484D" stroke-width="6"`) + txt(0, 12, v.stamp || 'CANCELLED', { family: 'Inter', size: 26, weight: 800, fill: '#E5484D', spacing: 0.06 }), { x, y: y + 70, s: lerp(1.6, 1, ease.out(sk)), r: -12, op: sk })
      }
    }
    if (v.label) o += tag(v.label, 540, 690, c, { size: 32, op: clamp((vt - 0.4) / 0.3) })
    return o
  },
  // a line rising over the years
  chart(vt, vd, c, v) {
    const pts = v.points || [['2024', 1], ['2028', 33]]
    const max = v.max || Math.max(...pts.map((p) => p[1]))
    const x0 = 140, x1 = 940, y0 = 600, y1 = 150
    const k = ease.inOut(clamp((vt - 0.2) / 1.6))
    let o = rect(x0, y0, x1 - x0, 6, 3, mix(c.ink, c.th.bg[1], 0.7))
    const P = pts.map(([lab, val], i) => [lerp(x0 + 40, x1 - 40, i / Math.max(1, pts.length - 1)), lerp(y0, y1, val / max), lab, val])
    let d = ''
    const seg = (P.length - 1) * k
    P.forEach((p, i) => { if (i <= seg + 1e-6) d += `${i ? 'L' : 'M'} ${n2(p[0])} ${n2(p[1])} ` })
    const fi = Math.floor(seg), fr = seg - fi
    if (fi < P.length - 1) { const a = P[fi], b = P[fi + 1]; d += `L ${n2(lerp(a[0], b[0], fr))} ${n2(lerp(a[1], b[1], fr))}` }
    o += `<path d="${d}" fill="none" stroke="${c.acc}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`
    P.forEach((p, i) => {
      const pk = clamp((seg - i + 0.2) / 0.3)
      if (pk <= 0) return
      o += circle(p[0], p[1], 20 * ease.back(pk), i === P.length - 1 ? c.acc : second(c))
      o += txt(p[0], y0 + 60, p[2], { family: c.th.text, size: 36, weight: 700, fill: c.ink, op: pk })
      o += txt(p[0], p[1] - 40, (v.prefix || '') + p[3] + (v.suffix || ''), { family: c.fam, size: 56, weight: c.dw, fill: i === P.length - 1 ? c.acc : c.ink, op: pk })
    })
    if (v.label) o += tag(v.label, 540, 720, c, { bg: second(c), size: 30, op: clamp((vt - 1) / 0.3) })
    return o
  },
  // a price tag that drops
  pricetag(vt, vd, c, v) {
    const k = ease.inOut(clamp((vt - 0.5) / 1.4))
    const sw = wave(vt, 0.5, 4)
    const text = k < 0.5 ? v.from : v.to
    const fade = Math.abs(k - 0.5) * 2
    let o = line(540, 40, 540, 150, c.ink, 6)
    let tg = `<path d="M -230 -110 L 170 -110 L 270 0 L 170 110 L -230 110 Z" fill="${grad(k < 0.5 ? second(c) : c.acc, 0.12)}" filter="${shadow(0.28, 18, 12)}"/>` + circle(190, 0, 22, c.th.bg[0])
    const f = K.fit(text, c.fam, 150, 380, 1, c.dw, 60)
    tg += txt(-30, f.size * 0.34, text, { family: c.fam, size: f.size, weight: c.dw, fill: K.onColor(k < 0.5 ? second(c) : c.acc), op: fade })
    o += g(tg, { x: 540, y: 330 + k * 60, r: -6 + sw })
    if (v.unit) o += txt(540, 560, v.unit, { family: c.th.text, size: 38, weight: 600, fill: c.sub })
    if (k > 0.6) o += g(`<path d="M -40 -60 L 40 -60 L 40 10 L 80 10 L 0 90 L -80 10 L -40 10 Z" fill="${c.acc}"/>`, { x: 900, y: 330, op: clamp((k - 0.6) / 0.3), s: 0.8 })
    if (v.label) o += tag(v.label, 540, 680, c, { size: 32, op: clamp((vt - 1.6) / 0.3) })
    return o
  },
  // a support desk: tickets come in, the robot answers most, a person takes the rest
  support(vt, vd, c, v) {
    let o = ground(700)
    o += g(K.robot(240, second(c), { eye: '#B9F6FF' }), { x: 330, y: 650 })
    o += g(K.person(300, c.acc, {}), { x: 760, y: 700 })
    o += g(K.icon('headset', 0, 0, 90, c.ink, 2), { x: 760, y: 330 })
    const share = v.share ?? 0.8
    for (let i = 0; i < 12; i++) {
      const t0 = i * 0.35, tk = clamp((vt - t0) / 1.1)
      if (tk <= 0 || tk >= 1) continue
      const toBot = (i % 10) / 10 < share
      const tx = toBot ? 330 : 760
      const x = lerp(540, tx, ease.inOut(tk)), y = lerp(60, 420, ease.inOut(tk)) - Math.sin(tk * Math.PI) * 60
      o += g(rect(-46, -32, 92, 64, 10, c.paper, `filter="${shadow(0.2, 8, 5)}"`) + rect(-30, -14, 60, 8, 4, mix(paperInk(c), c.paper, 0.6)) + rect(-30, 4, 40, 8, 4, mix(paperInk(c), c.paper, 0.6)), { x, y, op: 1 - Math.max(0, tk - 0.85) / 0.15 })
    }
    if (v.labelBot) o += tag(v.labelBot, 330, 210, c, { bg: second(c), size: 30, op: clamp((vt - 0.8) / 0.3) })
    if (v.labelPerson) o += tag(v.labelPerson, 760, 210, c, { size: 30, op: clamp((vt - 1.2) / 0.3) })
    return o
  },
  // a pile of email that shrinks
  inbox(vt, vd, c, v) {
    const from = v.from || 12, to = v.to ?? from
    const k = ease.inOut(clamp((vt - 0.6) / 1.4))
    const n = Math.round(lerp(from, to, k))
    let o = ground(700)
    for (let i = 0; i < n; i++) {
      const y = 660 - i * 34, x = 540 + Math.sin(i * 1.7) * 20
      o += g(rect(-170, -26, 340, 52, 8, i % 2 ? c.paper : mix(c.paper, second(c), 0.18), `filter="${shadow(0.15, 4, 3)}"`) + `<path d="M -170 -26 L 0 8 L 170 -26" fill="none" stroke="${mix(paperInk(c), c.paper, 0.6)}" stroke-width="4"/>`, { x, y, r: Math.sin(i * 2.3) * 4 })
    }
    if (v.label) o += tag(v.label, 540, Math.min(600, 660 - n * 34 - 80), c, { size: 32 })
    return o
  },
  // a person at a laptop; with AI, a robot beside them and the page writing itself
  desk(vt, vd, c, v) {
    let o = ground(700)
    o += rect(220, 560, 640, 26, 10, K.grad('#C9A36A', 0.1)) + rect(250, 586, 18, 110, 4, '#8A6C40') + rect(812, 586, 18, 110, 4, '#8A6C40')
    o += g(laptop(1.3, c, { k: v.ai ? clamp(vt / 1.2) : clamp(vt / 6), lines: 5, hot: v.ai ? c.acc : null }), { x: 540, y: 560 })
    o += g(K.person(260, mix(c.ink, c.th.bg[1], 0.25), {}), { x: 330, y: 700, s: 0.95 })
    if (v.ai) { const k = ease.back(clamp((vt - 0.3) / 0.4)); o += g(K.robot(200, second(c), { eye: '#B9F6FF' }), { x: 790, y: 560, s: k }) }
    else { const sweat = (vt * 1.2) % 1; o += circle(370, 300 + sweat * 40, 10, '#7FC8FF', `opacity="${n2(1 - sweat)}"`) }
    if (v.label) o += tag(v.label, 540, 120, c, { bg: v.ai ? c.acc : second(c), size: 32, op: clamp((vt - 0.4) / 0.3) })
    return o
  },
  // live data flowing into a store, and agents reading it
  stream(vt, vd, c, v) {
    let o = ''
    const sx = 540, sy = 420
    for (let p = 0; p < 3; p++) {
      const y = 180 + p * 160
      o += rect(60, y - 12, 380, 24, 12, mix(c.ink, c.th.bg[1], 0.8))
      for (let i = 0; i < 5; i++) { const ph = (vt * 0.6 + i / 5 + p * 0.13) % 1; o += circle(lerp(70, 430, ph), y, 12, i % 2 ? c.acc : second(c), `opacity="${n2(Math.sin(ph * Math.PI))}"`) }
    }
    o += g(`<ellipse cx="0" cy="-120" rx="120" ry="40" fill="${grad(c.acc, 0.1)}"/>` + rect(-120, -120, 240, 240, 0, K.darken(c.acc, 0.15)) + `<ellipse cx="0" cy="120" rx="120" ry="40" fill="${K.darken(c.acc, 0.25)}"/>` + `<ellipse cx="0" cy="-120" rx="120" ry="40" fill="${grad(c.acc, 0.05)}"/>`, { x: sx, y: sy })
    const n = v.n || 3
    for (let i = 0; i < n; i++) {
      const y = 200 + i * (440 / Math.max(1, n - 1)) * (n > 1 ? 1 : 0)
      const k = ease.back(clamp((vt - 0.6 - i * 0.2) / 0.4))
      o += g(K.robot(150, second(c), { eye: '#B9F6FF' }), { x: 880, y: y + 80, s: k })
      o += line(670, sy, 820, y + 20, mix(c.ink, c.th.bg[1], 0.5), 4, `stroke-dasharray="10 10" stroke-dashoffset="${n2(-vt * 40)}" opacity="${n2(k)}"`)
    }
    if (v.label) o += tag(v.label, 540, 720, c, { size: 30, op: clamp((vt - 0.5) / 0.3) })
    return o
  },
  // a grid of business apps; some get an agent of their own
  apps(vt, vd, c, v) {
    const n = v.n || 15, lit = v.lit ?? 5
    const cols = 5
    let o = ''
    const names = ['mail', 'calendar', 'file-text', 'database', 'shopping-cart', 'headset', 'wallet', 'chart-line', 'id-card', 'store', 'inbox', 'clipboard-check', 'globe', 'phone', 'list-checks']
    for (let i = 0; i < n; i++) {
      const x = 180 + (i % cols) * 180, y = 120 + Math.floor(i / cols) * 190
      const k = ease.back(clamp((vt - i * 0.04) / 0.3))
      const on = v.order ? v.order.indexOf(i) : i * 3 % n
      const isLit = on >= 0 && on < lit && vt > 0.9 + on * 0.2
      o += g(rect(-70, -70, 140, 140, 32, isLit ? grad(c.acc, 0.14) : c.paper, `filter="${shadow(0.18, 10, 6)}"`) + K.icon(names[i % names.length], 0, 0, 70, isLit ? K.onColor(c.acc) : paperInk(c), 2), { x, y: y + 60, s: k })
      if (isLit) o += g(K.robot(70, second(c), { eye: '#B9F6FF', glowEye: false }), { x: x + 58, y: y + 6, s: ease.back(clamp((vt - 0.9 - on * 0.2) / 0.3)) })
    }
    if (v.label) o += tag(v.label, 540, 720, c, { bg: second(c), size: 30, op: clamp((vt - 0.6) / 0.3) })
    return o
  },
  // a code editor; with AI, lines arrive fast and a robot cursor writes them
  code(vt, vd, c, v) {
    let o = g(K.windowCard(860, 560, { fill: '#10141F', bar: '#1C2233', title: v.title || 'app.py', ink: '#C9D1E0' }), { x: 110, y: 80 })
    const n = 10, speed = v.ai ? 6 : 1.6
    const shownN = Math.min(n, vt * speed)
    const cols = ['#7DD3FC', '#C4B5FD', '#86EFAC', '#FDE68A', '#F9A8D4']
    for (let i = 0; i < Math.floor(shownN) + 1 && i < n; i++) {
      const w = [420, 300, 520, 260, 600, 340, 480, 220, 560, 380][i] * (i < Math.floor(shownN) ? 1 : shownN % 1)
      o += rect(170 + (i % 3 === 0 ? 0 : 40), 170 + i * 44, w, 18, 9, cols[i % cols.length], 'opacity="0.85"')
    }
    if (v.ai) o += g(K.robot(140, second(c), { eye: '#B9F6FF' }), { x: 900, y: 700, s: ease.back(clamp(vt / 0.4)) })
    if (v.label) o += tag(v.label, 540, 40, c, { bg: v.ai ? c.acc : second(c), size: 30, op: clamp((vt - 0.3) / 0.3) })
    return o
  },
  // a crowd of people, one by one
  people(vt, vd, c, v) {
    const n = v.n || 10, lit = v.lit ?? 0
    let o = ground(700)
    for (let i = 0; i < n; i++) {
      const x = 540 + (i - (n - 1) / 2) * (900 / n)
      const isLit = i < lit && vt > 0.6 + i * 0.12
      const k = ease.back(clamp((vt - i * 0.05) / 0.35))
      o += g(v.robotLit && isLit ? K.robot(220, c.acc, { eye: '#B9F6FF' }) : K.person(260, isLit ? c.acc : mix(c.ink, c.th.bg[1], 0.55), {}), { x, y: 640, s: k })
    }
    if (v.label) o += tag(v.label, 540, 200, c, { size: 32, op: clamp((vt - 0.5) / 0.3) })
    return o
  },
  // a big round badge with an icon: the hook of an exam question or a myth
  badge(vt, vd, c, v) {
    const k = ease.back(clamp(vt / 0.45))
    const sp = wave(vt, 0.25, 3)
    let o = circle(540, 380, 300 * k, radial(c.acc, 0.5))
    o += g(circle(0, 0, 220, grad(c.acc, 0.14), `filter="${shadow(0.3, 22, 14)}"`) + K.icon(v.icon || 'sparkles', 0, -10, 220, K.onColor(c.acc), 1.8), { x: 540, y: 380, s: k, r: sp })
    if (v.label) o += tag(v.label, 540, 690, c, { bg: second(c), size: 34, op: clamp((vt - 0.4) / 0.3) })
    return o
  },
}
export const SCENES_E = { common: COMMON }
