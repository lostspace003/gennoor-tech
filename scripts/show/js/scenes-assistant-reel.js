/*
  The film about the website assistant, drawn tall: 720 x 1280 here, 1080 x 1920 in the file.
  Same words and same voice as scenes-assistant.js; every scene is laid out again for an upright screen. What a viewer must
  read sits between 180 and 866 down and 48 and 632 across (the drawing at the top of scenes-weekend-reel.js shows why).
  It ends a few seconds after the last word (`reelTail` in narration/assistant.json): the long closing picture of the wide
  film is for YouTube's boxes, which Instagram does not have. Links cannot be pressed in a Reel, so the address is written out.
*/
const asstR = []
const stepHeadV = (n, title, line) => `
    <div class="abs" data-b="0" data-fx="fade" style="left:${RX}px;top:196px;font:650 21px/1 var(--body);color:var(--blue2)">${n} of 6</div>
    <div class="abs h1" data-b="0" data-o="1" style="left:${RX - 2}px;top:232px;width:${RW + 20}px;font-size:54px">${title}</div>
    <div class="abs p" data-b="0" data-o="2" style="left:${RX}px;top:306px;width:${RW}px;font-size:24px">${line}</div>`
const rowTall = (b, top, k, v) => `<div class="abs card" data-b="${b}" style="left:${RX}px;top:${top}px;width:${RW}px;height:106px;border-radius:20px;padding:0 26px;display:flex;flex-direction:column;justify-content:center"><span class="p" style="font-size:21px">${k}</span><span class="row" style="margin-top:7px;font:650 27px/1.1 var(--display)"><i class="tick" style="width:26px;height:26px"></i>${v}</span></div>`
const iconTall = (name, tone) => `<div class="abs" data-b="0" data-o="3" data-fx="pop" style="left:${RX}px;top:384px">${calm(name, 104, tone)}</div>`

// ------------------------------------------------------------------ 0. the opening picture, and the cover (inside the middle 3:4)
asstR.push({
  id: 'open',
  cues: [['a01', {}]],
  bg: ground(GLOWV.blue, { mx: 50, my: 38 }),
  fg: `
    <div class="abs h1" data-b="0" data-fx="none" style="left:${RX}px;top:196px;width:640px;font-size:86px;line-height:1.02">It promised<br>a call <span style="color:var(--gold)">nobody</span><br>would make.</div>
    <div class="abs" data-b="0" data-fx="none" style="left:${RX}px;top:494px">${win(RW, 300, `<div style="display:flex;justify-content:flex-end">${ask('I’m trying to book a call', 'font-size:24px')}</div><div style="margin-top:16px">${said('We will arrange for this shortly.', 'font-size:24px;display:inline-block')}</div><div class="row" style="margin-top:16px;gap:12px"><span style="width:36px;height:36px;border-radius:50%;background:#f0527a;display:grid;place-items:center;font:700 23px/1 var(--body)">&times;</span><span style="font:650 25px/1.2 var(--display);color:#ff9db4">Not true</span></div>`)}</div>
    <div class="abs" data-b="0" data-fx="none" style="left:${RX}px;top:816px">${img('logo', 'width:150px')}</div>`,
})

// ------------------------------------------------------------------ 1. what went wrong
asstR.push({
  id: 'wrong',
  cues: [['a02', { 1: 'helpful', 2: 'not', 3: 'every' }]],
  bg: ground(GLOWV.violet, { mx: 50, my: 42 }),
  fg: `
    <div class="abs h1 center" data-b="1" style="left:0;width:720px;top:250px;font-size:68px">It sounded<br>helpful.</div>
    <div class="abs h1 center" data-b="2" style="left:0;width:720px;top:428px;font-size:68px;color:#ff9db4">It was not true.</div>
    <div class="abs" data-b="3" style="left:${RX}px;width:${RW}px;top:590px;text-align:center">${calm('clipboard-check', 92, 'green')}<div class="h2" style="margin-top:22px;font-size:38px">Now every answer<br>is checked first.</div></div>`,
})

