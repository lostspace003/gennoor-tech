/**
 * The illustrated scenes of the three Shorts added on 17 December (07, 08 and 15), drawn as scenes-a.mjs explains:
 * the picture's own space is 1080 wide and 760 tall; vt is the time since the scene began, vd how long it stays,
 * c the colours and helpers.
 */
import * as K from './kit.mjs'
import { tag } from './scenes-a.mjs'
const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, grad, shadow, glow, radial, wave } = K
const at = (vt, t0, d = 0.4, e = ease.out) => e(clamp((vt - t0) / d))
const ground = (y = 700, op = 0.35) => `<ellipse cx="540" cy="${y}" rx="470" ry="34" fill="${radial('#000000', 0.5)}" opacity="${op}"/>`

// ---------- 07 cockpit: ChatGPT drives the computer ----------
function laptop(c, inner = '') {
  // a laptop, screen 760 x 440 with its top-left corner at (160, 90)
  let o = `<ellipse cx="540" cy="640" rx="480" ry="40" fill="${radial('#000000', 0.6)}"/>`
  o += rect(140, 70, 800, 480, 30, '#120A30', `filter="${shadow(0.45, 26, 18)}"`)
  o += rect(160, 90, 760, 440, 18, grad('#2A1C66', 0.2))
  o += inner
  o += `<path d="M 80 560 L 1000 560 L 1040 610 Q 1040 624 1024 624 L 56 624 Q 40 624 40 610 Z" fill="${grad('#3A2A7A', 0.18)}"/>` + rect(470, 566, 140, 12, 6, '#1C1240')
  return o
}
function appTile(x, y, ic, col, on = 0) {
  return g(rect(-56, -56, 112, 112, 28, mix('#3B2B86', col, on * 0.8), `stroke="${mix('#5A47B0', col, on)}" stroke-width="3"`) + K.icon(ic, 0, 0, 56, on > 0.5 ? '#120A30' : '#D9CEFF', 2.2), { x, y })
}
function keycap(label, c, k = 1) {
  return g(rect(-70, -46, 140, 92, 18, '#F5F0FF', `filter="${shadow(0.35, 8, 8)}"`) + rect(-62, -40, 124, 70, 14, '#FFFFFF') + txt(0, 10, label, { family: c.th.text, size: 36, weight: 800, fill: '#120A30' }), { s: lerp(0.9, 1, k) })
}
const cockpit = {
  screen: (vt, vd, c) => {
    // the AI's cursor moves across the screen on its own, opens an app and types
    const tiles = [[300, 210, 'mail'], [460, 210, 'calendar'], [620, 210, 'file-text'], [780, 210, 'globe']]
    const path = [[260, 450], [460, 210], [620, 210], [780, 210], [620, 380]]
    const sp = 0.9, seg = Math.max(0, Math.min(path.length - 2, Math.floor(Math.max(0, vt) / sp))), sk = ease.inOut(clamp((vt - seg * sp) / (sp * 0.7)))
    const [ax, ay] = path[seg], [bx, by] = path[seg + 1]
    const cx = lerp(ax, bx, sk), cy = lerp(ay, by, sk)
    let inner = ''
    tiles.forEach(([x, y, ic], i) => { const on = clamp(1 - Math.abs(cx - x) / 40) * clamp(1 - Math.abs(cy - y) / 40); inner += appTile(x, y, ic, c.acc, on) })
    const typed = 'Booking the 3 pm room...'
    const tk = clamp((vt - 2.2) / 1.4)
    inner += g(rect(0, 0, 560, 110, 18, '#120A30', `stroke="${c.acc2}" stroke-width="3" opacity="${n2(at(vt, 2.0, 0.3))}"`) +
      txt(28, 68, typed.slice(0, Math.round(typed.length * tk)) + (tk < 1 && Math.sin(vt * 12) > 0 ? '|' : ''), { family: c.th.text, size: 36, weight: 600, fill: '#F5F0FF', anchor: 'start', op: at(vt, 2.0, 0.3) }), { x: 260, y: 330 })
    // a click ripple each time the cursor arrives
    const arrive = clamp((vt - seg * sp - sp * 0.7) / 0.3)
    inner += circle(cx + 8, cy + 8, 20 + 40 * arrive, 'none', `stroke="${c.acc}" stroke-width="5" opacity="${n2((1 - arrive) * (arrive > 0 ? 1 : 0))}"`)
    inner += g(K.cursor(c.acc, 'ChatGPT', { labelBg: c.acc, labelInk: '#120A30', s: 1.25 }), { x: cx, y: cy })
    let o = laptop(c, inner)
    o += tag('clicks, types and opens apps', 540, 700, c, { bg: c.acc2, ink: '#08221D', size: 30, op: at(vt, 0.6, 0.3) })
    return o
  },
  pause: (vt, vd, c) => {
    // before sending, it stops for a few seconds and asks you to check
    let inner = g(K.windowCard(520, 300, { fill: '#F5F0FF', bar: '#D9CEFF', title: 'New message', ink: '#120A30' }) +
      txt(30, 110, 'To: the whole team', { family: c.th.text, size: 28, weight: 700, fill: '#120A30', anchor: 'start' }) +
      [150, 190, 230].map((y, i) => rect(30, y, [440, 400, 300][i], 16, 8, '#CFC5F0')).join(''), { x: 200, y: 120 })
    const dk = at(vt, 0.5, 0.35, ease.back)
    const ringK = clamp((vt - 0.8) / 3)
    let dlg = rect(-250, -150, 500, 300, 30, '#FFFFFF', `filter="${shadow(0.4, 22, 14)}"`)
    dlg += g(K.ring(46, 1 - ringK, { track: '#EDE8FF', fill: c.acc, w: 12 }), { x: -160, y: -40 }) + K.icon('circle-pause', -160, -40, 40, '#120A30', 2.4)
    dlg += txt(-90, -58, 'Check before', { family: c.th.text, size: 34, weight: 800, fill: '#120A30', anchor: 'start' }) + txt(-90, -14, 'it sends?', { family: c.th.text, size: 34, weight: 800, fill: '#120A30', anchor: 'start' })
    dlg += rect(-210, 50, 200, 74, 37, grad(c.acc, 0.12)) + txt(-110, 98, 'Send', { family: c.th.text, size: 32, weight: 800, fill: '#120A30' })
    dlg += rect(10, 50, 200, 74, 37, '#EDE8FF') + txt(110, 98, 'Change', { family: c.th.text, size: 32, weight: 800, fill: '#2B1466' })
    inner += g(dlg, { x: 600, y: 330, s: lerp(0.7, 1, dk), op: clamp(dk * 2) })
    let o = laptop(c, inner)
    o += tag('it pauses, you check', 540, 700, c, { bg: c.acc, ink: '#120A30', size: 30, op: at(vt, 1.2, 0.3) })
    return o
  },
  takeback: (vt, vd, c) => {
    // your own cursor comes in; the AI's cursor lets go; two presses of Esc stop it
    const mk = at(vt, 0.3, 0.9, ease.inOut)
    let inner = g(K.cursor(c.acc, 'ChatGPT', { labelBg: c.acc, labelInk: '#120A30', s: 1.2 }), { x: 520, y: 260, op: 1 - at(vt, 1.1, 0.4) })
    inner += g(K.cursor(c.acc2, 'You', { labelBg: c.acc2, labelInk: '#08221D', s: 1.35 }), { x: lerp(900, 560, mk), y: lerp(520, 290, mk) })
    inner += g(rect(-170, -40, 340, 80, 40, '#120A30', `stroke="${c.acc2}" stroke-width="3"`) + txt(0, 12, 'You have control', { family: c.th.text, size: 32, weight: 700, fill: c.acc2 }), { x: 540, y: 160, op: at(vt, 1.3, 0.3) })
    let o = laptop(c, inner)
    const kk = at(vt, 1.8, 0.3, ease.back)
    o += g(keycap('Esc', c, kk), { x: 440, y: 700, op: clamp(kk * 2) }) + g(keycap('Esc', c, kk), { x: 640, y: 700, op: clamp(kk * 2) })
    o += txt(540, 640, 'or press Esc twice to stop', { family: c.th.text, size: 30, weight: 700, fill: c.sub, op: at(vt, 2.0, 0.3) })
    return o
  },
  never: (vt, vd, c) => {
    // the short list of clicks that always wait for you
    const acts = [['send', 'Send a message'], ['trash-2', 'Delete for good'], ['credit-card', 'Pay for anything']]
    let o = txt(540, 60, 'Never without you', { family: c.th.display, size: 56, weight: c.th.dw, fill: c.acc, op: at(vt, 0.1, 0.3) })
    acts.forEach(([ic, t], i) => {
      const k = at(vt, 0.3 + i * 0.3, 0.35)
      o += g(rect(0, 0, 820, 150, 34, '#1E1250', `stroke="${mix('#3B2B86', c.acc, k * 0.6)}" stroke-width="3" filter="${shadow(0.35, 14, 10)}"`) + g(rect(-50, -50, 100, 100, 26, grad(c.acc2, 0.12)) + K.icon(ic, 0, 0, 50, '#08221D', 2.4), { x: 95, y: 75 }) +
        txt(180, 92, t, { family: c.th.text, size: 46, weight: 700, fill: '#F5F0FF', anchor: 'start' }) + g(K.padlock(66, c.acc), { x: 740, y: 70 }), { x: 130 + (1 - k) * 60, y: 110 + i * 190, op: k })
    })
    return o
  },
}

