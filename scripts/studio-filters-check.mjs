/**
 * The Learning Studio page: the shelves, the filters that are always in view, and the address that keeps the choices.
 *   npx next dev -p 3111     (in another terminal)
 *   node scripts/studio-filters-check.mjs [folder for pictures]
 * Reads the real courses; nothing is saved.
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'fs'
const base = process.env.SITE || 'http://localhost:3111'
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const ok = (name, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'}  ${name}${more ? `  (${more})` : ''}`) }
for (const look of ['light', 'dark']) for (const width of [1366, 390]) {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  const at = `${look} ${width}`
  page.on('pageerror', (e) => ok(`${at}: no page error`, false, e.message))
  await page.setViewport({ width, height: width > 600 ? 900 : 844 })
  await page.evaluateOnNewDocument((l) => localStorage.setItem('gennoor.theme.choice', `${l}|4102444800000`), look)
  const go = async (p) => { await page.goto(base + p, { waitUntil: 'networkidle2', timeout: 180000 }).catch(() => {}); await wait(1200) }
  const see = () => page.evaluate(() => {
    const box = document.querySelector('[aria-label="Kind of course"]').parentElement
    return {
      cards: document.querySelectorAll('h4 a[href^="/studio/"]').length,
      shelves: [...document.querySelectorAll('h3')].filter((h) => / courses?$/.test(h.nextElementSibling?.textContent || '')).map((h) => h.textContent),
      chips: [...box.querySelectorAll('[aria-pressed]')].map((b) => [b.textContent.replace(/\s*\d+$/, ''), Number(b.textContent.match(/\d+$/)?.[0])]),
      selects: [...box.querySelectorAll('select')].filter((s) => s.offsetParent).length,
      wide: document.documentElement.scrollWidth > innerWidth, search: location.search,
    }
  })
  const shot = async (n) => { if (!out) return; await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('catalog-top').scrollIntoView() }); await wait(900); await page.screenshot({ path: `${out}/${n}-${look}-${width}.png` }) }
  const pick = async (label, value) => { await page.evaluate((l) => { [...document.querySelectorAll('label')].find((x) => x.querySelector('select') && x.textContent.startsWith(l)).querySelector('select').id = 'pick' }, label); await page.select('#pick', value); await page.evaluate(() => document.getElementById('pick').removeAttribute('id')); await wait(300) }
  await go('/studio')
  const all = await see()
  ok(`${at}: every filter is in view without pressing anything`, all.selects === 5, `${all.selects} lists`)
  ok(`${at}: the chips add up to all courses`, all.chips.slice(1).reduce((n, c) => n + c[1], 0) === all.chips[0][1] && all.cards === Math.min(24, all.chips[0][1]), all.chips.map((c) => c.join(' ')).join(', '))
  ok(`${at}: a heading for each shelf, nothing wider than the screen`, all.shelves.length === all.chips.length - 1 && !all.wide)
  await shot('all')
  await page.evaluate(() => document.querySelectorAll('[aria-label="Kind of course"] button')[1].click()); await wait(300)
  const one = await see()
  ok(`${at}: a chip shows its shelf only`, one.cards === all.chips[1][1] && one.shelves.length === 1 && one.search.includes('shelf='), one.search)
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Clear all filters/.test(b.textContent)).click()); await wait(300)
  await pick('Level', 'Intermediate')
  const mid = await see()
  ok(`${at}: a list narrows the courses and the chips follow`, mid.cards > 0 && mid.cards < all.cards && mid.chips[0][1] === mid.cards, `${mid.cards} courses`)
  await shot('level')
  // Open a course and come back: the same list
  await page.evaluate(() => document.querySelector('h4 a[href^="/studio/"]').click())
  await page.waitForFunction(() => /^\/studio\/./.test(location.pathname), { timeout: 120000 }); await wait(1500)
  // history.back(), as the browser's button does: puppeteer's own goBack waits for a page load that a kept page never has
  await page.evaluate(() => { setTimeout(() => history.back(), 0) }); await wait(500); await page.waitForFunction(() => location.pathname === '/studio', { timeout: 60000 }); await wait(2500)
  const back = await see()
  ok(`${at}: Back from a course brings the same list`, back.cards === mid.cards && back.search === mid.search, back.search)
  await go('/studio?company=Claude'); const claude = await see()
  ok(`${at}: the link from the Claude page opens its courses`, claude.cards > 0 && claude.cards < all.cards && claude.search === '?company=Claude', `${claude.cards}`)
  await go('/studio?company=%3Cb%3Ex&level=nobody'); ok(`${at}: an unknown choice in the address is ignored`, (await see()).cards === all.cards)
  await go('/studio?sort=alpha'); const az = await see(); ok(`${at}: A to Z is one list`, az.cards === all.cards && !az.shelves.length)
  await page.type('input[type=search]', 'ccar'); await wait(400)
  const found = await see(); ok(`${at}: search finds by exam code`, found.cards > 0 && found.cards < all.cards, `${found.cards}`)
  await page.type('input[type=search]', 'zzzz'); await wait(400)
  ok(`${at}: nothing found says so`, await page.evaluate(() => document.body.innerText.includes('No courses match')))
  await ctx.close()
}
await browser.close()
console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
process.exit(bad ? 1 : 0)
