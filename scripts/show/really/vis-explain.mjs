/**
 * Pictures for the concept explainers (Shorts 51 to 56): one diagram that builds while the narration speaks, and the
 * recap at the end. Each draws inside the picture area, 1080 wide and 760 tall, as a pure function of the time since
 * the picture appeared (vt). Times given as { line, at } in the narration are turned into seconds by frame.mjs.
 *
 * diagram   nodes (an icon tile, a card or a chip, with a label) that appear, change and go; links between them that
 *           draw themselves, with a label and dots that flow; tokens (a small labelled pill) that travel from node to
 *           node; marks on a node (a tick, a cross, a badge, a pulse); free labels; a heading
 * recap     the three things to remember, numbered cards that arrive one by one
 *
 * A node:  { id, x, y, icon, label, sub, tone, style: 'tile'|'card'|'chip', size, at, out, states: [{ at, label, sub, tone, icon }] }
 * A link:  { from, to, at, dur, label, tone, dash, bend, flow, out, back }
 * A token: { text, icon, tone, at, path: [ids], hop, dx, dy, out }
 * A mark:  { on, kind: 'check'|'cross'|'badge'|'pulse', text, tone, at, out }
 * A label: { x, y, text, tone, size, at, out, anchor }
 * tone is acc, acc2, ink, good, bad, warn or soft (the paper colour).
 */
