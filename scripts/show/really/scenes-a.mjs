/**
 * The illustrated scenes of Shorts 01 to 05. Each scene is drawn in the picture's own space (1080 wide, 760 tall),
 * from vt (seconds since the scene began), vdur (how long it stays), c (the colours and helpers) and v (the line's
 * settings). One object stands for each story and changes with it, as the sample did with its table.
 */
import * as K from './kit.mjs'
const { clamp, lerp, ease, step, mix, n2, g, rect, circle, line, txt, grad, shadow, glow, radial, wave } = K

export function tag(text, x, y, c, { bg = null, ink = null, size = 30, anchor = 'middle', op = 1 } = {}) {
  const w = K.measure(text, c.th.text, size, 700) + size * 1.4
  const fill = bg || c.acc, fg = ink || K.onColor(fill)
  const x0 = anchor === 'middle' ? -w / 2 : anchor === 'end' ? -w : 0
  return g(rect(x0, -size * 0.95, w, size * 1.9, size * 0.95, fill, `filter="${shadow(0.2, 8, 5)}"`) + txt(x0 + w / 2, size * 0.36, text, { family: c.th.text, size, weight: 700, fill: fg }), { x, y, op })
}
const ground = (c, y = 690, op = 0.35) => `<ellipse cx="540" cy="${y}" rx="470" ry="34" fill="${radial('#000000', 0.5)}" opacity="${op}"/>`

