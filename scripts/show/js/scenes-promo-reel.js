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
const { PT, HL, AX, AW, ppi, ico, paper, bubble } = PAPER
const HANDLE = '@GennoorTech'

/** The course badge: a hexagon with the code, a dashed ring turning round it. */
const badge = (b, code, sub, top = 236) => `
    <div class="abs" data-b="${b}" data-fx="pop" data-pad="70" style="left:${360 - 140}px;top:${top}px;width:280px;height:280px">
      <svg viewBox="0 0 300 300" width="280" height="280" style="position:absolute;inset:0;overflow:visible">
        <defs><linearGradient id="pbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#6d4fd8"/></linearGradient></defs>
        <polygon points="150,8 273,79 273,221 150,292 27,221 27,79" fill="url(#pbg)"/>
        <polygon points="150,30 254,90 254,210 150,270 46,210 46,90" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="3"/></svg>
      <div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#fff">
        <div><div style="font:700 17px/1 var(--pp-sans);letter-spacing:.24em;opacity:.85">MICROSOFT</div>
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
const ctaScene = (line, marks, code, series, tone = 'blue') => ({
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
    <div class="abs pp-hand" data-b="2" data-fx="pop" style="left:${AX + AW - 230}px;top:396px;padding:8px 16px;background:#fff3a6;transform:rotate(-4deg);font-size:24px;box-shadow:0 8px 16px -8px rgba(0,0,0,.35)" data-tf="rotate(-4deg)">Lesson by lesson</div>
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

window.SHOWS = { ...(window.SHOWS || {}), 'promo-ab620-reel': { scenes: ab, paper: '#fbf9f4', fadeOut: 1.4 } }
})()