// ------------------------------------------------------------------ 2. one question
asstR.push({
  id: 'question',
  cues: [['a03', { 1: 'We', 2: 'need' }]],
  bg: ground(GLOWV.deep, { mx: 50, my: 46 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:${RX}px;top:200px;width:620px;font-size:68px">Follow one<br>question.</div>
    <div class="abs" data-b="0" data-o="2" style="left:${RX}px;top:396px">${win(RW, 440, '')}</div>
    <div class="abs" data-b="1" data-fx="pop" style="right:${720 - RX - RW + 26}px;top:486px">${ask(QUESTION, 'font-size:30px;padding:22px 28px')}</div>
    <div class="abs row seq" data-b="2" data-o="5" data-fx="none" data-gap=".2" data-delay=".5" style="left:${RX + 34}px;top:668px;gap:12px">${[0, 1, 2].map(() => '<i style="width:15px;height:15px;border-radius:50%;background:#7d8cab"></i>').join('')}</div>`,
})

// ------------------------------------------------------------------ 3. the guard
asstR.push({
  id: 'guard',
  cues: [['a04', { 2: 'Tricks', 3: 'floods' }]],
  bg: ground(GLOWV.green, { mx: 50, my: 46 }),
  fg: `${stepHeadV('Step 1', 'It checks the door', 'If something is wrong, the AI is never asked.').replace('top:306px;width', 'top:306px;line-height:1.35;width')}
    <div class="abs" data-b="0" data-o="3" data-fx="pop" style="left:${RX}px;top:414px">${calm('shield-check', 104, 'green')}</div>
    ${rowTall(2, 556, 'Trying to change its rules?', 'No')}${rowTall(3, 682, 'Sending hundreds of questions?', 'No')}`,
})

// ------------------------------------------------------------------ 4. saved answers, then our own pages
const pageV = (o, top, title, hit) => `<div class="abs card ${hit ? 'lit' : ''}" data-b="2" data-o="${o}" style="left:${RX}px;top:${top}px;width:${RW}px;height:88px;border-radius:20px;padding:0 26px;display:flex;align-items:center;justify-content:space-between;gap:20px"><span class="h3 nowrap" style="font-size:25px">${title}</span><span style="flex:none;width:190px">${[100, 72].map((w) => `<i style="display:block;height:9px;border-radius:9px;margin:9px 0;width:${w}%;background:${hit ? 'rgba(124,192,255,.75)' : 'rgba(255,255,255,.15)'}"></i>`).join('')}</span></div>`
const smallV = (b, left, icon, tone, k, v) => `<div class="abs card row" data-b="${b}" data-fx="fade" style="left:${left}px;top:384px;width:282px;height:104px;border-radius:20px;padding:0 18px;gap:15px">${calm(icon, 58, tone)}<div><div class="small" style="font-size:18px">${k}</div><div class="h3" style="margin-top:4px;font-size:24px">${v}</div></div></div>`
asstR.push({
  id: 'pages',
  cues: [['a05', { 1: 'already', 2: 'own', 3: 'Not' }]],
  bg: ground(GLOWV.blue, { mx: 50, my: 46 }),
  fg: `${stepHeadV('Steps 2 and 3', 'It reads our pages', 'It looks for a saved answer first.')}
    ${smallV(1, RX, 'history', 'violet', 'Saved answer?', 'Not yet')}${smallV(3, RX + 302, 'globe', 'ink', 'The internet?', 'Never')}
    ${pageV(0, 524, 'Courses', false)}${pageV(2, 628, 'Training for teams', true)}${pageV(4, 732, 'Automation', false)}`,
})

// ------------------------------------------------------------------ 5. the form
asstR.push({
  id: 'form',
  cues: [['a06', { 1: 'Who', 2: 'What', 3: 'offer' }]],
  bg: ground(GLOWV.violet, { mx: 50, my: 46 }),
  fg: `${stepHeadV('Step 4', 'It fills in a form', 'Fixed fields, so every part can be checked.')}${iconTall('list-checks', 'violet')}
    ${rowTall(1, 512, 'Who is asking', 'A team of 40')}${rowTall(2, 630, 'What they need', 'AI training')}${rowTall(3, 748, 'One offer from our list', 'Training for your team')}`,
})

// ------------------------------------------------------------------ 6. the check
asstR.push({
  id: 'gate',
  cues: [['a07', { 1: 'promise', 2: 'price', 3: 'subject', 4: 'written' }]],
  bg: ground(GLOWV.green, { mx: 50, my: 46 }),
  fg: `${stepHeadV('Step 5', 'Plain code checks it', 'Before the visitor sees a word.')}
    ${rowTall(1, 374, 'Any promise?', 'None')}${rowTall(2, 492, 'Any price?', 'None')}${rowTall(3, 610, 'Off the subject?', 'No')}
    <div class="abs row" data-b="4" style="left:${RX}px;top:752px;gap:18px">${calm('repeat', 66, 'gold')}<span class="h3" style="font-size:27px">Breaks a rule?<br>It is written again.</span></div>`,
})

// ------------------------------------------------------------------ 7. the answer
asstR.push({
  id: 'answer',
  cues: [['a08', { 1: 'one', 2: 'next' }]],
  bg: ground(GLOWV.deep, { mx: 50, my: 46 }),
  fg: `
    <div class="abs" data-b="0" data-fx="fade" style="left:${RX}px;top:196px;font:650 21px/1 var(--body);color:var(--blue2)">Step 6 of 6</div>
    <div class="abs h1" data-b="0" data-o="1" style="left:${RX - 2}px;top:230px;width:640px;font-size:52px">One answer.<br>One next step.</div>
    <div class="abs" data-b="0" data-fx="fade" style="left:${RX}px;top:366px">${win(RW, 494, `<div style="display:flex;justify-content:flex-end">${ask(QUESTION, 'font-size:22px')}</div>`)}</div>
    <div class="abs p" data-b="1" style="left:${RX + 26}px;top:542px;width:${RW - 52}px;font-size:22px;line-height:1.4;color:var(--text)">We offer customized live AI training built around your finance team’s work and needs. It can be done online or at your office.</div>
    <div class="abs card row" data-b="2" data-fx="pop" style="left:${RX + 24}px;top:654px;width:${RW - 48}px;height:98px;padding:0 20px;gap:18px">${calm('presentation', 60, 'violet')}<div><div class="h3" style="font-size:24px">Training for your team</div><div class="small" style="margin-top:4px;font-size:18px">Live training built around your work</div></div></div>
    <div class="abs pill" data-b="2" data-o="4" data-fx="pop" style="left:${RX + 24}px;top:776px;height:60px;font-size:21px">Pick a time for a call</div>`,
})

// ------------------------------------------------------------------ 8. the test
asstR.push({
  id: 'test',
  cues: [['a09', { 1: 'twenty', 2: 'mark' }]],
  bg: ground(GLOWV.gold, { mx: 50, my: 46 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:${RX}px;top:196px;width:640px;font-size:58px">The same test,<br>after a change.</div>
    <div class="abs row" data-b="1" data-fx="pop" style="left:${RX}px;top:342px;gap:26px"><span style="font:650 150px/1 var(--display);letter-spacing:-.05em;color:var(--gold)">27</span><span class="h3" style="font-size:29px;color:var(--soft)">questions,<br>every answer marked</span></div>
    <div class="abs seq" data-b="2" data-fx="none" data-delay="0" data-gap=".055" style="left:${RX}px;top:528px;width:${RW}px;display:grid;grid-template-columns:repeat(7,1fr);gap:13px">
      ${Array.from({ length: 27 }, () => '<span class="card" style="height:68px;border-radius:16px;display:grid;place-items:center"><i class="tick" style="width:29px;height:29px"></i></span>').join('')}</div>`,
})

// ------------------------------------------------------------------ 9. the course
const modV = (b, k, icon, tone, n, title) => `<div class="abs card row" data-b="${b}" data-fx="left" style="left:${RX}px;top:${396 + k * 94}px;width:${RW}px;height:82px;border-radius:20px;padding:0 22px 0 13px;gap:18px">${calm(icon, 56, tone)}<span class="h3" style="font-size:26px;flex:1">${title}</span><span class="small" style="font-size:19px">Module ${n}</span></div>`
asstR.push({
  id: 'course',
  cues: [['a10', { 1: 'Evaluation', 2: 'Quality', 3: 'Structured', 4: 'Retrieval', 5: 'guardrails' }]],
  bg: ground(GLOWV.blue, { mx: 50, my: 46 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:${RX}px;top:196px;width:640px;font-size:54px">The ideas come<br>from one course.</div>
    <div class="abs p" data-b="0" data-o="2" style="left:${RX}px;top:328px;width:${RW + 20}px;font-size:22px">Generative AI for Engineers: From Prompts to AI Agents</div>
    ${modV(1, 0, 'target', 'gold', 3, 'Evaluation')}${modV(2, 1, 'clipboard-check', 'rose', 4, 'Quality gate')}${modV(3, 2, 'list-checks', 'violet', 5, 'Structured output')}${modV(4, 3, 'file-search', 'blue', 9, 'Retrieval')}${modV(5, 4, 'shield-check', 'green', 12, 'Guardrails')}`,
})

// ------------------------------------------------------------------ 10. the close
const wayV = (b, top, icon, tone, title, line) => `<div class="abs row" data-b="${b}" data-fx="left" style="left:${RX}px;top:${top}px;gap:22px">${calm(icon, 84, tone)}<div><div class="h3" style="font-size:33px">${title}</div><div class="p" style="margin-top:5px;font-size:23px;color:var(--blue2)">${line}</div></div></div>`
asstR.push({
  id: 'end',
  cues: [['a11', { 1: 'Ask', 2: 'Learn', 3: 'have' }]],
  bg: ground(GLOWV.deep, { mx: 50, my: 42 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:${RX}px;top:204px;width:640px;font-size:74px">It is live.<br>Try it.</div>
    ${wayV(1, 418, 'bot-message-square', 'blue', 'Ask it something', 'gennoor.com/automation/ai-assistant')}
    ${wayV(2, 536, 'graduation-cap', 'violet', 'Learn to build one', 'gennoor.com/studio/genai-eng')}
    ${wayV(3, 654, 'calendar-days', 'green', 'Have one built', 'gennoor.com/contact')}
    <div class="abs" data-b="3" data-o="4" data-fx="fade" style="left:${RX}px;top:786px">${img('logo', 'width:190px')}</div>`,
})

window.SHOWS = { ...(window.SHOWS || {}), 'assistant-reel': { scenes: asstR } }