// ---------- 01 ledger: the office, the AI bill, the people who leave ----------
function desk(s, col) {
  return g(rect(-110, -26, 220, 26, 8, K.grad(col, 0.1)) + rect(-96, 0, 14, 70, 4, K.darken(col, 0.3)) + rect(82, 0, 14, 70, 4, K.darken(col, 0.3)) +
    g(rect(-44, -96, 88, 60, 8, '#1E2A4A') + rect(-38, -90, 76, 48, 5, '#6FA8FF') + rect(-6, -36, 12, 10, 2, '#1E2A4A'), { x: 30 }), { s })
}
function chair(s, col) { return g(rect(-34, -90, 68, 54, 14, col) + rect(-42, -40, 84, 16, 8, col) + rect(-5, -24, 10, 30, 3, col) + rect(-30, 4, 60, 8, 4, col), { s }) }
function coinStack(n, x, y, c, w = 90) {
  let o = ''
  for (let i = 0; i < n; i++) {
    const cy = y - i * 22
    o += `<ellipse cx="${x}" cy="${n2(cy + 10)}" rx="${w}" ry="26" fill="${K.darken(c.acc2, 0.35)}"/>` + rect(x - w, cy - 10, w * 2, 20, 0, K.darken(c.acc2, 0.2)) + `<ellipse cx="${x}" cy="${n2(cy - 10)}" rx="${w}" ry="26" fill="${grad(c.acc2, 0.2)}"/>`
  }
  return o
}
function office(vt, c, { gone = 0, coins = 6, people = true, label = true }) {
  const seats = [[200, 380, 0.82], [380, 380, 0.82], [560, 380, 0.82], [160, 620, 1], [370, 620, 1], [580, 620, 1]]
  let o = ground(c, 700)
  seats.forEach(([x, y, s], i) => {
    const goneK = clamp(gone * seats.length - i)
    const pk = ease.in(goneK)
    o += g(chair(s, c.mood ? '#3A3550' : K.mix(c.ink, c.th.bg[1], 0.6)), { x, y: y - 20 })
    if (people) o += g(K.person(150, K.mix('#7FA7FF', c.acc, 0), {}), { x, y: y - 22, s: s * (1 - pk), op: 1 - pk })
    if (goneK > 0 && goneK < 1) o += g(K.cross(60, c.acc, goneK), { x, y: y - 120 * s })
    o += g(desk(s, '#C9A36A'), { x, y: y + 6 })
  })
  const n = Math.round(coins)
  o += coinStack(n, 880, 660, c)
  if (label) o += tag("Next year's AI bill", 880, 660 - n * 22 - 80, c, { bg: c.acc2, size: 28 })
  return o
}
const ledger = {
  bill: (vt, vd, c) => office(vt, c, { coins: 4 + 9 * ease.out(vt / 2.4) }),
  cut: (vt, vd, c) => office(vt, c, { gone: ease.inOut((vt - 0.2) / Math.min(1.6, vd * 0.8)), coins: 13 + 5 * ease.out(vt / 1.6) }),
  knowledge: (vt, vd, c) => {
    // what a person knows travels with them: they walk out of the door, and their know-how goes too
    const walk = ease.inOut((vt - vd * 0.35) / Math.max(0.9, vd * 0.45))
    let o = ground(c, 700)
    o += g(K.door(200, 360, '#3B2F55', { open: clamp(walk * 3), light: c.acc2, frame: '#C9A36A' }), { x: 800, y: 690 })
    o += g(chair(1.15, K.mix(c.ink, c.th.bg[1], 0.6)), { x: 330, y: 600 })
    o += g(desk(1.3, '#C9A36A'), { x: 330, y: 616 })
    const px = lerp(330, 900, walk), pop = 1 - clamp((walk - 0.85) / 0.15)
    o += g(K.person(230, '#7FA7FF'), { x: px, y: 600 + walk * 80, op: pop, s: 1 - walk * 0.25 })
    const items = ['Clients', 'Workarounds', 'Who to call', 'Why it works']
    items.forEach((s, i) => {
      const [ox, oy] = [[-140, -330], [140, -330], [-140, -220], [140, -220]][i]
      const bob = Math.sin(vt * 2 + i) * 6
      const hx = clamp(px + ox * (1 - walk * 0.4), 150, 930), hy = 600 + oy + bob + walk * 60
      const inK = ease.back(clamp((vt - 0.15 - i * 0.25) / 0.4))
      const op = inK * pop
      o += g(rect(-125, -42, 250, 84, 22, c.paper, `filter="${shadow(0.25, 10, 8)}"`) + txt(0, 12, s, { family: c.th.text, size: 31, weight: 700, fill: c.pink }), { x: hx, y: hy, s: inK * (1 - walk * 0.35), op })
    })
    if (walk > 0.92) o += tag('Gone with them', 520, 230, c, { bg: c.acc, size: 32, op: clamp((walk - 0.92) / 0.08) })
    return o
  },
  check: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(chair(1.1, K.mix(c.ink, c.th.bg[1], 0.6)), { x: 330, y: 560 })
    o += g(K.robot(240, '#8FB3FF', { eye: '#9EF0FF', look: wave(vt, 0.5, 0.5) }), { x: 330, y: 560 })
    o += g(desk(1.25, '#C9A36A'), { x: 330, y: 576 })
    o += g(K.person(260, '#F2B544'), { x: 820, y: 680 })
    for (let i = 0; i < 3; i++) {
      const t0 = 0.4 + i * Math.max(0.9, vd / 4)
      const k = ease.inOut((vt - t0) / 0.8)
      if (vt < t0) continue
      const x = lerp(400, 640, k), y = lerp(430, 300 + i * 8, k) - i * 0
      o += g(K.paper(150, 190, { fill: c.paper, ink: c.pink, lines: 4, fold: false }) + (k >= 1 ? g(K.check(70, '#22A06B', clamp((vt - t0 - 0.85) / 0.3)), { x: 130, y: 20 }) : ''), { x: x - i * 26, y: y - i * 30 })
    }
    o += tag('A person checks', 820, 210, c, { bg: c.acc2, size: 28 })
    return o
  },
}

