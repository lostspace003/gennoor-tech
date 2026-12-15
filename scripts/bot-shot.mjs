/**
 * Photographs of the assistant's window, talking to the real model, in both looks, on a desktop and on a phone.
 *   GENNOORBOT_READONLY=true npx next dev -p 3111     (in another terminal: nothing is saved, no limit is used)
 *   node scripts/bot-shot.mjs <folder>
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const out = process.argv[2]
const base = process.env.SITE || 'http://localhost:3111'
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (const look of ['light', 'dark']) for (const width of [1366, 390]) {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  await page.evaluateOnNewDocument((l) => localStorage.setItem('gennoor.theme.choice', `${l}|4102444800000`), look)
  await page.setViewport({ width, height: width > 600 ? 768 : 800 })
  await page.goto(`${base}/training`, { waitUntil: 'networkidle2', timeout: 180000 }).catch((e) => console.log(e.message))
  await wait(1500)
  const shot = (n) => page.screenshot({ path: `${out}/${n}-${look}-${width}.png` })
  const idle = async () => { await page.waitForFunction(() => document.querySelector('[aria-busy="false"]'), { timeout: 60000 }); await wait(900) }
  const say = async (t) => { await page.type('.gcare-field', t); await page.keyboard.press('Enter'); await wait(250); await idle() }
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('gennoorcare:open')))
  await wait(600); await shot('1-open')
  await say('When is your next AB 100 course?'); await shot('2-course')
  await say('We are 40 people in finance and need AI training'); await shot('3-team')
  await say('Please ask someone from your team to call me back'); await shot('4-form')
  await page.keyboard.press('Escape'); await wait(300)
  console.log(look, width, 'closed by Escape:', await page.evaluate(() => !document.querySelector('.gcare-field')))
  await ctx.close()
}
await browser.close()
