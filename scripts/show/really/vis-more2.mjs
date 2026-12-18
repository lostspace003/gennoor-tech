/**
 * More kinds of picture for Shorts 41 to 50. Each draws inside the picture area, 1080 wide and 760 tall, as a pure
 * function of the time since the picture appeared (vt). Times given as { line, at } in the narration are turned into
 * seconds by frame.mjs before they reach here.
 *
 * attacks     a bot's window, attacks arriving one by one, each stamped STOPPED
 * flip        one form, one field changes, and the answer under it flips
 * talker      an agent that talks for itself, with its record card
 * transcript  what was said and what the machine wrote down, the wrong words in red, then fixed
 * tiers       a tier list, S to D, filled one item at a time
 * sieve       records falling through a sieve: some kept, most let go
 * code        a code editor with a timer; at the answer the flawed lines light up
 * sheet       a cheat sheet that writes itself, row by row
 */
export function moreVis2({ th, K, fam, dw, darkInk }) {
  const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, measure, shadow } = K
  const paperInk = (c) => (K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0')
  const red = th.bad || '#E11D48', green = th.good || '#16A34A', amber = '#F59E0B'
  const card = (x, y, w, h, fill, extra = '') => rect(x, y, w, h, 30, fill, `filter="${shadow(0.24, 18, 12)}" ${extra}`)
  const hash = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x) }
  const pill = (x, y, label, bg, ink, size = 24) => {
    const w = measure(label, 'Inter', size, 800, 0.1) + 40
    return rect(x, y, w, size + 22, (size + 22) / 2, bg) + txt(x + w / 2, y + size * 0.82 + 10, label, { family: 'Inter', size, weight: 800, fill: ink, spacing: 0.1 })
  }

  return {
    attacks(v, vt, vdur, c) {
      const pi = paperInk(c)
      const k = ease.out(clamp(vt / 0.4))
      let o = card(0, 0, 900, 740, c.paper)
      o += rect(0, 0, 900, 110, 30, mix(c.acc2, c.paper, 0.8)) + rect(0, 80, 900, 30, 0, mix(c.acc2, c.paper, 0.8))
      o += g(K.robot(70, c.acc2, { glowEye: false }), { x: 70, y: 92 })
      o += txt(130, 68, v.title, { family: th.text, size: 36, weight: 800, fill: pi, anchor: 'start' })
      o += K.icon('shield-check', 840, 55, 52, K.darken(c.acc2, 0.2), 2.4)
      ;(v.items || []).forEach((it, i) => {
        const at = typeof it.at === 'number' ? it.at : 0.3 + i * 0.8
        const kk = clamp((vt - at) / 0.35)
        if (kk <= 0) return
        const y = 140 + i * 148
        let s = pill(0, 0, `ATTACK ${i + 1}`, mix(red, c.paper, 0.82), K.darken(red, 0.2), 22)
        const f = K.fit(`“${it.text}”`, th.text, 40, 540, 1, 700, 24)
        s += rect(0, 52, 590, 78, 22, mix(pi, c.paper, 0.93)) + txt(24, 52 + 37 + f.size * 0.34, `“${it.text}”`, { family: th.text, size: f.size, weight: 700, fill: pi, anchor: 'start' })
        const st = typeof it.stop === 'number' ? clamp((vt - it.stop) / 0.3) : 0
        if (st > 0) {
          const sk = ease.back(st)
          s += g(rect(-100, -34, 200, 68, 14, 'none', `stroke="${green}" stroke-width="6"`) + txt(0, 14, 'STOPPED', { family: 'Inter', size: 34, weight: 900, fill: green, spacing: 0.08 }), { x: 700, y: 92, s: lerp(1.6, 1, sk), op: clamp(st * 2), r: -8 })
        }
        o += g(s, { x: 50, y: y + (1 - ease.out(kk)) * 30, op: kk })
      })
      return g(o, { x: 90, y: lerp(40, 10, k), op: k })
    },

    flip(v, vt, vdur, c, mood) {
      const pi = paperInk(c)
      const k = ease.out(clamp(vt / 0.4))
      const fk = typeof v.flipAt === 'number' ? clamp((vt - v.flipAt) / 0.5) : 0
      const fields = v.fields || []
      const rh = 92, h = 110 + fields.length * rh + 20
      let o = card(0, 0, 900, h, c.paper)
      o += txt(48, 70, v.title, { family: th.text, size: 38, weight: 800, fill: K.darken(c.acc, 0.1), anchor: 'start' })
      fields.forEach(([a, b], i) => {
        const y = 110 + i * rh
        o += rect(48, y, 804, 2, 1, mix(pi, c.paper, 0.85))
        o += txt(48, y + 62, a, { family: th.text, size: 34, weight: 600, fill: mix(pi, c.paper, 0.35), anchor: 'start' })
        if (Array.isArray(b)) {
          const old = b[0], neu = b[1]
          const sz = 44
          if (fk < 1) o += txt(852, y + 64 - fk * 30, old, { family: fam, size: sz, weight: dw, fill: pi, anchor: 'end', op: 1 - fk })
          if (fk > 0) {
            const w = measure(neu, fam, sz, dw)
            o += rect(852 - w - 24, y + 14, w + 48, 66, 18, mix(c.acc, c.paper, 0.8), `opacity="${n2(fk)}"`)
            o += txt(852, y + 64 + (1 - fk) * 30, neu, { family: fam, size: sz, weight: dw, fill: K.darken(c.acc, 0.25), anchor: 'end', op: fk })
          }
        } else o += txt(852, y + 64, b, { family: fam, size: 44, weight: dw, fill: pi, anchor: 'end' })
      })
      // the answer under the form: nothing, the first draft, thinking, the second draft
      const a1 = typeof v.ansAt === 'number' ? v.ansAt : 0.8
      const a2 = typeof v.ans2At === 'number' ? v.ans2At : (v.flipAt ?? 1e9) + 1.2
      const y0 = h + 50
      const shown = vt >= a2 ? 1 : vt >= a1 && fk <= 0 ? 0 : -1
      const thinking = fk > 0 && vt < a2
      const col = shown === 1 ? red : c.acc2
      let s = rect(0, 0, 900, 180, 30, shown >= 0 ? mix(col, c.paper, 0.86) : mix(pi, c.paper, 0.94), `stroke="${shown >= 0 ? col : mix(pi, c.paper, 0.8)}" stroke-width="4"`)
      s += txt(48, 52, 'THE AGENTS’ DRAFT', { family: 'Inter', size: 24, weight: 800, fill: mix(pi, c.paper, 0.4), anchor: 'start', spacing: 0.12 })
      if (shown >= 0) {
        const ak = ease.back(clamp((vt - (shown ? a2 : a1)) / 0.4))
        s += g(txt(0, 0, v.answers[shown], { family: fam, size: K.fit(v.answers[shown], fam, 60, 800, 1, dw, 30).size, weight: dw, fill: K.darken(col, 0.2), anchor: 'start' }), { x: 48, y: 130, s: lerp(0.85, 1, ak), op: clamp(ak * 2) })
      } else if (thinking) {
        for (let d = 0; d < 3; d++) s += circle(80 + d * 44, 118, 12, mix(pi, c.paper, 0.4), `opacity="${n2(0.35 + 0.65 * Math.max(0, Math.sin(vt * 6 - d)))}"`)
      } else s += txt(48, 130, '…', { family: fam, size: 60, weight: dw, fill: mix(pi, c.paper, 0.6), anchor: 'start' })
      o += g(s, { y: y0 })
      return g(o, { x: 90, y: lerp(40, 0, k), op: k })
    },

    talker(v, vt, vdur, c, mood) {
      const bye = v.mood === 'bye'
      const ink = mood ? darkInk : c.ink
      const pi = paperInk(c)
      const enter = ease.back(clamp(vt / 0.5))
      const gone = bye ? ease.inOut(clamp((vt - 1.4) / 1.2)) : 0
      const bob = Math.sin(vt * 2.2) * 8
      const look = Math.sin(vt * 0.9) * 0.6
      const blink = (vt % 3.1) < 0.14 ? 1 : 0
      const col = mix(c.acc2, '#9CA3AF', 0.35)
      let o = ''
      o += g(K.robot(340, col, { eye: bye ? '#9CA3AF' : '#B9F6FF', glowEye: !bye, blink, look }), { x: 300, y: 430 + bob, s: lerp(0.6, 1, enter) * (1 - gone * 0.3), op: clamp(enter * 2) * (1 - gone) })
      // a voice: bars beside the head while it talks
      if (!bye) for (let b = 0; b < 5; b++) {
        const hgt = 20 + 46 * Math.abs(Math.sin(vt * 9 + b * 1.3))
        o += rect(470 + b * 22, 250 - hgt / 2 + bob, 12, hgt, 6, c.acc, `opacity="${n2(clamp(enter))}"`)
      }
      // the record card
      const ck = ease.out(clamp((vt - 0.3) / 0.45))
      let s = card(0, 0, 430, 120 + v.stats.length * 92, c.paper)
      s += txt(36, 66, v.name, { family: fam, size: K.fit(v.name, fam, 46, 360, 1, dw, 24).size, weight: dw, fill: pi, anchor: 'start' })
      v.stats.forEach(([a, b], i) => {
        const y = 100 + i * 92
        const hot = /0%|none/i.test(b)
        s += rect(36, y, 358, 2, 1, mix(pi, c.paper, 0.85))
        s += txt(36, y + 60, a, { family: th.text, size: 30, weight: 600, fill: mix(pi, c.paper, 0.4), anchor: 'start' })
        s += txt(394, y + 62, b, { family: th.text, size: 34, weight: 800, fill: hot ? red : pi, anchor: 'end' })
      })
      o += g(s, { x: 590, y: 120 + (1 - ck) * 40, op: ck * (1 - gone * 0.6) })
      if (bye) {
        const sk = ease.back(clamp((vt - 1.9) / 0.4))
        o += g(rect(-210, -60, 420, 120, 20, 'none', `stroke="${red}" stroke-width="8"`) + txt(0, 26, 'DELETED', { family: 'Inter', size: 72, weight: 900, fill: red, spacing: 0.06 }), { x: 300, y: 330, s: lerp(1.8, 1, sk), op: clamp((vt - 1.9) / 0.15), r: -9 })
      }
      return o
    },

    transcript(v, vt, vdur, c, mood) {
      const pi = paperInk(c)
      const ink = mood ? darkInk : c.ink
      const k = ease.out(clamp(vt / 0.4))
      const wrong = typeof v.wrongAt === 'number' ? clamp((vt - v.wrongAt) / 0.3) : 0
      const fix = typeof v.fixAt === 'number' ? clamp((vt - v.fixAt) / 0.4) : 0
      // the voicemail: a wave that plays
      let o = g(circle(0, 0, 56, c.acc, `filter="${shadow(0.25, 10, 6)}"`) + K.icon('mic', 0, 0, 56, K.onColor(c.acc), 2.4), { x: 150, y: 90, s: ease.back(clamp(vt / 0.4)) })
      for (let b = 0; b < 30; b++) {
        const live = vt < 2.6 || fix > 0 && vt - v.fixAt < 1.6
        const hgt = live ? 14 + 70 * Math.abs(Math.sin(vt * 7 + b * 0.7) * Math.sin(b * 0.4 + 1)) : 10
        o += rect(240 + b * 24, 90 - hgt / 2, 12, hgt, 6, mix(ink, th.bg[1], 0.45))
      }
      // the transcript
      const said = v.said.split(' '), heard = v.heard.split(' ')
      const words = fix > 0.5 ? said : heard
      const other = new Set((fix > 0.5 ? heard : said).map((w) => w.replace(/[,.]/g, '')))
      const typed = clamp((vt - 0.5) / 1.6)
      let s = card(0, 0, 900, 330, c.paper)
      s += txt(48, 58, fix > 0.5 ? 'TRANSCRIPT, WITH A PHRASE LIST' : 'TRANSCRIPT', { family: 'Inter', size: 24, weight: 800, fill: fix > 0.5 ? green : mix(pi, c.paper, 0.4), anchor: 'start', spacing: 0.12 })
      let x = 48, y = 150
      const size = 56
      const n = fix > 0 && fix <= 0.5 ? words.length : Math.ceil(words.length * (fix > 0.5 ? clamp((vt - v.fixAt - 0.2) / 1.2) : typed))
      words.slice(0, n).forEach((w) => {
        const ww = measure(w, th.text, size, 800)
        if (x + ww > 852) { x = 48; y += 82 }
        const diff = !other.has(w.replace(/[,.]/g, ''))
        const hot = diff && (fix > 0.5 || wrong > 0)
        const col = fix > 0.5 ? green : red
        if (hot) s += rect(x - 8, y - 48, ww + 16, 64, 12, mix(col, c.paper, 0.82))
        s += txt(x, y, w, { family: th.text, size, weight: 800, fill: hot ? K.darken(col, 0.2) : pi, anchor: 'start' })
        x += ww + size * 0.3
      })
      if (fix > 0 && fix <= 0.5) s = s // the change happens behind the chips
      o += g(s, { x: 90, y: 190 + (1 - k) * 30, op: k })
      // the fix: a phrase list
      if (fix > 0) {
        let p = pill(0, 0, 'PHRASE LIST', c.acc2, K.onColor(c.acc2), 22)
        let px = 0
        ;(v.phrases || []).forEach((w, i) => {
          const pk = ease.back(clamp((vt - v.fixAt - 0.15 - i * 0.2) / 0.35))
          const pw = measure(w, th.text, 34, 700) + 44
          p += g(rect(0, 0, pw, 60, 30, c.paper, `stroke="${c.acc2}" stroke-width="4"`) + txt(pw / 2, 42, w, { family: th.text, size: 34, weight: 700, fill: pi }), { x: px, y: 50, s: pk, op: clamp(pk * 2) })
          px += pw + 18
        })
        o += g(p, { x: 90, y: 560, op: clamp(fix * 2) })
      }
      return o
    },

    tiers(v, vt, vdur, c) {
      const pi = paperInk(c)
      const cols = ['#FF5A5F', '#FF9F43', '#FFD23F', '#7ED957', '#5AA9FF']
      const tiers = v.tiers || ['S', 'A', 'B', 'C', 'D']
      const rh = 128
      let o = txt(540, 40, v.head || '', { family: th.text, size: 36, weight: 800, fill: c.ink })
      tiers.forEach((t, i) => {
        const y = 70 + i * (rh + 8)
        const rk = ease.out(clamp((vt - i * 0.08) / 0.35))
        o += g(rect(0, 0, 150, rh, 18, cols[i % 5]) + txt(75, rh / 2 + 30, t, { family: fam, size: 84, weight: dw, fill: '#141416' }) +
          rect(160, 0, 760, rh, 18, mix(c.paper, th.bg[1], 0.15), `opacity="0.92"`), { x: 80, y, op: rk })
        ;(v.items || []).filter((it) => it.tier === i).forEach((it, j) => {
          const at = typeof it.at === 'number' ? it.at : 0.5 + i * 0.5
          const kk = clamp((vt - at) / 0.4)
          if (kk <= 0) return
          const ek = ease.back(kk)
          const w = measure(it.name, fam, 48, dw) + 60
          const fx = 270 + j * (w + 20), fy = y + 22
          const sx = lerp(540, fx, ek), sy = lerp(y - 260, fy, ease.out(kk))
          o += g(rect(0, 0, w, 84, 20, c.paper, `filter="${shadow(0.25, 10, 6)}"`) + txt(w / 2, 58, it.name, { family: fam, size: 48, weight: dw, fill: pi }), { x: sx, y: sy, op: clamp(kk * 3) })
        })
      })
      return o
    },

    sieve(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const types = [
        { col: red, frac: (v.rules[0] || [])[2] ?? 1, share: 0.12 },
        { col: amber, frac: (v.rules[1] || [])[2] ?? 0.1, share: 0.2 },
        { col: mix(ink, th.bg[1], 0.45), frac: (v.rules[2] || [])[2] ?? 0.01, share: 0.68 },
      ]
      const SIEVE = 300, JAR = 470
      let o = ''
      // the jar
      o += rect(380, JAR - 10, 320, 150, 26, 'none', `stroke="${mix(ink, th.bg[1], 0.3)}" stroke-width="5"`) + txt(540, JAR + 30 - 60, 'KEPT', { family: 'Inter', size: 24, weight: 800, fill: c.sub, spacing: 0.14 })
      // the dots: one starts every 0.06 s, fall to the sieve, then the kept go down into the jar and the rest slide away
      const rate = 0.06, fall = 1.1
      const first = Math.max(0, Math.floor((vt - 3.5) / rate)), last = Math.floor(vt / rate)
      const kept = [0, 0, 0]
      for (let i = 0; i <= last; i++) {
        const r = hash(i, 1)
        const ti = r < types[0].share ? 0 : r < types[0].share + types[1].share ? 1 : 2
        const keep = hash(i, 2) < types[ti].frac
        const t0 = i * rate, tt = vt - t0
        if (tt < 0) continue
        if (keep && tt > fall + 0.6) kept[ti]++
        if (i < first) continue
        const x0 = 200 + hash(i, 3) * 680
        let x, y, op = 1
        if (tt < fall) { const e = ease.inOut(tt / fall); x = x0; y = lerp(-20, SIEVE, e) }
        else if (keep) { const e = ease.inOut(clamp((tt - fall) / 0.6)); x = lerp(x0, 420 + hash(i, 4) * 240, e); y = lerp(SIEVE, JAR + 40 + hash(i, 5) * 80, e); if (tt > fall + 0.6) continue }
        else { const e = clamp((tt - fall) / 0.8); x = x0 + (x0 < 540 ? -1 : 1) * e * 260; y = SIEVE + e * 60; op = 1 - e }
        if (op <= 0) continue
        o += circle(x, y, ti === 2 ? 9 : 12, types[ti].col, op < 1 ? `opacity="${n2(op)}"` : '')
      }
      // what the jar holds: dots stacked
      let jx = 0
      for (let ti = 0; ti < 3; ti++) for (let q = 0; q < Math.min(kept[ti], 60); q++) { o += circle(410 + (jx % 13) * 20, JAR + 120 - Math.floor(jx / 13) * 20, 8, types[ti].col); jx++ }
      // the sieve: a mesh bar
      o += rect(140, SIEVE - 6, 800, 12, 6, c.acc2)
      for (let m = 0; m < 40; m++) o += rect(150 + m * 20, SIEVE - 14, 4, 28, 2, c.acc2)
      // the rules
      v.rules.forEach(([a, b], i) => {
        const rk = clamp((vt - (v.rulesAt?.[i] ?? 0.4 + i * 0.4)) / 0.35)
        o += g(circle(0, 0, 14, types[i].col) + txt(28, 10, a, { family: th.text, size: 30, weight: 700, fill: ink, anchor: 'start' }) + txt(28, 50, b, { family: th.text, size: 28, weight: 600, fill: c.sub, anchor: 'start' }), { x: 110 + i * 310, y: 690, op: rk })
      })
      return o
    },

    code(v, vt, vdur, c, mood) {
      const k = ease.out(clamp(vt / 0.4))
      const flaw = typeof v.flawAt === 'number' ? clamp((vt - v.flawAt) / 0.35) : 0
      const bg = '#14161F', ed = '#E6E6EA', dim = '#6B7080'
      const lines = v.lines || []
      const lh = 62, h = 120 + lines.length * lh + 30
      let o = rect(0, 0, 940, h, 24, bg, `filter="${shadow(0.35, 22, 14)}"`)
      o += rect(0, 0, 940, 70, 24, '#1F2230') + rect(0, 46, 940, 24, 0, '#1F2230')
      ;['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => { o += circle(40 + i * 32, 36, 10, col) })
      o += txt(150, 46, v.title, { family: 'Space Mono', size: 26, weight: 400, fill: '#B8BCCB', anchor: 'start' })
      const size = K.fit(lines.reduce((a, [t]) => (t.length > a.length ? t : a), ''), 'Space Mono', 38, 760, 1, 400, 18).size
      lines.forEach(([t, tag], i) => {
        const y = 110 + i * lh
        if (tag === 'flaw' && flaw > 0) o += rect(14, y - 4, 912, lh, 8, red, `opacity="${n2(0.3 * flaw)}"`)
        o += txt(40, y + 40, String(i + 1), { family: 'Space Mono', size: 20, weight: 400, fill: dim, anchor: 'end' })
        const col = t.trim().startsWith('<') ? '#7DD3FC' : t.includes('=') ? '#C4B5FD' : ed
        o += txt(64, y + 40, t, { family: 'Space Mono', size, weight: 400, fill: tag === 'flaw' && flaw > 0 ? '#FFFFFF' : col, anchor: 'start' })
        if (tag === 'flaw' && flaw > 0) o += g(K.cross(40, red, flaw), { x: 900, y: y + 28 })
        if (tag === 'ok' && flaw > 0) o += g(K.check(40, green, flaw), { x: 900, y: y + 28 })
      })
      let out = g(o, { x: 70, y: 150 + (1 - k) * 30, op: k })
      // the timer
      if (v.timer && typeof v.timerAt === 'number') {
        const tl = clamp((vt - v.timerAt) / v.timer)
        const on = vt >= v.timerAt && flaw === 0
        const left = Math.ceil(v.timer * (1 - tl))
        const ink = mood ? darkInk : c.ink
        if (vt >= v.timerAt - 0.3) out += g(K.ring(70, 1 - tl, { track: mix(ink, th.bg[1], 0.8), fill: tl > 0.7 ? red : c.acc, w: 18 }) + txt(0, 22, on ? String(left) : '0', { family: fam, size: 64, weight: dw, fill: ink }), { x: 540, y: 60, op: clamp((vt - v.timerAt + 0.3) / 0.3) })
      }
      return out
    },

    sheet(v, vt, vdur, c) {
      const pi = paperInk(c)
      const k = ease.out(clamp(vt / 0.45))
      const rows = v.rows || []
      const rh = 132, h = 170 + rows.length * rh + 20
      let o = card(0, 0, 940, h, c.paper)
      // the title, written in
      const tk = clamp((vt - 0.2) / 0.6)
      o += `<clipPath id="shclip"><rect x="0" y="0" width="${n2(940 * tk)}" height="160"/></clipPath>`
      o += `<g clip-path="url(#shclip)">` + txt(48, 82, v.title, { family: fam, size: K.fit(v.title, fam, 66, 840, 1, dw, 30).size, weight: dw, fill: pi, anchor: 'start' }) +
        txt(48, 134, v.subtitle || '', { family: th.text, size: 30, weight: 600, fill: mix(pi, c.paper, 0.4), anchor: 'start' }) + `</g>`
      o += rect(48, 158, 844 * tk, 5, 2.5, c.acc)
      rows.forEach((r, i) => {
        const at = typeof r.at === 'number' ? r.at : 0.8 + i * 0.6
        const rk = clamp((vt - at) / 0.5)
        if (rk <= 0) return
        const col = r.tone === 'bad' ? red : r.tone === 'ok' ? green : c.acc2
        const y = 180 + i * rh
        let s = rect(0, 0, 14, rh - 22, 7, col)
        s += txt(40, 46, r.k, { family: fam, size: K.fit(r.k, fam, 48, 840, 1, dw, 22).size, weight: dw, fill: K.darken(col, 0.15), anchor: 'start' })
        s += txt(40, 96, r.v, { family: th.text, size: K.fit(r.v, th.text, 38, 840, 1, 600, 24).size, weight: 600, fill: pi, anchor: 'start' })
        o += `<clipPath id="shr${i}"><rect x="0" y="0" width="${n2(900 * ease.inOut(rk))}" height="${rh}"/></clipPath>`
        o += g(`<g clip-path="url(#shr${i})">${s}</g>`, { x: 48, y })
      })
      return g(o, { x: 70, y: lerp(30, 0, k), op: k })
    },
  }
}