// ---------- 02 newsprint: the calendar that loses 5,000 jobs a month ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function calendarPage(month, c, k = 0, { big = '\u22125,000', sub = 'jobs' } = {}) {
  let o = rect(-260, -40, 520, 560, 26, c.paper, `filter="${shadow(0.25, 18, 12)}"`)
  o += rect(-260, -40, 520, 120, 26, c.acc) + rect(-260, 50, 520, 30, 0, c.acc)
  o += txt(0, 40, month.toUpperCase(), { family: c.th.text, size: 46, weight: 800, fill: '#FFFFFF', spacing: 0.1 })
  o += txt(0, 300, big, { family: c.fam, size: 150, weight: c.dw, fill: c.pink })
  o += txt(0, 400, sub, { family: c.th.text, size: 50, weight: 700, fill: K.mix(c.pink, c.paper, 0.4) })
  return o
}
const newsprint = {
  calendar: (vt, vd, c) => {
    const per = 1.05
    const n = Math.max(0, Math.floor(vt / per)), lt = vt - n * per
    let o = ''
    // rings at the top
    o += g(calendarPage(MONTHS[(n + 1) % 12], c), { x: 540, y: 140 })
    const tear = ease.in((lt - 0.55) / 0.45)
    o += g(calendarPage(MONTHS[n % 12], c), { x: 540 + tear * 260, y: 140 + tear * 520, r: tear * 38, op: 1 - tear })
    for (let i = 0; i < 6; i++) o += rect(540 - 220 + i * 84, 70, 22, 70, 11, K.darken(c.pink, 0.1))
    o += tag(`${(n + 1) * 5},000 jobs`, 540, 720, c, { bg: c.acc2, size: 30, op: clamp(vt / 0.4) })
    return o
  },
  clerks: (vt, vd, c) => {
    let o = ground(c, 700)
    // filing cabinet
    o += g(rect(-90, -330, 180, 330, 12, grad('#8C8F99', 0.12)) + [0, 1, 2].map((i) => rect(-74, -312 + i * 106, 148, 90, 8, '#A6A9B3') + rect(-30, -270 + i * 106, 60, 12, 6, '#5B5E66')).join(''), { x: 190, y: 690 })
    // desk with paper towers
    o += rect(330, 520, 560, 30, 10, grad('#B8885A', 0.1)) + rect(350, 550, 18, 140, 4, '#7A5634') + rect(852, 550, 18, 140, 4, '#7A5634')
    for (let s = 0; s < 3; s++) { const hgt = 6 + s * 4 + Math.floor(clamp(vt / 1.5) * 4); for (let i = 0; i < hgt; i++) o += rect(380 + s * 150, 512 - i * 14, 120, 12, 3, i % 2 ? '#FFFFFF' : '#EFEAE0', `stroke="#d8d0c0" stroke-width="1"`) }
    o += g(K.person(230, c.acc2), { x: 800, y: 520 })
    const pulse = 0.5 + 0.5 * Math.sin(vt * 4)
    o += rect(150, 140, 780, 580, 40, 'none', `stroke="${c.acc}" stroke-width="${n2(6 + 4 * pulse)}" stroke-dasharray="26 18" opacity="${n2(clamp(vt / 0.5))}"`)
    o += tag('Most at risk', 540, 140, c, { bg: c.acc, size: 32 })
    return o
  },
  scale: (vt, vd, c) => {
    const tilt = ease.elastic(clamp((vt - 0.3) / 1.6)) * 14
    let o = ground(c, 700)
    o += rect(526, 220, 28, 460, 10, grad(c.pink, 0.1)) + rect(420, 670, 240, 26, 13, c.pink) + circle(540, 214, 26, c.acc2)
    const beam = g(rect(-360, -12, 720, 24, 12, grad(c.pink, 0.1)), { x: 540, y: 220, r: tilt })
    o += beam
    const lx = 540 - 360 * Math.cos(tilt * Math.PI / 180), ly = 220 - 360 * Math.sin(tilt * Math.PI / 180)
    const rx = 540 + 360 * Math.cos(tilt * Math.PI / 180), ry = 220 + 360 * Math.sin(tilt * Math.PI / 180)
    const pan = (x, y, label, col, weight) => line(x - 110, y + 160, x, y, c.pink, 4) + line(x + 110, y + 160, x, y, c.pink, 4) + `<path d="M ${x - 140} ${y + 160} L ${x + 140} ${y + 160} Q ${x + 120} ${y + 220} ${x} ${y + 220} Q ${x - 120} ${y + 220} ${x - 140} ${y + 160} Z" fill="${grad(col, 0.12)}"/>` +
      g(weight, { x, y: y + 158 }) + txt(x, y + 290, label, { family: c.th.text, size: 38, weight: 800, fill: c.ink })
    o += pan(lx, ly, 'Use of AI', c.acc2, rect(-26, -40, 52, 40, 8, K.lighten(c.acc2, 0.3)))
    o += pan(rx, ry, 'Risk', c.acc, rect(-80, -110, 160, 110, 16, grad(K.darken(c.acc, 0.25), 0.1)) + txt(0, -38, 'HIGH', { family: c.th.text, size: 34, weight: 900, fill: '#FFFFFF' }))
    return o
  },
  learn: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(rect(-300, -380, 600, 360, 26, '#2B2B30') + rect(-280, -362, 560, 324, 14, c.paper) + `<path d="M -360 -14 L 360 -14 L 330 20 L -330 20 Z" fill="#3A3A42"/>`, { x: 520, y: 640 })
    const items = ['Ask it to draft', 'Check what it wrote', 'Hand it a real task']
    items.forEach((s, i) => {
      const k = clamp((vt - 0.4 - i * 0.6) / 0.3)
      o += g(rect(0, 0, 500, 74, 18, K.mix(c.acc2, c.paper, 0.88)) + g(K.check(46, c.acc2, k), { x: 44, y: 37 }) + txt(84, 48, s, { family: c.th.text, size: 30, weight: 700, fill: c.pink, anchor: 'start' }), { x: 270, y: 300 + i * 92, op: clamp((vt - 0.2 - i * 0.6) / 0.3) })
    })
    o += g(K.person(240, c.acc), { x: 920, y: 690 })
    return o
  },
}

