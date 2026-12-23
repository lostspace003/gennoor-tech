/**
 * Pictures of the admin centre and the CRM for the journey film, filled with MADE-UP data (./fixtures.mjs).
 *
 *   npx next dev -p 3111                                   (in another terminal; no real settings needed)
 *   node scripts/show/tour2/admin-shots/capture.mjs <out folder>
 *
 * Nobody signs in and the server is never asked for admin data: as in scripts/contrast-check.mjs --back-office, the
 * browser's question "who is signed in?" is answered with a pretend admin, and every /api/ request (GET or POST, the
 * dashboard asks for its figures by POST) is answered here from the fixtures by its path. Anything that would change
 * something gets { success: true } and reaches nothing. No real lead, learner, comment or payment can be on a picture.
 *
 * For each page: the paper (light) look and the dark look; one picture of the first screen and one of the whole page.
 * CHROME= sets the browser (default /usr/bin/google-chrome), SITE= the address (default http://localhost:3111),
 * ONLY=name,name the pages to take.
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { build } from './fixtures.mjs'

const outDir = process.argv[2] || 'tour2-admin-out'
const base = process.env.SITE || 'http://localhost:3111'
const only = (process.env.ONLY || '').split(',').filter(Boolean)
mkdirSync(outDir, { recursive: true })

const fixture = build(Date.now())
writeFileSync(join(outDir, 'fixtures.json'), JSON.stringify(fixture, null, 1))

// Money is never shown in the films: the "Paid" figure and columns of Learner analytics are taken off the picture
async function noMoney(page) {
  await page.evaluate(() => {
    // The tiles: "Paid" goes, and "On more than one course" with it, so six figures sit in two rows of three
    for (const el of document.querySelectorAll('main div')) {
      const first = (el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : '').trim()
      if (first !== 'Paid' && first !== 'On more than one course') continue
      let tile = el
      while (tile.parentElement && !/\bgrid\b/.test(tile.parentElement.className || '')) tile = tile.parentElement
      if (tile.parentElement) { tile.style.display = 'none'; tile.parentElement.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))' }
    }
    for (const table of document.querySelectorAll('main table')) {
      const heads = [...table.querySelectorAll('thead th')]
      const col = heads.findIndex((th) => /^Paid( for)?$/.test(th.textContent.trim()))
      if (col < 0) continue
      for (const row of table.querySelectorAll('tr')) { const cell = row.children[col]; if (cell) cell.style.display = 'none' }
    }
  })
}
const clickText = (text) => async (page) => {
  await page.evaluate((t) => { const b = [...document.querySelectorAll('main button')].find((x) => x.textContent.trim().startsWith(t)); b?.click() }, text)
  await new Promise((r) => setTimeout(r, 1200))
}

const PAGES = [
  { name: 'dashboard', path: '/admin?days=30', wait: 'Page views by day' },
  { name: 'traffic', path: '/admin/analytics/traffic?days=30', wait: 'Traffic by hour' },
  { name: 'learners', path: '/admin/learners', wait: 'Lessons finished', after: noMoney },
  { name: 'learners-students', path: '/admin/learners', wait: 'Lessons finished', after: async (p) => { await clickText('By student')(p); await noMoney(p) } },
  { name: 'crm-today', path: '/crm/queue', wait: 'They replied' },
  // The Leads page opens on the New step: the step is pressed again so every lead shows
  { name: 'crm-leads', path: '/crm/leads', wait: 'Emailed', after: async (p) => { await p.evaluate(() => document.querySelector('[aria-label="Leads at each step"] button[aria-pressed="true"]')?.click()); await new Promise((r) => setTimeout(r, 1200)) } },
  { name: 'youtube-comments', path: '/admin/youtube-comments', wait: 'Automatic replies' },
  { name: 'student-inbox', path: '/admin/student-inbox', wait: 'Approve and post' },
  { name: 'autopilot', path: '/admin/autopilot', wait: 'Autopilot is ON' },
].filter((p) => !only.length || only.includes(p.name))

const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--font-render-hinting=none', '--hide-scrollbars'] })
const W = 1600, H = 1000, SCALE = 1.5
const problems = []

for (const theme of ['light', 'dark']) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE })
  await page.emulateTimezone('Asia/Kolkata')
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.evaluateOnNewDocument((value) => {
    try {
      localStorage.setItem('gennoor.admin.theme', value)
      sessionStorage.setItem('admin-signin-logged', '1')
    } catch { /* no storage */ }
  }, `${theme}|4102444800000`)
  const missing = new Set()
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    let u
    try { u = new URL(req.url()) } catch { return req.continue() }
    if (u.origin !== new URL(base).origin) return req.continue()
    if (u.pathname === '/api/auth/session') return req.respond(json({ user: { name: 'Admin', email: 'admin@gennoor.com' }, expires: new Date(Date.now() + 86_400_000).toISOString() }))
    if (u.pathname.startsWith('/api/auth/')) return req.respond(json({}))
    if (u.pathname.startsWith('/api/')) {
      const reading = req.method() === 'GET' || req.headers()['x-gn-read'] === '1' || u.pathname === '/api/admin/analytics'
      if (reading) {
        if (!(u.pathname in fixture)) missing.add(`${req.method()} ${u.pathname}`)
        return req.respond(json(fixture[u.pathname] ?? {}))
      }
      return req.respond(json({ success: true }))
    }
    req.continue()
  })
  page.on('pageerror', (e) => problems.push(`${theme}: page error: ${e.message.slice(0, 200)}`))

  for (const p of PAGES) {
    const shot = (kind) => join(outDir, `${p.name}-${theme === 'light' ? 'paper' : 'dark'}-${kind}.png`)
    try {
      await page.setViewport({ width: W, height: H, deviceScaleFactor: SCALE })
      await page.goto(`${base}${p.path}`, { waitUntil: 'networkidle2', timeout: 240_000 })
      await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 90_000 }, p.wait).catch(() => problems.push(`${theme} ${p.name}: "${p.wait}" never appeared`))
      await page.waitForFunction(() => !document.querySelector('.admin-skeleton'), { timeout: 30_000 }).catch(() => problems.push(`${theme} ${p.name}: still loading`))
      // The Next.js badge of `next dev` and anything else that is not the page
      await page.addStyleTag({ content: 'nextjs-portal, [data-nextjs-toast], #__next-build-watcher, [data-next-badge-root] { display: none !important } *, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; caret-color: transparent !important } .recharts-surface, .recharts-wrapper { overflow: visible !important }' })
      await new Promise((r) => setTimeout(r, 2500))
      if (p.after) await p.after(page)
      await page.mouse.move(W - 5, H - 5)
      await new Promise((r) => setTimeout(r, 600))
      const errors = await page.evaluate(() => {
        const text = document.body.innerText
        return ['Could not load', 'could not be read', 'Something went wrong', 'No data', 'Unhandled Runtime Error', 'Pretend Person'].filter((w) => text.includes(w))
      })
      if (errors.length) problems.push(`${theme} ${p.name}: the page says ${errors.map((e) => `"${e}"`).join(', ')}`)
      await page.screenshot({ path: shot('top') })
      // The whole page: the admin centre scrolls inside its frame, so the window is made as tall as the longest part
      const extra = await page.evaluate(() => {
        let most = 0
        for (const el of document.querySelectorAll('main, main *')) {
          const cs = getComputedStyle(el)
          if (!/(auto|scroll)/.test(cs.overflowY)) continue
          const more = el.scrollHeight - el.clientHeight
          if (more > most && el.clientHeight > 300) most = more
        }
        return Math.max(most, document.documentElement.scrollHeight - window.innerHeight)
      })
      await page.setViewport({ width: W, height: Math.min(H + extra + 40, 9000), deviceScaleFactor: SCALE })
      await new Promise((r) => setTimeout(r, 1500))
      await page.screenshot({ path: shot('full') })
      console.log(`ok   ${theme.padEnd(5)} ${p.name} (${H + extra}px tall)`)
    } catch (e) {
      problems.push(`${theme} ${p.name}: ${e.message.slice(0, 200)}`)
      console.log(`FAIL ${theme} ${p.name}: ${e.message.slice(0, 200)}`)
    }
  }
  if (missing.size) console.log(`${theme}: asked for and not in the fixtures: ${[...missing].join(', ')}`)
  await context.close()
}
await browser.close()
writeFileSync(join(outDir, 'problems.txt'), problems.join('\n') || 'none')
console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.join('\n')}` : '\nno problems seen')
