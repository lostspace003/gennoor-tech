/**
 * More kinds of picture for the Shorts made for students (31 to 40). Each draws inside the picture area, 1080 wide
 * and 760 tall, as a pure function of the time since the picture appeared (vt). Times given as { line, at } in the
 * narration are turned into seconds by frame.mjs before they reach here.
 *
 * analogy   one thing you know (an exam) = the AI idea, two cards and an equals sign
 * answers   an interview question, the weak answer crossed and the strong answer ticked
 * levels    a path of numbered steps (style 'path') or a game map with a boss (style 'game')
 * notes     a notebook page written line by line, in a hand
 * daycard   a study diary page: day N of 30, and what happened, with a cross or a tick
 * timer     a break timer counting down, and cards for the one idea
 */
export function moreVis({ th, K, fam, dw, darkInk }) {
  const { clamp, lerp, ease, mix, n2, g, rect, circle, line, txt, measure, shadow } = K
  const paperInk = (c) => (K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0')
  const hand = th.hand || 'Kalam'
  const red = th.bad || '#E11D48', green = th.good || '#16A34A'

  function card(x, y, w, h, fill, extra = '') { return rect(x, y, w, h, 34, fill, `filter="${shadow(0.24, 18, 12)}" ${extra}`) }
  function tile(icon, s, col) { return rect(-s / 2, -s / 2, s, s, s * 0.26, K.grad(col, 0.16)) + K.icon(icon, 0, 0, s * 0.56, K.onColor(col), 2) }

  return {
    analogy(v, vt, vdur, c) {
      const pi = paperInk(c)
      const side = (o, i, k) => {
        if (k <= 0) return ''
        const col = i ? c.acc : c.acc2 === th.ink ? c.acc : c.acc2
        let s = card(0, 0, 420, 560, c.paper)
        s += rect(0, 0, 420, 64, 0, mix(col, c.paper, 0.82)) + rect(0, 0, 420, 34, 34, mix(col, c.paper, 0.82))
        s += txt(210, 46, i ? 'AI' : 'YOU KNOW THIS', { family: 'Inter', size: 24, weight: 800, fill: K.darken(col, 0.25), spacing: 0.12 })
        s += g(tile(o.icon || 'sparkles', 150, col), { x: 210, y: 190 })
        s += K.textBlock(o.title, { x: 210, y: 340, family: fam, size: 50, weight: dw, fill: pi, maxW: 370, maxLines: 2, anchor: 'middle' })
        s += K.textBlock(o.note || '', { x: 210, y: 470, family: th.text, size: 30, weight: 600, fill: mix(pi, c.paper, 0.35), maxW: 360, maxLines: 2, anchor: 'middle' })
        return g(s, { x: i ? 600 : 60, y: 90 + (1 - ease.out(k)) * 60, op: clamp(k * 2), r: i ? 1.5 : -1.5 })
      }
      const ka = clamp(vt / 0.45), kb = clamp((vt - 0.75) / 0.45)
      let o = side(v.a, 0, ka) + side(v.b, 1, kb)
      const ek = ease.back(clamp((vt - 0.55) / 0.35))
      o += g(circle(0, 0, 56, c.acc, `filter="${shadow(0.3, 10, 6)}"`) + rect(-26, -16, 52, 10, 5, K.onColor(c.acc)) + rect(-26, 6, 52, 10, 5, K.onColor(c.acc)), { x: 540, y: 370, s: ek, op: clamp(ek) })
      return o
    },

    answers(v, vt, vdur, c, mood) {
      const pi = paperInk(c)
      let o = ''
      const qk = ease.out(clamp(vt / 0.4))
      o += g(card(0, 0, 900, 190, c.paper) + rect(0, 0, 14, 190, 7, c.acc) +
        txt(48, 52, 'INTERVIEW QUESTION', { family: 'Inter', size: 24, weight: 800, fill: c.acc, anchor: 'start', spacing: 0.12 }) +
        K.textBlock(v.q, { x: 48, y: 104, family: th.text, size: 36, weight: 700, fill: pi, maxW: 800, maxLines: 2, anchor: 'start' }), { x: 90, y: 10 + (1 - qk) * 30, op: qk })
      const ans = (tag, text, at, y, col, good) => {
        const k = clamp((vt - at) / 0.4)
        if (k <= 0) return ''
        const kk = ease.back(k)
        const tw = measure(tag, 'Inter', 26, 800, 0.1) + 50
        let s = card(0, 0, 900, 220, good ? mix(col, c.paper, 0.9) : c.paper, `stroke="${col}" stroke-width="${good ? 5 : 3}"`)
        s += rect(36, -22, tw, 48, 24, col) + txt(36 + tw / 2, 10, tag, { family: 'Inter', size: 26, weight: 800, fill: '#FFFFFF', spacing: 0.1 })
        s += K.textBlock(`“${text}”`, { x: 48, y: 96, family: th.text, size: 40, weight: 700, fill: good ? pi : mix(pi, c.paper, 0.25), maxW: 700, maxLines: 2, anchor: 'start' })
        s += g(good ? K.check(84, col, clamp((vt - at - 0.3) / 0.35)) : K.cross(84, col, clamp((vt - at - 0.3) / 0.35)), { x: 830, y: 110 })
        return g(s, { x: 90, y: y + (1 - kk) * 40, op: clamp(k * 2) })
      }
      const weakDim = v.strongAt !== undefined && vt > v.strongAt ? 0.55 : 1
      o += g(ans('WEAK', v.weak, v.weakAt ?? 0.6, 250, red, false), { op: weakDim })
      if (v.why && vt >= (v.whyAt ?? 99) && !(v.strongAt !== undefined && vt > v.strongAt)) {
        const k = ease.back(clamp((vt - v.whyAt) / 0.3))
        const w = measure(v.why, th.text, 36, 800) + 70
        o += g(rect(-w / 2, -36, w, 72, 36, red) + txt(0, 12, v.why, { family: th.text, size: 36, weight: 800, fill: '#FFFFFF' }), { x: 540, y: 560, s: k, r: -3 })
      }
      o += ans('STRONG', v.strong, v.strongAt ?? 99, 510, green, true)
      return o
    },

    levels(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const items = v.items || []
      const n = items.length
      const cur = items.reduce((a, it, i) => ((it.at ?? 0) <= vt ? i : a), -1)
      const game = v.style === 'game'
      const top = 70, gap = (700 - top) / n
      let o = ''
      if (v.head) o += txt(540, 32, v.head.toUpperCase(), { family: 'Inter', size: 30, weight: 800, fill: c.acc, spacing: 0.1, op: clamp(vt / 0.3) })
      const nodeX = game ? 150 : 130
      // the path joining the steps
      for (let i = 0; i < n - 1; i++) {
        const y1 = top + gap * i + gap / 2, y2 = y1 + gap
        const done = i < cur
        o += line(nodeX, y1 + 46, nodeX, y2 - 46, done ? c.acc : mix(ink, c.paper, 0.6), 8, game ? 'stroke-dasharray="2 18"' : '')
      }
      items.forEach((it, i) => {
        const y = top + gap * i + gap / 2
        const lit = i <= cur, now = i === cur
        const k = clamp((vt - (it.at ?? 0)) / 0.35)
        const col = it.boss ? (c.acc2 === th.ink ? c.acc : c.acc2) : c.acc
        const r = it.boss ? 54 : 44
        const pulse = now ? 1 + 0.06 * Math.sin(vt * 5) : 1
        let node = circle(0, 0, r, lit ? col : 'none', `stroke="${lit ? col : mix(ink, c.paper, 0.5)}" stroke-width="6"`)
        if (game && it.boss) node += K.icon('crown', 0, 0, 52, lit ? K.onColor(col) : mix(ink, c.paper, 0.5), 2.4)
        else node += txt(0, game ? 13 : 16, game ? String(i + 1) : String(i + 1), { family: game ? 'Press Start 2P' : 'Inter', size: game ? 30 : 44, weight: 800, fill: lit ? K.onColor(col) : mix(ink, c.paper, 0.45) })
        if (now) node += circle(0, 0, r + 14 + 6 * Math.sin(vt * 5), 'none', `stroke="${col}" stroke-width="4" opacity="0.5"`)
        o += g(node, { x: nodeX, y, s: pulse * (lit ? lerp(1.3, 1, ease.out(k)) : 1) })
        const label = game ? (it.boss ? 'BOSS' : `LEVEL ${i + 1}`) : `STEP ${i + 1}`
        const tx = nodeX + 90
        const fade = lit ? 1 : 0.45
        o += txt(tx, y - (it.sub ? 26 : 14), label, { family: game ? 'Press Start 2P' : 'Inter', size: game ? 22 : 24, weight: 800, fill: lit ? col : mix(ink, c.paper, 0.4), anchor: 'start', spacing: game ? 0 : 0.12, op: fade })
        o += K.textBlock(it.title, { x: tx, y: y + (it.sub ? 18 : 30), family: th.text, size: it.sub ? 38 : 40, weight: 700, fill: ink, maxW: 1000 - tx, maxLines: 1, anchor: 'start', op: fade })
        if (it.sub) o += K.textBlock(it.sub, { x: tx, y: y + 58, family: th.text, size: 28, weight: 600, fill: lit ? col : mix(ink, c.paper, 0.4), maxW: 1000 - tx, maxLines: 1, anchor: 'start', op: fade })
        if (lit && !now && !game) o += g(K.check(44, green, 1), { x: 1000, y })
      })
      return o
    },

    notes(v, vt, vdur, c) {
      const ink = '#1E2A44', blue = '#2563EB'
      const k = ease.out(clamp(vt / 0.45))
      const W0 = 940, H0 = 750
      let p = rect(0, 0, W0, H0, 18, '#FFFDF5', `filter="${shadow(0.3, 22, 14)}"`)
      for (let y = 140; y < H0 - 10; y += 52) p += line(20, y, W0 - 20, y, '#BFD3F2', 2)
      p += line(96, 0, 96, H0, '#F3A6A6', 3)
      for (let i = 0; i < 9; i++) p += circle(46, 50 + i * 82, 12, mix(c.bg ? c.bg : '#E5E7EB', '#D1D5DB', 0.5))
      p += txt(120, 70, v.title, { family: hand, size: 52, weight: 700, fill: ink, anchor: 'start' })
      if (v.subtitle) p += txt(120, 116, v.subtitle, { family: hand, size: 32, weight: 400, fill: blue, anchor: 'start' })
      let y = 172
      const items = v.items || []
      items.forEach((it, i) => {
        const at = it.at ?? 0.5 + i * 0.8
        const wk = clamp((vt - at) / 1.1)
        const lines = K.wrap(it.text.split(/\s+/), hand, 37, W0 - 220, 700)
        const hgt = lines.length * 42 + 10
        if (wk > 0) {
          // the line is written left to right
          const id = `nclip${i}`
          K.def(id, `<clipPath id="${id}"><rect x="0" y="${y - 40}" width="${n2(140 + (W0 - 120) * ease.inOut(wk))}" height="${hgt + 20}"/></clipPath>`)
          let s = K.icon(it.icon || 'sparkles', 140, y + 4, 36, it.bad ? red : blue, 2.2)
          s += lines.map((ln, li) => txt(176, y + 16 + li * 42, ln.words.join(' '), { family: hand, size: 37, weight: 700, fill: ink, anchor: 'start' })).join('')
          p += `<g clip-path="url(#${id})">${s}</g>`
        }
        y += hgt
      })
      const done = items.length && vt > (items[items.length - 1].at ?? 0) + 1.4
      if (done) p += g(txt(0, 0, 'screenshot this', { family: hand, size: 34, weight: 700, fill: red }) + rect(-150, 14, 300, 4, 2, red), { x: W0 - 190, y: H0 - 30, r: -4, op: clamp((vt - (items[items.length - 1].at ?? 0) - 1.4) / 0.4) })
      return g(p, { x: 70, y: 6 + (1 - k) * 40, op: k, r: -0.6 })
    },

    daycard(v, vt, vdur, c, mood) {
      const pi = paperInk(c)
      const k = ease.out(clamp(vt / 0.45))
      let o = card(0, 0, 900, 740, c.paper)
      o += txt(48, 78, `DAY ${v.day}`, { family: fam, size: 64, weight: dw, fill: c.acc, anchor: 'start' })
      o += txt(48 + measure(`DAY ${v.day}`, fam, 64, dw) + 18, 78, `of ${v.of}`, { family: th.text, size: 34, weight: 600, fill: mix(pi, c.paper, 0.4), anchor: 'start' })
      o += txt(852, 70, v.who || '', { family: th.text, size: 28, weight: 600, fill: mix(pi, c.paper, 0.4), anchor: 'end' })
      // the 30 days, one filled
      for (let i = 0; i < v.of; i++) o += rect(48 + i * 27.2, 108, 20, 20, 5, i < v.day ? c.acc : mix(pi, c.paper, 0.86))
      o += line(48, 160, 852, 160, mix(pi, c.paper, 0.85), 2)
      let y = 200
      for (const e of v.entries || []) {
        const ek = clamp((vt - (e.at ?? 0)) / 0.35)
        if (ek <= 0) break
        const col = e.mark === 'err' ? red : e.mark === 'ok' ? green : mix(pi, c.paper, 0.45)
        const lines = K.wrap(e.text.split(/\s+/), th.text, 36, 690, 600)
        let s = e.mark === 'err' ? K.cross(52, col, ek) : e.mark === 'ok' ? K.check(52, col, ek) : circle(0, 0, 10, col)
        s = g(s, { x: 0, y: 0 })
        s += lines.map((ln, li) => txt(52, 12 + li * 44, ln.words.join(' '), { family: th.text, size: 36, weight: e.mark === 'note' ? 600 : 700, fill: e.mark === 'err' ? red : pi, anchor: 'start' })).join('')
        o += g(s, { x: 78, y: y + (1 - ease.out(ek)) * 20, op: clamp(ek * 2) })
        y += lines.length * 44 + 36
      }
      return g(o, { x: 90, y: 10 + (1 - k) * 40, op: k })
    },

    timer(v, vt, vdur, c, mood) {
      const ink = mood ? darkInk : c.ink
      const pi = paperInk(c)
      const total = (v.minutes || 5) * 60
      const left = Math.max(0, total - vt)
      const mm = Math.floor(left / 60), ss = Math.floor(left % 60)
      let o = g(K.ring(92, left / total, { track: mix(ink, c.paper, 0.7), fill: c.acc, w: 18 }) + txt(0, 16, `${mm}:${String(ss).padStart(2, '0')}`, { family: 'Inter', size: 50, weight: 800, fill: ink }), { x: 200, y: 110, op: clamp(vt / 0.4) })
      o += txt(330, 96, (v.label || 'Study break').toUpperCase(), { family: 'Inter', size: 30, weight: 800, fill: c.acc, anchor: 'start', spacing: 0.12, op: clamp(vt / 0.4) })
      o += txt(330, 146, 'one idea, then rest your eyes', { family: th.text, size: 32, weight: 500, fill: mix(ink, c.paper, 0.35), anchor: 'start', op: clamp(vt / 0.4) })
      // steam from a cup
      let cup = rect(-40, -10, 80, 70, 16, c.acc2 === th.ink ? c.acc : c.acc2) + `<path d="M 40 6 Q 70 10 66 34 Q 62 50 40 46" fill="none" stroke="${c.acc2 === th.ink ? c.acc : c.acc2}" stroke-width="10"/>`
      for (let i = 0; i < 3; i++) { const ph = vt * 1.4 + i * 0.9; cup += `<path d="M ${-22 + i * 22} -22 q 10 -18 0 -36 q -10 -18 0 -36" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" opacity="${n2(0.25 + 0.2 * Math.sin(ph))}" transform="translate(0 ${n2(-((vt * 10 + i * 7) % 14))})"/>` }
      o += g(cup, { x: 930, y: 110 })
      const cards = v.cards || []
      cards.forEach((cd, i) => {
        const ck = clamp((vt - (cd.at ?? 0)) / 0.4)
        if (ck <= 0) return
        const y = 230 + i * 268
        const col = i ? c.acc : c.acc2 === th.ink ? c.acc : c.acc2
        let s = card(0, 0, 900, 248, c.paper)
        s += g(tile(cd.icon || 'sparkles', 70, col), { x: 70, y: 56 })
        s += txt(124, 70, cd.title, { family: fam, size: 44, weight: dw, fill: pi, anchor: 'start' })
        let ly = 132
        for (const ln of cd.lines || []) {
          const lk = clamp((vt - (ln.at ?? 0)) / 0.3)
          if (lk <= 0) continue
          s += g(circle(0, -10, 8, ln.bad ? red : col) + K.textBlock(ln.text, { x: 24, y: 0, family: th.text, size: 32, weight: 600, fill: ln.bad ? red : pi, maxW: 780, maxLines: 1, anchor: 'start' }), { x: 52, y: ly, op: lk })
          ly += 46
        }
        o += g(s, { x: 90, y: y + (1 - ease.out(ck)) * 40, op: clamp(ck * 2) })
      })
      return o
    },
  }
}
