/*
  The film about GennoorCare, the assistant on the website: one question, followed from the door to the answer.
  About a minute and a half, then a closing picture that stays for YouTube's own boxes.

  Every fact is in src/data/assistant-poc.ts, and the two quoted answers are the assistant's own. It says "this is what
  can be built", never "this is what you will build": the course has its own projects (owner, 15 December 2026).

  The first scene is the opening picture, and (with the captions off) the YouTube thumbnail. In the last scene the right
  side is left to YouTube: a video box over the window (from 700, 150: 496 x 279) and the round Subscribe button over
  the ring (from 1018, 478: 150 across). Both are put on in YouTube Studio; here they are pictures, so nothing looks missing.
*/
const asst = []
/** An icon tile as on the website now: a soft wash of its colour and the drawing in that colour. No shine (owner, 14 November 2026). */
const TONE = { blue: '#7cc0ff', green: '#5fdcab', violet: '#b3a4ff', rose: '#ff9db4', gold: '#ffc86a', ink: '#a9b8d6' }
const calm = (name, size = 64, tone = 'blue') => `<span style="display:inline-grid;place-items:center;flex:none;width:${size}px;height:${size}px;border-radius:28%;background:color-mix(in srgb, ${TONE[tone]} 15%, #0b1226);border:1px solid color-mix(in srgb, ${TONE[tone]} 34%, transparent)"><svg viewBox="0 0 24 24" style="width:50%;height:50%;fill:none;stroke:${TONE[tone]};stroke-width:${size > 100 ? 1.3 : 1.7};stroke-linecap:round;stroke-linejoin:round">${ART.icons[name] || ''}</svg></span>`
const ask = (text, style = '') => `<div class="bubble a" style="border-radius:22px 22px 6px 22px;font-size:20px;padding:15px 20px;${style}">${text}</div>`
const said = (text, style = '') => `<div class="bubble q" style="border-radius:22px 22px 22px 6px;font-size:20px;padding:15px 20px;${style}">${text}</div>`
const chatTop = `<div class="bar" style="height:54px;font-size:16px;color:var(--text)">${'<i style="width:30px;height:30px;display:inline-flex">' + mark(30, false) + '</i>'}<span>GennoorCare</span></div>`
const win = (w, h, inner) => `<div class="win" style="width:${w}px;height:${h}px">${chatTop}<div style="padding:24px">${inner}</div></div>`
const stepHead = (n, title, line) => `
    <div class="abs" data-b="0" data-fx="fade" style="left:84px;top:74px;font:650 17px/1 var(--body);color:var(--blue2)">${n} of 6</div>
    <div class="abs h1" data-b="0" data-o="1" style="left:82px;top:104px;width:1000px;font-size:54px">${title}</div>
    <div class="abs p" data-b="0" data-o="2" style="left:84px;top:174px;width:900px;font-size:22px">${line}</div>`
const row = (k, v, good = true, w = 560) => `<div class="card row" style="width:${w}px;height:74px;padding:0 26px;border-radius:18px;justify-content:space-between"><span class="p" style="font-size:22px">${k}</span><span class="row" style="font:650 22px/1 var(--display)">${good ? '<i class="tick" style="width:24px;height:24px"></i>' : ''}${v}</span></div>`
const QUESTION = 'We are 40 people in finance<br>and need AI training'

// ------------------------------------------------------------------ 0. the opening picture, and the thumbnail
asst.push({
  id: 'open',
  cues: [['a01', {}]],
  bg: ground(GLOW.blue, { mx: 40, my: 45 }),
  fg: `
    <div class="abs h1" data-b="0" data-fx="none" style="left:76px;top:150px;width:660px;font-size:88px;line-height:1.02">It promised<br>a call <span style="color:var(--gold)">nobody</span><br>would make.</div>
    <div class="abs h3" data-b="0" data-fx="none" style="left:80px;top:470px;width:560px;font-size:31px;color:var(--soft);font-weight:500">How we built an AI assistant that checks its answers</div>
    <div class="abs" data-b="0" data-fx="none" style="left:764px;top:142px">${win(430, 400, `<div style="display:flex;justify-content:flex-end">${ask('I’m trying to book a call')}</div><div style="margin-top:22px">${said('We will arrange for this shortly.')}</div><div class="row" style="margin-top:34px;gap:14px"><span style="width:38px;height:38px;border-radius:50%;background:#f0527a;display:grid;place-items:center;font:700 24px/1 var(--body)">&times;</span><span style="font:650 24px/1.2 var(--display);color:#ff9db4">Not true</span></div>`)}</div>
    <div class="abs" data-b="0" data-fx="none" style="left:80px;top:606px">${img('logo', 'width:170px')}</div>`,
})