// ---------- 03 mint: the buyer that is now an agent ----------
const mint = {
  pitch: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(K.paper(420, 540, { fill: c.paper, ink: c.pink, title: 'Your sales pitch', lines: 9, hot: Math.floor((vt * 3) % 9), hotCol: K.mix(c.acc, c.paper, 0.6) }), { x: 150, y: 110 })
    const sy = 170 + ((vt * 180) % 460)
    o += rect(150, sy, 420, 10, 5, c.acc, `filter="${glow(c.acc, 8)}" opacity="0.8"`)
    o += g(K.robot(330, c.acc, { eye: '#B9F6FF', look: -0.6 }), { x: 790, y: 690 })
    o += g(circle(0, 0, 60, 'none', `stroke="${c.pink}" stroke-width="16"`) + line(42, 42, 110, 110, c.pink, 20), { x: 640, y: 430, r: -10 + wave(vt, 0.6, 6) })
    return o
  },
  agent: (vt, vd, c) => {
    const k = ease.back(clamp(vt / 0.5))
    let o = `<circle cx="540" cy="380" r="${n2(330 * k)}" fill="${radial(c.acc, 0.35)}"/>`
    o += g(K.robot(640, c.acc, { eye: '#B9F6FF', look: wave(vt, 0.4, 0.9), blink: vt % 3 > 2.85 ? 1 : 0 }), { x: 540, y: 980, s: k })
    o += tag('Your next buyer', 540, 90, c, { bg: c.acc2, ink: '#111111', size: 34, op: clamp((vt - 0.3) / 0.3) })
    return o
  },
  doubt: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(K.robot(300, c.acc, { eye: '#B9F6FF' }), { x: 260, y: 690 })
    o += g(K.paper(220, 280, { fill: c.paper, ink: c.pink, title: 'AI says', lines: 5 }), { x: 410, y: 260, r: -4 })
    o += g(K.person(320, c.acc2), { x: 830, y: 690 })
    for (let i = 0; i < 3; i++) { const k = ease.back(clamp((vt - 0.3 - i * 0.35) / 0.3)); o += g(circle(0, 0, 46, c.paper, `filter="${shadow(0.2, 8, 6)}"`) + txt(0, 20, '?', { family: c.fam, size: 60, weight: c.dw, fill: c.acc }), { x: 740 + i * 90, y: 230 - (i % 2) * 50, s: k }) }
    return o
  },
  talk: (vt, vd, c) => {
    let o = ground(c, 700)
    o += g(K.person(300, c.acc2), { x: 230, y: 690 }) + g(K.person(300, c.acc), { x: 850, y: 690 })
    for (let i = 0; i < 4; i++) {
      const k = ease.back(clamp((vt - 0.2 - i * 0.4) / 0.3))
      const left = i % 2 === 0
      o += g(rect(-110, -46, 220, 92, 46, left ? c.acc2 : c.acc, `filter="${shadow(0.2, 8, 6)}"`) + [0, 1, 2].map((j) => circle(-40 + j * 40, 0, 10, '#FFFFFF')).join(''), { x: left ? 430 : 650, y: 180 + i * 110, s: k })
    }
    o += g(txt(0, 0, '\u00D72', { family: c.fam, size: 150, weight: c.dw, fill: c.acc }), { x: 540, y: 140, s: ease.back(clamp((vt - 1.4) / 0.4)), op: clamp((vt - 1.4) / 0.2) })
    return o
  },
  shortlist: (vt, vd, c) => {
    let o = g(rect(0, 0, 640, 680, 34, c.paper, `filter="${shadow(0.28, 20, 14)}"`) + rect(220, -30, 200, 70, 20, K.darken(c.pink, 0.1)) + txt(320, 110, 'SHORTLIST', { family: c.th.text, size: 40, weight: 900, fill: c.pink, spacing: 0.12 }), { x: 220, y: 40 })
    const rows = [['Supplier A', true], ['Supplier B', false], ['Supplier C', false]]
    rows.forEach(([n, proof], i) => {
      const y = 220 + i * 160
      const k = clamp((vt - 0.5 - i * 0.6) / 0.4)
      o += g(K.robot(60, c.acc, { glowEye: false }), { x: 290, y: y + 60, op: 0.0 }) + rect(260, y, 520, 120, 22, K.mix(c.acc, c.paper, 0.93)) + txt(300, y + 74, n, { family: c.th.text, size: 40, weight: 700, fill: c.pink, anchor: 'start' })
      if (proof) o += g(rect(-60, -40, 120, 80, 14, c.acc2) + txt(0, 12, 'PROOF', { family: c.th.text, size: 26, weight: 900, fill: '#111' }), { x: 690, y: y + 60, s: ease.back(k), op: k }) + g(K.check(60, '#16A34A', k), { x: 760, y })
      else o += line(280, y + 60, 280 + 480 * ease.out(k), y + 60, c.acc, 10) + g(K.cross(60, '#DC2626', k), { x: 760, y })
    })
    o += g(K.robot(230, c.acc, { eye: '#B9F6FF', look: wave(vt, 0.7, 0.8) }), { x: 140, y: 720 })
    return o
  },
}