// ---------- 08 outbox: Copilot asks before it emails outside ----------
function envelope(w, c, { seal = '' } = {}) {
  const h = w * 0.64
  let o = rect(-w / 2, -h / 2, w, h, w * 0.06, '#FFFFFF', `filter="${shadow(0.28, 16, 12)}" stroke="${mix(c.acc, '#FFFFFF', 0.6)}" stroke-width="3"`)
  o += `<path d="M ${-w / 2 + 8} ${-h / 2 + 8} L 0 ${h * 0.08} L ${w / 2 - 8} ${-h / 2 + 8}" fill="none" stroke="${mix(c.acc, '#FFFFFF', 0.4)}" stroke-width="${n2(w * 0.02)}" stroke-linejoin="round"/>`
  if (seal) o += circle(0, h * 0.12, w * 0.11, grad(c.acc, 0.14)) + K.icon(seal, 0, h * 0.12, w * 0.12, '#FFFFFF', 2.4)
  return o
}
function office(c, x, y, s = 1) {
  return g(K.building(260, c.acc, { win: '#DCEBFF' }), { x, y, s })
}
const outbox = {
  envelope: (vt, vd, c) => {
    // Copilot writes an email, seals it and sends it off
    let o = ground()
    o += g(K.robot(240, c.acc, { eye: '#BFE3FF', look: 0.4 }), { x: 230, y: 690 })
    const k = at(vt, 0.5, 1.2, ease.inOut)
    o += g(envelope(300, c, { seal: 'sparkles' }), { x: lerp(470, 780, k), y: lerp(420, 260, k) - Math.sin(k * Math.PI) * 80, r: lerp(-6, 8, k) })
    for (let i = 0; i < 3; i++) { const tk = clamp((vt - 0.7 - i * 0.12) / 0.8); o += line(lerp(420, 700, tk) - 60, 430 - i * 40 - tk * 130, lerp(420, 700, tk) - 160, 430 - i * 40 - tk * 130, mix(c.acc, '#FFFFFF', 0.4), 8, `opacity="${n2(Math.sin(tk * Math.PI))}"`) }
    o += tag('Copilot can send email for you', 540, 60, c, { bg: c.acc, ink: '#FFFFFF', size: 30, op: at(vt, 0.9, 0.3) })
    return o
  },
  leave: (vt, vd, c) => {
    // inside the company and outside it; the email stops at the line between them
    let o = rect(0, 0, 540, 760, 0, mix(c.acc, '#FFFFFF', 0.9)) + rect(540, 0, 540, 760, 0, mix(c.acc2, '#FFFFFF', 0.88))
    o += txt(270, 70, 'Your company', { family: c.th.text, size: 34, weight: 800, fill: c.acc }) + txt(810, 70, 'Outside', { family: c.th.text, size: 34, weight: 800, fill: K.darken(c.acc2, 0.25) })
    o += office(c, 250, 640, 1)
    o += g(K.icon('globe', 0, 0, 200, K.darken(c.acc2, 0.15), 1.6), { x: 820, y: 420 })
    for (let y = 120; y < 740; y += 44) o += rect(536, y, 8, 26, 4, c.ink, 'opacity="0.35"')
    const k = at(vt, 0.4, 0.9, ease.out)
    o += g(envelope(190, c), { x: lerp(250, 470, k), y: 360 })
    const hk = at(vt, 1.3, 0.35, ease.back)
    o += g(rect(-120, -46, 240, 92, 46, grad('#FFB547', 0.12), `filter="${shadow(0.25, 10, 8)}"`) + K.icon('hand', -70, 0, 44, '#2A1A00', 2.4) + txt(20, 12, 'Wait', { family: c.th.text, size: 38, weight: 800, fill: '#2A1A00' }), { x: 540, y: 220, s: hk, op: clamp(hk * 2) })
    return o
  },
  drafts: (vt, vd, c) => {
    // Restrict: the email never goes out; it drops into Drafts
    let o = ground()
    o += g(K.windowCard(560, 380, { fill: '#FFFFFF', bar: mix(c.acc, '#FFFFFF', 0.8), title: 'Outlook', ink: c.ink }), { x: 260, y: 300 })
    const rows = [['inbox', 'Inbox'], ['file-pen', 'Drafts'], ['send', 'Sent']]
    rows.forEach(([ic, t], i) => {
      const hot = i === 1 ? at(vt, 1.3, 0.3) : 0
      o += g(rect(0, 0, 500, 84, 18, mix('#F3F8FF', c.acc, hot * 0.25)) + K.icon(ic, 46, 42, 38, i === 1 ? c.acc : c.sub, 2.2) + txt(90, 54, t, { family: c.th.text, size: 34, weight: 700, fill: c.ink, anchor: 'start' }) +
        (i === 1 ? g(rect(-34, -26, 68, 52, 26, c.acc) + txt(0, 11, '1', { family: c.th.text, size: 30, weight: 800, fill: '#FFFFFF' }), { x: 440, y: 42, s: ease.back(hot), op: hot }) : ''), { x: 290, y: 380 + i * 96 })
    })
    const fk = at(vt, 0.3, 1.0, ease.inOut)
    o += g(envelope(160, c), { x: lerp(820, 600, fk), y: lerp(120, 470, fk), s: lerp(1, 0.5, fk), op: 1 - at(vt, 1.25, 0.15) })
    o += tag('saved, not sent', 820, 240, c, { bg: c.acc, ink: '#FFFFFF', size: 30, op: at(vt, 1.5, 0.3) })
    return o
  },
  timeout: (vt, vd, c) => {
    // nobody answers: the clock runs out and the email waits
    let o = ground()
    const m = (vt * 25) % 60
    o += g(K.clockFace(170, 3, m, { face: '#FFFFFF', ink: c.ink, hand: c.acc2 }), { x: 330, y: 380 })
    o += g(envelope(260, c), { x: 760, y: 360, r: wave(vt, 0.4, 2) })
    o += g(rect(-140, -40, 280, 80, 40, c.ink) + txt(0, 13, 'Not sent', { family: c.th.text, size: 36, weight: 800, fill: '#FFFFFF' }), { x: 760, y: 520, op: at(vt, 0.9, 0.3), s: lerp(0.85, 1, at(vt, 0.9, 0.3)) })
    o += tag('never sends on its own', 540, 70, c, { bg: c.acc, ink: '#FFFFFF', size: 30, op: at(vt, 1.4, 0.3) })
    return o
  },
  askbtn: (vt, vd, c) => {
    // the most useful setting: a switch that makes it ask
    const k = at(vt, 0.7, 0.4, ease.inOut)
    let o = g(rect(0, 0, 840, 220, 44, '#FFFFFF', `filter="${shadow(0.25, 20, 14)}"`) + txt(60, 130, 'Ask me first', { family: c.th.display, size: 66, weight: c.th.dw, fill: c.ink, anchor: 'start' }) +
      rect(560, 60, 220, 104, 52, mix('#C9D6E6', c.acc, k)) + circle(lerp(612, 728, k), 112, 42, '#FFFFFF', `filter="${shadow(0.3, 6, 4)}"`), { x: 120, y: 240 })
    o += g(K.check(110, '#16A34A', at(vt, 1.2, 0.4)), { x: 540, y: 600 })
    return o
  },
}

