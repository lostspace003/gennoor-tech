/**
 * The illustrated scenes of Shorts 06 to 10, drawn as scenes-a.mjs explains: the picture's own space is 1080 wide
 * and 760 tall; vt is the time since the scene began, vd how long it stays, c the colours and helpers, v the settings.
 */
import * as K from './kit.mjs'
import { tag } from './scenes-a.mjs'
const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, grad, shadow, glow, radial, wave } = K
const ground = (c, y = 690, op = 0.3) => `<ellipse cx="540" cy="${y}" rx="470" ry="34" fill="${radial('#000000', 0.5)}" opacity="${op}"/>`
const at = (vt, t0, d = 0.4, e = ease.out) => e(clamp((vt - t0) / d))

// ---------- 06 pastel: apps built for one job, then thrown away ----------
const APP_COLS = ['#FF7A59', '#22C3A0', '#7C6CF6', '#FFB020', '#3BA7FF', '#FF5C8A']
const GLYPHS = ['calendar', 'list-checks', 'chart-line', 'shopping-cart', 'map-pin', 'camera']
function bin(c, open = 0) {
  const lid = g(rect(-150, -24, 300, 34, 14, K.darken(c.acc2, 0.15)) + rect(-40, -46, 80, 26, 10, K.darken(c.acc2, 0.15)), { x: 0, y: -300, r: -open * 28 })
  return `<path d="M -130 -270 L 130 -270 L 105 0 L -105 0 Z" fill="${grad(c.acc2, 0.14)}"/>` +
    [-60, 0, 60].map((x) => rect(x - 7, -230, 14, 190, 7, K.darken(c.acc2, 0.18))).join('') + g(lid, { x: -150 * open * 0.2 })
}
const pastel = {
  bin: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(bin(c, at(vt, 0.2, 0.3)), { x: 540, y: 700 })
    for (let i = 0; i < 5; i++) {
      const t0 = 0.4 + i * 0.42
      const k = clamp((vt - t0) / 0.7)
      if (vt < t0) { o += g(K.appIcon(120, APP_COLS[i], GLYPHS[i]), { x: 180 + i * 180, y: 120 }); continue }
      const x = lerp(180 + i * 180, 540, ease.inOut(k)), y = lerp(120, 470, ease.in(k)) - Math.sin(k * Math.PI) * 120
      if (k < 1) o += g(K.appIcon(120, APP_COLS[i], GLYPHS[i]), { x, y, r: k * 160 * (i % 2 ? 1 : -1), s: 1 - k * 0.35 })
    }
    o += tag('Used for under a year', 540, 760 - 40, c, { size: 32, op: at(vt, 2.2, 0.3) })
    return o
  },
  build: (vt, vd, c) => {
    // a clock runs through the afternoon while the app builds itself, block by block
    const k = clamp(vt / Math.max(2, vd * 0.9))
    let o = g(K.clockFace(120, 13 + 4 * k, (k * 4 * 60) % 60, { face: '#FFFFFF', ink: c.pink, hand: c.acc }), { x: 200, y: 210 })
    o += txt(200, 400, ['1 PM', '2 PM', '3 PM', '4 PM', '5 PM'][Math.min(4, Math.floor(k * 5))], { family: c.th.text, size: 40, weight: 700, fill: c.ink })
    let w = K.windowCard(560, 600, { fill: '#FFFFFF', bar: mix(c.acc, '#FFFFFF', 0.7), title: 'New app', ink: c.pink })
    const blocks = [[30, 80, 500, 70, c.acc], [30, 170, 240, 170, '#22C3A0'], [290, 170, 240, 80, '#7C6CF6'], [290, 260, 240, 80, '#FFB020'], [30, 360, 500, 60, mix(c.pink, '#FFFFFF', 0.85)], [30, 440, 500, 60, mix(c.pink, '#FFFFFF', 0.85)], [330, 520, 200, 56, c.acc]]
    blocks.forEach(([x, y, bw, bh, col], i) => {
      const bk = ease.back(clamp((vt - 0.3 - i * (vd * 0.8) / blocks.length) / 0.35))
      if (bk > 0) w += g(rect(-bw / 2, -bh / 2, bw, bh, 14, col), { x: x + bw / 2, y: y + bh / 2, s: bk })
    })
    o += g(w, { x: 420, y: 70 })
    o += g(K.robot(170, '#7C6CF6', { eye: '#B9F6FF', look: wave(vt, 0.8, 0.8) }), { x: 380, y: 720 })
    return o
  },
  goes: (vt, vd, c) => {
    let o = ground(c, 700)
    const done = at(vt, 0.4, 0.4)
    o += g(K.appIcon(260, '#22C3A0', 'list-checks'), { x: 540, y: 360, s: 1 - at(vt, 1.2, 0.35, ease.in), op: 1 - at(vt, 1.3, 0.3) })
    o += g(K.check(110, '#22A06B', done), { x: 680, y: 230, op: 1 - at(vt, 1.2, 0.3) })
    const poof = clamp((vt - 1.3) / 0.6)
    if (poof > 0 && poof < 1) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; o += circle(540 + Math.cos(a) * 200 * ease.out(poof), 360 + Math.sin(a) * 200 * ease.out(poof), 26 * (1 - poof), APP_COLS[i % 6]) }
    o += tag('Job done. App gone.', 540, 640, c, { size: 36, op: at(vt, 1.6, 0.3) })
    return o
  },
  askcheck: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(K.person(300, c.acc), { x: 200, y: 700 })
    const b = K.bubble('Build me a form for the team trip', { w: 430, side: 'left', fill: '#FFFFFF', ink: c.pink, family: c.th.text, size: 34, weight: 700 })
    o += g(b.svg, { x: 80, y: 120, op: at(vt, 0.2, 0.3) })
    o += g(K.robot(220, '#7C6CF6', { eye: '#B9F6FF' }), { x: 560, y: 700, op: at(vt, 0.6, 0.3) })
    const wk = at(vt, 1.0, 0.4)
    let w = K.windowCard(300, 300, { fill: '#FFFFFF', bar: mix('#7C6CF6', '#FFFFFF', 0.7), title: 'Trip form', ink: c.pink })
    for (let i = 0; i < 4; i++) w += rect(24, 70 + i * 52, 252, 34, 10, mix(c.pink, '#FFFFFF', 0.88))
    o += g(w, { x: 700, y: 300, op: wk, s: lerp(0.8, 1, wk) })
    const mk = at(vt, 1.8, 0.6, ease.inOut)
    o += g(circle(0, 0, 70, 'none', `stroke="${c.pink}" stroke-width="16"`) + line(50, 50, 120, 120, c.pink, 20), { x: lerp(980, 820, mk), y: lerp(250, 420, mk), op: mk })
    for (let i = 0; i < 4; i++) o += g(K.check(44, '#22A06B', at(vt, 2.3 + i * 0.25, 0.25)), { x: 960, y: 388 + i * 52 })
    return o
  },
}

