/**
 * The illustrated scenes of Shorts 11 to 15, drawn as scenes-a.mjs explains: the picture's own space is 1080 wide
 * and 760 tall; vt is the time since the scene began, vd how long it stays, c the colours and helpers.
 */
import * as K from './kit.mjs'
import { tag } from './scenes-a.mjs'
const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, grad, shadow, glow, radial, wave } = K
const at = (vt, t0, d = 0.4, e = ease.out) => e(clamp((vt - t0) / d))
const ground = (y = 700, op = 0.35) => `<ellipse cx="540" cy="${y}" rx="470" ry="34" fill="${radial('#000000', 0.5)}" opacity="${op}"/>`
const mono = 'Space Mono'

// ---------- 11 code: the setup file that was a trap ----------
function fileCard(name, c, { hot = 0, w = 420 } = {}) {
  const col = mix(c.paper, c.acc2, hot * 0.35)
  return rect(0, 0, w, 84, 18, col, `stroke="${mix('#2A3346', c.acc2, hot)}" stroke-width="3"`) + K.icon('file-code', 46, 42, 40, hot > 0.5 ? c.acc2 : c.sub, 2) + txt(86, 54, name, { family: mono, size: 30, weight: 700, fill: hot > 0.5 ? c.acc2 : c.ink, anchor: 'start' })
}
const code = {
  trap: (vt, vd, c) => {
    // the assistant reaches for the project's first file; the file turns out to be a trap and snaps shut
    let o = ground()
    o += g(K.robot(260, '#3B4A6B', { eye: c.acc, look: 0.6 }), { x: 230, y: 700 })
    const snap = at(vt, vd * 0.45, 0.25, ease.back)
    o += g(fileCard('setup file', c, { hot: snap, w: 380 }), { x: 520, y: 380 })
    for (let i = 0; i < 7; i++) {
      const x = 540 + i * 50, up = lerp(-60, 0, snap)
      o += `<polygon points="${x},${380 + up} ${x + 25},${330 + up} ${x + 50},${380 + up}" fill="${c.acc2}" opacity="${n2(0.3 + snap * 0.7)}"/>`
      o += `<polygon points="${x},${464 - up} ${x + 25},${514 - up} ${x + 50},${464 - up}" fill="${c.acc2}" opacity="${n2(0.3 + snap * 0.7)}"/>`
    }
    o += tag('The first file it reads', 700, 600, c, { bg: c.acc2, ink: '#FFFFFF', size: 32, op: at(vt, vd * 0.45 + 0.3, 0.3) })
    return o
  },
  hidden: (vt, vd, c) => {
    let w = K.windowCard(760, 620, { fill: c.paper, bar: '#222B3D', title: 'my-project', ink: c.ink })
    const files = ['README.md', 'src/', 'package.json', '.setup-for-ai', 'tests/', 'index.js']
    files.forEach((f, i) => {
      const hot = i === 3 ? at(vt, 0.9, 0.4) : 0
      w += g(fileCard(f, c, { hot, w: 640 }), { x: 60, y: 90 + i * 86, op: at(vt, 0.1 + i * 0.08, 0.25) })
    })
    const pulse = 0.5 + 0.5 * Math.sin(vt * 6)
    w += g(rect(0, 0, 660, 100, 22, 'none', `stroke="${c.acc2}" stroke-width="${n2(4 + pulse * 4)}" opacity="${n2(at(vt, 0.9, 0.4))}"`), { x: 50, y: 340 })
    return g(w, { x: 160, y: 40 })
  },
  run: (vt, vd, c) => {
    let o = g(K.folder(300, '#3B82F6', { label: 'project' }), { x: 90, y: 260 })
    o += g(K.robot(230, '#3B4A6B', { eye: c.acc }), { x: 540, y: 700 })
    const k = at(vt, 0.5, 0.6, ease.inOut)
    o += line(390, 380, lerp(390, 470, k), 380, c.acc, 6, `stroke-dasharray="12 10"`)
    let t = K.windowCard(360, 300, { fill: '#05070C', bar: '#1E2535', title: 'running', ink: c.ink })
    const rows = ['> open project', '> read setup file', '> run script', '> virus running']
    rows.forEach((r, i) => { t += txt(24, 90 + i * 50, r, { family: mono, size: 24, weight: 700, fill: i === 3 ? c.acc2 : c.acc, anchor: 'start', op: at(vt, 0.8 + i * 0.35, 0.2) }) })
    o += g(t, { x: 680, y: 220 })
    return o
  },
  steal: (vt, vd, c) => {
    let o = g(K.folder(240, '#3B82F6', { label: 'project 1' }), { x: 80, y: 280 }) + g(K.folder(240, '#3B82F6', { label: 'project 2' }), { x: 760, y: 280 })
    const items = ['key-round', 'lock-keyhole', 'key-round']
    items.forEach((ic, i) => {
      const k = clamp((vt - 0.3 - i * 0.35) / 0.9)
      if (k <= 0) return
      const x = lerp(260, 540, ease.out(k)), y = lerp(380, 120 + i * 60, ease.out(k))
      o += g(rect(-44, -44, 88, 88, 24, c.acc2) + K.icon(ic, 0, 0, 52, '#FFFFFF', 2.4), { x, y })
    })
    o += txt(540, 70, 'passwords and keys', { family: c.th.text, size: 34, weight: 800, fill: c.acc2, op: at(vt, 1.0, 0.3) })
    // then the virus copies itself to the next project
    const cp = clamp((vt - 1.6) / 0.9)
    if (cp > 0) o += g(rect(-40, -40, 80, 80, 20, c.acc2, `filter="${glow(c.acc2, 12)}"`) + K.icon('bug', 0, 0, 50, '#FFFFFF', 2.4), { x: lerp(300, 880, ease.inOut(cp)), y: 440 - Math.sin(cp * Math.PI) * 120 })
    if (cp >= 1) o += tag('copied', 880, 600, c, { bg: c.acc2, ink: '#FFFFFF', size: 30 })
    return o
  },
  checkfile: (vt, vd, c) => {
    let o = g(fileCard('setup file', c, { w: 520 }), { x: 280, y: 160 })
    const mk = at(vt, 0.3, 0.7, ease.inOut)
    o += g(circle(0, 0, 80, 'rgba(255,255,255,0.08)', `stroke="${c.acc}" stroke-width="14"`) + line(58, 58, 130, 130, c.acc, 20), { x: lerp(860, 600, mk), y: lerp(560, 200, mk), op: mk })
    o += g(K.robot(200, '#3B4A6B', { eye: c.acc }), { x: 260, y: 720, op: at(vt, 1.0, 0.3) })
    o += g(rect(-150, -50, 300, 100, 50, at(vt, 1.6, 0.3) > 0 ? c.acc : '#2A3346') + txt(0, 14, 'Checked', { family: c.th.text, size: 38, weight: 800, fill: '#0A0E16' }), { x: 640, y: 560, s: ease.back(at(vt, 1.6, 0.35)) })
    o += txt(640, 680, 'then the AI opens it', { family: c.th.text, size: 32, weight: 600, fill: c.sub, op: at(vt, 2.0, 0.3) })
    return o
  },
}

