/* The red news Shorts: one frame at a time. window.EP is set by render.mjs:
   { series, num, course, lines: [narration lines], timing: {duration, lines:[{id,start,end,words:[{w,start,end}]}]}, logo, icons }
   A narration line may carry, besides what the voice says:
     key: ["word", ...]     words drawn white (numbers are white anyway)
     style: "question"      the words in white on a black band
     prop: {icon, label, dark} | {big, label} | {quote, by, head} | {rows: [[k, v, "hot"|"no"]], head} | {note} | null
                            the object of the moment; it stays until another line changes it (null takes it away)
     cursor: "AI agent"     a pointer with that name walks to the object while the line is said
     source: "Gartner, 30 November 2026" | null   where the fact comes from; stays until changed
     end: true              the end card begins with this line
     max: 3                 at most this many words on screen at once */
(() => {
  const EP = window.EP
  const $ = (s) => document.querySelector(s)
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
  const outBack = (p) => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2) }
  const outCubic = (p) => 1 - Math.pow(1 - p, 3)
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const bare = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}%$'-]/gu, '')

  const T = EP.timing
  const lines = EP.lines.map((ln) => ({ ...ln, isEnd: ln.end === true, ...T.lines.find((x) => x.id === ln.id) }))
  // what each line inherits: the object and the source stay until a line changes them
  let prop = null, propFrom = 0, source = null
  for (const ln of lines) {
    if ('prop' in ln) { prop = ln.prop; propFrom = ln.start }
    if ('source' in ln) source = ln.source
    ln.activeProp = prop; ln.propFrom = propFrom; ln.activeSource = source
  }
  const endAt = (lines.find((l) => l.isEnd) || { start: Infinity }).start

  // a few words at a time: a group ends at a comma or full stop, or when it would be too long to read at a glance
  for (const [i, ln] of lines.entries()) {
    const q = ln.style === 'question'
    const max = q ? 99 : ln.max || 3, groups = []
    let g = []
    for (const w of ln.words) {
      const chars = g.map((x) => x.w).join(' ').length + w.w.length
      if (g.length && (g.length >= max || (!q && chars > 19))) { groups.push(g); g = [] }
      g.push(w)
      if (!q && /[.,:;?!]$/.test(w.w)) { groups.push(g); g = [] }
    }
    if (g.length) groups.push(g)
    const next = lines[i + 1] ? lines[i + 1].start : T.duration
    ln.groups = groups.map((g, k) => ({ words: g, from: g[0].start - 0.05, to: k + 1 < groups.length ? groups[k + 1][0].start - 0.05 : next - 0.05 }))
  }

  window.DURATION = T.duration
  window.LINES = lines.map((l) => ({ id: l.id, start: l.start, end: l.end }))
  $('#tag .name').textContent = EP.series
  $('#tag .num').textContent = EP.num

  const icon = (name) => `<svg viewBox="0 0 24 24">${EP.icons[name] || ''}</svg>`
  const pointer = '<svg viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#fff" stroke="#0d0d0d" stroke-width="1.6" stroke-linejoin="round"/></svg>'

  function drawProp(p, age, t) {
    if (!p) return ''
    const pop = outBack(clamp(age / 0.45)), fade = clamp(age / 0.2)
    const bob = Math.sin(t * 1.9) * 6
    const tf = (y) => `style="top:${y}px;opacity:${fade};transform:translateY(${bob}px) scale(${0.7 + 0.3 * pop})"`
    if (p.icon) return `<div class="prop" ${tf(250)}><div class="tile ${p.dark ? 'dark' : ''}">${icon(p.icon)}</div>${p.label ? `<div class="label" style="top:300px">${esc(p.label)}</div>` : ''}</div>`
    if (p.big) {
      const m = String(p.big).match(/^([^\d]*)([\d][\d,.]*)(.*)$/)
      let shown = p.big
      if (m && p.count !== false) {
        const target = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length
        const v = target * outCubic(clamp(age / 0.9))
        shown = m[1] + (m[2].includes(',') ? Math.round(v).toLocaleString('en-US') : v.toFixed(dec)) + m[3]
      }
      const len = String(p.big).length
      const fs = len <= 3 ? 250 : len <= 4 ? 220 : len <= 5 ? 190 : len <= 6 ? 160 : 132
      return `<div class="prop big" ${tf(240)}><div class="n" style="font-size:${fs}px">${esc(shown)}</div>${p.label ? `<div class="l">${esc(p.label)}</div>` : ''}</div>`
    }
    if (p.quote) return `<div class="prop card" ${tf(220)}>${p.head ? `<div class="h">${esc(p.head)}</div>` : ''}<div class="q">${esc(p.quote)}</div>${p.by ? `<div class="by">${esc(p.by)}</div>` : ''}</div>`
    if (p.rows) {
      const rows = p.rows.map(([k, v, c], i) => `<div class="row ${c || ''}" style="opacity:${clamp((age - 0.25 - i * 0.3) / 0.25)}"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`).join('')
      return `<div class="prop card" ${tf(220)}>${p.head ? `<div class="h">${esc(p.head)}</div>` : ''}${rows}</div>`
    }
    if (p.note) return `<div class="prop note" ${tf(260)}>${esc(p.note)}</div>`
    return ''
  }

  function drawText(ln, t, hasProp) {
    const el = $('#text')
    const g = ln && ln.groups.find((x) => t >= x.from && t < x.to)
    el.className = ln && ln.style === 'question' ? 'question' : ''
    if (!g) { el.innerHTML = ''; return }
    const keys = new Set((ln.key || []).map(bare))
    const chars = g.words.map((w) => w.w).join(' ').length
    let size = chars <= 9 ? 112 : chars <= 14 ? 96 : chars <= 19 ? 80 : 66
    if (ln.style === 'question') size = chars <= 40 ? 60 : chars <= 60 ? 52 : 46
    el.innerHTML = g.words.map((w) => {
      const p = clamp((t - (w.start - 0.05)) / 0.2)
      const isKey = keys.has(bare(w.w)) || /\d/.test(w.w)
      return `<span class="w ${isKey ? 'key' : ''}" style="font-size:${size}px;opacity:${p};transform:translateY(${(1 - outCubic(p)) * 28}px) scale(${0.72 + 0.28 * outBack(p)})">${esc(w.w)}</span>`
    }).join('')
    const top = hasProp ? 650 : 400
    const height = hasProp ? 230 : 380
    el.style.top = top + 'px'
    el.style.height = height + 'px'
    if (ln.style === 'question') { el.style.height = 'auto'; el.style.top = (hasProp ? 640 : 470) + 'px' }
  }

  function drawEnd(t) {
    const el = $('#end'), age = t - endAt
    el.style.display = 'block'
    const pop = (d) => `opacity:${clamp((age - d) / 0.25)};transform:scale(${0.8 + 0.2 * outBack(clamp((age - d) / 0.45))})`
    const words = EP.series.split(' ')
    const half = Math.ceil(words.length / 2)
    const title = `${esc(words.slice(0, half).join(' '))}<br><span>${esc(words.slice(half).join(' '))}</span>`
    const bob = 10 * Math.abs(Math.sin(t * 3.2))
    el.innerHTML = `<div class="t" style="${pop(0)}">${title}</div>
      <div class="logo" style="${pop(0.3)}"><img src="${EP.logo}"></div>
      <div class="sub" style="${pop(EP.subAt != null ? EP.subAt : 0.6)}">${esc(EP.subscribe || 'Subscribe for the next one')}</div>
      <div class="course" style="${pop(0.9)}"><small>Tap the link below</small>${esc(EP.course)}</div>
      <div class="arrow" style="opacity:${clamp((age - 1.2) / 0.3)};transform:translateY(${bob}px)"><svg viewBox="0 0 60 80"><path d="M30 4 V70 M8 48 L30 72 L52 48"/></svg></div>`
  }

  window.seek = (t) => {
    document.body.classList.remove('cover')
    $('#text').style.right = ''
    const ln = [...lines].reverse().find((l) => t >= l.start - 0.05) || null
    const inEnd = t >= endAt - 0.05
    $('#text').style.display = inEnd ? 'none' : ''
    $('#props').style.display = inEnd ? 'none' : ''
    $('#source').style.display = inEnd || !(ln && ln.activeSource) ? 'none' : ''
    $('#end').style.display = 'none'
    if (inEnd) { drawEnd(t); $('#world').style.transform = ''; return }
    const p = ln && ln.activeProp
    let html = drawProp(p, t - (ln ? ln.propFrom : 0), t)
    if (ln && ln.cursor && p) {
      const k = outCubic(clamp((t - ln.start) / Math.max(0.6, (ln.end - ln.start) * 0.6)))
      const x = 560 + (430 - 560) * k, y = 1000 + (470 - 1000) * k
      html += `<div class="cursor" style="left:${x}px;top:${y}px">${pointer}<span class="who">${esc(ln.cursor)}</span></div>`
    }
    $('#props').innerHTML = html
    drawText(ln, t, !!p)
    if (ln && ln.activeSource) $('#source').innerHTML = `Source: <b>${esc(ln.activeSource)}</b>`
    const z = ln ? 1 + 0.03 * outCubic(clamp((t - ln.start) / Math.max(0.5, ln.end - ln.start))) : 1
    $('#world').style.transform = `scale(${z})`
  }

  // the cover: the hook line whole, over its object
  window.cover = () => {
    const ln = lines[0]
    window.seek(Math.max(ln.start + 0.1, ln.end - 0.05))
    $('#props').innerHTML = drawProp(ln.activeProp, 10, 0)
    $('#source').style.display = 'none'
    const keys = new Set((ln.key || []).map(bare))
    const words = ln.coverText ? ln.coverText.split(' ') : ln.words.map((w) => w.w)
    const el = $('#text')
    const chars = words.join(' ').length
    const size = chars <= 30 ? 88 : chars <= 50 ? 74 : chars <= 70 ? 62 : 54
    el.innerHTML = words.map((w) => `<span class="w ${keys.has(bare(w)) || /\d/.test(w) ? 'key' : ''}" style="font-size:${size}px">${esc(w)}</span>`).join('')
    el.style.right = '44px'
    el.style.top = (ln.activeProp ? 610 : 380) + 'px'
    el.style.height = (ln.activeProp ? 300 : 420) + 'px'
    $('#world').style.transform = ''
    document.body.classList.add('cover')
  }
  window.seek(0)
})()