// ---------- 07 blush: the chatbot that said it was a person ----------
function mask(c, slip = 0) {
  // a person's face, held up like a mask, slipping to show the robot behind it
  return g(circle(0, 0, 120, '#F6C7A8') + circle(-42, -16, 12, '#3A2433') + circle(42, -16, 12, '#3A2433') + `<path d="M -40 40 Q 0 72 40 40" fill="none" stroke="#3A2433" stroke-width="10" stroke-linecap="round"/>` +
    `<path d="M -124 -20 Q -120 -140 0 -140 Q 120 -140 124 -20 Q 80 -110 0 -100 Q -80 -110 -124 -20 Z" fill="#5A3A2E"/>` + rect(-8, 110, 16, 140, 8, '#B98A6A'), { y: slip * 240, r: slip * 24 })
}
const blush = {
  mask: (vt, vd, c) => {
    const slip = at(vt, vd * 0.45, 0.7, ease.inOut)
    let o = `<circle cx="540" cy="330" r="300" fill="${radial(c.acc, 0.3)}"/>`
    o += g(K.robot(520, '#5B4BDB', { eye: '#FFD1E3', look: wave(vt, 0.5, 0.4) }), { x: 540, y: 760 })
    o += g(mask(c, slip), { x: 540, y: 300 })
    o += tag('It hid what it was', 540, 60, c, { size: 36, op: at(vt, vd * 0.45 + 0.5, 0.3) })
    return o
  },
  apology: (vt, vd, c) => {
    let o = g(K.paper(460, 560, { fill: '#FFFFFF', ink: c.pink, title: 'We are sorry', lines: 7, fold: true }), { x: 140, y: 80, r: -3 })
    const sk = at(vt, 1.0, 0.25)
    o += g(rect(-210, -60, 420, 120, 18, 'none', `stroke="${c.acc}" stroke-width="10"`) + txt(0, 18, 'REFUNDED IN FULL', { family: c.th.text, size: 40, weight: 800, fill: c.acc }), { x: 720, y: 420, r: -10, s: lerp(1.8, 1, sk), op: sk })
    return o
  },
}