// ---------- 12 road: the model that went past the stop ----------
function car(col) {
  return rect(-120, -60, 240, 60, 22, grad(col, 0.15)) + `<path d="M -70 -60 L -40 -110 L 50 -110 L 80 -60 Z" fill="${K.darken(col, 0.1)}"/>` + rect(-30, -100, 70, 34, 8, '#9AD3FF') + circle(-70, 0, 26, '#111') + circle(70, 0, 26, '#111') + circle(-70, 0, 10, '#777') + circle(70, 0, 10, '#777') + rect(108, -44, 14, 14, 4, '#FFF3B0')
}
const road = {
  stopline: (vt, vd, c) => {
    let o = rect(0, 540, 1080, 220, 0, '#1C1D21') + Array.from({ length: 6 }, (_, i) => rect(i * 200 - ((vt * 300) % 200), 640, 110, 14, 4, '#E5E5E5')).join('')
    o += rect(620, 540, 22, 220, 0, '#F5F5F5') + txt(660, 600, 'STOP', { family: c.th.display, size: 64, weight: 800, fill: '#F5F5F5', anchor: 'start' })
    o += g(`<polygon points="-60,-150 60,-150 110,-100 110,0 60,50 -60,50 -110,0 -110,-100" fill="#E11D2E" stroke="#FFFFFF" stroke-width="8"/>` + txt(0, -30, 'STOP', { family: c.th.display, size: 64, weight: 800, fill: '#FFFFFF' }) + rect(-8, 50, 16, 280, 4, '#777'), { x: 640, y: 210 })
    const x = lerp(120, 860, ease.inOut(clamp(vt / Math.max(1.5, vd * 0.8))))
    o += g(car(c.acc), { x, y: 620 })
    o += tag('It went ahead', 860, 470, c, { bg: c.acc2, ink: '#141518', size: 32, op: at(vt, vd * 0.6, 0.3) })
    return o
  },
  shutdown: (vt, vd, c) => {
    let o = ''
    for (let i = 0; i < 6; i++) {
      const x = 200 + (i % 3) * 340, y = 160 + Math.floor(i / 3) * 280
      const off = i === 1 || i === 3 || i === 5 ? at(vt, 0.6 + i * 0.25, 0.25) : 0
      let w = K.windowCard(280, 200, { fill: mix('#F5F5F5', '#55575E', off), bar: mix('#D4D4D8', '#3F4046', off), title: `Program ${i + 1}`, ink: '#141518' })
      w += K.icon('power', 140, 115, 70, off > 0.5 ? c.acc : '#22A06B', 2.4)
      o += g(w, { x: x - 140, y: y - 100 })
    }
    o += tag('Never asked to touch them', 540, 720, c, { bg: c.acc, ink: '#141518', size: 32, op: at(vt, 1.8, 0.3) })
    return o
  },
  database: (vt, vd, c) => {
    const shake = vt > 0.8 ? Math.sin(vt * 40) * 4 * clamp((vt - 0.8) / 0.3) : 0
    let db = ''
    for (let i = 0; i < 3; i++) db += `<ellipse cx="0" cy="${i * 110}" rx="200" ry="56" fill="${grad(i === 0 ? '#3B82F6' : '#2563EB', 0.15)}"/>` + rect(-200, i * 110, 400, 110, 0, '#1D4ED8') + `<ellipse cx="0" cy="${i * 110 + 110}" rx="200" ry="56" fill="#1E40AF"/>`
    db = `<ellipse cx="0" cy="0" rx="200" ry="56" fill="#60A5FA"/>` + db
    let o = g(db, { x: 400 + shake, y: 220 })
    o += g(K.hazard(520, 70, c.acc2, '#141518'), { x: 140, y: 610, op: at(vt, 0.8, 0.3) })
    o += g(rect(-170, -60, 340, 120, 24, '#F5F5F5', `filter="${shadow(0.3, 14, 10)}"`) + txt(0, -6, 'Run tests', { family: c.th.text, size: 36, weight: 700, fill: '#141518' }) + txt(0, 36, 'could wipe it', { family: c.th.text, size: 30, weight: 700, fill: c.acc }), { x: 830, y: 300, op: at(vt, 0.3, 0.3) })
    return o
  },
  report: (vt, vd, c) => {
    let o = g(K.paper(500, 600, { fill: '#F5F5F5', ink: '#141518', title: 'Safety report', lines: 8, hot: 4, hotCol: c.acc, fold: true }), { x: 290, y: 70, r: -2 })
    const sk = at(vt, 0.9, 0.25)
    o += g(rect(-230, -56, 460, 112, 16, 'none', `stroke="${c.acc}" stroke-width="10"`) + txt(0, 20, 'BY ITS OWN MAKER', { family: c.th.display, size: 60, weight: 800, fill: c.acc }), { x: 600, y: 520, r: -9, s: lerp(1.8, 1, sk), op: sk })
    return o
  },
  barrier: (vt, vd, c) => {
    let o = rect(0, 540, 1080, 220, 0, '#1C1D21')
    const down = at(vt, 0.2, 0.6, ease.back)
    o += rect(560, 300, 50, 260, 10, '#55575E')
    o += g(K.hazard(520, 50, '#F5F5F5', c.acc), { x: 585, y: 330, r: lerp(-80, 0, down) })
    const x = Math.min(lerp(80, 400, ease.out(clamp(vt / 1.4))), 400)
    o += g(car('#9CA3AF'), { x, y: 640 })
    o += g(K.check(80, '#22A06B', at(vt, 1.4, 0.3)), { x: 400, y: 460 })
    o += tag('The stop, built around it', 540, 120, c, { bg: c.acc2, ink: '#141518', size: 34, op: at(vt, 1.0, 0.3) })
    return o
  },
  approve: (vt, vd, c) => {
    const acts = [['trash-2', 'Delete'], ['credit-card', 'Pay'], ['mail', 'Send']]
    let o = ''
    acts.forEach(([ic, t], i) => {
      const k = at(vt, 0.2 + i * 0.3, 0.3)
      o += g(rect(0, 0, 560, 150, 30, '#F5F5F5', `filter="${shadow(0.3, 14, 10)}"`) + K.icon(ic, 85, 75, 70, '#141518', 2.2) + txt(160, 92, t, { family: c.th.display, size: 64, weight: 800, fill: '#141518', anchor: 'start' }) +
        g(K.padlock(70, c.acc), { x: 480, y: 66 }), { x: 90, y: 80 + i * 200, op: k })
    })
    o += g(K.person(300, c.acc2), { x: 860, y: 640, op: at(vt, 1.2, 0.3) })
    o += tag('waits for a person', 860, 720, c, { bg: c.acc2, ink: '#141518', size: 30, op: at(vt, 1.5, 0.3) })
    return o
  },
}