// ------------------------------------------------------------------ 1. what went wrong
asst.push({
  id: 'wrong',
  cues: [['a02', { 1: 'helpful', 2: 'not', 3: 'every' }]],
  bg: ground(GLOW.violet, { mx: 50, my: 50 }),
  fg: `
    <div class="abs h1 center nowrap" data-b="1" style="left:0;width:1280px;top:150px;font-size:72px">It sounded helpful.</div>
    <div class="abs h1 center nowrap" data-b="2" style="left:0;width:1280px;top:248px;font-size:72px;color:#ff9db4">It was not true.</div>
    <div class="abs row" data-b="3" style="left:0;width:1280px;top:420px;justify-content:center;gap:24px">${calm('clipboard-check', 84, 'green')}<span class="h2" style="font-size:40px">Now every answer is checked first.</span></div>`,
})

// ------------------------------------------------------------------ 2. one question
asst.push({
  id: 'question',
  cues: [['a03', { 1: 'We', 2: 'need' }]],
  bg: ground(GLOW.deep, { mx: 50, my: 50 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:82px;top:210px;width:480px;font-size:68px">Follow one question.</div>
    <div class="abs" data-b="0" data-o="2" data-fx="right" style="left:640px;top:120px">${win(540, 440, '')}</div>
    <div class="abs" data-b="1" data-fx="pop" style="left:760px;top:216px">${ask(QUESTION, 'font-size:25px;padding:20px 26px')}</div>
    <div class="abs row seq" data-b="2" data-o="5" data-fx="none" data-gap=".2" data-delay=".5" style="left:674px;top:370px;gap:10px">${[0, 1, 2].map(() => '<i style="width:13px;height:13px;border-radius:50%;background:#7d8cab"></i>').join('')}</div>`,
})

// ------------------------------------------------------------------ 3. the guard
asst.push({
  id: 'guard',
  cues: [['a04', { 1: 'guard', 2: 'Tricks', 3: 'floods' }]],
  bg: ground(GLOW.green, { mx: 60, my: 50 }),
  fg: `${stepHead('Step 1', 'It checks the door', 'The AI model is not even asked when something is wrong.')}
    <div class="abs" data-b="1" data-fx="pop" style="left:150px;top:330px">${calm('shield-check', 168, 'green')}</div>
    <div class="abs" data-b="2" style="left:520px;top:326px">${row('Is someone trying to change its rules?', 'No', true, 660)}</div>
    <div class="abs" data-b="3" style="left:520px;top:424px">${row('Is someone sending hundreds of questions?', 'No', true, 660)}</div>`,
})

// ------------------------------------------------------------------ 4. saved answers, then our own pages
const sheet = (b, o, x, title, n, hit) => `<div class="abs card ${hit ? 'lit' : ''}" data-b="${b}" data-o="${o}" style="left:${x}px;top:${hit ? 314 : 336}px;width:250px;height:${hit ? 270 : 226}px;padding:24px">
    <div class="h3" style="font-size:22px">${title}</div>${Array.from({ length: n }, (_, i) => `<i style="display:block;height:9px;border-radius:9px;margin-top:${i ? 13 : 24}px;width:${[100, 86, 94, 62, 78][i]}%;background:${hit && i < 3 ? 'rgba(124,192,255,.75)' : 'rgba(255,255,255,.15)'}"></i>`).join('')}</div>`
asst.push({
  id: 'pages',
  cues: [['a05', { 1: 'already', 2: 'own', 3: 'Not' }]],
  bg: ground(GLOW.blue, { mx: 50, my: 60 }),
  fg: `${stepHead('Steps 2 and 3', 'It reads our own pages', 'It looks for a saved answer first. A repeated first question does not need the AI model.')}
    ${sheet(2, 0, 84, 'Courses', 4, false)}${sheet(2, 2, 364, 'Training for teams', 5, true)}${sheet(2, 4, 644, 'Automation', 4, false)}
    <div class="abs card row" data-b="1" data-fx="fade" style="left:944px;top:336px;width:252px;height:96px;padding:0 20px;gap:16px">${calm('history', 52, 'violet')}<div><div class="small">Saved answer?</div><div class="h3" style="margin-top:5px">Not yet</div></div></div>
    <div class="abs card row" data-b="3" data-fx="fade" style="left:944px;top:466px;width:252px;height:96px;padding:0 20px;gap:16px">${calm('globe', 52, 'ink')}<div><div class="small">The internet?</div><div class="h3" style="margin-top:5px">Never</div></div></div>`,
})

// ------------------------------------------------------------------ 5. the form
asst.push({
  id: 'form',
  cues: [['a06', { 1: 'Who', 2: 'What', 3: 'offer' }]],
  bg: ground(GLOW.violet, { mx: 55, my: 55 }),
  fg: `${stepHead('Step 4', 'It fills in a form', 'Fixed fields, so every part can be checked.')}
    <div class="abs" data-b="0" data-o="3" data-fx="pop" style="left:150px;top:330px">${calm('list-checks', 168, 'violet')}</div>
    <div class="abs" data-b="1" style="left:520px;top:282px">${row('Who is asking', 'A team of 40', true, 660)}</div>
    <div class="abs" data-b="2" style="left:520px;top:378px">${row('What they need', 'AI training', true, 660)}</div>
    <div class="abs" data-b="3" style="left:520px;top:474px">${row('One offer from our list', 'Training for your team', true, 660)}</div>`,
})

// ------------------------------------------------------------------ 6. the check
asst.push({
  id: 'gate',
  cues: [['a07', { 1: 'promise', 2: 'price', 3: 'subject', 4: 'written' }]],
  bg: ground(GLOW.green, { mx: 55, my: 55 }),
  fg: `${stepHead('Step 5', 'Plain code checks it', 'Before the visitor sees a word.')}
    <div class="abs" data-b="0" data-o="3" data-fx="pop" style="left:150px;top:330px">${calm('clipboard-check', 168, 'rose')}</div>
    <div class="abs" data-b="1" style="left:520px;top:256px">${row('Any promise?', 'None', true, 660)}</div>
    <div class="abs" data-b="2" style="left:520px;top:350px">${row('Any price?', 'None', true, 660)}</div>
    <div class="abs" data-b="3" style="left:520px;top:444px">${row('Off the subject?', 'No', true, 660)}</div>
    <div class="abs row" data-b="4" style="left:522px;top:548px;gap:16px">${calm('repeat', 50, 'gold')}<span class="h3" style="font-size:24px">Breaks a rule? It is written again.</span></div>`,
})

// ------------------------------------------------------------------ 7. the answer
asst.push({
  id: 'answer',
  cues: [['a08', { 1: 'one', 2: 'next' }]],
  bg: ground(GLOW.deep, { mx: 50, my: 50 }),
  fg: `
    <div class="abs" data-b="0" data-fx="fade" style="left:84px;top:200px;font:650 17px/1 var(--body);color:var(--blue2)">Step 6 of 6</div>
    <div class="abs h1" data-b="0" data-o="1" style="left:82px;top:232px;width:460px;font-size:60px">One answer.<br>One next step.</div>
    <div class="abs" data-b="0" data-fx="fade" style="left:620px;top:84px">${win(576, 530, `<div style="display:flex;justify-content:flex-end">${ask(QUESTION)}</div>`)}</div>
    <div class="abs" data-b="1" style="left:644px;top:262px;width:520px"><div class="p" style="font-size:21px;color:var(--text)">We offer customized live AI training built around your finance team’s work and needs. It can be done online or at your office.</div></div>
    <div class="abs card row" data-b="2" data-fx="pop" style="left:644px;top:392px;width:528px;height:104px;padding:0 22px;gap:18px">${calm('presentation', 58, 'violet')}<div><div class="h3" style="font-size:21px">Training for your team</div><div class="small" style="margin-top:5px;font-size:16px">Live training built around your work</div></div></div>
    <div class="abs pill" data-b="2" data-o="4" data-fx="pop" style="left:644px;top:524px">Pick a time for a call</div>`,
})

// ------------------------------------------------------------------ 8. the test
asst.push({
  id: 'test',
  cues: [['a09', { 1: 'twenty', 2: 'mark' }]],
  bg: ground(GLOW.gold, { mx: 50, my: 50 }),
  fg: `
    <div class="abs h1" data-b="0" style="left:82px;top:128px;width:560px;font-size:60px">The same test,<br>after a change.</div>
    <div class="abs" data-b="1" data-fx="pop" style="left:82px;top:300px;font:650 190px/1 var(--display);letter-spacing:-.05em;color:var(--gold)">27</div>
    <div class="abs h3" data-b="1" data-o="2" style="left:88px;top:506px;font-size:28px;color:var(--soft)">questions, every answer marked</div>
    <div class="abs seq" data-b="2" data-fx="none" data-delay="0" data-gap=".055" style="left:690px;top:142px;width:500px;display:grid;grid-template-columns:repeat(6,1fr);gap:18px">
      ${Array.from({ length: 27 }, () => '<span class="card" style="height:66px;border-radius:16px;display:grid;place-items:center"><i class="tick" style="width:28px;height:28px"></i></span>').join('')}</div>`,
})

// ------------------------------------------------------------------ 9. the course
const mod = (b, k, icon, tone, n, title) => `<div class="abs card" data-b="${b}" style="left:${84 + k * 226}px;top:292px;width:208px;height:262px;padding:26px 22px">${calm(icon, 76, tone)}<div class="small" style="margin-top:26px;font-size:16px">Module ${n}</div><div class="h3" style="margin-top:8px;font-size:23px">${title}</div></div>`
asst.push({
  id: 'course',
  cues: [['a10', { 1: 'Evaluation', 2: 'Quality', 3: 'Structured', 4: 'Retrieval', 5: 'guardrails' }]],
  bg: ground(GLOW.blue, { mx: 50, my: 55 }),
  fg: `
    <div class="abs h1 nowrap" data-b="0" style="left:82px;top:92px;font-size:58px">The ideas come from one course.</div>
    <div class="abs p" data-b="0" data-o="2" style="left:84px;top:172px;font-size:24px">Generative AI for Engineers: From Prompts to AI Agents</div>
    ${mod(1, 0, 'target', 'gold', 3, 'Evaluation')}${mod(2, 1, 'clipboard-check', 'rose', 4, 'Quality gate')}${mod(3, 2, 'list-checks', 'violet', 5, 'Structured output')}${mod(4, 3, 'file-search', 'blue', 9, 'Retrieval')}${mod(5, 4, 'shield-check', 'green', 12, 'Guardrails')}`,
})

// ------------------------------------------------------------------ 10. the closing picture
const way = (b, y, icon, tone, title, line) => `<div class="abs row" data-b="${b}" data-fx="left" style="left:84px;top:${y}px;gap:22px">${calm(icon, 76, tone)}<div><div class="h3" style="font-size:29px">${title}</div><div class="p" style="margin-top:6px;font-size:20px;color:var(--blue2)">${line}</div></div></div>`
asst.push({
  id: 'end',
  cues: [['a11', { 1: 'Ask', 2: 'Learn', 3: 'have' }]],
  bg: ground(GLOW.deep, { mx: 50, my: 45 }),
  fg: `
    <div class="abs h1 nowrap" data-b="0" style="left:82px;top:74px;font-size:56px">It is live. Try it.</div>
    ${way(1, 180, 'bot-message-square', 'blue', 'Ask it something', 'gennoor.com/automation/ai-assistant')}
    ${way(2, 296, 'graduation-cap', 'violet', 'Learn to build one', 'gennoor.com/studio/genai-eng')}
    ${way(3, 412, 'calendar-days', 'green', 'Have one built: book a call', 'gennoor.com/contact')}
    <div class="abs" data-b="3" data-o="4" data-fx="fade" style="left:84px;top:556px">${img('logo', 'width:190px')}</div>
    <div class="abs" data-b="0" data-o="3" data-fx="fade" style="left:700px;top:150px"><div class="win" style="width:496px;height:279px">${chatTop}<div style="padding:20px 24px"><div style="display:flex;justify-content:flex-end">${ask('Can you build a chatbot<br>for our website?', 'font-size:18px;padding:12px 18px')}</div><div style="margin-top:14px">${said('Yes, we can build a working proof of concept chatbot for your website’s process.', 'font-size:17px;padding:11px 16px')}</div></div></div></div>
    <div class="abs" data-b="0" data-o="5" data-fx="fade" style="left:1018px;top:478px;width:150px;height:150px;display:grid;place-items:center">${mark(130)}</div>`,
})

window.SHOWS = { ...(window.SHOWS || {}), assistant: { scenes: asst } }