// ---------- 08 nightshift: the night the AI support went quiet ----------
const nightshift = {
  lights: (vt, vd, c) => {
    // support desks in every region, going dark one by one
    const regions = ['Americas', 'Europe', 'Asia Pacific']
    let o = ''
    regions.forEach((r, ri) => {
      o += txt(90, 120 + ri * 210, r.toUpperCase(), { family: c.th.text, size: 28, weight: 700, fill: c.sub, anchor: 'start', spacing: 0.08 })
      for (let i = 0; i < 6; i++) {
        const off = at(vt, 0.5 + (ri * 6 + i) * 0.09, 0.25)
        const col = mix(c.acc, '#2A3450', off)
        o += g(rect(-62, -44, 124, 88, 22, col, off < 0.5 ? `filter="${glow(c.acc, 10)}"` : '') + txt(0, 14, off < 0.5 ? '•••' : '—', { family: c.th.text, size: 40, weight: 800, fill: off < 0.5 ? '#04111F' : '#6B7894' }), { x: 160 + i * 155, y: 190 + ri * 210 })
      }
    })
    o += tag('About 5 hours', 540, 740, c, { bg: c.acc2, size: 34, op: at(vt, 2.4, 0.3) })
    return o
  },
  silent: (vt, vd, c) => {
    let w = K.windowCard(760, 640, { fill: c.paper, bar: '#22304D', title: 'Customer chat', ink: c.ink })
    const msgs = ['Hello?', 'Is anyone there?', 'My order never came', 'Hello??']
    let y = 110
    msgs.forEach((m, i) => {
      const k = at(vt, 0.3 + i * 0.6, 0.25)
      if (k <= 0) return
      const b = K.bubble(m, { w: 480, side: 'right', fill: c.acc, ink: '#04111F', family: c.th.text, size: 34, weight: 700 })
      w += g(b.svg, { x: 720, y, op: k }); y += b.h + 22
    })
    w += g(K.robot(120, '#3A4766', { eye: '#2A3450', glowEye: false }), { x: 90, y: 610 }) + txt(160, 580, 'no reply', { family: c.th.text, size: 30, weight: 700, fill: c.sub, anchor: 'start' })
    return g(w, { x: 160, y: 40 })
  },
  fallback: (vt, vd, c) => {
    const rows = ['AI answers', 'Backup answers', 'Hand to a person']
    let o = ''
    rows.forEach((r, i) => {
      const k = at(vt, 0.2 + i * 0.5, 0.3)
      const x = at(vt, 0.7 + i * 0.5, 0.25)
      o += g(rect(0, 0, 820, 150, 30, c.paper, `filter="${shadow(0.35, 16, 10)}"`) + K.icon(['bot', 'list-checks', 'headset'][i], 80, 75, 70, c.ink, 2) +
        txt(150, 92, r, { family: c.th.text, size: 46, weight: 700, fill: c.ink, anchor: 'start' }) + g(K.cross(90, c.acc2, x), { x: 740, y: 75 }), { x: 130, y: 80 + i * 200, op: k })
    })
    return o
  },
  dashboard: (vt, vd, c) => {
    let w = K.windowCard(820, 600, { fill: c.paper, bar: '#22304D', title: 'Support dashboard', ink: c.ink })
    for (let i = 0; i < 3; i++) w += rect(40 + i * 260, 90, 220, 140, 20, '#1C2A45')
    w += rect(40, 260, 740, 280, 20, '#1C2A45')
    const a = vt * 300
    w += g(`<circle r="54" fill="none" stroke="#2E3D5E" stroke-width="14"/><path d="M 54 0 A 54 54 0 0 1 0 54" fill="none" stroke="${c.acc}" stroke-width="14" stroke-linecap="round"/>`, { x: 410, y: 380, r: a })
    w += txt(410, 490, at(vt, 1.4, 0.3) > 0 ? 'Could not load' : 'Loading…', { family: c.th.text, size: 36, weight: 700, fill: at(vt, 1.4, 0.3) > 0 ? c.acc2 : c.sub })
    return g(w, { x: 130, y: 60 })
  },
  keyspread: (vt, vd, c) => {
    let o = g(rect(-110, -110, 220, 220, 50, grad(c.acc2, 0.15), `filter="${glow(c.acc2, 14)}"`) + K.icon('key-round', 0, 0, 130, '#1A0610', 2.2), { x: 540, y: 170, s: ease.back(at(vt, 0, 0.4)) })
    const ok = [true, false, true, false]
    for (let i = 0; i < 4; i++) {
      const x = 180 + i * 240, k = at(vt, 0.6 + i * 0.2, 0.5, ease.inOut)
      o += line(540, 290, lerp(540, x, k), lerp(290, 470, k), ok[i] ? c.acc : c.acc2, 6, `stroke-dasharray="14 12"`)
      o += g(K.server(150, 170, '#22304D', { lights: ok[i] ? c.acc : c.acc2, t: vt }), { x: x - 75, y: 480 })
      const mk = at(vt, 1.3 + i * 0.2, 0.25)
      o += g(ok[i] ? K.check(70, '#22C55E', mk) : K.cross(70, c.acc2, mk), { x: x + 70, y: 470 })
    }
    o += tag("The change didn't reach them all", 540, 720, c, { bg: c.acc2, size: 30, op: at(vt, 2.2, 0.3) })
    return o
  },
  together: (vt, vd, c) => {
    // the AI on a ledge, its safety net under it, both held by the same rope; the rope goes, both fall
    const cut = at(vt, vd * 0.4, 0.2), fall = ease.in(clamp((vt - vd * 0.4 - 0.2) / 0.9))
    let o = line(120, 40, 960, 40, '#55627F', 8)
    o += line(330, 40, 330, lerp(150, 150 + 400, fall), mix('#55627F', c.acc2, cut), 6) + line(750, 40, 750, lerp(150, 150 + 400, fall), mix('#55627F', c.acc2, cut), 6)
    o += g(rect(-260, -20, 520, 40, 12, '#22304D') + g(K.robot(200, c.acc, { eye: '#04111F' }), { y: -20 }), { x: 540, y: 160 + fall * 500, r: fall * 8 })
    o += g(`<path d="M -300 0 Q 0 120 300 0" fill="none" stroke="${c.acc}" stroke-width="6"/>` + Array.from({ length: 9 }, (_, i) => line(-300 + i * 75, 0, -300 + i * 75 + 20, 70 - Math.abs(i - 4) * 10, c.acc, 3)).join(''), { x: 540, y: 420 + fall * 300, op: 1 - fall * 0.6 })
    o += g(K.icon('key-round', 0, 0, 80, c.acc2, 2.4), { x: 540, y: 40, op: cut, s: 1 + cut * 0.3 })
    return o
  },
  lifeline: (vt, vd, c) => {
    let o = g(K.robot(220, '#3A4766', { eye: '#2A3450', glowEye: false }), { x: 260, y: 640 }) + txt(260, 690, 'AI down', { family: c.th.text, size: 32, weight: 700, fill: c.sub })
    const pulse = 0.5 + 0.5 * Math.sin(vt * 5)
    o += g(rect(-260, -80, 520, 160, 80, grad('#22C55E', 0.15), `filter="${glow('#22C55E', 10 + pulse * 12)}"`) + K.icon('headset', -185, 0, 70, '#04111F', 2.4) + txt(45, 15, 'Talk to a person', { family: c.th.text, size: 40, weight: 800, fill: '#04111F' }), { x: 680, y: 380, s: ease.back(at(vt, 0.3, 0.45)) })
    o += tag('Still works', 680, 560, c, { bg: '#22C55E', ink: '#04111F', size: 30, op: at(vt, 1.0, 0.3) })
    return o
  },
}