// ---------- 04 midnight: doors, keys, and an agent nobody watches ----------
function corridor(vt, c, openIdx = 2, open = 0, { all = false } = {}) {
  let o = ''
  o += rect(60, 660, 960, 40, 8, K.darken(c.th.bg[1], 0.3))
  ;[150, 360, 570, 780].forEach((x, i) => {
    const op = all ? open : i === openIdx ? open : 0
    o += g(K.door(170, 340, '#2E4A72', { open: op, light: c.acc, frame: '#0B1220' }), { x, y: 660 })
    if (op > 0.3) o += g(K.robot(170, '#050A14', { eye: c.acc, glowEye: true }), { x: x + 85, y: 655, op: clamp((op - 0.3) / 0.4) })
  })
  return o
}
const midnight = {
  doors: (vt, vd, c) => corridor(vt, c, 2, ease.inOut((vt - 0.3) / 1.2)) + tag('1 in 4', 655, 200, c, { size: 36, op: clamp((vt - 1.2) / 0.3) }),
  keyring: (vt, vd, c) => {
    let o = circle(540, 110, 70, 'none', `stroke="${c.acc2}" stroke-width="16"`) + rect(520, 0, 40, 60, 10, c.acc2)
    const cols = ['#9AA9C2', '#B8C4D8', c.acc, '#8796B0', '#A9B6CC']
    cols.forEach((col, i) => {
      const a = -40 + i * 20 + wave(vt + i * 0.3, 0.4, 4)
      const isA = i === 2
      o += g(g(K.key(300, col, { glowC: isA ? c.acc : null }), { r: 90 }), { x: 540 + Math.sin(a * Math.PI / 180) * 60, y: 110 + Math.cos(a * Math.PI / 180) * 60, r: a })
    })
    o += tag('The agent\u2019s key', 540, 640, c, { size: 32 })
    o += g(K.eyeShape(150, '#DDE6F3', { open: 0.6, irisCol: c.acc2 }) + line(-80, 50, 80, -50, '#FF5A5F', 12), { x: 880, y: 300, op: clamp((vt - 0.8) / 0.3) })
    o += txt(880, 410, 'Nobody watching', { family: c.th.text, size: 28, weight: 700, fill: c.sub, op: clamp((vt - 0.9) / 0.3) })
    return o
  },
  build: (vt, vd, c) => {
    let o = rect(240, 600, 600, 40, 12, grad('#3B5175', 0.1)) + rect(280, 640, 24, 80, 4, '#23324D') + rect(776, 640, 24, 80, 4, '#23324D')
    const k = ease.back(clamp((vt - 0.2) / 0.9))
    o += g(K.robot(380, '#9DB6DE', { eye: c.acc, op: 1 }), { x: 540, y: 600 + (1 - k) * 40, op: clamp(vt / 0.3) })
    for (let i = 0; i < 6; i++) { const a = vt * 3 + i; o += circle(540 + Math.cos(a) * (180 + i * 6), 360 + Math.sin(a * 1.3) * 120, 6, c.acc, `opacity="${n2(0.5 + 0.5 * Math.sin(vt * 5 + i))}"`) }
    o += g(K.icon('wrench', 0, 0, 120, c.acc, 2.4), { x: 840, y: 330, r: wave(vt, 1, 20) })
    return o
  },
  handover: (vt, vd, c) => {
    const k = ease.inOut((vt - 0.4) / 1.1)
    let o = rect(60, 660, 960, 40, 8, K.darken(c.th.bg[1], 0.3))
    o += g(K.person(340, '#7FA7D9'), { x: 240, y: 680 }) + g(K.robot(340, '#9DB6DE', { eye: c.acc }), { x: 840, y: 680 })
    o += g(K.key(200, c.acc, { glowC: c.acc }), { x: lerp(330, 680, k), y: lerp(430, 440, k) - Math.sin(k * Math.PI) * 120, r: k * 20 })
    o += tag('One key, to get it working', 540, 120, c, { size: 30, op: clamp((vt - 0.2) / 0.3) })
    return o
  },
  abandoned: (vt, vd, c) => {
    const k = ease.inOut((vt - 0.3) / 1.6)
    let o = rect(60, 660, 960, 40, 8, K.darken(c.th.bg[1], 0.3))
    o += g(K.person(340, '#7FA7D9'), { x: lerp(260, -120, k), y: 680, op: 1 - k })
    o += g(K.robot(340, '#9DB6DE', { eye: c.acc }), { x: 760, y: 680 }) + g(K.key(170, c.acc, { glowC: c.acc }), { x: 800, y: 470, r: 10 })
    o += g(rect(-140, -60, 280, 120, 14, c.paper, `stroke="${c.acc2}" stroke-width="3"`) + txt(0, -6, 'PROJECT', { family: c.fam, size: 44, fill: c.ink }) + txt(0, 38, 'ENDED', { family: c.fam, size: 44, fill: c.acc }), { x: 320, y: 220, r: -6, op: clamp((vt - 0.6) / 0.4) })
    o += g(K.clockFace(70, (vt * 9) % 12, (vt * 108) % 60, { face: c.paper, ink: c.ink, hand: c.acc }), { x: 900, y: 180 })
    return o
  },
  open: (vt, vd, c) => {
    const kk = ease.inOut((vt - 0.2) / 0.9), op = ease.inOut((vt - 1.0) / 1.2)
    let o = rect(60, 660, 960, 40, 8, '#05080F')
    o += g(K.door(260, 520, '#2E4A72', { open: op, light: c.acc, frame: '#020409' }), { x: 410, y: 660 })
    o += g(K.key(170, c.acc, { glowC: c.acc }), { x: lerp(980, 600, kk), y: lerp(200, 400, kk), r: lerp(-30, 0, kk), op: 1 - clamp((vt - 1.1) / 0.3) })
    o += tag('Still opens doors', 540, 100, c, { size: 32, op: clamp((vt - 1.2) / 0.3) })
    return o
  },
  badge: (vt, vd, c) => {
    const k = ease.back(clamp(vt / 0.5))
    let o = line(540, 0, 540, 80, c.acc2, 10)
    let b = rect(-300, 0, 600, 640, 40, '#F3F6FB', `filter="${shadow(0.35, 22, 16)}"`) + rect(-300, 0, 600, 120, 40, c.acc) + rect(-300, 80, 600, 40, 0, c.acc)
    b += rect(-60, 30, 120, 26, 13, '#F3F6FB') + txt(0, 100, 'AGENT ID', { family: c.th.text, size: 34, weight: 900, fill: '#111', spacing: 0.14 })
    b += g(K.robot(150, '#5A7BB0', { eye: '#9EF0FF' }), { x: -190, y: 330 }) + txt(-90, 220, 'Agent: invoices', { family: c.th.text, size: 36, weight: 800, fill: '#13213A', anchor: 'start' })
    const rows = [['Read invoices', true], ['Payroll', false], ['Customer files', false], ['Owner: a named person', true]]
    rows.forEach(([s, ok], i) => { const rk = clamp((vt - 0.5 - i * 0.35) / 0.3); b += g((ok ? K.check(40, '#16A34A', rk) : K.cross(40, '#DC2626', rk)), { x: -70, y: 280 + i * 80 }) + txt(-34, 292 + i * 80, s, { family: c.th.text, size: 30, weight: 600, fill: '#13213A', anchor: 'start', op: rk }) })
    o += g(b, { x: 540, y: 70, s: k, r: wave(vt, 0.3, 1.5) })
    return o
  },
}