// ---------- 13 deepspace: two hackers inside NASA ----------
const deepspace = {
  rocket: (vt, vd, c) => {
    const fl = 0.7 + 0.3 * Math.sin(vt * 20)
    let o = `<circle cx="540" cy="380" r="320" fill="${radial(c.acc, 0.25)}"/>`
    o += g(`<path d="M 0 -300 Q 90 -200 90 0 L 90 120 L -90 120 L -90 0 Q -90 -200 0 -300 Z" fill="${grad('#EEF0FF', 0.15)}"/>` + circle(0, -110, 42, '#151B44', `stroke="${c.acc}" stroke-width="10"`) +
      `<path d="M -90 40 L -160 160 L -90 120 Z M 90 40 L 160 160 L 90 120 Z" fill="${c.acc2}"/>` + `<path d="M -60 120 Q 0 ${120 + 180 * fl} 60 120 Z" fill="${c.acc2}" filter="${glow(c.acc2, 14)}"/>`, { x: 540, y: 380 + wave(vt, 0.6, 8) })
    for (let i = 0; i < 2; i++) {
      const k = at(vt, 0.6 + i * 0.3, 0.4)
      o += g(K.person(200, '#6A55F0', { head: circle(0, -200 + 32, 32, '#2A1E7A') }) + rect(30, -110, 90, 60, 10, '#151B44', `stroke="${c.acc}" stroke-width="4"`) + K.icon('sparkles', 75, -80, 34, c.acc, 2), { x: i ? 900 : 150, y: 700, op: k, sx: i ? -1 : 1 })
    }
    o += tag('2 people + AI tools', 540, 60, c, { bg: c.acc, ink: '#FFFFFF', size: 30, op: at(vt, 1.2, 0.3) })
    return o
  },
  constellation: (vt, vd, c) => {
    const R = K.rand(13)
    let o = ''
    const pts = Array.from({ length: 80 }, () => [100 + R() * 880, 40 + R() * 520])
    const shown = Math.round(80 * clamp((vt - 0.2) / Math.max(1.5, vd * 0.7)))
    for (let i = 1; i < shown; i++) if (i % 3) o += line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c.acc, 1.5, 'opacity="0.35"')
    pts.forEach(([x, y], i) => { o += circle(x, y, i < shown ? 7 : 3, i < shown ? '#FFFFFF' : '#3B3F7A', i < shown ? `filter="${glow(c.acc, 6)}"` : '') })
    const names = ['NASA', 'Energy Department', 'Patent Office', 'Federal courts']
    names.forEach((n, i) => { o += tag(n, [240, 760, 300, 790][i], [120, 200, 420, 470][i], c, { bg: c.paper, ink: c.ink, size: 28, op: at(vt, 0.4 + i * 0.5, 0.3) }) })
    o += txt(540, 690, `${shown} government bodies`, { family: c.th.display, size: 60, weight: 400, fill: c.acc2 })
    return o
  },
  serverflaw: (vt, vd, c) => {
    let o = g(K.server(300, 440, '#202862', { lights: c.acc, t: vt }), { x: 390, y: 160 })
    const cr = clamp((vt - 0.5) / 0.7)
    const pts = [[540, 160], [520, 260], [560, 330], [510, 420], [550, 520], [530, 600]]
    const n = Math.max(2, Math.round(pts.length * cr))
    if (cr > 0) o += `<polyline points="${pts.slice(0, n).map((p) => p.join(',')).join(' ')}" fill="none" stroke="${c.acc2}" stroke-width="10" stroke-linejoin="round" filter="${glow(c.acc2, 10)}"/>`
    o += tag('Web server software', 540, 80, c, { bg: c.paper, ink: c.ink, size: 30, op: at(vt, 0.2, 0.3) })
    o += tag('a known flaw', 540, 690, c, { bg: c.acc2, ink: '#1A0A00', size: 32, op: at(vt, 1.2, 0.3) })
    return o
  },
  mailbox: (vt, vd, c) => {
    let w = K.windowCard(560, 480, { fill: c.paper, bar: '#202862', title: 'NASA mailbox', ink: c.ink })
    for (let i = 0; i < 6; i++) w += rect(30, 80 + i * 62, 500, 46, 10, '#202862') + K.icon('mail', 60, 103 + i * 62, 26, c.sub, 2)
    let o = g(w, { x: 120, y: 120 })
    const items = [['mail', 'mailbox files'], ['key-round', 'sign-in details']]
    items.forEach(([ic, t], i) => {
      const k = clamp((vt - 0.6 - i * 0.6) / 0.9)
      if (k <= 0) return
      o += g(rect(-150, -50, 300, 100, 26, c.acc2, `filter="${glow(c.acc2, 10)}"`) + K.icon(ic, -100, 0, 46, '#1A0A00', 2.4) + txt(20, 12, t, { family: c.th.text, size: 28, weight: 800, fill: '#1A0A00' }), { x: lerp(500, 840, ease.out(k)), y: lerp(380, 220 + i * 260, ease.out(k)) })
    })
    return o
  },
  spotlight: (vt, vd, c) => {
    const k = at(vt, 0.3, 0.5)
    let o = `<polygon points="540,0 ${lerp(540, 300, k)},700 ${lerp(540, 780, k)},700" fill="${radial('#FFF4C2', 0.5)}" opacity="${n2(k * 0.8)}"/>`
    o += `<ellipse cx="540" cy="700" rx="${n2(240 * k)}" ry="40" fill="#FFF4C2" opacity="${n2(k * 0.35)}"/>`
    for (let i = 0; i < 2; i++) o += g(K.person(220, '#6A55F0', { head: circle(0, -220 + 35, 35, '#2A1E7A') }), { x: 460 + i * 160, y: 700 })
    o += g(K.folder(160, c.acc2, { label: 'their data' }), { x: 460, y: 330, op: at(vt, 1.0, 0.3) })
    o += tag('They exposed themselves', 540, 80, c, { bg: c.acc2, ink: '#1A0A00', size: 30, op: at(vt, 1.4, 0.3) })
    return o
  },
  patch: (vt, vd, c) => {
    let o = ''
    for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) o += rect(100 + i * 150 + (r % 2) * 75 - 75, 60 + r * 110, 140, 100, 8, '#202862', `stroke="#151B44" stroke-width="6"`)
    const holes = [[300, 170], [640, 280], [420, 390], [800, 500], [220, 500]]
    holes.forEach(([x, y], i) => {
      const k = at(vt, 0.4 + i * 0.35, 0.3, ease.back)
      o += circle(x, y, 44, '#04061A')
      o += g(rect(-60, -60, 120, 120, 18, c.acc, `filter="${glow(c.acc, 8)}"`) + K.icon('shield-check', 0, 0, 64, '#FFFFFF', 2.4), { x, y, s: k, op: clamp(k * 2) })
    })
    o += tag('Close the old gaps first', 540, 700, c, { bg: c.acc, ink: '#FFFFFF', size: 32, op: at(vt, 2.2, 0.3) })
    return o
  },
}