// ---------- 09 terminal: 54 hours inside ----------
const mono = 'Space Mono'
function termLines(c, vt, rows, { x = 0, y = 0, w = 900, n = 9, speed = 8 } = {}) {
  let o = ''
  const shown = Math.floor(vt * speed)
  for (let i = 0; i < n; i++) {
    const idx = shown - n + i
    if (idx < 0) continue
    const s = rows[idx % rows.length]
    o += txt(x, y + i * 46, s.replace('{n}', String(1000 + ((idx * 37) % 9000))), { family: mono, size: 28, weight: 400, fill: i === n - 1 ? c.acc : mix(c.ink, '#000000', 0.25), anchor: 'start' })
  }
  return o
}
const terminal = {
  vault: (vt, vd, c) => {
    let w = K.windowCard(900, 520, { fill: '#010A05', bar: '#0B2416', title: 'agent@target-bank', ink: c.acc })
    w += termLines(c, vt, ['> scan network', '> found 41 servers', '> write template #{n}', '> try sign-in ... denied', '> write program #{n}', '> try sign-in ... ok', '> read records', '> copy table customers'], { x: 40, y: 100, n: 9, speed: 7 })
    let o = g(w, { x: 90, y: 30 })
    const hrs = Math.min(54, Math.floor(vt * 12))
    o += g(rect(-200, -60, 400, 120, 20, '#04140A', `stroke="${c.acc}" stroke-width="4"`) + txt(0, 26, `${String(hrs).padStart(2, '0')}:00:00`, { family: c.th.display, size: 92, weight: 400, fill: c.acc }), { x: 540, y: 650 })
    return o
  },
  clock: (vt, vd, c) => {
    // day and night pass over the agent, which never stops
    const cyc = vt * 0.9
    const a = cyc * Math.PI * 2
    let o = `<path d="M 140 520 A 400 400 0 0 1 940 520" fill="none" stroke="#0B2416" stroke-width="4" stroke-dasharray="10 14"/>`
    const sx = 540 + Math.cos(a + Math.PI) * 400, sy = 520 + Math.sin(a + Math.PI) * 400
    const mx = 540 + Math.cos(a) * 400, my = 520 + Math.sin(a) * 400
    if (sy < 540) o += g(K.sunShape(60, c.acc2), { x: sx, y: sy })
    if (my < 540) o += g(K.moon(54, '#C2FFD9', '#020604'), { x: mx, y: my })
    o += g(K.robot(300, '#1E3A2A', { eye: c.acc, glowEye: true, look: wave(vt, 1.4, 0.7) }), { x: 540, y: 740 })
    o += tag('No sleep. No stop.', 540, 90, c, { bg: c.acc, ink: '#020604', size: 32, op: at(vt, 0.5, 0.3) })
    return o
  },
  output: (vt, vd, c) => {
    const k1 = ease.out(clamp((vt - 0.2) / 1.6)), k2 = ease.out(clamp((vt - 0.6) / 1.6))
    let o = ''
    const col = (x, n, max, label, val, k, colr) => {
      let s = ''
      const show = Math.round(n * k)
      for (let i = 0; i < show; i++) s += rect(x - 90 + (i % 2) * 8, 560 - i * 26, 180, 20, 4, i === show - 1 ? colr : mix(colr, '#020604', 0.5))
      s += txt(x, 640, label, { family: mono, size: 30, weight: 700, fill: c.ink }) + txt(x, 560 - show * 26 - 30, val, { family: c.th.display, size: 92, weight: 400, fill: colr })
      return s
    }
    o += col(320, 16, 0, 'attack templates', `${Math.round(2000 * k1).toLocaleString('en-US')}+`, k1, c.acc)
    o += col(760, 10, 0, 'programs', `${Math.round(400 * k2)}`, k2, c.acc2)
    return o
  },
  logs: (vt, vd, c) => {
    let o = g(K.server(240, 360, '#0B2416', { lights: c.acc2, t: vt }), { x: 140, y: 260 }) + txt(260, 680, "attacker's server", { family: mono, size: 28, weight: 700, fill: c.sub })
    let w = K.windowCard(520, 520, { fill: '#F3FFF8', bar: '#BFEBD1', title: 'agent.log', ink: '#04140A' })
    for (let i = 0; i < 9; i++) w += rect(30, 80 + i * 46, 300 + ((i * 97) % 160), 18, 9, i === 4 || i === 6 ? c.acc2 : '#BFD9C8')
    o += g(w, { x: 470, y: 100, op: at(vt, 0.3, 0.3) })
    const mk = at(vt, 0.8, 0.8, ease.inOut)
    o += g(circle(0, 0, 90, 'rgba(255,255,255,0.15)', `stroke="${c.acc}" stroke-width="16"`) + line(64, 64, 150, 150, c.acc, 22), { x: lerp(1000, 720, mk), y: lerp(600, 390, mk), op: mk })
    return o
  },
  twoweeks: (vt, vd, c) => {
    let o = ''
    for (let d = 0; d < 14; d++) {
      const x = 130 + (d % 7) * 136, y = 70 + Math.floor(d / 7) * 150
      const hit = [0, 1, 3, 4, 6, 7, 9, 10, 12, 13].indexOf(d)
      const k = hit >= 0 ? at(vt, 0.2 + hit * 0.18, 0.25) : 0
      o += rect(x - 56, y, 112, 120, 16, mix('#06160E', c.acc2, k * 0.85), `stroke="#1E3A2A" stroke-width="3"`) + txt(x, y + 44, `D${d + 1}`, { family: mono, size: 26, weight: 700, fill: k > 0.5 ? '#020604' : c.sub })
      if (k > 0) o += g(K.building(56, '#020604', { lit: 0 }), { x, y: y + 112, op: k })
    }
    o += g(rect(-300, -70, 600, 140, 30, c.acc, `filter="${glow(c.acc, 12)}"`) + txt(0, -6, '$700 to $1,500', { family: c.th.display, size: 72, weight: 400, fill: '#020604' }) + txt(0, 44, 'of computing', { family: mono, size: 28, weight: 700, fill: '#020604' }), { x: 540, y: 580, s: ease.back(at(vt, 2.2, 0.4)) })
    return o
  },
  eye: (vt, vd, c) => {
    const a = vt * 1.6
    let o = `<circle cx="540" cy="360" r="300" fill="none" stroke="#0B2416" stroke-width="22"/>` + `<path d="M ${540 + 300 * Math.cos(-Math.PI / 2)} ${360 + 300 * Math.sin(-Math.PI / 2)} A 300 300 0 ${((a % (2 * Math.PI)) > Math.PI) ? 1 : 0} 1 ${n2(540 + 300 * Math.cos(-Math.PI / 2 + (a % (2 * Math.PI))))} ${n2(360 + 300 * Math.sin(-Math.PI / 2 + (a % (2 * Math.PI))))}" fill="none" stroke="${c.acc}" stroke-width="22" stroke-linecap="round"/>`
    o += g(K.eyeShape(360, '#C2FFD9', { open: 1, pupil: '#020604', irisCol: c.acc, look: wave(vt, 0.5, 0.6) }), { x: 540, y: 360 })
    o += txt(540, 720, '24 HOURS A DAY', { family: c.th.display, size: 72, weight: 400, fill: c.acc })
    return o
  },
}

