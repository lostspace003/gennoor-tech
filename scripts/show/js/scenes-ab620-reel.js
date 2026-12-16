/*
  A YouTube Short that introduces Microsoft's AB-620 (Copilot Studio) and points to our AB-620 exam prep course.
  720 x 1280 here, 1080 x 1920 in the file. Light ("paper", css/paper.css), as the owner asked on 16 December 2026:
  "not dark color ... nice, light, and easy on eyes", a hook that starts with the viewer's own problem, a mix of looks
  (a chat, a builder screen, a badge, a chart, a notebook page, a diagram, a test report), up to two minutes.

  The words are narration/ab620.json. The facts about the exam are those of Microsoft's AB-620 study guide (three skill
  areas and their weights, and the skills under them); nothing else is claimed. Cues name words as they are WRITTEN
  ("words" in the narration when it differs from what the voice says).

  What must be read sits between 180 and 866 down and 48 and 632 across: YouTube puts its own title, channel and buttons
  over the bottom and the right edge. Links cannot be pressed in a Short, so the course address is written out.
*/
// Wrapped, so its helpers do not meet the other scene files' names (they all share one page)
;(() => {
const ab = []
const AX = 48, AW = 584
const PT = { blue: '#2563eb', teal: '#0f9b8e', violet: '#6d4fd8', amber: '#d98a00', rose: '#d9466f', green: '#2f9e5a', ink: '#1d2433' }
const HL = { yellow: '#ffe45c', pink: '#ffc2d4', green: '#c3eca8', blue: '#bfdcff', violet: '#ddd2ff' }

/** An icon on a soft tile of its own colour. */
const ppi = (name, size = 64, tone = 'blue', o = {}) => `<span class="pp-tile" style="width:${size}px;height:${size}px;background:${o.solid ? PT[tone] : `color-mix(in srgb, ${PT[tone]} 12%, #fff)`};${o.ring ? `box-shadow:0 0 0 1.5px color-mix(in srgb, ${PT[tone]} 30%, transparent)` : ''}"><svg viewBox="0 0 24 24" style="stroke:${o.solid ? '#fff' : PT[tone]};stroke-width:${size > 90 ? 1.5 : 1.9}">${ART.icons[name] || ''}</svg></span>`
/** A bare icon in a colour. */
const ico = (name, size = 24, color = PT.ink, w = 2) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="flex:none;fill:none;stroke:${color};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round">${ART.icons[name] || ''}</svg>`
/** Warm paper, a faint dot grid (or ruled lines) and two soft colour clouds that drift. */
const paper = (a = 'blue', b = 'violet', o = {}) => `<div class="pp-ground">
  <div class="pp-blob" data-loop="drift" data-i="1" style="left:-160px;top:-120px;width:560px;height:560px;background:${HL[a] || a}"></div>
  <div class="pp-blob" data-loop="drift" data-i="4" style="left:330px;top:820px;width:620px;height:620px;background:${HL[b] || b}"></div>
  <div class="${o.lines ? 'pp-lines' : 'pp-grid'}"></div></div>`
/** Part n of 3, with its share of the exam. */
const PARTS = [['Plan and configure', '50–55%', 'blue'], ['Integrate and extend', '20–25%', 'teal'], ['Test and manage', '25–30%', 'violet']]
const partBar = (n) => `
  <div class="abs pp-row" data-b="0" data-fx="fade" style="left:${AX}px;top:190px;width:${AW}px;justify-content:space-between">
    <span class="pp-kicker" style="color:${PT[PARTS[n - 1][2]]}">Part ${n} of 3 &middot; ${PARTS[n - 1][1]} of the exam</span>
    <span class="pp-row" style="gap:7px">${PARTS.map((p, i) => `<i style="display:block;width:${i === n - 1 ? 36 : 18}px;height:9px;border-radius:9px;background:${i < n ? PT[p[2]] : 'rgba(29,36,51,.13)'}"></i>`).join('')}</span></div>`
const bubble = (who, tone, text, right = false) => `<div class="pp-row" style="gap:12px;align-items:flex-end;${right ? 'flex-direction:row-reverse' : ''}">
  <span style="flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:${PT[tone]};color:#fff;font:800 19px/1 var(--pp-sans)">${who}</span>
  <span style="padding:15px 20px;border-radius:${right ? '22px 22px 6px 22px' : '22px 22px 22px 6px'};background:${right ? '#e8f0ff' : '#f3f1ec'};font:600 24px/1.25 var(--pp-sans);color:var(--pp-ink)">${text}</span></div>`

// ------------------------------------------------------------------ 1. the hook: the same questions, every day
ab.push({
  id: 'ask',
  cues: [['a01', { 1: 'order', 2: 'leave', 3: 'request' }]],
  bg: paper('blue', 'pink'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">Sound familiar?</div>
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:54px;line-height:1.08">Every day,<br><span class="pp-mark" style="--hl:${HL.yellow}">the same questions.</span></div>
    <div class="abs pp-card" data-b="0" data-o="1" style="left:${AX}px;top:420px;width:${AW}px;height:420px;padding:0">
      <div class="pp-row" style="height:64px;padding:0 22px;gap:12px;border-bottom:1px solid var(--pp-line)">${ico('messages-square', 26, PT.blue)}<span style="font:750 22px/1 var(--pp-sans);color:var(--pp-ink)">Team chat</span>
        <span style="margin-left:auto;font:600 17px/1 var(--pp-sans);color:var(--pp-mute)">Today</span></div></div>
    <div class="abs" data-b="1" data-fx="left" style="left:${AX + 22}px;top:510px;width:${AW - 44}px">${bubble('R', 'teal', 'Where is my order?')}</div>
    <div class="abs" data-b="2" data-fx="right" style="left:${AX + 22}px;top:612px;width:${AW - 44}px">${bubble('S', 'violet', 'How many leave days do I have?', true)}</div>
    <div class="abs" data-b="3" data-fx="left" style="left:${AX + 22}px;top:714px;width:${AW - 44}px">${bubble('A', 'amber', 'How do I raise a request?')}</div>
    <div class="abs pp-hand" data-b="3" data-o="7" data-fx="pop" style="left:398px;top:400px;width:250px;padding:16px 18px;background:#fff3a6;transform:rotate(4deg);box-shadow:0 10px 20px -10px rgba(0,0,0,.35);font-size:27px;line-height:1.15;text-align:center" data-tf="rotate(4deg)">Answered by hand.<br>Again and again.</div>`,
})

// ------------------------------------------------------------------ 2. what if: an agent that does the work
ab.push({
  id: 'whatif',
  cues: [['a02', { 1: 'agent', 2: 'Teams', 3: 'work', 4: 'chat' }]],
  bg: paper('violet', 'blue'),
  fg: `
    <div class="abs pp-hand" data-b="0" data-fx="pop" style="left:${AX}px;top:192px;font-size:58px;color:var(--pp-violet)">What if…</div>
    <div class="abs pp-card" data-b="0" data-o="1" style="left:${AX}px;top:282px;width:${AW}px;height:400px"></div>
    <div class="abs" data-b="0" data-o="2" style="left:${AX + 22}px;top:306px;width:${AW - 44}px">${bubble('R', 'teal', 'Where is my order?', true)}</div>
    <div class="abs pp-row" data-b="1" data-fx="left" style="left:${AX + 22}px;top:404px;width:${AW - 44}px;gap:12px;align-items:flex-start">
      ${ppi('bot', 48, 'blue', { solid: true })}
      <div style="padding:16px 20px;border-radius:22px 22px 22px 6px;background:#fff;border:1.5px solid color-mix(in srgb, ${PT.blue} 35%, transparent);font:600 24px/1.3 var(--pp-sans);color:var(--pp-ink)">
        It arrives on Friday. I have sent you the tracking link.</div></div>
    <div class="abs pp-chip" data-b="3" data-fx="pop" style="left:${AX + 82}px;top:548px;height:50px;border-color:color-mix(in srgb, ${PT.green} 45%, transparent);color:${PT.green}">${ico('circle-check', 24, PT.green)}Tracking link sent</div>
    <div class="abs pp-chip" data-b="2" data-fx="pop" style="left:${AX + AW - 268}px;top:196px">${ico('messages-square', 22, PT.blue)}Inside Microsoft Teams</div>
    <div class="abs pp-h1" data-b="4" data-fx="rise" style="left:${AX - 2}px;top:712px;font-size:56px;line-height:1.06">Not just chat.<br> <span style="color:var(--pp-blue)">Real work.</span></div>`,
})

// ------------------------------------------------------------------ 3. Copilot Studio: build it yourself
const studioRow = (b, icon, tone, title, line, top) => `
    <div class="abs pp-row" data-b="${b}" data-fx="left" style="left:${AX + 24}px;top:${top}px;width:${AW - 48}px;height:96px;padding:0 18px;gap:16px;border-radius:18px;background:#fff;border:1.5px solid color-mix(in srgb, ${PT[tone]} 28%, transparent)">
      ${ppi(icon, 56, tone)}<div><div class="pp-h3" style="font-size:25px">${title}</div><div class="pp-p" style="font-size:18.5px;margin-top:3px">${line}</div></div></div>
    <div class="abs" data-b="${b}" data-o="4" data-fx="pop" style="left:${AX + AW - 70}px;top:${top + 48}px">${ico('mouse-pointer-click', 40, PT.ink, 1.8)}</div>`
ab.push({
  id: 'studio',
  cues: [['a03', { 1: 'Copilot', 2: 'instructions', 3: 'knowledge', 4: 'tools', 5: 'browser' }]],
  bg: paper('blue', 'green'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">Build it yourself</div>
    <div class="abs pp-h2" data-b="1" data-fx="rise" style="left:${AX - 2}px;top:228px;font-size:54px">Microsoft<br><span style="color:var(--pp-blue)">Copilot Studio</span></div>
    <div class="abs pp-card" data-b="1" data-o="2" data-fx="zoom" style="left:${AX}px;top:372px;width:${AW}px;height:470px;padding:0;background:#f7f8fb">
      <div class="pp-row" style="height:52px;padding:0 18px;gap:8px;background:#fff;border-radius:22px 22px 0 0;border-bottom:1px solid var(--pp-line)">
        <i style="width:12px;height:12px;border-radius:50%;background:#ff6b6b"></i><i style="width:12px;height:12px;border-radius:50%;background:#ffc94a"></i><i style="width:12px;height:12px;border-radius:50%;background:#45c46b"></i>
        <span style="margin-left:14px;flex:1;height:30px;border-radius:9px;background:#f1f2f5;display:flex;align-items:center;padding:0 12px;gap:8px;font:600 15px/1 var(--pp-sans);color:var(--pp-mute)">${ico('lock', 14, PT.ink, 2)}Copilot Studio</span></div>
      <div class="pp-row" style="padding:16px 22px 0;gap:12px">${ppi('bot', 40, 'blue', { solid: true })}<span style="font:750 22px/1 var(--pp-sans);color:var(--pp-ink)">Orders and HR agent</span></div></div>
    ${studioRow(2, 'file-pen-line', 'violet', 'Instructions', 'What it does, and how it answers', 480)}
    ${studioRow(3, 'book-open', 'teal', 'Knowledge', 'Your policies, FAQs and documents', 590)}
    ${studioRow(4, 'wrench', 'amber', 'Tools', 'Look up an order, raise a request', 700)}
    <div class="abs pp-chip" data-b="5" data-fx="pop" style="left:${AX + AW - 222}px;top:186px">${ico('globe', 22, PT.blue)}In your browser</div>`,
})

// ------------------------------------------------------------------ 4. AB-620: Microsoft's course and exam
ab.push({
  id: 'ab620',
  cues: [['a04', { 1: 'Microsoft', 2: 'exam', 3: 'AB-620', 4: 'designing' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">From Microsoft</div>
    <div class="abs" data-b="3" data-fx="pop" data-pad="70" style="left:${360 - 150}px;top:236px;width:300px;height:300px">
      <svg viewBox="0 0 300 300" width="300" height="300" style="position:absolute;inset:0;overflow:visible">
        <defs><linearGradient id="abg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#6d4fd8"/></linearGradient></defs>
        <polygon points="150,8 273,79 273,221 150,292 27,221 27,79" fill="url(#abg)"/>
        <polygon points="150,30 254,90 254,210 150,270 46,210 46,90" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="3"/></svg>
      <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#fff">
        <div><div style="font:700 18px/1 var(--pp-sans);letter-spacing:.24em;opacity:.85">MICROSOFT</div>
        <div style="font:850 58px/1 var(--pp-sans);letter-spacing:-.035em;margin:10px 0 8px">AB-620</div>
        <div style="font:650 18px/1 var(--pp-sans);opacity:.9">Course and exam</div></div></div>
      <div data-loop="spin" data-speed="18" style="position:absolute;inset:-26px"><svg viewBox="0 0 352 352" width="352" height="352"><circle cx="176" cy="176" r="170" fill="none" stroke="${PT.blue}" stroke-opacity=".35" stroke-width="2.5" stroke-dasharray="4 14" stroke-linecap="round"/></svg></div></div>
    <div class="abs pp-h3 center" data-b="4" data-fx="fade" style="left:${AX}px;width:${AW}px;top:572px;font-size:30px;line-height:1.22"><span class="type" data-dur="1.6" data-delay=".05">Designing and Building Integrated AI Solutions in Copilot Studio</span></div>
    <div class="abs pp-card pp-row" data-b="1" data-fx="left" style="left:${AX}px;top:700px;width:282px;height:136px;padding:0 18px;gap:14px">
      ${ppi('graduation-cap', 58, 'blue')}<div><div class="pp-h3" style="font-size:24px">The course</div><div class="pp-p" style="font-size:18px">AB-620T00<br>3 days, with labs</div></div></div>
    <div class="abs pp-card pp-row" data-b="2" data-fx="right" style="left:${AX + 302}px;top:700px;width:282px;height:136px;padding:0 18px;gap:14px">
      ${ppi('award', 58, 'violet')}<div><div class="pp-h3" style="font-size:24px">The exam</div><div class="pp-p" style="font-size:18px">AB-620<br>AI Agent Builder</div></div></div>`,
})

// ------------------------------------------------------------------ 5. three parts: the exam's own weights, as a chart
const R0 = 118, CX = 182, CY = 182
const arcPath = (a0, a1) => { const p = (a) => [CX + R0 * Math.cos((a - 90) * Math.PI / 180), CY + R0 * Math.sin((a - 90) * Math.PI / 180)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${R0} ${R0} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}` }
const SHARE = [52.5, 22.5, 27.5], TOT = SHARE.reduce((a, b) => a + b, 0)
let acc = 0
const arcs = SHARE.map((v, i) => { const a0 = acc / TOT * 360 + 2.2, a1 = (acc += v) / TOT * 360 - 2.2; return `<path class="draw" data-delay="${0.15 + i * 0.45}" data-dur=".8" d="${arcPath(a0, a1)}" fill="none" stroke="${PT[PARTS[i][2]]}" stroke-width="46" stroke-linecap="butt"/>` }).join('')
ab.push({
  id: 'parts',
  cues: [['a05', { 1: 'three' }]],
  bg: paper('blue', 'violet'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">What the exam covers</div>
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:230px">3 parts.</div>
    <div class="abs" data-b="1" data-fx="none" data-pad="40" style="left:${360 - CX}px;top:330px;width:364px;height:364px">
      <svg viewBox="0 0 364 364" width="364" height="364" style="overflow:visible"><circle cx="${CX}" cy="${CY}" r="${R0}" fill="none" stroke="rgba(29,36,51,.06)" stroke-width="46"/>${arcs}</svg>
      <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center"><div><div style="font:850 38px/1 var(--pp-sans);letter-spacing:-.03em;color:var(--pp-ink)">AB-620</div><div class="pp-p" style="font-size:17px;margin-top:6px">share of<br>the exam</div></div></div></div>
    <div class="abs seq" data-b="1" data-o="1" data-fx="none" data-gap=".45" data-delay=".2" style="left:${AX}px;top:712px;width:${AW}px;display:grid;gap:10px">
      ${PARTS.map(([name, pct, tone], i) => `<div class="pp-row" style="gap:14px;height:42px"><span class="pp-num" style="width:38px;height:38px;font-size:19px;background:${PT[tone]}">${i + 1}</span><span class="pp-h3" style="font-size:25px">${name}</span><span style="margin-left:auto;font:800 24px/1 var(--pp-sans);color:${PT[tone]}">${pct}</span></div>`).join('')}</div>`,
})

// ------------------------------------------------------------------ 6. part 1: a notebook page, drawn as it is said
const note = (b, n, hl, icon, title, line, x, y) => `
    <div class="abs pp-sketch" data-b="${b}" data-fx="pop" style="left:${x}px;top:${y}px;width:282px;height:150px;padding:14px 16px">
      <div class="pp-row" style="gap:10px"><span style="flex:none;display:grid;place-items:center;width:34px;height:34px;border:2.4px solid var(--pp-ink);border-radius:6px;font:700 20px/1 var(--pp-hand);color:var(--pp-ink)">${n}</span>
        <span class="pp-hand pp-hl" style="--hl:${HL[hl]};font-size:25px;line-height:1">${title}</span></div>
      <div class="pp-row" style="gap:12px;margin-top:12px">${ico(icon, 38, PT.ink, 1.6)}<span class="pp-hand" style="font-weight:400;font-size:22px;line-height:1.12;color:#2b3346">${line}</span></div></div>`
ab.push({
  id: 'plan',
  cues: [['a06', { 1: 'plan', 2: 'signs', 3: 'lives', 4: 'approve' }], ['a07', { 5: 'workflows', 6: 'skills', 7: 'model' }]],
  bg: paper('#fff6c7', '#ffe0ea', { lines: true }),
  fg: `
    ${partBar(1)}
    <div class="abs pp-hand" data-b="1" data-fx="wipe" style="left:${AX - 4}px;top:226px;font-size:60px;line-height:1;letter-spacing:.01em">PLAN &amp; CONFIGURE</div>
    <div class="abs pp-hand" data-b="1" data-o="3" data-fx="fade" style="left:${AX}px;top:294px;font-weight:400;font-size:25px;color:var(--pp-soft)">About half the exam. Decide before you build.</div>
    ${note(2, 1, 'pink', 'key-round', 'Identity', 'Who the agent signs in as', AX, 344)}
    ${note(3, 2, 'blue', 'messages-square', 'Channels', 'Teams, a website, Microsoft 365', AX + 302, 344)}
    ${note(4, 3, 'yellow', 'user-check', 'A person approves', 'Key steps wait for a yes', AX, 514)}
    ${note(5, 4, 'green', 'workflow', 'Workflows', 'Steps that handle errors', AX + 302, 514)}
    ${note(6, 5, 'violet', 'brain', 'Skills + memory', 'Skills, and memory of each user', AX, 684)}
    ${note(7, 6, 'pink', 'sliders-horizontal', 'The model', 'Choose the right one for the job', AX + 302, 684)}`,
})

// ------------------------------------------------------------------ 7. part 2: a diagram, the agent and what it connects to
const hub = { x: 360, y: 520 }
const node = (b, icon, tone, title, x, y) => `
    <div class="abs" data-b="${b}" data-fx="none" style="left:0;top:0;width:720px;height:1280px;pointer-events:none">
      <svg width="720" height="1280" style="position:absolute;inset:0;overflow:visible"><path class="draw" data-delay="0" data-dur=".55" d="M${hub.x} ${hub.y}L${x} ${y}" stroke="${PT[tone]}" stroke-width="3" stroke-dasharray="1 0" fill="none"/></svg></div>
    <div class="abs pp-card" data-b="${b}" data-o="4" data-fx="pop" style="left:${x - 98}px;top:${y - 66}px;width:196px;height:132px;display:grid;place-items:center;text-align:center;padding:12px">
      <div>${ppi(icon, 54, tone)}<div class="pp-h3" style="font-size:22px;margin-top:8px">${title}</div></div></div>`
ab.push({
  id: 'integrate',
  cues: [['a08', { 1: 'integrating', 2: 'systems', 3: 'connectors', 4: 'MCP', 5: 'Foundry' }], ['a09', { 6: 'several', 7: 'team' }]],
  bg: paper('#d5f3ee', 'blue'),
  fg: `
    ${partBar(2)}
    <div class="abs pp-h2" data-b="1" data-fx="rise" style="left:${AX - 2}px;top:228px">Integrate <span style="color:var(--pp-teal)">and extend</span></div>
    <div class="abs" data-b="2" data-fx="pop" style="left:${hub.x - 150}px;top:${hub.y - 150}px;width:300px;height:300px">
      <div data-loop="spin" data-speed="-10" style="position:absolute;inset:0"><svg viewBox="0 0 300 300" width="300" height="300"><circle cx="150" cy="150" r="146" fill="none" stroke="${PT.teal}" stroke-opacity=".4" stroke-width="2.5" stroke-dasharray="6 12" stroke-linecap="round"/></svg></div></div>
    <div class="abs pp-p" data-b="2" data-fx="fade" style="left:${AX}px;top:290px;font-size:22px">Connect it to your <b style="color:var(--pp-ink)">real systems</b>.</div>
    ${node(3, 'plug', 'blue', 'Connectors', 180, 396)}
    ${node(4, 'server', 'violet', 'MCP servers', 534, 396)}
    ${node(5, 'brain-circuit', 'amber', 'Foundry IQ', 360, 712)}
    <div class="abs" data-b="1" data-o="2" data-fx="pop" style="left:${hub.x - 62}px;top:${hub.y - 62}px;width:124px;height:124px;border-radius:50%;background:${PT.teal};display:grid;place-items:center;box-shadow:0 18px 40px -16px rgba(15,155,142,.8)">
      <div style="text-align:center;color:#fff">${ico('bot', 52, '#fff', 1.6)}<div style="font:750 16px/1 var(--pp-sans);margin-top:4px">Your agent</div></div></div>
    <div class="abs pp-card pp-row" data-b="6" data-fx="rise" style="left:${AX}px;top:794px;width:${AW}px;height:74px;padding:0 20px;gap:12px;z-index:3">
      <span class="pp-row seq" data-gap=".18" style="gap:6px">${['blue', 'teal', 'violet'].map((t) => ppi('bot', 46, t, { solid: true })).join('')}</span>
      <span class="pp-h3" style="font-size:24px;margin-left:6px">Several agents, <span style="color:var(--pp-teal)" data-b="7">one team</span></span></div>`,
})

// ------------------------------------------------------------------ 8. part 3: a test report, then the road to live
const testRow = (q, i) => `<div class="pp-row" style="height:50px;gap:12px;border-top:${i ? '1px solid var(--pp-line)' : '0'}"><span class="pp-p" style="font-size:20px;color:var(--pp-ink);font-weight:600">${q}</span><span style="margin-left:auto">${ico('circle-check', 28, PT.green, 2.2)}</span></div>`
const stage3 = (b, o, icon, name, x) => `<div class="abs" data-b="${b}" data-o="${o}" data-fx="pop" style="left:${x - 55}px;top:756px;width:110px;text-align:center">${ppi(icon, 62, 'violet', o === 2 ? { solid: true } : {})}<div class="pp-h3" style="font-size:20px;margin-top:6px">${name}</div></div>`
ab.push({
  id: 'test',
  cues: [['a10', { 1: ['test', 1], 2: 'set', 3: 'answers', 4: 'compare' }], ['a11', { 5: 'solution', 6: 'variables', 7: 'pipeline', 8: 'live' }]],
  bg: paper('violet', 'green'),
  fg: `
    ${partBar(3)}
    <div class="abs pp-h2" data-b="1" data-fx="rise" style="left:${AX - 2}px;top:228px">Test <span style="color:var(--pp-violet)">and manage</span></div>
    <div class="abs pp-card" data-b="2" data-fx="zoom" style="left:${AX}px;top:300px;width:${AW}px;height:250px;padding:14px 22px">
      <div class="pp-row" style="gap:10px;height:40px">${ico('list-checks', 26, PT.violet)}<span style="font:750 21px/1 var(--pp-sans);color:var(--pp-ink)">Test set</span><span style="margin-left:auto;font:650 16px/1 var(--pp-sans);color:var(--pp-mute)">3 questions</span></div>
      <div class="seq" data-gap=".35" data-delay=".9" style="margin-top:4px">${['Where is my order?', 'How many leave days do I have?', 'How do I raise a request?'].map(testRow).join('')}</div></div>
    <div class="abs pp-chip" data-b="3" data-fx="pop" style="left:${AX + 22}px;top:530px;height:42px;font-size:17px;color:${PT.green};border-color:color-mix(in srgb, ${PT.green} 45%, transparent)">${ico('circle-check', 20, PT.green)}Answers checked</div>
    <div class="abs pp-row" data-b="4" data-fx="rise" style="left:${AX}px;top:596px;width:${AW}px;gap:12px">
      <span class="pp-chip" style="height:52px">${ico('brain', 22, PT.blue)}Model A</span><span class="pp-hand" style="font-size:26px;color:var(--pp-soft)">vs</span><span class="pp-chip" style="height:52px">${ico('brain', 22, PT.amber)}Model B</span>
      <span class="pp-p" style="font-size:19px;margin-left:4px">Compare before you switch</span></div>
    <div class="abs pp-card" data-b="5" data-fx="rise" style="left:${AX}px;top:676px;width:${AW}px;height:196px"></div>
    <div class="abs pp-row" data-b="5" data-o="2" data-fx="fade" style="left:${AX + 22}px;top:694px;gap:10px">
      <span class="pp-chip" style="height:40px;font-size:17px">${ico('package', 20, PT.violet)}Solution</span>
      <span class="pp-chip" data-b="6" style="height:40px;font-size:17px">${ico('sliders-horizontal', 20, PT.violet)}Environment variables</span></div>
    <div class="abs" data-b="7" data-fx="none" style="left:0;top:0;width:720px;height:1280px;pointer-events:none"><svg width="720" height="1280" style="position:absolute;inset:0">
      <path class="draw" data-delay=".2" data-dur="1.4" d="M185 787L535 787" stroke="${PT.violet}" stroke-width="4" stroke-dasharray="1 0" fill="none"/></svg></div>
    ${stage3(7, 0, 'pencil-ruler', 'Build', 150)}
    ${stage3(7, 1, 'flask-conical', 'Test', 360)}
    ${stage3(8, 2, 'rocket', 'Live', 570)}`,
})

// ------------------------------------------------------------------ 9. the step it takes you: from a chatbot to an agent
ab.push({
  id: 'shift',
  cues: [['a12', { 1: 'chatbot', 2: 'agent', 3: 'safely' }]],
  bg: paper('blue', 'yellow'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">The step AB-620 is about</div>
    <div class="abs pp-card pp-row" data-b="1" data-fx="left" style="left:${AX}px;top:250px;width:${AW}px;height:190px;padding:0 26px;gap:22px;background:#f4f3f0">
      ${ppi('message-circle-question-mark', 86, 'ink')}<div><div class="pp-hand" style="font-size:24px;color:var(--pp-mute)">From</div><div class="pp-h2" style="font-size:44px;color:#59627a">A chatbot</div><div class="pp-p" style="font-size:21px">that only talks</div></div></div>
    <div class="abs" data-b="2" data-fx="drop" style="left:${360 - 30}px;top:462px">${ico('arrow-right', 60, PT.blue, 2.4).replace('style="', 'style="transform:rotate(90deg);')}</div>
    <div class="abs pp-card pp-row" data-b="2" data-o="2" data-fx="zoom" style="left:${AX}px;top:546px;width:${AW}px;height:230px;padding:0 26px;gap:22px;border:2px solid color-mix(in srgb, ${PT.blue} 40%, transparent)">
      ${ppi('bot', 96, 'blue', { solid: true })}<div><div class="pp-hand" style="font-size:24px;color:var(--pp-blue)">To</div><div class="pp-h2" style="font-size:44px">An agent</div><div class="pp-p" style="font-size:21px">that does real work</div></div></div>
    <div class="abs pp-chip" data-b="3" data-fx="pop" style="left:${AX + AW - 190}px;top:752px;height:52px;font-size:21px;color:${PT.green};border-color:color-mix(in srgb, ${PT.green} 45%, transparent)">${ico('shield-check', 24, PT.green)}Safely</div>`,
})

// ------------------------------------------------------------------ 10. the course
ab.push({
  id: 'cta',
  cues: [['a13', { 1: 'course', 2: 'parts', 3: 'link' }]],
  bg: paper('blue', 'violet'),
  fg: `
    <div class="abs" data-b="0" data-fx="fade" style="left:${AX - 6}px;top:186px;width:250px;height:86px;background:url('${ART.files.logoLight || ''}') left center/contain no-repeat"></div>
    <div class="abs pp-h1" data-b="0" data-o="1" style="left:${AX - 2}px;top:282px;font-size:58px">Get ready for<br><span style="color:var(--pp-blue)">AB-620.</span></div>
    <div class="abs pp-card" data-b="1" data-fx="zoom" style="left:${AX}px;top:440px;width:${AW}px;height:300px;padding:0;overflow:hidden">
      <div style="height:116px;padding:22px 26px;background:linear-gradient(110deg,#2563eb,#6d4fd8);color:#fff">
        <div style="font:700 16px/1 var(--pp-sans);letter-spacing:.2em;opacity:.85">EXAM PREP COURSE</div>
        <div style="font:850 46px/1 var(--pp-sans);letter-spacing:-.03em;margin-top:12px">AB-620 <span style="font-weight:650;font-size:30px;opacity:.92">Copilot Studio agents</span></div></div>
      <div class="seq" data-gap=".3" data-delay=".4" style="padding:14px 26px">${PARTS.map(([name, , tone]) => `<div class="pp-row" style="height:54px;gap:14px">${ico('circle-check', 28, PT[tone], 2.2)}<span class="pp-h3" style="font-size:24px">${name}</span></div>`).join('')}</div></div>
    <div class="abs pp-hand" data-b="2" data-fx="pop" style="left:${AX + AW - 210}px;top:402px;padding:8px 16px;background:#fff3a6;transform:rotate(-4deg);font-size:24px;box-shadow:0 8px 16px -8px rgba(0,0,0,.35)" data-tf="rotate(-4deg)">Step by step</div>
    <div class="abs pp-pill" data-b="3" data-fx="pop" style="left:${AX}px;top:768px">gennoor.com/studio/ab-620 ${ico('arrow-right', 26, '#fff', 2.6)}</div>
    <div class="abs pp-p" data-b="3" data-o="2" data-fx="fade" style="left:${AX + 6}px;top:846px;font-size:19px">Link in the description</div>`,
})

window.SHOWS = { ...(window.SHOWS || {}), 'ab620-reel': { scenes: ab, paper: '#fbf9f4', fadeOut: 1.4 } }
})()