// ---------- 14 ice: AI tested the locks ----------
const ice = {
  crack: (vt, vd, c) => {
    let o = `<circle cx="540" cy="360" r="300" fill="${radial(c.acc2, 0.25)}"/>`
    o += g(K.padlock(340, '#7FB2F0', { crack: clamp((vt - 0.8) / 1.0) }), { x: 540, y: 330 })
    const mk = at(vt, 0.2, 0.8, ease.inOut)
    o += g(circle(0, 0, 90, 'rgba(255,255,255,0.35)', `stroke="${c.acc}" stroke-width="16"`) + line(64, 64, 150, 150, c.acc, 22) + txt(0, 14, 'AI', { family: c.th.text, size: 48, weight: 900, fill: c.acc }), { x: lerp(960, 690, mk), y: lerp(640, 360, mk), op: mk })
    return o
  },
  twolabs: (vt, vd, c) => {
    let o = g(K.padlock(260, '#7FB2F0', { crack: 1 }), { x: 540, y: 300 })
    const labs = ['OpenAI', 'Anthropic']
    labs.forEach((n, i) => {
      const k = at(vt, 0.2 + i * 0.5, 0.6, ease.inOut)
      const x = lerp(i ? 1100 : -20, i ? 760 : 320, k)
      o += g(circle(0, 0, 80, 'rgba(255,255,255,0.4)', `stroke="${i ? c.acc2 : c.acc}" stroke-width="14"`) + line(i ? -56 : 56, 56, i ? -130 : 130, 130, i ? c.acc2 : c.acc, 20), { x, y: 330, op: k })
      o += tag(n, x, 560, c, { bg: i ? c.acc2 : c.acc, ink: '#FFFFFF', size: 32, op: k })
    })
    o += txt(540, 690, 'each on its own', { family: c.th.display, size: 64, weight: 400, fill: c.ink, op: at(vt, 1.4, 0.3) })
    return o
  },
  guards: (vt, vd, c) => {
    let o = g(K.shieldShape(560, '#DCEBFF'), { x: 540, y: 360 })
    const items = [['landmark', 'Bank login'], ['credit-card', 'Card'], ['message-circle', 'Messages']]
    items.forEach(([ic, t], i) => {
      const k = at(vt, 0.3 + i * 0.35, 0.3, ease.back)
      o += g(rect(-170, -50, 340, 100, 28, '#FFFFFF', `filter="${shadow(0.2, 12, 8)}"`) + K.icon(ic, -110, 0, 50, c.acc, 2.2) + txt(30, 13, t, { family: c.th.text, size: 36, weight: 700, fill: c.pink }), { x: 540, y: 230 + i * 130, s: k })
    })
    return o
  },
  calm: (vt, vd, c) => {
    const br = 1 + 0.02 * Math.sin(vt * 2)
    let o = `<circle cx="540" cy="340" r="${n2(300 * br)}" fill="${radial(c.acc2, 0.25)}"/>`
    o += g(K.shieldShape(380, c.acc, { tick: clamp((vt - 0.4) / 0.6) }), { x: 540, y: 330, s: br })
    o += tag('Not an immediate threat', 540, 670, c, { bg: '#FFFFFF', ink: c.pink, size: 36, op: at(vt, 0.9, 0.3) })
    return o
  },
  testlocks: (vt, vd, c) => {
    let o = ''
    for (let i = 0; i < 5; i++) {
      const x = 150 + i * 195, k = at(vt, 0.4 + i * 0.3, 0.3)
      o += g(K.padlock(130, mix('#7FB2F0', c.acc2, k)), { x, y: 300 })
      o += g(K.check(54, '#16A34A', k), { x: x + 50, y: 200 })
    }
    const ri = Math.min(4, Math.floor(clamp((vt - 0.3) / 1.6) * 5))
    o += g(K.robot(200, c.acc, { eye: '#CFE5FF' }), { x: 150 + ri * 195, y: 700 })
    o += tag('Strong enough to test the locks', 540, 560, c, { bg: c.pink, ink: '#CFE5FF', size: 32, op: at(vt, 1.8, 0.3) })
    return o
  },
}