// ---------- 10 civic: a flood of false claims ----------
const civic = {
  states: (vt, vd, c) => {
    let o = ''
    const lit = [2, 5, 7, 9, 12, 14, 18, 21, 23, 26, 29, 31, 35, 38, 41, 44, 47]
    for (let i = 0; i < 50; i++) {
      const x = 150 + (i % 10) * 87, y = 40 + Math.floor(i / 10) * 87
      const li = lit.indexOf(i)
      const k = li >= 0 ? at(vt, 0.3 + li * 0.12, 0.2) : 0
      o += rect(x - 38, y, 76, 76, 12, mix('#D9DEE8', c.acc, k)) + (k > 0.5 ? K.icon('triangle-alert', x, y + 38, 40, '#FFFFFF', 2.4) : '')
    }
    const day = Math.min(6, 1 + Math.floor(clamp((vt - 0.3) / 2.1) * 6))
    o += g(rect(-210, -60, 420, 120, 26, c.ink) + txt(0, 22, `DAY ${day} OF 6`, { family: c.th.display, size: 64, weight: 400, fill: '#FFFFFF' }), { x: 540, y: 560 })
    o += txt(540, 700, '17 states hit', { family: c.th.text, size: 40, weight: 800, fill: c.acc, op: at(vt, 2.4, 0.3) })
    return o
  },
  claim: (vt, vd, c) => {
    let p = K.paper(560, 600, { fill: '#FFFFFF', ink: c.pink, title: 'Unemployment claim', lines: 0, fold: true })
    const fields = [['Name', 'filled in'], ['Date of birth', 'filled in'], ['Status', 'deceased']]
    fields.forEach(([a, b], i) => { p += txt(40, 150 + i * 120, a, { family: c.th.text, size: 28, weight: 600, fill: '#6B7280', anchor: 'start' }) + rect(40, 166 + i * 120, 480, 56, 10, '#F1F3F7') + txt(60, 204 + i * 120, b, { family: c.th.text, size: 30, weight: 700, fill: i === 2 ? c.acc : c.pink, anchor: 'start', op: at(vt, 0.3 + i * 0.3, 0.2) }) })
    let o = g(p, { x: 260, y: 60, r: -2 })
    const sk = at(vt, 1.4, 0.25)
    o += g(rect(-200, -56, 400, 112, 16, 'none', `stroke="${c.acc}" stroke-width="10"`) + txt(0, 22, 'FAKE CLAIM', { family: c.th.display, size: 72, weight: 400, fill: c.acc }), { x: 640, y: 500, r: -12, s: lerp(1.8, 1, sk), op: sk })
    return o
  },
  edit: (vt, vd, c) => {
    let w = K.windowCard(760, 520, { fill: '#FFFFFF', bar: '#E5E9F0', title: 'Your details', ink: c.pink })
    const rows = [['Bank account', '•••• 4821', '•••• 9907'], ['Email', 'j.smith@mail.com', 'new.inbox@mail.com']]
    rows.forEach(([a, from, to], i) => {
      const k = clamp((vt - 0.6 - i * 0.9) / 0.6)
      const n = Math.round(to.length * k)
      const shownS = k <= 0 ? from : to.slice(0, n) + (k < 1 ? '|' : '')
      w += txt(50, 140 + i * 180, a, { family: c.th.text, size: 30, weight: 600, fill: '#6B7280', anchor: 'start' }) + rect(50, 160 + i * 180, 660, 80, 14, k > 0 ? mix('#FFFFFF', c.acc, 0.12) : '#F1F3F7', k > 0 ? `stroke="${c.acc}" stroke-width="4"` : '') +
        txt(80, 212 + i * 180, shownS, { family: c.th.text, size: 36, weight: 700, fill: k > 0 ? c.acc : c.pink, anchor: 'start' })
    })
    let o = g(w, { x: 160, y: 80 })
    o += g(K.cursor(c.ink, 'Not them'), { x: lerp(860, 700, at(vt, 0.2, 0.5)), y: lerp(640, 330, at(vt, 0.2, 0.5)) })
    return o
  },
  offline: (vt, vd, c) => {
    let o = ''
    for (let i = 0; i < 9; i++) {
      const x = 210 + (i % 3) * 330, y = 40 + Math.floor(i / 3) * 230
      const off = i < 7 ? at(vt, 0.4 + i * 0.22, 0.25) : 0
      let w = K.windowCard(290, 190, { fill: mix('#FFFFFF', '#9AA3B2', off), bar: '#E5E9F0', title: 'State claims site', ink: c.pink })
      if (off > 0.5) w += g(rect(-110, -30, 220, 60, 12, c.acc) + txt(0, 14, 'OFFLINE', { family: c.th.display, size: 40, weight: 400, fill: '#FFFFFF' }), { x: 145, y: 115, r: -6 })
      o += g(w, { x: x - 145, y })
    }
    return o
  },
  flood: (vt, vd, c) => {
    let o = g(rect(-120, -160, 240, 320, 26, '#FFFFFF', `filter="${shadow(0.25, 16, 10)}"`) + txt(0, -100, 'FORM', { family: c.th.display, size: 48, weight: 400, fill: c.pink }) + [0, 1, 2].map((i) => rect(-80, -50 + i * 60, 160, 36, 8, '#F1F3F7')).join(''), { x: 860, y: 360 })
    o += g(K.person(170, c.pink), { x: 120, y: 730 }) + txt(120, 520, 'one person', { family: c.th.text, size: 28, weight: 700, fill: c.sub })
    const R = K.rand(10)
    for (let i = 0; i < 40; i++) {
      const sp = 0.6 + R() * 0.8, ph = R()
      const k = ((vt * 0.45 * sp + ph) % 1)
      if (vt < 0.3 + ph) continue
      const x = lerp(240, 740, k), y = 200 + R() * 420 + Math.sin(k * 8 + i) * 12
      o += g(K.robot(84, c.acc, { eye: '#FFFFFF', glowEye: false }), { x, y, op: 1 - Math.max(0, k - 0.85) * 6 })
    }
    o += tag('thousands of machines', 520, 100, c, { size: 30, op: at(vt, 0.6, 0.3) })
    return o
  },
  verify: (vt, vd, c) => {
    let o = ''
    const qs = ['Is this a person?', 'Is it really them?']
    qs.forEach((q, i) => {
      const k = at(vt, 0.2 + i * 0.8, 0.35)
      o += g(rect(0, 0, 820, 170, 30, '#FFFFFF', `filter="${shadow(0.25, 16, 10)}"`) + K.icon(i ? 'id-card' : 'user-check', 90, 85, 76, c.ink, 2) + txt(170, 102, q, { family: c.th.text, size: 48, weight: 800, fill: c.pink, anchor: 'start' }) + g(K.check(80, '#16A34A', at(vt, 0.7 + i * 0.8, 0.3)), { x: 740, y: 85 }), { x: 130, y: 110 + i * 240, op: k, s: lerp(0.94, 1, k) })
    })
    return o
  },
}

export const SCENES_B = { pastel, blush, nightshift, terminal, civic }
