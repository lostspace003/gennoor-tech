/**
 * The swipeable cards (PDF, 1080x1350) for the owner's LinkedIn post about the website assistant.
 *   npx next dev -p 3111       (the cards borrow the site's own fonts)
 *   node scripts/linkedin-cards/assistant.mjs <folder>
 * The facts are those of src/data/assistant-poc.ts. No price, no emoji, nothing called "free".
 */
import { createWriteStream, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import PDFDocument from 'pdfkit'

const out = process.argv[2]
if (!out) { console.error('Give a folder.'); process.exit(1) }
mkdirSync(out, { recursive: true })
const puppeteer = (await import('puppeteer').catch(() => import('puppeteer-core'))).default
const face = `data:image/png;base64,${readFileSync('avatars/avatar-2-illustration.png').toString('base64')}`

const me = (t) => `<div class="q">${t}</div>`
const bot = (t) => `<div class="a"><img src="${face}"><p>${t}</p></div>`
const step = (n, title, body, rows, from) => ({ kicker: `Step ${n} of 4`, title, body, art: `<div class="rows">${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, from })

const CARDS = [
  { big: true, kicker: 'An AI assistant, tested', title: 'It promised a phone call nobody would make.', art: me('I’m trying to book a call') + bot('“We will arrange for this shortly.”') },
  { kicker: 'The problem', title: 'It sounded helpful. It was not true.', body: 'Nothing had been noted, and nobody was going to call. An AI model writes what sounds right. Something else has to check that it is right.', art: '<div class="rows"><div><span>Was anything noted?</span><b>No</b></div><div><span>Was anyone going to call?</span><b>No</b></div></div>' },
  step(1, 'It reads before it answers', 'It finds the parts of our own website closest to the question. It does not answer from memory.', [['Asked', 'AI training for 40 people'], ['Reads', 'Up to 5 of our pages']], 'Module 9: Retrieval (RAG)'),
  step(2, 'It fills in a form', 'It does not write whatever it likes: fixed fields, and one offer picked from a list we made.', [['Who', 'A team'], ['Needs', 'AI training'], ['Offer', 'Training for your team']], 'Module 5: Structured output'),
  step(3, 'Plain code checks it', 'Every answer is read before the visitor sees it. If it breaks a rule, it is written again.', [['Any promise?', 'None'], ['Any price?', 'None'], ['On the subject?', 'Yes']], 'Module 4: Quality gate'),
  step(4, 'The same test, every time', 'After a change, the same 27 questions are asked again and every answer is marked.', [['Questions', '27'], ['Answers marked', 'All of them']], 'Module 3: Evaluation'),
  { kicker: 'The same question now', title: 'One true answer, one next step.', art: me('I’m trying to book a call') + bot('“You can pick a time to book a call below.”'), body: 'And the calendar is right under the words.' },
  { big: true, kicker: 'It is live', title: 'Try to trip it up.', body: 'Ask it anything on gennoor.com. Learn to build one in the course, or have one built around your own pages.', art: '<div class="pill">gennoor.com/automation/ai-assistant</div>' },
]

const css = `
 *{box-sizing:border-box;margin:0} .lkcard{width:1080px;height:1350px;padding:96px 88px 84px;display:flex;flex-direction:column;background:radial-gradient(900px 700px at 92% 0%,#d9e8ff 0,transparent 70%),radial-gradient(800px 700px at 0% 100%,#def6ea 0,transparent 70%),#f7f9fd;color:#0c1426;font-family:var(--bf)}
 .k{font-size:31px;font-weight:600;color:#1a56c4} h2{font-family:var(--hf);font-size:82px;line-height:1.07;letter-spacing:-.03em;font-weight:700;margin-top:22px;color:#0c1426} .big h2{font-size:108px}
 .b{font-size:41px;line-height:1.45;color:#3c4860;margin-top:36px} .art{margin:auto 0} .q{margin-left:auto;width:fit-content;max-width:84%;background:#d9e8ff;border-radius:44px 44px 12px 44px;padding:30px 42px;font-size:42px;line-height:1.35}
 .a{display:flex;gap:28px;align-items:center;margin-top:46px;background:#fff;border:2px solid #d5deee;border-radius:40px;padding:38px} .a img{width:104px;height:104px;border-radius:50%;object-fit:cover;object-view-box:inset(5.9% 18.75% 31.6% 18.75%);flex:none} .a p{font-size:44px;line-height:1.35;font-weight:500}
 .rows{background:#fff;border:2px solid #d5deee;border-radius:40px;padding:10px 44px} .rows div{display:flex;justify-content:space-between;gap:30px;padding:34px 0;font-size:39px;border-top:2px solid #e6ecf6} .rows div:first-child{border:0} .rows span{color:#4b5873} .rows b{font-weight:650;text-align:right}
 .pill{width:fit-content;background:#0b63f3;color:#fff;border-radius:99px;padding:32px 46px;font-size:40px;font-weight:600}
 .f{display:flex;justify-content:space-between;align-items:center;font-size:29px;color:#4b5873;padding-top:30px} .f b{color:#0c1426}`
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((f) => existsSync(f))
const b = await puppeteer.launch({ headless: true, ...(chrome ? { executablePath: chrome } : {}) })
const page = await b.newPage()
await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 2 })
await page.goto('http://localhost:3111/automation/ai-assistant', { waitUntil: 'networkidle2', timeout: 180000 })
const fonts = await page.evaluate(() => ({ h: getComputedStyle(document.querySelector('h1')).fontFamily, b: getComputedStyle(document.querySelector('main p, p')).fontFamily }))
const file = path.join(out, 'GennoorCare LinkedIn cards.pdf')
const doc = new PDFDocument({ autoFirstPage: false, info: { Title: 'It promised a phone call nobody would make', Author: 'Gennoor Tech' } })
const done = new Promise((r) => doc.pipe(createWriteStream(file)).on('finish', r))
for (const [i, c] of CARDS.entries()) {
  const html = `<style>${css}</style><div class="lkcard ${c.big ? 'big' : ''}" style='--hf:${fonts.h.replace(/'/g, '"')};--bf:${fonts.b.replace(/'/g, '"')}'><div class="k">${c.kicker}</div><h2>${c.title}</h2>${c.body ? `<div class="b">${c.body}</div>` : ''}<div class="art">${c.art || ''}</div><div class="f"><span>${c.from ? `From the course. ${c.from}` : '<b>Gennoor Tech</b>'}</span><span>${i + 1} / ${CARDS.length}</span></div></div>`
  await page.evaluate((h) => { const o = document.getElementById('lk') || document.documentElement.appendChild(Object.assign(document.createElement('div'), { id: 'lk' })); o.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; o.innerHTML = h }, html)
  await page.evaluate(() => document.fonts.ready)
  const over = await page.evaluate(() => { const c = document.querySelector('#lk .lkcard'); return c.scrollHeight - c.clientHeight })
  if (over > 0) console.log(`Card ${i + 1} is ${over}px too tall`)
  const img = await page.screenshot({ type: 'jpeg', quality: 92, path: path.join(out, `card-${i + 1}.jpg`) })
  doc.addPage({ size: [1080, 1350], margin: 0 }).image(Buffer.from(img), 0, 0, { width: 1080, height: 1350 })
}
doc.end(); await done; await b.close()
console.log(file)
