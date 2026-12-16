/*
  A YouTube Short: the five-part "Agents in production" notes series, in under a minute. 720 x 1280 here, 1080 x 1920 in the file.
  The words are narration/notes.json; the facts are those of the five LinkedIn notebook pages (patterns, tools with MCP, memory,
  security, monitoring), nothing added. It opens on the hook of part 5 and ends on the AI-500 course.

  Laid out like the other tall films (the drawing at the top of scenes-weekend-reel.js): what must be read sits between 180 and
  866 down and 48 and 632 across, because YouTube puts its own title, channel and buttons over the bottom and the right edge.
  Links cannot be pressed in a Short, so the course address is written out.
*/
const notesR = []
const NT = [
  ['Patterns', 'workflow', 'blue'], ['Tools', 'wrench', 'gold'], ['Memory', 'database', 'green'], ['Security', 'shield-check', 'rose'], ['Monitoring', 'gauge', 'violet'],
]
/** Where we are in the series: five short bars, the ones done lit, and "Part n of 5" over them. */
const ntBar = (n) => `
    <div class="abs row" data-b="0" data-fx="fade" style="left:${RX}px;top:192px;width:${RW}px;justify-content:space-between">
      <span style="font:650 20px/1 var(--body);letter-spacing:.2em;text-transform:uppercase;color:${TONE[NT[n - 1][2]]}">Part ${n} of 5 &middot; ${NT[n - 1][0]}</span>
      <span class="row" style="gap:7px">${NT.map((x, i) => `<i style="display:block;width:${i === n - 1 ? 34 : 18}px;height:8px;border-radius:8px;background:${i < n ? TONE[x[2]] : 'rgba(255,255,255,.16)'}"></i>`).join('')}</span></div>`
