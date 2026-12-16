/*
  The house look's building blocks ("paper", css/paper.css), shared by every film drawn in it.
  The owner chose this look on 16 December 2026, after the AB-620 Short: "Any content that we need to create, we need
  to use this kind of presentation style only." scenes-ab620-reel.js is the example to copy; HOUSE-STYLE.md says how.

  Everything is on window.PAPER, so a scene file takes what it needs:
      const { PT, HL, AX, AW, ppi, ico, paper, bubble, partBar, note, hubNode } = PAPER
  Sizes are for the tall picture (720 x 1280). AX and AW are the left edge and the width of what must be read:
  YouTube, Instagram and LinkedIn put their own title and buttons over the bottom and the right edge.
*/
;(() => {
/** The colours, by name. A piece is coloured only where it should be noticed. */
const PT = { blue: '#2563eb', teal: '#0f9b8e', violet: '#6d4fd8', amber: '#d98a00', rose: '#d9466f', green: '#2f9e5a', ink: '#1d2433' }
/** The marker colours: highlights, sticky notes and the soft clouds behind a scene. */
const HL = { yellow: '#ffe45c', pink: '#ffc2d4', green: '#c3eca8', blue: '#bfdcff', violet: '#ddd2ff' }
const AX = 48, AW = 584

/** An icon on a soft tile of its own colour (solid: white on the colour; ring: a thin edge). */
const ppi = (name, size = 64, tone = 'blue', o = {}) => `<span class="pp-tile" style="width:${size}px;height:${size}px;background:${o.solid ? PT[tone] : `color-mix(in srgb, ${PT[tone]} 12%, #fff)`};${o.ring ? `box-shadow:0 0 0 1.5px color-mix(in srgb, ${PT[tone]} 30%, transparent)` : ''}"><svg viewBox="0 0 24 24" style="stroke:${o.solid ? '#fff' : PT[tone]};stroke-width:${size > 90 ? 1.5 : 1.9}">${ART.icons[name] || ''}</svg></span>`
/** A bare icon in a colour. The icon must be listed in ICONS in build.mjs. */
const ico = (name, size = 24, color = PT.ink, w = 2) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="flex:none;fill:none;stroke:${color};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round">${ART.icons[name] || ''}</svg>`
/** Warm paper, a faint dot grid (or ruled lines, { lines: true }) and two soft colour clouds that drift. */
const paper = (a = 'blue', b = 'violet', o = {}) => `<div class="pp-ground">
  <div class="pp-blob" data-loop="drift" data-i="1" style="left:-160px;top:-120px;width:560px;height:560px;background:${HL[a] || a}"></div>
  <div class="pp-blob" data-loop="drift" data-i="4" style="left:330px;top:820px;width:620px;height:620px;background:${HL[b] || b}"></div>
  <div class="${o.lines ? 'pp-lines' : 'pp-grid'}"></div></div>`
/** A chat message: a round initial, and the words in a bubble (right: the reader's own side). */
const bubble = (who, tone, text, right = false) => `<div class="pp-row" style="gap:12px;align-items:flex-end;${right ? 'flex-direction:row-reverse' : ''}">
  <span style="flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:${PT[tone]};color:#fff;font:800 19px/1 var(--pp-sans)">${who}</span>
  <span style="padding:15px 20px;border-radius:${right ? '22px 22px 6px 22px' : '22px 22px 22px 6px'};background:${right ? '#e8f0ff' : '#f3f1ec'};font:600 24px/1.25 var(--pp-sans);color:var(--pp-ink)">${text}</span></div>`
/** "Part n of N" at the top of a scene, with a dot for every part. parts: [[name, share, tone], ...]. */
const partBar = (parts, n, label = `Part ${n} of ${parts.length}`) => `
  <div class="abs pp-row" data-b="0" data-fx="fade" style="left:${AX}px;top:190px;width:${AW}px;justify-content:space-between">
    <span class="pp-kicker" style="color:${PT[parts[n - 1][2]]}">${label}</span>
    <span class="pp-row" style="gap:7px">${parts.map((p, i) => `<i style="display:block;width:${i === n - 1 ? 36 : 18}px;height:9px;border-radius:9px;background:${i < n ? PT[p[2]] : 'rgba(29,36,51,.13)'}"></i>`).join('')}</span></div>`
/** A hand-drawn note card for a notebook page: its number, a highlighted title, an icon and one line. */
const note = (b, n, hl, icon, title, line, x, y) => `
    <div class="abs pp-sketch" data-b="${b}" data-fx="pop" style="left:${x}px;top:${y}px;width:282px;height:150px;padding:14px 16px">
      <div class="pp-row" style="gap:10px"><span style="flex:none;display:grid;place-items:center;width:34px;height:34px;border:2.4px solid var(--pp-ink);border-radius:6px;font:700 20px/1 var(--pp-hand);color:var(--pp-ink)">${n}</span>
        <span class="pp-hand pp-hl" style="--hl:${HL[hl]};font-size:25px;line-height:1">${title}</span></div>
      <div class="pp-row" style="gap:12px;margin-top:12px">${ico(icon, 38, PT.ink, 1.6)}<span class="pp-hand" style="font-weight:400;font-size:22px;line-height:1.12;color:#2b3346">${line}</span></div></div>`
/** One box of a diagram, with the line from the hub drawn to it first. hub: { x, y }. */
const hubNode = (hub, b, icon, tone, title, x, y) => `
    <div class="abs" data-b="${b}" data-fx="none" style="left:0;top:0;width:720px;height:1280px;pointer-events:none">
      <svg width="720" height="1280" style="position:absolute;inset:0;overflow:visible"><path class="draw" data-delay="0" data-dur=".55" d="M${hub.x} ${hub.y}L${x} ${y}" stroke="${PT[tone]}" stroke-width="3" stroke-dasharray="1 0" fill="none"/></svg></div>
    <div class="abs pp-card" data-b="${b}" data-o="4" data-fx="pop" style="left:${x - 98}px;top:${y - 66}px;width:196px;height:132px;display:grid;place-items:center;text-align:center;padding:12px">
      <div>${ppi(icon, 54, tone)}<div class="pp-h3" style="font-size:22px;margin-top:8px">${title}</div></div></div>`

window.PAPER = { PT, HL, AX, AW, ppi, ico, paper, bubble, partBar, note, hubNode }
})()