// ---------- 15 chatgreen: AI assistants and the WhatsApp door ----------
function chatList(c, { botState = 0, unlock = 0 } = {}) {
  // a phone's chat list; the AI assistant's row is greyed and barred when botState is 1, back again with unlock
  const rows = [['Mum', 'See you Sunday', '#F59E0B'], ['Work group', 'Meeting moved to 3', '#60A5FA'], ['AI assistant', 'How can I help?', null], ['Football', 'Who is in goal?', '#F472B6']]
  let inner = rect(-210, 70, 420, 70, 0, '#0B3B33') + txt(-180, 116, 'Chats', { family: 'Inter', size: 32, weight: 800, fill: '#E9FFF4', anchor: 'start' })
  rows.forEach(([n, m, col], i) => {
    const y = 170 + i * 116
    const off = col ? 0 : botState * (1 - unlock)
    inner += rect(-200, y, 400, 100, 20, col ? '#123F37' : mix('#145B4C', '#2A2F2E', off), col ? '' : `stroke="${mix(c.acc, '#555B59', off)}" stroke-width="4"`)
    inner += col ? circle(-150, y + 50, 32, col) : g(K.robot(70, mix(c.acc, '#6B7270', off), { eye: off > 0.5 ? '#9AA19F' : '#EFFFF6', glowEye: off < 0.5 }), { x: -150, y: y + 82 })
    inner += txt(-100, y + 44, n, { family: 'Inter', size: 30, weight: 800, fill: mix('#E9FFF4', '#8A918F', off), anchor: 'start' })
    inner += txt(-100, y + 80, off > 0.5 ? 'No longer available here' : m, { family: 'Inter', size: 22, weight: 600, fill: off > 0.5 ? '#FF8A8A' : '#8CC7B2', anchor: 'start' })
    if (!col && off > 0.05) inner += g(K.icon('ban', 0, 0, 54, '#FF6B6B', 3), { x: 160, y: y + 50, op: off })
    if (!col && unlock > 0.05) inner += g(K.icon('lock-open', 0, 0, 50, c.acc2, 2.6), { x: 160, y: y + 50, op: unlock, s: ease.back(unlock) })
  })
  return K.phone(460, 720, { body: '#0A1714', screen: '#0E2A25', inner })
}
const chatgreen = {
  phone: (vt, vd, c) => {
    let o = `<circle cx="540" cy="380" r="330" fill="${radial(c.acc, 0.22)}"/>`
    o += g(chatList(c), { x: 540, y: 20 + (1 - at(vt, 0, 0.5)) * 60, op: at(vt, 0, 0.3) })
    o += tag('AI assistants live in chat apps', 540, 730, c, { bg: c.acc, ink: '#03201B', size: 30, op: at(vt, 0.8, 0.3) })
    return o
  },
  locked: (vt, vd, c) => {
    let o = `<circle cx="540" cy="380" r="330" fill="${radial('#FF6B6B', 0.16)}"/>`
    o += g(chatList(c, { botState: at(vt, 0.6, 0.5) }), { x: 540, y: 20 })
    o += tag('14 December', 870, 120, c, { bg: c.acc2, ink: '#2A2000', size: 30, op: at(vt, 0.2, 0.3) })
    return o
  },
  gavel: (vt, vd, c) => {
    // the watchdog's gavel comes down
    const hit = at(vt, 0.5, 0.25, ease.in)
    let o = ground(690, 0.4)
    o += g(rect(-200, -40, 400, 80, 18, grad('#8B5A2B', 0.18)) + rect(-160, 40, 320, 40, 12, grad('#6B4220', 0.18)), { x: 540, y: 600 })
    for (let i = 0; i < 3; i++) { const rk = clamp((vt - 0.75 - i * 0.12) / 0.6); o += `<ellipse cx="540" cy="560" rx="${n2(150 + rk * 260)}" ry="${n2(30 + rk * 50)}" fill="none" stroke="${c.acc2}" stroke-width="5" opacity="${n2((1 - rk) * (rk > 0 ? 1 : 0))}"/>` }
    o += g(g(rect(-150, -60, 300, 120, 30, grad('#A86B34', 0.2)) + rect(-170, -70, 40, 140, 14, grad('#7A4B22', 0.2)) + rect(130, -70, 40, 140, 14, grad('#7A4B22', 0.2)) + rect(-18, 60, 36, 300, 16, grad('#8B5A2B', 0.2)), { r: lerp(-40, 0, hit) }), { x: 560, y: lerp(220, 440, hit) })
    o += tag("UK competition watchdog", 540, 70, c, { bg: c.acc2, ink: '#2A2000', size: 32, op: at(vt, 0.9, 0.3) })
    return o
  },
  reopen: (vt, vd, c) => {
    let o = `<circle cx="540" cy="380" r="330" fill="${radial(c.acc, 0.28)}"/>`
    o += g(chatList(c, { botState: 1, unlock: at(vt, 0.6, 0.5) }), { x: 540, y: 20 })
    o += tag('while the investigation goes on', 540, 730, c, { bg: c.acc2, ink: '#2A2000', size: 30, op: at(vt, 1.0, 0.3) })
    return o
  },
  otherdoors: (vt, vd, c) => {
    // Meta's answer: other ways in
    const ways = [['store', 'App stores'], ['monitor', 'Computers'], ['smartphone', 'Devices'], ['globe', 'Websites']]
    let o = txt(540, 70, 'Meta says: there are other ways in', { family: c.th.text, size: 38, weight: 800, fill: c.ink, op: at(vt, 0.1, 0.3) })
    ways.forEach(([ic, t], i) => {
      const k = at(vt, 0.3 + i * 0.22, 0.35, ease.back)
      const x = 180 + (i % 2) * 400 + 120, y = 200 + Math.floor(i / 2) * 260
      o += g(rect(-170, -100, 340, 220, 40, '#0F2F29', `stroke="${c.acc}" stroke-width="3" filter="${shadow(0.35, 14, 10)}"`) + K.icon(ic, 0, -20, 90, c.acc, 2) + txt(0, 80, t, { family: c.th.text, size: 34, weight: 700, fill: c.ink }), { x, y: y + 60, s: k, op: clamp(k * 2) })
    })
    return o
  },
}

export const SCENES_D = { cockpit, outbox, chatgreen }