// ---------- 05 receipt: the bill that never stops printing ----------
const mono = 'Space Mono'
const receipt = {
  receipt: (vt, vd, c) => {
    const len = 200 + 480 * ease.out(vt / 2.6) + vt * 20
    let o = rect(290, 0, 500, 110, 26, '#222', `filter="${shadow(0.35, 16, 10)}"`) + rect(330, 80, 420, 14, 7, '#000') + circle(720, 40, 10, '#FF2E88')
    let p = rect(0, 0, 380, len, 0, '#FFFFFF', `filter="${shadow(0.2, 10, 6)}"`)
    const nLines = Math.floor((len - 120) / 52)
    for (let i = 0; i < nLines; i++) p += txt(24, 48 + i * 52, 'AI answer', { family: mono, size: 26, fill: '#222', anchor: 'start' }) + txt(356, 48 + i * 52, '$0.02', { family: mono, size: 26, fill: '#222', anchor: 'end' })
    p += rect(24, len - 92, 332, 3, 1, '#222') + txt(24, len - 40, 'TOTAL', { family: mono, size: 32, weight: 700, fill: '#222', anchor: 'start' }) + txt(356, len - 40, '$' + (nLines * 0.02 + vt * 31.7).toFixed(2), { family: mono, size: 32, weight: 700, fill: c.acc, anchor: 'end' })
    p += `<path d="M 0 ${len} ${Array.from({ length: 19 }, (_, i) => `L ${i * 20 + 10} ${len + 12} L ${i * 20 + 20} ${len}`).join(' ')}" fill="#FFFFFF"/>`
    o = `<clipPath id="rc"><rect x="0" y="90" width="1080" height="700"/></clipPath><g clip-path="url(#rc)">${g(p, { x: 350, y: 90 + Math.max(0, len - 640) * -1 })}</g>` + o
    return o
  },
  coin: (vt, vd, c) => {
    let o = ''
    o += g(rect(-170, -90, 340, 180, 60, '#121212', `filter="${shadow(0.3, 14, 10)}"`) + txt(0, 18, 'Answer', { family: c.th.text, size: 52, weight: 700, fill: '#FFE65C' }) + `<path d="M -60 86 L -100 140 L -10 90 Z" fill="#121212"/>`, { x: 250, y: 220 })
    // the jar
    const fill = clamp(vt / 3.2)
    o += rect(620, 300, 300, 380, 50, 'rgba(255,255,255,0.55)', `stroke="#121212" stroke-width="8"`) + rect(600, 270, 340, 50, 18, '#121212')
    for (let i = 0; i < Math.floor(fill * 14); i++) o += `<ellipse cx="${770 + ((i % 3) - 1) * 70}" cy="${650 - Math.floor(i / 3) * 34}" rx="62" ry="20" fill="${grad('#F5B700', 0.2)}" stroke="#9A6E00" stroke-width="3"/>`
    o += tag('Your AI bill', 770, 740, c, { bg: '#121212', ink: '#FFE65C', size: 30 })
    for (let i = 0; i < 4; i++) {
      const t0 = 0.2 + i * 0.7, k = clamp((vt - t0) / 0.7)
      if (k <= 0 || k >= 1) continue
      o += g(K.coin(36, '#F5B700', { label: '$' }), { x: lerp(420, 770, k), y: 220 + Math.sin(k * Math.PI) * -160 + k * 120, r: k * 360 })
    }
    return o
  },
  night: (vt, vd, c) => {
    let o = g(K.moon(70, '#FFE65C', c.th.dark[0]), { x: 870, y: 110 })
    o += g(K.robot(300, '#FFE65C', { eye: '#FF2E88' }), { x: 760, y: 690 })
    const R = K.rand(5)
    for (let i = 0; i < 70; i++) {
      const sp = 0.6 + R(), y0 = 120 + R() * 460, ph = R() * 3
      const k = ((vt * sp + ph) % 2.2) / 2.2
      if (vt * sp + ph < 2.2 * 0 + ph) continue
      const x = lerp(-60, 680, k), y = lerp(y0, 480, k)
      o += g(rect(-34, -20, 68, 40, 20, '#FFFFFF') + [0, 1, 2].map((j) => circle(-16 + j * 16, 0, 4, '#121212')).join(''), { x, y, op: 0.9 * (1 - k * 0.3), s: 0.8 + R() * 0.6 })
    }
    o += g(K.clockFace(70, 2 + (vt * 0.8) % 4, (vt * 48) % 60, { face: '#FFFFFF', ink: '#121212', hand: '#FF2E88' }), { x: 160, y: 120 })
    o += txt(160, 240, 'ALL NIGHT', { family: c.fam, size: 46, fill: '#FFE65C' })
    return o
  },
  meter: (vt, vd, c) => {
    const val = 120 + Math.pow(vt, 2.1) * 900
    let o = ''
    const pts = Array.from({ length: 40 }, (_, i) => { const x = 80 + i * 24, k = i / 39 * clamp(vt / 2); return [x, 620 - Math.pow(k, 1.8) * 420 - Math.sin(i * 1.3) * 10 * k] })
    o += `<polyline points="${pts.map((p) => p.map(n2).join(',')).join(' ')}" fill="none" stroke="${c.acc}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>`
    o += rect(150, 150, 780, 200, 30, '#121212', `filter="${shadow(0.35, 18, 12)}"`)
    const s = '$' + Math.floor(val).toLocaleString('en-US').padStart(7, ' ')
    o += txt(540, 290, s, { family: mono, size: 110, weight: 700, fill: '#FFE65C' })
    o += tag('Nothing stolen. The bill climbs.', 540, 450, c, { bg: '#121212', ink: '#FFFFFF', size: 30 })
    return o
  },
  gauge: (vt, vd, c) => {
    const need = clamp((vt - 0.3) / 1.6)
    const v = Math.min(0.72, ease.out(need) * 0.95)
    let o = g(K.gaugeArc(290, 1, { track: 'rgba(0,0,0,0.12)', fill: 'none', w: 56 }) + K.gaugeArc(290, v, { track: 'none', fill: '#121212', w: 56 }) +
      K.gaugeArc(290, 1, { track: 'none', fill: 'none' }), { x: 540, y: 430 })
    // the limit, a red band
    o += g(`<path d="${arcPath(290, -120 + 240 * 0.74, 120)}" fill="none" stroke="${c.acc}" stroke-width="56"/>`, { x: 540, y: 430 })
    const a = (-120 + 240 * v) * Math.PI / 180
    o += line(540, 430, 540 + Math.sin(a) * 240, 430 - Math.cos(a) * 240, '#121212', 16) + circle(540, 430, 34, '#121212')
    o += tag('Daily limit', 540 + Math.sin(0.74 * 240 * Math.PI / 180 - 120 * Math.PI / 180) * 360, 430 - Math.cos(0.74 * 240 * Math.PI / 180 - 120 * Math.PI / 180) * 360 - 10, c, { size: 30 })
    o += g(K.check(80, '#16A34A', clamp((vt - 1.9) / 0.3)), { x: 540, y: 600 })
    o += txt(540, 710, 'Checked every day', { family: c.th.text, size: 36, weight: 700, fill: c.ink, op: clamp((vt - 2) / 0.3) })
    return o
  },
}
function arcPath(r, a, b) {
  const p = (d) => [Math.sin(d * Math.PI / 180) * r, -Math.cos(d * Math.PI / 180) * r]
  const [x1, y1] = p(a), [x2, y2] = p(b)
  return `M ${n2(x1)} ${n2(y1)} A ${r} ${r} 0 0 1 ${n2(x2)} ${n2(y2)}`
}

export const SCENES_A = { ledger, newsprint, mint, midnight, receipt }