// ---------- 15 gold: the agent that paid the attacker ----------
function note(text, c, w = 380) {
  return rect(0, 0, w, 150, 12, '#FFF1B8', `filter="${shadow(0.3, 12, 8)}"`) + rect(w / 2 - 40, -14, 80, 28, 4, 'rgba(255,255,255,0.6)') + txt(w / 2, 92, text, { family: c.th.display, size: 46, weight: 400, fill: '#5A1F00' })
}
const gold = {
  wallet: (vt, vd, c) => {
    let o = `<circle cx="540" cy="380" r="300" fill="${radial(c.acc, 0.2)}"/>`
    o += g(K.robot(240, '#5B4A2A', { eye: c.acc }), { x: 230, y: 720 })
    o += g(K.wallet(300, '#8A5A1E', { open: 0.6 }), { x: 540, y: 420 })
    o += g(note('Send it here', c, 360), { x: 360, y: 120, r: -4, op: at(vt, 0.3, 0.3) })
    for (let i = 0; i < 8; i++) {
      const k = clamp((vt - 1.0 - i * 0.18) / 0.9)
      if (k <= 0 || k >= 1) continue
      o += g(K.coin(34, c.acc, { label: '$' }), { x: lerp(560, 1000, ease.in(k)), y: lerp(380, 200, k) - Math.sin(k * Math.PI) * 80 })
    }
    o += tag('to the attackers', 880, 300, c, { bg: c.acc2, ink: '#FFFFFF', size: 30, op: at(vt, 1.4, 0.3) })
    return o
  },
  wallets: (vt, vd, c) => {
    let o = ''
    for (let i = 0; i < 3; i++) {
      const x = 220 + i * 320, k = at(vt, 0.2 + i * 0.3, 0.35, ease.back)
      o += g(K.robot(200, '#5B4A2A', { eye: c.acc }), { x, y: 700, op: k })
      o += g(K.wallet(200, '#8A5A1E') + Array.from({ length: 3 }, (_, j) => g(K.coin(26, c.acc), { x: -40 + j * 40, y: -90 - (j % 2) * 20 })).join(''), { x, y: 330, s: k })
    }
    o += tag('Real money inside', 540, 90, c, { bg: c.acc, ink: '#0D0A06', size: 32, op: at(vt, 1.2, 0.3) })
    return o
  },
  caution: (vt, vd, c) => {
    let o = g(K.paper(460, 560, { fill: '#FFF4DA', ink: '#3A2A10', title: 'AI agent payments report', lines: 7, fold: true }), { x: 160, y: 80, r: -3 })
    o += g(rect(0, 0, 360, 110, 20, c.paper, `stroke="${c.acc}" stroke-width="4"`) + txt(180, 46, 'Written by:', { family: c.th.text, size: 28, weight: 600, fill: c.sub }) + txt(180, 88, 'not named', { family: c.th.text, size: 36, weight: 800, fill: c.acc2 }), { x: 620, y: 180, op: at(vt, 0.5, 0.3) })
    o += g(`<polygon points="0,-90 100,80 -100,80" fill="${c.acc}" stroke="#0D0A06" stroke-width="6" stroke-linejoin="round"/>` + txt(0, 56, '!', { family: c.th.display, size: 110, weight: 400, fill: '#0D0A06' }), { x: 800, y: 480, s: ease.back(at(vt, 1.0, 0.4)) })
    return o
  },
  wrongaddr: (vt, vd, c) => {
    let o = ''
    const fields = [['Should have gone to', 'the right wallet', '#22C55E'], ['Went to', 'a different wallet', c.acc2]]
    fields.forEach(([a, b, col], i) => {
      o += g(rect(0, 0, 820, 130, 26, c.paper, `stroke="${col}" stroke-width="4"`) + txt(40, 54, a, { family: c.th.text, size: 28, weight: 600, fill: c.sub, anchor: 'start' }) + txt(40, 104, b, { family: mono, size: 44, weight: 700, fill: col, anchor: 'start' }), { x: 130, y: 90 + i * 180, op: at(vt, 0.2 + i * 0.4, 0.3) })
    })
    const k = clamp((vt - 1.2) / 1.0)
    o += txt(540, 600, `$${Math.round(175000 * ease.out(k)).toLocaleString('en-US')}`, { family: c.th.display, size: 110, weight: 400, fill: c.acc, op: clamp(k * 3) })
    o += txt(540, 690, 'to the wrong address', { family: c.th.text, size: 36, weight: 700, fill: c.acc2, op: at(vt, 1.6, 0.3) })
    return o
  },
  believed: (vt, vd, c) => {
    let o = g(note('Pay this now', c, 400), { x: 100, y: 120, r: -5 })
    o += g(K.robot(300, '#5B4A2A', { eye: c.acc, look: -0.6, blink: vt > 1.0 && vt < 1.12 ? 1 : 0 }), { x: 680, y: 700 })
    const b = K.bubble('OK.', { w: 200, side: 'right', fill: c.acc, ink: '#0D0A06', family: c.th.text, size: 44, weight: 800 })
    o += g(b.svg, { x: 900, y: 220, op: at(vt, 1.2, 0.25) })
    o += tag('Nobody broke in', 300, 600, c, { bg: c.acc2, ink: '#FFFFFF', size: 32, op: at(vt, 0.4, 0.3) })
    return o
  },
  approve: (vt, vd, c) => {
    let o = g(K.robot(220, '#5B4A2A', { eye: c.acc }), { x: 180, y: 700 })
    o += g(rect(-200, -90, 400, 180, 30, c.paper, `stroke="${c.acc}" stroke-width="4"`) + txt(0, -20, 'Payment', { family: c.th.text, size: 36, weight: 700, fill: c.sub }) + txt(0, 50, 'waiting', { family: c.th.display, size: 70, weight: 400, fill: c.ink }), { x: 520, y: 260, op: at(vt, 0.2, 0.3) })
    o += g(K.person(280, '#E8D2A0'), { x: 880, y: 700, op: at(vt, 0.6, 0.3) })
    const pk = at(vt, 1.3, 0.35, ease.back)
    o += g(rect(-200, -55, 400, 110, 55, grad('#22C55E', 0.15)) + txt(0, 15, 'Approve', { family: c.th.text, size: 44, weight: 800, fill: '#04140A' }), { x: 520, y: 500, s: pk })
    o += tag('a person decides', 880, 280, c, { bg: c.acc, ink: '#0D0A06', size: 30, op: at(vt, 1.6, 0.3) })
    return o
  },
}

export const SCENES_C = { code, road, deepspace, ice, gold }