export function explainVis({ th, K, fam, dw, darkInk }) {
  const { clamp, lerp, ease, mix, n2, g, rect, circle, txt, measure, shadow } = K
  const red = th.bad || '#E11D48', green = th.good || '#16A34A', amber = th.warn || '#F59E0B'
  const toneOf = (c, tone) => ({ acc: c.acc, acc2: c.acc2 === th.ink ? c.acc : c.acc2, ink: c.pink, good: green, bad: red, warn: amber, soft: c.paper }[tone || 'acc'] || tone)
  const paperInk = (c) => (K.lum(c.paper) > 0.5 ? '#141416' : '#F6F4F0')
  const shown = (s) => String(s ?? '')
  const live = (x, vt) => vt >= (x.at || 0) && (x.out === undefined || vt < x.out + 0.35)
  const fadeOf = (x, vt, d = 0.35) => clamp((vt - (x.at || 0)) / d) * (x.out === undefined ? 1 : 1 - clamp((vt - x.out) / 0.35))
  const SIZE = { s: 140, m: 180, l: 230 }

  function stateOf(n, vt) {
    let s = { label: n.label, sub: n.sub, tone: n.tone, icon: n.icon, since: n.at || 0 }
    for (const st of n.states || []) if (vt >= st.at) s = { ...s, ...st, since: st.at }
    return s
  }
  function nodeBox(n) {
    const st = n.style || 'tile'
    if (st === 'card') { const w = n.w || 380, h = n.h || 140; return { w, h, r: Math.max(w, h) / 2, top: -h / 2, bottom: h / 2 } }
    if (st === 'chip') { const w = n.w || 280, h = 96; return { w, h, r: w / 2, top: -h / 2, bottom: h / 2 } }
    const s = SIZE[n.size || 'm']
    const lab = (n.label ? 62 : 0) + (n.sub ? 34 : 0)
    return { w: s, h: s, r: s / 2, top: -s / 2, bottom: s / 2 + lab }
  }
  // where a link leaves or reaches a node: the edge of its box, along the line between the two centres
  function edgePoint(n, toward) {
    const b = nodeBox(n)
    const dx = toward.x - n.x, dy = toward.y - n.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len, uy = dy / len
    const sx = Math.abs(ux) > 1e-6 ? (b.w / 2 + 16) / Math.abs(ux) : 1e9
    const sy = Math.abs(uy) > 1e-6 ? ((uy > 0 ? b.bottom : -b.top) + 16) / Math.abs(uy) : 1e9
    const d = Math.min(sx, sy)
    return { x: n.x + ux * d, y: n.y + uy * d }
  }

  function drawNode(n, vt, c, mood) {
    const k = fadeOf(n, vt)
    if (k <= 0) return ''
    const enter = ease.back(clamp((vt - (n.at || 0)) / 0.45))
    const s = stateOf(n, vt)
    const col = toneOf(c, s.tone)
    const ch = clamp((vt - s.since) / 0.35) // a change of state: a small pop
    const pop = s.since > (n.at || 0) ? 1 + 0.12 * Math.sin(Math.PI * ch) : 1
    const ink = mood ? darkInk : c.ink
    const b = nodeBox(n)
    const st = n.style || 'tile'
    let o = ''
    if (st === 'tile') {
      const z = b.w
      o += rect(-z / 2, -z / 2, z, z, z * 0.28, K.grad(col, 0.16), `filter="${shadow(0.26, 14, 10)}"`)
      o += K.icon(s.icon, 0, 0, z * 0.54, K.onColor(col), 2.2)
      const ls = n.labelSize || 38, lw = n.labelW || 320
      const two = s.label && measure(shown(s.label), th.text, ls, 800) > lw
      if (s.label) o += K.textBlock(shown(s.label), { x: 0, y: z / 2 + 54, family: th.text, size: ls, weight: 800, fill: ink, maxW: lw, maxLines: 2, anchor: 'middle' })
      if (s.sub) o += K.textBlock(shown(s.sub), { x: 0, y: z / 2 + 54 + ls * 1.12 * (two ? 2 : 1), family: th.text, size: 30, weight: 600, fill: mood ? darkInk : c.sub, maxW: lw, maxLines: 2, anchor: 'middle' })
    } else if (st === 'card') {
      const pi = paperInk(c)
      const filled = s.tone && s.tone !== 'soft' && n.fill
      const bg = filled ? col : c.paper
      const tInk = filled ? K.onColor(col) : pi
      o += rect(-b.w / 2, -b.h / 2, b.w, b.h, 30, bg, `filter="${shadow(0.22, 14, 10)}" stroke="${col}" stroke-width="${filled ? 0 : 5}"`)
      const ic = b.h - 44
      o += rect(-b.w / 2 + 22, -ic / 2, ic, ic, ic * 0.28, filled ? K.onColor(col) : K.grad(col, 0.14))
      o += K.icon(s.icon, -b.w / 2 + 22 + ic / 2, 0, ic * 0.56, filled ? col : K.onColor(col), 2.2)
      const tx = -b.w / 2 + 22 + ic + 22, tw = b.w - (ic + 66)
      if (s.sub) {
        o += K.textBlock(shown(s.label), { x: tx, y: -6, family: th.text, size: n.labelSize || 36, weight: 800, fill: tInk, maxW: tw, maxLines: 1, anchor: 'start' })
        o += K.textBlock(shown(s.sub), { x: tx, y: 36, family: th.text, size: 27, weight: 600, fill: mix(tInk, bg, 0.3), maxW: tw, maxLines: 1, anchor: 'start' })
      } else o += K.textBlock(shown(s.label), { x: tx, y: 12, family: th.text, size: n.labelSize || 36, weight: 800, fill: tInk, maxW: tw, maxLines: 2, anchor: 'start' })
    } else {
      o += rect(-b.w / 2, -b.h / 2, b.w, b.h, b.h / 2, col, `filter="${shadow(0.22, 10, 8)}"`)
      o += K.icon(s.icon, -b.w / 2 + 50, 0, 46, K.onColor(col), 2.4)
      o += K.textBlock(shown(s.label), { x: -b.w / 2 + 88 + (b.w - 108) / 2, y: 12, family: th.text, size: n.labelSize || 34, weight: 800, fill: K.onColor(col), maxW: b.w - 110, maxLines: 1, anchor: 'middle' })
    }
    return g(o, { x: n.x, y: n.y, s: lerp(0.6, 1, enter) * pop, op: k })
  }

  function curvePts(a, b, bend, n = 40) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
    const cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend
    const pts = []
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * cy + u * u * b.y }) }
    return pts
  }
  function drawLink(lk, nodes, vt, c, mood) {
    const A = nodes[lk.from], B = nodes[lk.to]
    if (!A || !B) throw new Error(`A link names a node that is not there: ${lk.from} -> ${lk.to}`)
    const k = fadeOf(lk, vt, 0.2)
    if (k <= 0) return ''
    const pk = ease.inOut(clamp((vt - (lk.at || 0)) / (lk.dur || 0.5)))
    const a = edgePoint(A, B), b = edgePoint(B, A)
    const pts = curvePts(a, b, lk.bend || 0)
    const m = Math.max(1, Math.round(pts.length * pk))
    const part = pts.slice(0, m)
    const col = toneOf(c, lk.tone || 'ink')
    const stroke = lk.tone ? col : mix(mood ? darkInk : c.ink, th.bg[1], 0.35)
    let o = `<polyline points="${part.map((p) => `${n2(p.x)},${n2(p.y)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${lk.w || 7}" stroke-linecap="round" stroke-linejoin="round"${lk.dash ? ' stroke-dasharray="4 18"' : ''}/>`
    const head = (p, q) => {
      const ang = Math.atan2(p.y - q.y, p.x - q.x)
      const s = 24
      return `<path d="M ${n2(p.x)} ${n2(p.y)} L ${n2(p.x - s * Math.cos(ang - 0.5))} ${n2(p.y - s * Math.sin(ang - 0.5))} L ${n2(p.x - s * Math.cos(ang + 0.5))} ${n2(p.y - s * Math.sin(ang + 0.5))} Z" fill="${stroke}"/>`
    }
    if (pk > 0.98) { o += head(pts[pts.length - 1], pts[pts.length - 3]); if (lk.back) o += head(pts[0], pts[2]) }
    if (lk.flow && pk >= 1) {
      for (let i = 0; i < 3; i++) {
        const u = ((vt * 0.7 + i / 3) % 1)
        const p = pts[Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)))]
        o += circle(p.x, p.y, 9, toneOf(c, lk.flowTone || 'acc'))
      }
    }
    if (lk.label && pk > 0.6) {
      const mid = pts[Math.floor(pts.length / 2)]
      const f = K.fit(lk.label, 'Inter', 30, 340, 1, 800, 20)
      const w = Math.max(56, f.lines[0].width + 40)
      o += g(rect(-w / 2, -28, w, 56, 28, c.paper, `stroke="${stroke}" stroke-width="4"`) + txt(0, 10, lk.label, { family: 'Inter', size: f.size, weight: 800, fill: paperInk(c) }), { x: mid.x + (lk.lx || 0), y: mid.y + (lk.ly || 0), op: clamp((pk - 0.6) / 0.3) })
    }
    return g(o, { op: k })
  }

  function tokenAt(tk, nodes, vt) {
    const path = tk.path.map((id) => { const n = nodes[id]; if (!n) throw new Error(`A token names a node that is not there: ${id}`); return n })
    const hop = tk.hop || 0.8
    const u = (vt - (tk.at || 0)) / hop
    const i = Math.max(0, Math.min(path.length - 1, Math.floor(u)))
    const f = path.length > 1 && i < path.length - 1 ? ease.inOut(clamp(u - i)) : 0
    const A = path[i], B = path[Math.min(path.length - 1, i + 1)]
    const lift = path.length > 1 && i < path.length - 1 ? Math.sin(Math.PI * f) * -40 : 0
    const off = (n) => -nodeBox(n).h / 2 - 50
    return { x: lerp(A.x, B.x, f) + (tk.dx || 0), y: lerp(A.y, B.y, f) + (tk.dy ?? lerp(off(A), off(B), f)) + lift }
  }
  function drawToken(tk, nodes, vt, c) {
    const k = fadeOf(tk, vt, 0.25)
    if (k <= 0) return ''
    const p = tokenAt(tk, nodes, vt)
    const col = toneOf(c, tk.tone || 'acc2')
    const f = K.fit(tk.text, 'Inter', tk.size || 32, tk.maxW || 460, 1, 800, 20)
    const iw = tk.icon ? 50 : 0
    let w = f.lines[0].width + 48 + iw
    let o = rect(-w / 2, -37, w, 74, 37, col, `filter="${shadow(0.3, 10, 8)}"`)
    if (tk.icon) o += K.icon(tk.icon, -w / 2 + 24 + 20, 0, 38, K.onColor(col), 2.4)
    o += txt(iw / 2, f.size * 0.36, tk.text, { family: 'Inter', size: f.size, weight: 800, fill: K.onColor(col) })
    return g(o, { x: clamp(p.x, w / 2 + 14, 1080 - w / 2 - 14), y: p.y, s: lerp(0.7, 1, ease.back(clamp((vt - (tk.at || 0)) / 0.35))), op: k })
  }

  function drawMark(m, nodes, vt, c) {
    const n = nodes[m.on]
    if (!n) throw new Error(`A mark names a node that is not there: ${m.on}`)
    const k = fadeOf(m, vt, 0.3)
    if (k <= 0) return ''
    const b = nodeBox(n)
    const kk = clamp((vt - (m.at || 0)) / 0.35)
    if (m.kind === 'check' || m.kind === 'cross') {
      const at = { x: n.x + b.w / 2 - 6 + (m.dx || 0), y: n.y - b.h / 2 + 6 + (m.dy || 0) }
      return g(m.kind === 'check' ? K.check(84, toneOf(c, m.tone || 'good'), kk) : K.cross(84, toneOf(c, m.tone || 'bad'), kk), { x: at.x, y: at.y, op: k })
    }
    if (m.kind === 'pulse') {
      const col = toneOf(c, m.tone || 'acc')
      const ph = ((vt - (m.at || 0)) % 1.2) / 1.2
      return circle(n.x, n.y, b.r + 10 + ph * 50, 'none', `stroke="${col}" stroke-width="${n2(10 * (1 - ph))}" opacity="${n2(k * (1 - ph))}"`)
    }
    const col = toneOf(c, m.tone || 'bad')
    const f = K.fit(m.text, 'Inter', 30, 460, 1, 800, 20)
    const w = f.lines[0].width + 40
    return g(rect(-w / 2, -28, w, 56, 28, col) + txt(0, 10, m.text, { family: 'Inter', size: f.size, weight: 800, fill: K.onColor(col), spacing: 0.04 }), { x: clamp(n.x + (m.dx || 0), w / 2 + 14, 1080 - w / 2 - 14), y: n.y + (m.dy ?? b.top - 34), s: lerp(0.6, 1, ease.back(kk)), op: k })
  }

  return {
    diagram(v, vt, vdur, c, mood) {
      const nodes = Object.fromEntries((v.nodes || []).map((n) => [n.id, n]))
      const ink = mood ? darkInk : c.ink
      let o = ''
      if (v.head) {
        const hk = fadeOf({ at: v.headAt || 0, out: v.headOut }, vt)
        o += txt(540, 34, v.head.toUpperCase(), { family: 'Inter', size: 28, weight: 800, fill: mood ? darkInk : c.acc, spacing: 0.14, op: hk })
      }
      for (const z of v.zones || []) {
        const k = fadeOf(z, vt)
        if (k <= 0) continue
        const col = toneOf(c, z.tone || 'acc')
        o += g(rect(z.x, z.y, z.w, z.h, 36, mix(col, th.bg[1], 0.86), `stroke="${col}" stroke-width="3" stroke-dasharray="${z.dash ? '10 12' : '0'}"`) +
          (z.label ? txt(z.x + 28, z.y + 44, z.label.toUpperCase(), { family: 'Inter', size: 24, weight: 800, fill: K.darken(col, K.lum(col) > 0.5 ? 0.35 : 0), anchor: 'start', spacing: 0.12 }) : ''), { op: k })
      }
      for (const lk of v.links || []) if (live(lk, vt)) o += drawLink(lk, nodes, vt, c, mood)
      for (const n of v.nodes || []) if (live(n, vt)) o += drawNode(n, vt, c, mood)
      for (const m of v.marks || []) if (live(m, vt)) o += drawMark(m, nodes, vt, c)
      for (const lb of v.labels || []) {
        if (!live(lb, vt)) continue
        const k = fadeOf(lb, vt)
        const col = lb.tone ? toneOf(c, lb.tone) : mood ? darkInk : c.sub
        o += K.textBlock(lb.text, { x: lb.x, y: lb.y + (1 - ease.out(clamp((vt - (lb.at || 0)) / 0.35))) * 16, family: lb.hand ? (th.hand || 'Kalam') : th.text, size: lb.size || 30, weight: lb.weight || 700, fill: col, maxW: lb.maxW || 460, maxLines: lb.maxLines || 2, anchor: lb.anchor || 'middle', op: k })
      }
      for (const tk of v.tokens || []) if (live(tk, vt)) o += drawToken(tk, nodes, vt, c)
      return o
    },

    recap(v, vt, vdur, c, mood) {
      const pi = paperInk(c)
      let o = ''
      const items = v.items || []
      const gap = 24, h = Math.min(210, (740 - (items.length - 1) * gap) / items.length)
      items.forEach((it, i) => {
        const at = it.at ?? 0.2 + i * 0.9
        const k = clamp((vt - at) / 0.4)
        if (k <= 0) return
        const kk = ease.back(k)
        const col = i % 2 ? toneOf(c, 'acc2') : c.acc
        let s = rect(0, 0, 900, h, 36, c.paper, `filter="${shadow(0.22, 16, 12)}"`)
        s += rect(0, 0, 150, h, 36, col) + rect(110, 0, 40, h, 0, col)
        s += txt(75, h / 2 + 34, String(i + 1), { family: fam, size: 96, weight: dw, fill: K.onColor(col) })
        s += K.textBlock(it.title, { x: 190, y: it.note ? h / 2 - 8 : h / 2 + 16, family: th.text, size: 46, weight: 800, fill: pi, maxW: 660, maxLines: 1, anchor: 'start' })
        if (it.note) s += K.textBlock(it.note, { x: 190, y: h / 2 + 40, family: th.text, size: 28, weight: 600, fill: mix(pi, c.paper, 0.35), maxW: 670, maxLines: 1, anchor: 'start' })
        if (it.icon) s += K.icon(it.icon, 830, h / 2, 56, col, 2.4)
        o += g(s, { x: 90 + (1 - kk) * 60, y: 10 + i * (h + gap), op: clamp(k * 2) })
      })
      return o
    },
  }
}
