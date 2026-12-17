/*
  Short course promos for YouTube (under a minute each), in the house look ("paper", HOUSE-STYLE.md).
  The owner, 16 December 2026: "For each course, we want this kind of video, short to the point, wherein we will tell
  them to check out the entire things on our channel". Each one: the viewer's problem, what the course is, the three
  things it teaches as numbered cards ("What you'll master"), and the whole course on our YouTube channel.

  One show per course: 'promo-<course>-reel', words in narration/promo-<course>.json. Cues name words as WRITTEN.
  What must be read sits between 180 and 866 down and 48 and 632 across (of 720 x 1280).
  No price, never "free", the company name is not spoken: the screen shows the channel's handle.
*/
;(() => {
const { PT, HL, AX, AW, ppi, ico, paper, bubble, hubNode } = PAPER
const HANDLE = '@GennoorTech'

/** The course badge: a hexagon with the code, a dashed ring turning round it. */
const badge = (b, code, sub, top = 236, label = 'MICROSOFT') => `
    <div class="abs" data-b="${b}" data-fx="pop" data-pad="70" style="left:${360 - 140}px;top:${top}px;width:280px;height:280px">
      <svg viewBox="0 0 300 300" width="280" height="280" style="position:absolute;inset:0;overflow:visible">
        <defs><linearGradient id="pbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#6d4fd8"/></linearGradient></defs>
        <polygon points="150,8 273,79 273,221 150,292 27,221 27,79" fill="url(#pbg)"/>
        <polygon points="150,30 254,90 254,210 150,270 46,210 46,90" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="3"/></svg>
      <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#fff">
        <div><div style="font:700 17px/1 var(--pp-sans);letter-spacing:.24em;opacity:.85">${label}</div>
        <div style="font:850 56px/1 var(--pp-sans);letter-spacing:-.035em;margin:10px 0 8px">${code}</div>
        <div style="font:650 17px/1 var(--pp-sans);opacity:.9">${sub}</div></div></div>
      <div data-loop="spin" data-speed="18" style="position:absolute;inset:-24px"><svg viewBox="0 0 328 328" width="328" height="328"><circle cx="164" cy="164" r="158" fill="none" stroke="${PT.blue}" stroke-opacity=".35" stroke-width="2.5" stroke-dasharray="4 14" stroke-linecap="round"/></svg></div></div>`

/** "What you'll master": numbered white cards, one for each part, each with its icon, title and small chips (as the sample ad). */
const masterCard = (b, n, tone, icon, title, chips, top) => `
    <div class="abs pp-card" data-b="${b[0]}" data-fx="${n % 2 ? 'left' : 'right'}" style="left:${AX}px;top:${top}px;width:${AW}px;height:176px;padding:20px 24px">
      <div class="pp-row" style="gap:18px">${ppi(icon, 64, tone, { solid: true })}
        <div class="pp-h3" style="font-size:31px">${title}</div>
        <span style="margin-left:auto;align-self:flex-start;font:700 18px/1 var(--pp-sans);letter-spacing:.14em;color:var(--pp-mute)">0${n}</span></div></div>
    ${chips.map(([cb, cIcon, label], i) => `<div class="abs pp-chip" data-b="${cb}" data-fx="pop" style="left:${AX + 24 + (i ? 300 : 0)}px;top:${top + 104}px;height:46px;font-size:18px;color:${PT[tone]};border-color:color-mix(in srgb, ${PT[tone]} 35%, transparent)">${ico(cIcon, 21, PT[tone])}${label}</div>`).join('')}`
const masterKicker = `<div class="abs pp-chip" data-b="0" data-fx="fade" style="left:${360 - 150}px;top:190px;width:300px;justify-content:center;letter-spacing:.2em;font-size:17px;color:${PT.blue}"><i style="width:9px;height:9px;border-radius:50%;background:${PT.green}"></i>WHAT YOU'LL MASTER</div>`

/** The close: the logo, "Watch the whole course", a playlist card on our channel, and where the link is. */
const ctaScene = (line, marks, code, series, tone = 'blue', sticky = 'Lesson by lesson') => ({
  id: 'cta',
  cues: [[line, marks]],
  bg: paper('blue', 'violet'),
  fg: `
    <div class="abs" data-b="0" data-fx="fade" style="left:${AX - 6}px;top:186px;width:230px;height:78px;background:url('${ART.files.logoLight || ''}') left center/contain no-repeat"></div>
    <div class="abs pp-h1" data-b="0" data-o="1" style="left:${AX - 2}px;top:276px;font-size:58px">Watch the<br><span class="pp-mark" style="--hl:${HL.yellow}">whole course.</span></div>
    <div class="abs pp-card" data-b="1" data-fx="zoom" style="left:${AX}px;top:432px;width:${AW}px;height:300px;padding:0;overflow:hidden">
      <div style="position:relative;height:178px;background:linear-gradient(110deg,${PT[tone]},#6d4fd8);color:#fff;padding:24px 26px">
        <div style="font:700 15px/1 var(--pp-sans);letter-spacing:.2em;opacity:.85">PLAYLIST</div>
        <div style="font:850 50px/1 var(--pp-sans);letter-spacing:-.03em;margin-top:14px">${code}</div>
        <div style="position:absolute;right:30px;top:26px;width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.95);display:grid;place-items:center">${ico('play', 34, PT[tone], 2.4)}</div></div>
      <div style="padding:18px 26px"><div class="pp-h3" style="font-size:26px">${series}</div>
        <div class="pp-row" style="gap:10px;margin-top:10px">${ico('circle-play', 24, '#e53935', 2)}<span style="font:700 20px/1 var(--pp-sans);color:var(--pp-soft)">YouTube &middot; ${HANDLE}</span></div></div></div>
    ${sticky ? `<div class="abs pp-hand" data-b="2" data-fx="pop" style="left:${AX + AW - 230}px;top:396px;padding:8px 16px;background:#fff3a6;transform:rotate(-4deg);font-size:24px;box-shadow:0 8px 16px -8px rgba(0,0,0,.35)" data-tf="rotate(-4deg)">${sticky}</div>` : ''}
    <div class="abs pp-pill" data-b="3" data-fx="pop" style="left:${AX}px;top:764px">Playlist link in the description ${ico('arrow-down', 26, '#fff', 2.6)}</div>`,
})

// ================================================================== AB-620: Copilot Studio
const ab = []
ab.push({
  id: 'hook',
  cues: [['p1', { 1: 'questions', 2: 'every', 3: 'hand' }]],
  bg: paper('blue', 'pink'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">Sound familiar?</div>
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:60px;line-height:1.06">Same questions.<br><span class="pp-mark" style="--hl:${HL.yellow}">Every day.</span></div>
    <div class="abs" data-b="1" data-fx="left" style="left:${AX}px;top:450px;width:${AW}px">${bubble('R', 'teal', 'Where is my order?')}</div>
    <div class="abs" data-b="1" data-o="3" data-fx="right" style="left:${AX}px;top:552px;width:${AW}px">${bubble('S', 'violet', 'How many leave days do I have?', true)}</div>
    <div class="abs" data-b="2" data-fx="left" style="left:${AX}px;top:654px;width:${AW}px">${bubble('A', 'amber', 'How do I raise a request?')}</div>
    <div class="abs pp-hand" data-b="3" data-fx="pop" style="left:318px;top:770px;width:304px;padding:16px 18px;background:#fff3a6;transform:rotate(3deg);box-shadow:0 10px 20px -10px rgba(0,0,0,.35);font-size:27px;line-height:1.15;text-align:center" data-tf="rotate(3deg)">Answered by hand.<br>Again and again.</div>`,
})
ab.push({
  id: 'whatif',
  cues: [['p2', { 1: 'agent', 2: 'Teams', 3: 'work' }]],
  bg: paper('violet', 'blue'),
  fg: `
    <div class="abs pp-hand" data-b="0" data-fx="pop" style="left:${AX}px;top:192px;font-size:58px;color:var(--pp-violet)">What if…</div>
    <div class="abs pp-card" data-b="0" data-o="1" style="left:${AX}px;top:290px;width:${AW}px;height:330px"></div>
    <div class="abs" data-b="0" data-o="2" style="left:${AX + 22}px;top:314px;width:${AW - 44}px">${bubble('R', 'teal', 'Where is my order?', true)}</div>
    <div class="abs pp-row" data-b="1" data-fx="left" style="left:${AX + 22}px;top:412px;width:${AW - 44}px;gap:12px;align-items:flex-start">
      ${ppi('bot', 48, 'blue', { solid: true })}
      <div style="padding:16px 20px;border-radius:22px 22px 22px 6px;background:#fff;border:1.5px solid color-mix(in srgb, ${PT.blue} 35%, transparent);font:600 24px/1.3 var(--pp-sans);color:var(--pp-ink)">
        It arrives on Friday. I have sent you the tracking link.</div></div>
    <div class="abs pp-chip" data-b="2" data-fx="pop" style="left:${AX + AW - 268}px;top:200px">${ico('messages-square', 22, PT.blue)}Inside Microsoft Teams</div>
    <div class="abs pp-chip" data-b="3" data-fx="pop" style="left:${AX + 82}px;top:548px;height:50px;border-color:color-mix(in srgb, ${PT.green} 45%, transparent);color:${PT.green}">${ico('circle-check', 24, PT.green)}Tracking link sent</div>
    <div class="abs pp-h1" data-b="3" data-o="2" data-fx="rise" style="left:${AX - 2}px;top:680px;font-size:56px;line-height:1.06">Not just chat.<br> <span style="color:var(--pp-blue)">Real work.</span></div>`,
})
ab.push({
  id: 'course',
  cues: [['p3', { 1: 'Microsoft', 2: 'building' }], ['p4', { 3: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    <div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">From Microsoft</div>
    ${badge(1, 'AB-620', 'AI Agent Builder')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:560px;font-size:50px">Real agents in<br><span style="color:var(--pp-blue)">Copilot Studio</span></div>
    <div class="abs pp-row seq" data-b="3" data-fx="none" data-gap=".25" style="left:${AX}px;width:${AW}px;top:722px;justify-content:center;gap:12px">
      ${[['1', 'blue', 'Plan'], ['2', 'teal', 'Connect'], ['3', 'violet', 'Test and ship']].map(([n, t, l]) => `<span class="pp-chip" style="height:50px;font-size:20px"><span class="pp-num" style="width:30px;height:30px;font-size:16px;background:${PT[t]}">${n}</span>${l}</span>`).join('')}</div>`,
})
ab.push({
  id: 'master',
  cues: [['p5', { 1: 'plan', 2: 'signs', 3: 'approve' }], ['p6', { 4: 'connect', 5: 'connectors', 6: 'MCP' }], ['p7', { 7: 'test', 8: 'live' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'pencil-ruler', 'Plan and set up', [[2, 'key-round', 'Who it signs in as'], [3, 'user-check', 'A person approves']], 262)}
    ${masterCard([4], 2, 'teal', 'plug', 'Connect your systems', [[5, 'blocks', 'Connectors'], [6, 'server', 'MCP servers']], 462)}
    ${masterCard([7], 3, 'violet', 'flask-conical', 'Test and ship', [[7, 'list-checks', 'Test it'], [8, 'rocket', 'Test to live']], 662)}`,
})
ab.push(ctaScene('p8', { 1: 'YouTube', 2: 'lesson', 3: 'description' }, 'AB-620', 'Build AI Agents in Copilot Studio'))

// Shared pieces for the next four.
const kicker = (t) => `<div class="abs pp-kicker" data-b="0" data-fx="none" style="left:${AX}px;top:196px">${t}</div>`
const whatIf = `<div class="abs pp-hand" data-b="0" data-fx="pop" style="left:${AX}px;top:192px;font-size:58px;color:var(--pp-violet)">What if…</div>`
const sticky = (b, text, x, y, w, deg = 3) => `<div class="abs pp-hand" data-b="${b}" data-fx="pop" style="left:${x}px;top:${y}px;width:${w}px;padding:14px 18px;background:#fff3a6;transform:rotate(${deg}deg);box-shadow:0 10px 20px -10px rgba(0,0,0,.35);font-size:27px;line-height:1.15;text-align:center" data-tf="rotate(${deg}deg)">${text}</div>`
const chip = (b, icon, tone, label, x, y, o = {}) => `<div class="abs pp-chip" data-b="${b}" data-fx="${o.fx || 'pop'}" style="left:${x}px;top:${y}px;height:${o.h || 50}px;font-size:${o.size || 20}px;color:${PT[tone]};border-color:color-mix(in srgb, ${PT[tone]} 40%, transparent)">${ico(icon, 23, PT[tone])}${label}</div>`
/** A white row card: icon tile, a title and a small line under it. */
const rowCard = (b, icon, tone, title, line, y, o = {}) => `
    <div class="abs pp-card pp-row" data-b="${b}" data-fx="${o.fx || 'left'}" style="left:${o.x ?? AX}px;top:${y}px;width:${o.w ?? AW}px;height:${o.h || 112}px;padding:0 22px;gap:18px">
      ${ppi(icon, 60, tone, { solid: true })}<div><div class="pp-h3" style="font-size:27px">${title}</div>${line ? `<div class="pp-p" style="font-size:19px;margin-top:4px">${line}</div>` : ''}</div></div>`
const downArrow = (b, y) => `<div class="abs" data-b="${b}" data-fx="drop" style="left:${360 - 16}px;top:${y}px">${ico('arrow-down', 32, PT.ink, 2.4)}</div>`
/** Three numbered stage chips in a row, appearing one after the other. */
const stages = (b, names, y) => `<div class="abs pp-row seq" data-b="${b}" data-fx="none" data-gap=".25" style="left:${AX}px;width:${AW}px;top:${y}px;justify-content:center;gap:12px">
      ${names.map((l, i) => `<span class="pp-chip" style="height:50px;font-size:20px"><span class="pp-num" style="width:30px;height:30px;font-size:16px;background:${PT[['blue', 'teal', 'violet'][i]]}">${i + 1}</span>${l}</span>`).join('')}</div>`
const promo = (id, scenes) => ({ [id]: { scenes, paper: '#fbf9f4', fadeOut: 1.4 } })

// ================================================================== AI-103: apps and agents on Microsoft Foundry
const a103 = []
a103.push({
  id: 'hook',
  cues: [['q1', { 1: 'demo', 2: 'laptop', 3: 'production', 4: 'different' }]],
  bg: paper('blue', 'pink'),
  fg: `
    ${kicker('Sound familiar?')}
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:60px;line-height:1.06">It works<br><span class="pp-mark" style="--hl:${HL.yellow}">on my laptop.</span></div>
    ${rowCard(1, 'laptop', 'blue', 'Your AI demo', 'A chat app that answers well', 440)}
    ${chip(2, 'circle-check', 'green', 'Works here', AX + AW - 200, 412, { h: 46, size: 19 })}
    <div class="abs" data-b="3" data-fx="none" style="left:0;top:0;width:720px;height:1280px;pointer-events:none"><svg width="720" height="1280" style="position:absolute;inset:0"><path class="draw" data-delay="0" data-dur=".6" d="M150 556L150 650" stroke="${PT.rose}" stroke-width="3.5" stroke-dasharray="8 9" stroke-linecap="round" fill="none"/></svg></div>
    ${rowCard(3, 'cloud', 'rose', 'Production', 'Real users, every day', 654, { w: 320, fx: 'rise' })}
    ${sticky(4, 'A different<br>job.', 410, 690, 210)}`,
})
a103.push({
  id: 'whatif',
  cues: [['q2', { 1: 'agent', 2: 'step', 3: 'production', 4: 'Azure' }]],
  bg: paper('violet', 'blue'),
  fg: `
    ${whatIf}
    ${rowCard(1, 'bot', 'blue', 'One agent', 'You build it yourself', 300)}
    ${downArrow(2, 424)}
    ${rowCard(2, 'list-checks', 'teal', 'Step by step', 'One lesson at a time', 466, { fx: 'right' })}
    ${downArrow(3, 590)}
    ${rowCard(3, 'rocket', 'violet', 'All the way to production', '', 632)}
    ${chip(4, 'cloud', 'blue', 'On Azure', 360 - 90, 782)}`,
})
a103.push({
  id: 'course',
  cues: [['q3', { 1: 'Microsoft', 2: 'building' }], ['q4', { 3: 'travel', 4: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    ${kicker('From Microsoft')}
    ${badge(1, 'AI-103', 'Apps and agents')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:556px;font-size:46px">AI apps and agents on<br><span style="color:var(--pp-blue)">Microsoft Foundry</span></div>
    ${chip(3, 'route', 'amber', 'One travel company’s agent', 360 - 175, 700)}
    ${stages(4, ['Build', 'Act', 'Ship'], 776)}`,
})
a103.push({
  id: 'master',
  cues: [['q5', { 1: 'build', 2: 'tools', 3: 'guardrails' }], ['q6', { 4: 'acts', 5: 'listen', 6: 'documents' }], ['q7', { 7: 'ship', 8: 'identity', 9: 'pipeline' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'code', 'Build a chat app', [[2, 'wrench', 'Tools and search'], [3, 'shield-check', 'Guardrails']], 262)}
    ${masterCard([4], 2, 'teal', 'bot', 'An agent that acts', [[5, 'mic', 'Listens and speaks'], [6, 'file-text', 'Reads documents']], 462)}
    ${masterCard([7], 3, 'violet', 'rocket', 'Ship to production', [[8, 'id-card', 'Its own identity'], [9, 'git-pull-request-arrow', 'A pipeline']], 662)}`,
})
a103.push(ctaScene('q8', { 1: 'YouTube', 2: 'lesson', 3: 'description' }, 'AI-103', 'Build and Ship AI Agents on Azure'))

// ================================================================== AI-500: multi-agent solutions
const a500 = []
a500.push({
  id: 'hook',
  cues: [['r1', { 1: 'agent', 2: 'business', 3: 'five' }]],
  bg: paper('blue', 'pink'),
  fg: `
    ${kicker('Sound familiar?')}
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:60px;line-height:1.06">One agent.<br><span class="pp-mark" style="--hl:${HL.yellow}">Five more jobs.</span></div>
    <div class="abs" data-b="1" data-fx="pop" style="left:${AX}px;top:420px">${ppi('bot', 110, 'blue', { solid: true })}</div>
    ${chip(1, 'circle-check', 'green', 'Doing well', AX + 130, 426, { h: 46, size: 19 })}
    <div class="abs" data-b="2" data-fx="right" style="left:${AX + 130}px;top:482px;width:${AW - 130}px">${bubble('B', 'amber', 'Can it also do these?', true)}</div>
    <div class="abs pp-row seq" data-b="3" data-fx="none" data-gap=".18" style="left:${AX}px;width:${AW}px;top:600px;flex-wrap:wrap;gap:12px">
      ${[['file-text', 'Claims'], ['search', 'Fraud checks'], ['message-circle-question-mark', 'Policy questions'], ['folder-open', 'Documents'], ['coins', 'Payments']].map(([i, l]) => `<span class="pp-chip" style="height:50px;font-size:20px;color:${PT.amber};border-color:color-mix(in srgb, ${PT.amber} 40%, transparent)">${ico(i, 22, PT.amber)}${l}</span>`).join('')}</div>
    ${sticky(3, 'One agent can’t<br>carry all of it.', 330, 760, 290, -3)}`,
})
const hub = { x: 360, y: 470 }
a500.push({
  id: 'whatif',
  cues: [['r2', { 1: 'overloaded', 2: 'team', 3: 'together', 4: 'safely' }]],
  bg: paper('violet', 'blue'),
  fg: `
    ${whatIf}
    ${chip(1, 'circle-x', 'rose', 'Not one overloaded agent', AX, 272, { h: 46, size: 19 })}
    ${hubNode(hub, 2, 'file-text', 'teal', 'Claims agent', 170, 650)}
    ${hubNode(hub, 3, 'search', 'violet', 'Fraud agent', 470, 650)}
    <div class="abs pp-card" data-b="2" data-fx="pop" style="left:${hub.x - 120}px;top:${hub.y - 66}px;width:240px;height:132px;display:grid;place-items:center;text-align:center;padding:12px">
      <div>${ppi('bot', 54, 'blue', { solid: true })}<div class="pp-h3" style="font-size:22px;margin-top:8px">Lead agent</div></div></div>
    ${chip(3, 'messages-square', 'violet', 'They work together', 360 - 140, 740, { h: 46, size: 19 })}
    ${chip(4, 'shield-check', 'green', 'Safely', 360 - 70, 802, { h: 46, size: 19 })}`,
})
a500.push({
  id: 'course',
  cues: [['r3', { 1: 'Microsoft', 2: 'designing' }], ['r4', { 3: 'insurance', 4: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    ${kicker('From Microsoft')}
    ${badge(1, 'AI-500', 'Multi-agent')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:556px;font-size:46px">Multi-agent solutions<br><span style="color:var(--pp-blue)">on Azure</span></div>
    ${chip(3, 'umbrella', 'amber', 'One insurer’s claims platform', 360 - 185, 700)}
    ${stages(4, ['Design', 'Connect', 'Run'], 776)}`,
})
a500.push({
  id: 'master',
  cues: [['r5', { 1: 'design', 2: 'state', 3: 'talk' }], ['r6', { 4: 'connect', 5: 'MCP', 6: 'secure' }], ['r7', { 7: 'run', 8: 'trace', 9: 'budget' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'users', 'Design the team', [[2, 'database', 'Keeps its state'], [3, 'messages-square', 'Agents talk']], 262)}
    ${masterCard([4], 2, 'teal', 'plug', 'Connect and secure', [[5, 'server', 'MCP and memory'], [6, 'shield-check', 'Every step secured']], 462)}
    ${masterCard([7], 3, 'violet', 'gauge', 'Run it in production', [[8, 'activity', 'Traced and checked'], [9, 'coins', 'Within budget']], 662)}`,
})
a500.push(ctaScene('r8', { 1: 'YouTube', 2: 'lesson', 3: 'description' }, 'AI-500', 'Design Multi-Agent AI Solutions'))

// ================================================================== Real-time AI on Microsoft Fabric
const fab = []
fab.push({
  id: 'hook',
  cues: [['f1', { 1: 'data', 2: 'reports', 3: 'yesterday' }]],
  bg: paper('blue', 'pink'),
  fg: `
    ${kicker('Sound familiar?')}
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:58px;line-height:1.06">Data all day.<br><span class="pp-mark" style="--hl:${HL.yellow}">Reports a day late.</span></div>
    ${rowCard(1, 'waves', 'teal', 'Data arriving', 'Orders, readings, clicks, all day', 440)}
    ${rowCard(2, 'file-text', 'amber', 'The daily report', 'What happened…', 590, { fx: 'right' })}
    ${chip(3, 'history', 'rose', 'yesterday', AX + AW - 190, 566, { h: 46, size: 19 })}
    ${sticky(3, 'Already old.', 330, 750, 230, -3)}`,
})
fab.push({
  id: 'whatif',
  cues: [['f2', { 1: 'model', 2: 'arrives', 3: 'finds', 4: 'live' }]],
  bg: paper('violet', 'blue'),
  fg: `
    ${whatIf}
    <div class="abs" data-b="1" data-fx="pop" style="left:${360 - 55}px;top:290px">${ppi('brain-circuit', 110, 'violet', { solid: true })}</div>
    <div class="abs pp-row seq" data-b="2" data-fx="none" data-gap=".15" style="left:${AX}px;width:${AW}px;top:428px;justify-content:center;gap:10px">
      ${['New order', 'New reading', 'New click'].map((l) => `<span class="pp-chip" style="height:44px;font-size:18px;color:${PT.teal};border-color:color-mix(in srgb, ${PT.teal} 40%, transparent)">${ico('zap', 20, PT.teal)}${l}</span>`).join('')}</div>
    <div class="abs pp-card" data-b="3" data-fx="zoom" style="left:${AX}px;top:504px;width:${AW}px;height:260px;padding:20px 24px">
      <div class="pp-h3" style="font-size:26px">What it finds</div>
      <svg width="536" height="170" style="position:absolute;left:24px;top:72px;overflow:visible">
        <path d="M0 150H536" stroke="rgba(29,36,51,.12)" stroke-width="2"/>
        <path class="draw" data-delay=".2" data-dur="1.2" d="M0 128L60 118L120 124L180 96L240 104L300 70L360 82L420 46L480 58L536 24" stroke="${PT.blue}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg></div>
    <div class="abs pp-chip" data-b="4" data-fx="pop" style="left:${AX + AW - 130}px;top:522px;height:44px;font-size:18px;letter-spacing:.14em;color:${PT.rose};border-color:color-mix(in srgb, ${PT.rose} 45%, transparent)"><i data-loop="pulse" style="width:11px;height:11px;border-radius:50%;background:${PT.rose}"></i>LIVE</div>
    <div class="abs pp-h1" data-b="4" data-o="2" data-fx="rise" style="left:${AX - 2}px;top:790px;font-size:48px">As it happens.</div>`,
})
fab.push({
  id: 'course',
  cues: [['f3', { 1: 'course', 2: 'Fabric', 3: 'project' }], ['f4', { 4: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    ${kicker('The course')}
    ${badge(1, 'Fabric', 'Real-time AI')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:556px;font-size:46px">Real-time AI on<br><span style="color:var(--pp-blue)">Microsoft Fabric</span></div>
    ${chip(3, 'target', 'amber', 'One real project', 360 - 115, 700)}
    ${stages(4, ['Train', 'Serve', 'Track'], 776)}`,
})
fab.push({
  id: 'master',
  cues: [['f5', { 1: 'train', 2: 'data', 3: 'inside' }], ['f6', { 4: 'serve', 5: 'ready' }], ['f7', { 6: 'track', 7: 'dashboard' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'brain-circuit', 'Train a model', [[2, 'database', 'On your data'], [3, 'layers', 'Inside Fabric']], 262)}
    ${masterCard([4], 2, 'teal', 'zap', 'Serve it live', [[5, 'timer', 'Ready for new data']], 462)}
    ${masterCard([6], 3, 'violet', 'gauge', 'Track what it does', [[7, 'layout-dashboard', 'Real-time dashboard']], 662)}`,
})
fab.push(ctaScene('f8', { 1: 'YouTube', 3: 'description' }, 'Fabric', 'Build Real-Time AI on Microsoft Fabric', 'blue', ''))

// ================================================================== Generative AI for Engineers
const gen = []
gen.push({
  id: 'hook',
  cues: [['g1', { 1: 'engineers', 2: 'scattered', 3: 'pieces' }]],
  bg: paper('blue', 'pink'),
  fg: `
    ${kicker('Sound familiar?')}
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:56px;line-height:1.06">Lots of notebooks.<br><span class="pp-mark" style="--hl:${HL.yellow}">No big picture.</span></div>
    ${[['prompts.ipynb', 'blue', AX, 440, -4], ['rag-demo.ipynb', 'teal', 330, 470, 3], ['agent-test.ipynb', 'violet', 90, 580, 2], ['eval-try-2.ipynb', 'amber', 350, 610, -3]].map(([l, t, x, y, d], i) => `
    <div class="abs pp-card pp-row" data-b="2" data-o="${i}" data-fx="drop" data-tf="rotate(${d}deg)" style="left:${x}px;top:${y}px;width:250px;height:84px;padding:0 16px;gap:12px;transform:rotate(${d}deg)">${ppi('notebook-pen', 46, t)}<span style="font:700 19px/1.1 var(--pp-mono, var(--pp-sans));color:var(--pp-ink)">${l}</span></div>`).join('')}
    ${sticky(3, 'How do the pieces<br>fit together?', 300, 744, 320, -2)}`,
})
gen.push({
  id: 'whatif',
  cues: [['g2', { 1: 'project', 2: 'step', 3: 'prompt', 4: 'team' }]],
  bg: paper('violet', 'blue'),
  fg: `
    ${whatIf}
    ${rowCard(1, 'target', 'blue', 'One real project', 'Built by you, from start to end', 300)}
    <div class="abs pp-row seq" data-b="2" data-fx="none" data-gap=".12" style="left:${AX}px;width:${AW}px;top:452px;justify-content:center;gap:12px">
      ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<span class="pp-num" style="width:48px;height:48px;font-size:21px;background:${PT[['blue', 'blue', 'teal', 'teal', 'teal', 'violet', 'violet'][n - 1]]}">${n}</span>`).join('')}</div>
    ${rowCard(3, 'message-square-text', 'teal', 'Your first prompt', '', 560, { w: 264, h: 150 })}
    <div class="abs" data-b="4" data-fx="left" style="left:${AX + 274}px;top:618px">${ico('arrow-right', 34, PT.ink, 2.4)}</div>
    ${rowCard(4, 'users', 'violet', 'A team of AI agents', '', 560, { x: AX + 320, w: 264, h: 150, fx: 'right' })}`,
})
gen.push({
  id: 'course',
  cues: [['g3', { 1: 'course', 2: 'assistant', 3: 'runbooks', 4: 'sources' }], ['g4', { 5: 'seven', 6: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    ${kicker('The course')}
    ${badge(1, 'GenAI', 'For engineers', 226, 'COURSE')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:530px;font-size:46px">An on-call<br><span style="color:var(--pp-blue)">assistant</span></div>
    ${chip(3, 'book-open', 'teal', 'Reads runbooks', AX + 10, 664)}
    ${chip(4, 'file-check', 'violet', 'Answers with sources', AX + 260, 664)}
    <div class="abs pp-row seq" data-b="5" data-fx="none" data-gap=".1" style="left:${AX}px;top:752px;gap:8px">
      ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<span class="pp-num" style="width:42px;height:42px;font-size:19px;background:${PT[['blue', 'blue', 'teal', 'teal', 'teal', 'violet', 'violet'][n - 1]]}">${n}</span>`).join('')}</div>
    ${chip(5, 'list-checks', 'blue', '7 steps', AX + 360, 750, { h: 46, size: 19 })}
    ${chip(6, 'layers', 'violet', '3 stages', AX + 360, 810, { h: 46, size: 19 })}`,
})
gen.push({
  id: 'master',
  cues: [['g5', { 1: 'prompts', 2: 'measure' }], ['g6', { 3: 'tools', 4: 'LangGraph', 5: 'several' }], ['g7', { 6: 'answers', 7: 'guardrails', 8: 'audit' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'message-square-text', 'Prompts that work', [[1, 'pencil-ruler', 'Prompts'], [2, 'gauge', 'Is it any good?']], 262)}
    ${masterCard([3], 2, 'teal', 'workflow', 'Tools and agents', [[4, 'workflow', 'LangGraph'], [5, 'users', 'Agents together']], 462)}
    ${masterCard([6], 3, 'violet', 'file-search', 'Your own documents', [[7, 'shield-check', 'Guardrails'], [8, 'history', 'Audit trail']], 662)}`,
})
gen.push(ctaScene('g8', { 1: 'YouTube', 2: 'lesson', 3: 'description' }, 'GenAI', 'Generative AI for Engineers'))

// ================================================================== AI Agents That Run a Business (Microsoft Foundry + Claude)
const ops = []
const job = (b, icon, tone, title, x, y) => `<div class="abs pp-card pp-row" data-b="${b}" data-fx="pop" style="left:${x}px;top:${y}px;width:280px;height:104px;padding:0 18px;gap:14px">${ppi(icon, 54, tone, { solid: true })}<div class="pp-h3" style="font-size:25px">${title}</div></div>`
ops.push({
  id: 'hook',
  cues: [['h1', { 1: 'inbox', 2: 'invoices', 3: 'chasing', 4: 'report' }]],
  bg: paper('blue', 'pink'),
  fg: `
    ${kicker('Sound familiar?')}
    <div class="abs pp-h1" data-b="0" data-fx="none" style="left:${AX - 2}px;top:232px;font-size:60px;line-height:1.06">Same jobs.<br><span class="pp-mark" style="--hl:${HL.yellow}">Every week.</span></div>
    ${job(1, 'inbox', 'blue', 'The inbox', AX, 440)}
    ${job(2, 'file-text', 'teal', 'Invoices', AX + 304, 440)}
    ${job(3, 'mail-warning', 'amber', 'Chasing', AX, 566)}
    ${job(4, 'table-2', 'violet', 'The report', AX + 304, 566)}
    ${sticky(4, 'Again next<br>Monday.', 380, 712, 230, -3)}`,
})
ops.push({
  id: 'whatif',
  cues: [['h2', { 1: 'four', 2: 'agents', 3: 'person', 4: 'matters' }]],
  bg: paper('violet', 'blue'),
  fg: `
    ${whatIf}
    <div class="abs pp-row seq" data-b="1" data-fx="none" data-gap=".15" style="left:${AX}px;width:${AW}px;top:296px;justify-content:space-between">
      ${[['blue', 'Inbox'], ['teal', 'Invoices'], ['amber', 'Collections'], ['violet', 'Report']].map(([t, l]) => `<div style="width:136px;text-align:center">${ppi('bot', 84, t, { solid: true })}<div class="pp-h3" style="font-size:20px;margin-top:10px">${l}</div></div>`).join('')}</div>
    ${chip(2, 'zap', 'blue', 'They do the work', 360 - 125, 448)}
    ${rowCard(3, 'user-check', 'green', 'A person approves', 'What matters, before it goes out', 536)}
    ${chip(4, 'circle-check', 'green', 'Approved', AX + AW - 160, 512, { h: 46, size: 19 })}
    <div class="abs pp-h1" data-b="4" data-o="2" data-fx="rise" style="left:${AX - 2}px;top:700px;font-size:50px;line-height:1.08">The work gets done.<br><span style="color:var(--pp-blue)">You stay in charge.</span></div>`,
})
ops.push({
  id: 'course',
  cues: [['h3', { 1: 'course', 2: 'Foundry', 3: 'project' }], ['h4', { 4: 'three' }]],
  bg: paper('yellow', 'blue'),
  fg: `
    ${kicker('The course')}
    ${badge(1, 'Agents', 'Foundry + Claude', 236, 'COURSE')}
    <div class="abs pp-h2 center" data-b="2" data-fx="rise" style="left:${AX}px;width:${AW}px;top:556px;font-size:46px">AI agents that<br><span style="color:var(--pp-blue)">run a business</span></div>
    ${chip(3, 'target', 'amber', 'One real project', 360 - 115, 700)}
    ${stages(4, ['Inbox', 'Invoices', 'Report'], 776)}`,
})
ops.push({
  id: 'master',
  cues: [['h5', { 1: 'inbox', 2: 'tool', 3: 'MCP' }], ['h6', { 4: 'invoices', 5: 'chase', 6: 'approves' }], ['h7', { 7: 'report', 8: 'measured', 9: 'switch' }]],
  bg: paper('blue', 'green'),
  fg: `
    ${masterKicker}
    ${masterCard([1], 1, 'blue', 'inbox', 'Sort the inbox', [[2, 'server', 'One tool server'], [3, 'plug', 'Through MCP']], 262)}
    ${masterCard([4], 2, 'teal', 'file-text', 'Invoices and chasing', [[5, 'mail-warning', 'Drafts every chase'], [6, 'user-check', 'A person approves']], 462)}
    ${masterCard([7], 3, 'violet', 'table-2', 'The weekly report', [[8, 'shield-check', 'Measured, secured'], [9, 'hand', 'A switch to stop it']], 662)}`,
})
ops.push(ctaScene('h8', { 1: 'YouTube', 3: 'description' }, 'Agents', 'AI Agents That Run a Business', 'blue', ''))

window.SHOWS = { ...(window.SHOWS || {}), 'promo-ab620-reel': { scenes: ab, paper: '#fbf9f4', fadeOut: 1.4 },
  ...promo('promo-ai103-reel', a103), ...promo('promo-ai500-reel', a500), ...promo('promo-fabric-reel', fab), ...promo('promo-genai-reel', gen), ...promo('promo-agentops-reel', ops) }
})()