const ntTitle = (text, size = 56, top = 226) => `<div class="abs h1" data-b="0" data-o="1" style="left:${RX - 2}px;top:${top}px;width:${RW + 20}px;font-size:${size}px;line-height:1.04">${text}</div>`
/** A line drawing that draws itself: paths in a small SVG, in one colour. */
const ntDoodle = (w, h, paths, tone = 'blue', extra = '') => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="flex:none;overflow:visible">${paths.map((d) => `<path class="draw" data-delay=".15" data-dur=".7" d="${d}" stroke="${TONE[tone]}" stroke-width="2.4"/>`).join('')}${extra}</svg>`
const box = (x, y, w = 14, h = 12) => `M${x} ${y}h${w}v${h}h-${w}z`
const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), k = 5; return `M${x1} ${y1}L${x2} ${y2}M${x2} ${y2}L${(x2 - k * Math.cos(a - .5)).toFixed(1)} ${(y2 - k * Math.sin(a - .5)).toFixed(1)}M${x2} ${y2}L${(x2 - k * Math.cos(a + .5)).toFixed(1)} ${(y2 - k * Math.sin(a + .5)).toFixed(1)}` }
const ntRow = (top, h, left, title, line, o = {}) => `<div class="abs card row ${o.lit ? 'lit' : ''}" data-b="${o.b ?? 1}" data-o="${o.o ?? 0}" data-fx="${o.fx ?? 'left'}" style="left:${RX}px;top:${top}px;width:${RW}px;height:${h}px;border-radius:20px;padding:0 22px 0 16px;gap:18px">${left}<div style="min-width:0"><div class="h3" style="font-size:${o.ts ?? 26}px">${title}</div><div class="p" style="margin-top:4px;font-size:${o.ls ?? 19}px;line-height:1.3">${line}</div></div></div>`

// ------------------------------------------------------------------ 0. the hook: 3:47 AM, the same tool, again and again
const loopArc = `<div data-loop="spin" data-speed="140" style="position:absolute;inset:0"><svg viewBox="0 0 300 300" width="300" height="300" style="overflow:visible">
  <circle cx="150" cy="150" r="128" fill="none" stroke="rgba(255,157,180,.85)" stroke-width="5" stroke-dasharray="560 244" stroke-linecap="round"/>
  <path d="M269 101 l-4 -30 l-22 20z" fill="#ff9db4"/></svg></div>`
notesR.push({
  id: 'hook',
  cues: [['n01', { 1: 'agent', 2: ['Again', 1], 3: ['again', 2] }]],
  bg: ground(GLOWV.violet, { mx: 50, my: 40 }),
  fg: `
    <div class="abs kicker" data-b="0" data-fx="none" style="left:${RX}px;top:194px;font-size:18px">Agents in production</div>
    <div class="abs row" data-b="0" data-fx="none" style="left:${RX - 4}px;top:226px;gap:16px;align-items:flex-end">
      <span style="font:700 156px/.9 var(--display);letter-spacing:-.06em;color:var(--text)">3:47</span>
      <span style="font:650 54px/1 var(--display);color:var(--gold);margin-bottom:12px">AM</span>
      <span data-loop="pulse" data-per="1" style="margin:0 0 22px 8px">${calm('siren', 70, 'rose')}</span></div>
    <div class="abs" data-b="1" data-fx="pop" data-pad="60" style="left:${RX}px;top:420px;width:300px;height:300px">${loopArc}
      <div style="position:absolute;left:80px;top:80px">${calm('bot', 140, 'blue')}</div></div>
    <div class="abs seq" data-b="1" data-o="2" data-fx="none" data-gap=".38" data-delay=".5" style="left:${RX + 322}px;top:438px;width:262px;display:grid;gap:12px">
      ${[0, 1, 2, 3].map((i) => `<div class="card row" style="height:58px;padding:0 14px;border-radius:14px;gap:10px;opacity:${1 - i * 0.16}"><span style="font:600 19px/1 'Cascadia Code',Consolas,'DejaVu Sans Mono',monospace;color:#ff9db4">search_orders()</span></div>`).join('')}</div>
    <div class="abs h1" data-b="2" data-fx="pop" style="left:${RX}px;top:748px;font-size:64px">Again.</div>
    <div class="abs h1" data-b="3" data-fx="pop" style="left:${RX + 250}px;top:748px;font-size:64px;color:#ff9db4">And again.</div>`,
})

// ------------------------------------------------------------------ 1. five things stop that
notesR.push({
  id: 'five',
  cues: [['n02', { 1: 'Five', 2: 'Save' }]],
  bg: ground(GLOWV.blue, { mx: 50, my: 44 }),
  fg: `
    <div class="abs h1" data-b="1" data-fx="pop" style="left:${RX - 2}px;top:212px;width:${RW + 30}px;font-size:66px;line-height:1.02"><span style="color:var(--gold)">5</span> things<br>stop that.</div>
    <div class="abs seq" data-b="1" data-o="2" data-fx="none" data-gap=".13" data-delay=".25" style="left:${RX}px;top:386px;width:${RW}px;display:grid;gap:12px">
      ${NT.map(([name, icon, tone], i) => `<div class="card row" style="height:70px;border-radius:18px;padding:0 18px 0 10px;gap:16px">${calm(icon, 52, tone)}<span style="font:650 26px/1 var(--display);color:${TONE[tone]};width:30px">${i + 1}</span><span class="h3" style="font-size:28px">${name}</span></div>`).join('')}</div>
    <div class="abs pill gold" data-b="2" data-fx="pop" style="left:${RX}px;top:806px;height:56px;font-size:22px"><svg viewBox="0 0 24 24" width="24" height="24" style="fill:none;stroke:#2a1a00;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">${ART.icons.bookmark || ''}</svg>Save this</div>`,
})

// ------------------------------------------------------------------ 2. part 1: patterns
const PAT = [
  ['Sequential', 'Each agent passes its work to the next', [box(2, 14), arrow(17, 20, 27, 20), box(29, 14), arrow(44, 20, 54, 20), box(56, 14)]],
  ['Concurrent', 'Agents work at the same time', [box(2, 14), 'M16 20L28 6M16 20L28 20M16 20L28 34', box(30, 1, 12, 10), box(30, 15, 12, 10), box(30, 29, 12, 10), 'M42 6L56 20M42 20L56 20M42 34L56 20', box(56, 15, 12, 10)]],
  ['Handoff', 'One agent passes the case to a specialist', [box(4, 12, 18, 16), arrow(24, 20, 44, 20), box(46, 12, 18, 16)]],
  ['Group chat', 'Agents discuss, a manager picks who speaks', ['M22 20a12 9 0 1 0 24 0a12 9 0 1 0 -24 0', box(28, 0, 12, 8), box(28, 32, 12, 8), box(6, 16, 12, 8), box(50, 16, 12, 8)]],
  ['Magentic', 'A manager plans the work and hands it out', [box(24, 0, 20, 14), 'M34 14L34 22M12 22L56 22M12 22L12 26M34 22L34 26M56 22L56 26', box(6, 26, 12, 10), box(28, 26, 12, 10), box(50, 26, 12, 10)]],
]
notesR.push({
  id: 'patterns',
  cues: [['n03', { 1: 'Pick', 2: 'Start', 3: 'second' }]],
  bg: ground(GLOWV.blue, { mx: 50, my: 46 }),
  fg: `${ntBar(1)}${ntTitle('Pick the pattern')}
    ${PAT.map(([t, l, d], i) => ntRow(306 + i * 82, 74, `<span style="width:74px;display:grid;place-items:center">${ntDoodle(68, 40, d, 'blue')}</span>`, t, l, { o: i, ts: 24, ls: 18 })).join('')}
    <div class="abs card lit" data-b="2" data-fx="pop" style="left:${RX}px;top:726px;width:${RW}px;height:128px;border-radius:22px;padding:18px 24px">
      <div class="h3" style="font-size:30px;color:var(--gold)">Start with one agent.</div>
      <div class="p" data-b="3" data-fx="fade" style="margin-top:8px;font-size:22px;color:var(--text)">Add a second only when a test shows it helps.</div></div>`,
})

// ------------------------------------------------------------------ 3. part 2: tools with MCP
const ntNode = (x, y, icon, tone, label) => `<div class="abs" style="left:${x}px;top:${y}px;width:140px;text-align:center">${calm(icon, 92, tone)}<div class="h3" style="margin-top:10px;font-size:22px">${label}</div></div>`
const toolChip = (y, k) => `<div class="abs card row" data-b="1" data-o="${3 + k}" data-fx="pop" style="left:${RX + 440}px;top:${y}px;width:144px;height:52px;border-radius:14px;padding:0 12px;gap:8px">${calm('wrench', 32, 'gold')}<span class="h3" style="font-size:20px">Tool</span></div>`
notesR.push({
  id: 'tools',
  cues: [['n04', { 1: 'Tools', 2: 'MCP', 3: 'changes' }]],
  bg: ground(GLOWV.gold, { mx: 50, my: 46 }),
  fg: `${ntBar(2)}${ntTitle('Tools, with MCP')}
    <div class="abs" data-b="1" data-fx="pop" style="left:0;top:0">${ntNode(RX - 22, 330, 'bot', 'blue', 'Agent')}</div>
    <div class="abs" data-b="1" data-o="1" data-fx="pop" style="left:0;top:0">${ntNode(RX + 200, 330, 'server', 'gold', 'MCP server')}</div>
    <div class="abs" data-b="1" data-o="1" data-fx="none" style="left:${RX + 116}px;top:356px">${ntDoodle(110, 40, [arrow(4, 20, 102, 20)], 'gold')}</div>
    <div class="abs" data-b="1" data-o="2" data-fx="none" style="left:${RX + 340}px;top:330px">${ntDoodle(96, 100, ['M4 46C40 46 50 12 92 12', 'M4 46L92 46', 'M4 46C40 46 50 82 92 82'], 'gold')}</div>
    ${toolChip(312, 0)}${toolChip(372, 1)}${toolChip(432, 2)}
    <div class="abs seq" data-b="2" data-fx="none" data-gap=".22" data-delay=".1" style="left:${RX}px;top:512px;width:${RW}px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
      ${[['1', 'Reads the tool list'], ['2', 'Picks a tool'], ['3', 'Gets the result']].map(([n, t]) => `<div class="card" style="height:92px;border-radius:18px;padding:14px 14px"><div style="font:650 22px/1 var(--display);color:var(--gold)">${n}</div><div class="h3" style="margin-top:8px;font-size:20px">${t}</div></div>`).join('')}</div>
    <div class="abs p" data-b="2" data-o="3" data-fx="fade" style="left:${RX}px;top:620px;width:${RW}px;font-size:21px">Each tool has a name, a description and its inputs. Write the description for the model.</div>
    <div class="abs card row lit" data-b="3" data-fx="pop" style="left:${RX}px;top:724px;width:${RW}px;height:126px;border-radius:22px;padding:0 24px 0 18px;gap:20px;border-color:rgba(255,157,180,.5)">${calm('hand', 82, 'rose')}<div><div class="h3" style="font-size:29px">Changes data?</div><div class="p" style="margin-top:6px;font-size:23px;color:#ff9db4">It needs approval.</div></div></div>`,
})

// ------------------------------------------------------------------ 4. part 3: knowledge and memory
const ntCol = (x, b, icon, tone, head, sub, lines) => `<div class="abs card" data-b="${b}" data-fx="pop" style="left:${x}px;top:340px;width:284px;height:336px;border-radius:22px;padding:22px 20px;border-color:color-mix(in srgb, ${TONE[tone]} 40%, transparent)">
    ${calm(icon, 72, tone)}<div class="h3" style="margin-top:16px;font-size:30px;color:${TONE[tone]}">${head}</div><div class="p" style="margin-top:4px;font-size:19px;color:var(--text)">${sub}</div>
    <div style="margin-top:16px;display:grid;gap:10px">${lines.map((l) => `<div class="row" style="gap:10px;align-items:flex-start"><i style="flex:none;margin-top:9px;width:8px;height:8px;border-radius:50%;background:${TONE[tone]}"></i><span class="p" style="font-size:19px;line-height:1.3">${l}</span></div>`).join('')}</div></div>`
notesR.push({
  id: 'memory',
  cues: [['n05', { 1: 'Knowledge', 2: 'Memory', 3: 'expiry' }]],
  bg: ground(GLOWV.green, { mx: 50, my: 46 }),
  fg: `${ntBar(3)}${ntTitle('Where an agent keeps<br>what it knows', 46)}
    ${ntCol(RX, 1, 'search', 'blue', 'Knowledge', 'Looked up', ['Policies, manuals, product data', 'A search index', 'Azure AI Search'])}
    ${ntCol(RX + 300, 2, 'brain', 'green', 'Memory', 'Learned while working', ['Preferences, tasks in progress', 'A database', 'Azure Cosmos DB'])}
    <div class="abs card" data-b="3" data-fx="rise" style="left:${RX}px;top:694px;width:${RW}px;height:160px;border-radius:22px;padding:16px 22px">
      ${[['No personal data in the search index', false], ['Give memory an expiry date', true], ['Let users see and delete what is remembered', false]].map(([t, hot]) => `<div class="row" style="height:42px;gap:12px">${hot ? calm('timer', 34, 'gold') : '<i class="tick" style="width:24px;height:24px;margin:0 5px"></i>'}<span class="h3" style="font-size:${hot ? 23 : 20}px;color:${hot ? 'var(--gold)' : 'var(--text)'}">${t}</span></div>`).join('')}</div>`,
})

// ------------------------------------------------------------------ 5. part 4: security
const ntSec = (x, y, b, o, icon, tone, head, line, lit) => `<div class="abs card ${lit ? 'lit' : ''}" data-b="${b}" data-o="${o}" data-fx="pop" style="left:${x}px;top:${y}px;width:284px;height:200px;border-radius:22px;padding:20px 20px;${lit ? 'border-color:rgba(255,157,180,.55)' : ''}">
    ${calm(icon, 62, tone)}<div class="h3" style="margin-top:14px;font-size:25px">${head}</div><div class="p" style="margin-top:6px;font-size:18px;line-height:1.3">${line}</div></div>`
notesR.push({
  id: 'security',
  cues: [['n06', { 1: 'signs', 2: 'text' }]],
  bg: ground(GLOWV.violet, { mx: 50, my: 46 }),
  fg: `${ntBar(4)}${ntTitle('Keep agents secure')}
    ${ntSec(RX, 316, 1, 0, 'id-card', 'blue', 'Identity', 'Signs in as itself. No keys in code.')}
    ${ntSec(RX + 300, 316, 1, 1, 'lock', 'gold', 'Least access', 'Each tool reaches only what it needs.')}
    ${ntSec(RX, 532, 1, 2, 'hand', 'green', 'Person in the loop', 'Send, pay or delete waits for approval.')}
    ${ntSec(RX + 300, 532, 2, 0, 'mail-warning', 'rose', 'Guard the input', 'Text from pages and emails is data.', true)}
    <div class="abs card" data-b="2" data-o="2" data-fx="rise" style="left:${RX}px;top:750px;width:${RW}px;height:104px;border-radius:20px;padding:14px 22px;background:linear-gradient(180deg,rgba(240,82,122,.22),rgba(240,82,122,.08));border-color:rgba(255,157,180,.45)">
      <div style="font:650 15px/1 var(--body);letter-spacing:.2em;text-transform:uppercase;color:#ff9db4">Prompt injection</div>
      <div class="h3" style="margin-top:8px;font-size:21px;line-height:1.25">Hidden instructions in a document are how most agents get tricked.</div></div>`,
})

// ------------------------------------------------------------------ 6. part 5: monitoring
const MON = [['route', 'Trace every run', 'Follow each step and tool call', 1], ['calendar-days', 'Evaluate on a schedule', 'Same test set every time', 1], ['coins', 'Budget per agent', 'Alert before it is spent', 2], ['repeat-2', 'Watch for loops', 'Same tool, same input, again', 3], ['book-open-check', 'Have a runbook', 'Stop one agent, not all', 3]]
notesR.push({
  id: 'monitoring',
  cues: [['n07', { 1: 'Trace', 2: 'budget', 3: 'loops' }]],
  bg: ground(GLOWV.deep, { mx: 50, my: 46 }),
  fg: `${ntBar(5)}${ntTitle('Is your agent<br>actually working?', 50)}
    ${MON.map(([icon, t, l, b], i) => ntRow(356 + i * 100, 88, calm(icon, 60, i === 3 ? 'rose' : 'violet'), t, l, { b, o: i, lit: i === 3, ts: 26, ls: 19 })).join('')}`,
})

// ------------------------------------------------------------------ 7. the course
notesR.push({
  id: 'course',
  cues: [['n08', { 1: 'course', 2: 'screen' }]],
  bg: ground(GLOWV.deep, { mx: 50, my: 42 }),
  fg: `
    <div class="abs" data-b="0" data-fx="fade" style="left:${RX}px;top:196px">${img('logo', 'width:170px')}</div>
    <div class="abs h1" data-b="0" data-o="1" style="left:${RX - 2}px;top:262px;width:${RW + 30}px;font-size:56px">All five, in one course.</div>
    <div class="abs" data-b="1" data-fx="zoom" style="left:${RX}px;top:350px">${thumb('ai-500', RW, 'border-radius:18px')}</div>
    <div class="abs h3" data-b="1" data-o="2" style="left:${RX}px;top:692px;width:${RW}px;font-size:25px;line-height:1.25">AI-500: Designing and Implementing Multi-Agent AI Solutions</div>
    <div class="abs pill" data-b="2" data-fx="pop" style="left:${RX}px;top:780px;height:64px;font-size:27px;padding:0 30px">gennoor.com/studio/ai-500 <span>&rarr;</span></div>`,
})

window.SHOWS = { ...(window.SHOWS || {}), 'notes-reel': { scenes: notesR } }
