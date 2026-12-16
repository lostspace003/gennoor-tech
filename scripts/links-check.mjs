/**
 * Links open in the same tab, only those in the chat open a new one, and the chat stays (owner, 16 December 2026).
 * The rule: src/lib/same-tab.ts.
 *   GENNOORBOT_READONLY=true npx next dev -p 3111     (in another terminal)
 *   node scripts/links-check.mjs [folder for pictures]
 * The assistant's answer is made up here: no model is asked and nothing is saved.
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
const ANSWER = { chatId: 'made-up', reply: 'We offer live AI training built around your team. Read [about training](/training), or write to [admin@gennoor.com](mailto:admin@gennoor.com).', next: 'book', offer: { title: 'Training for your team', url: '/services/training', kind: 'training', what: 'Live training built around your work, online or at your office.' }, ask: { question: 'Where should it be held?', options: ['Online', 'At our office'] } }

for (const width of [1366, 390]) {
  const ctx = await browser.createBrowserContext()
  const prepare = async (page) => {
    page.on('pageerror', (e) => ok('no page error', false, e.message))
    await page.setViewport({ width, height: width > 600 ? 768 : 800 })
  }
  const page = await ctx.newPage()
  await prepare(page)
  await page.evaluateOnNewDocument(() => localStorage.setItem('gennoor.theme.choice', 'light|4102444800000'))
  await page.setRequestInterception(true)
  page.on('request', (r) => r.url().endsWith('/api/gennoorcare') ? r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(ANSWER) }) : r.continue())
  const go = async (p) => { await page.goto(`${base}${p}`, { waitUntil: 'networkidle2', timeout: 180000 }).catch(() => {}); await wait(1500) }
  /** Press a link the way a person does, and say what happened: the new tab's address, or '' when none opened. */
  const press = async (find) => {
    const was = page.url()
    const opened = new Promise((r) => { const t = setTimeout(() => { ctx.off('targetcreated', f); r(null) }, 5000); const f = (x) => { if (x.type() === 'page') { clearTimeout(t); ctx.off('targetcreated', f); r(x) } }; ctx.on('targetcreated', f) })
    const found = await page.evaluate((js) => { const a = new Function(`return ${js}`)(); if (!a) return false; a.click(); return true }, find)
    const target = await opened
    const tab = target && await target.page()
    if (tab) { await tab.waitForFunction(() => location.href !== 'about:blank', { timeout: 60000 }).catch(() => {}) }
    return { found, tab, to: tab ? tab.url().replace(base, '') : '', stayed: page.url() === was }
  }
  const visible = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((a) => a.offsetParent)`

  await go('/training')
  for (const [name, sel] of [['a link in the page', 'main a[href^="/"]:not([href^="/training"]), .animate-page-enter a[href^="/"]:not([href^="/training"])'], ['a link in the foot', 'footer a[href^="/"]:not([href^="/training"])']]) {
    const r = await press(visible(sel))
    ok(`${width}: ${name} opens in the same tab`, r.found && !r.tab && !r.stayed, page.url().replace(base, '')); await r.tab?.close(); await go('/training')
  }
  if (width > 600) {
    const r = await press(visible('aside a[href^="/"]:not([href^="/training"]), nav a[href^="/"]:not([href^="/training"])'))
    ok(`${width}: a row of the menu too`, r.found && !r.tab && !r.stayed, page.url().replace(base, '')); await r.tab?.close(); await go('/training')
  }
  {
    // A link written with target="_blank" (the articles have hundreds): to another site, and to a file of ours
    const add = (href) => `(() => { const a = document.createElement('a'); a.href = '${href}'; a.target = '_blank'; document.querySelector('#main-content').append(a); return a })()`
    for (const [name, href] of [['a link to another site', 'https://example.com/'], ['a file of ours', '/robots.txt']]) {
      const r = await press(add(href))
      ok(`${width}: ${name}, written with _blank, opens in the same tab`, r.found && !r.tab && page.url().endsWith(href), page.url()); await r.tab?.close(); await go('/training')
    }
  }
  const same = await page.evaluate(() => { const a = document.createElement('a'); a.href = '#here'; a.textContent = 'x'; document.body.append(a); a.click(); const m = document.createElement('a'); m.href = 'mailto:a@b.c'; m.addEventListener('click', (e) => e.preventDefault()); document.body.append(m); m.click(); return [a.target, m.target] })
  ok(`${width}: a place on the same page, and a mail address, open no tab`, same.every((x) => !x))

  // the chat
  const chat = (p = page) => p.evaluate(() => ({ open: !!document.querySelector('.gcare-field'), said: document.querySelectorAll('[data-mine]').length, launcher: document.querySelector('button[aria-label*="hat with Buzz"]')?.getAttribute('aria-label') || '' }))
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('gennoorcare:open')))
  await wait(500); if (out) await page.screenshot({ path: `${out}/chat-open-${width}.png` })
  await page.type('.gcare-field', 'We are 40 people and need AI training'); await page.keyboard.press('Enter'); await wait(1200)
  if (out) await page.screenshot({ path: `${out}/chat-answer-${width}.png` })
  const box = await page.evaluate(() => { const b = document.querySelector('[role=dialog][aria-label^="Buzz,"]').getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)] })
  console.log(`      the window is ${box.join(' x ')}`)
  for (const [name, sel] of [['the card', 'a[href="/services/training"]'], ['a link in the words', 'a[href="/training"]'], ['"Pick a time"', 'a[href="/contact#book"]']]) {
    const r = await press(`document.querySelector('[role=dialog][aria-label^="Buzz,"] ${sel.replace(/"/g, '\\"').replace(/\\"/g, '"')}')`)
    const c = await chat()
    ok(`${width}: chat, ${name}: a new tab, this page stays`, r.found && r.to && r.stayed, r.to)
    ok(`${width}: chat, after ${name} the chat is still open with its words`, c.open && c.said === 1)
    if (r.tab && name === 'the card') {
      await prepare(r.tab)
      await r.tab.waitForFunction(() => document.querySelector('.gcare-field') || /Continue/.test(document.querySelector('button[aria-label*="hat with Buzz"]')?.getAttribute('aria-label') || ''), { timeout: 60000 }).catch(() => {})
      const n = await chat(r.tab)
      ok(`${width}: the new tab has the chat too`, n.said === 1 || /Continue/.test(n.launcher), n.open ? 'open' : n.launcher)
    }
    if (name !== '"Pick a time"') await r.tab?.close()
    else {
      await page.bringToFront()
      await page.keyboard.press('Escape'); await wait(300)
      const away = await chat(); ok(`${width}: the line (or Escape) puts it away and keeps it`, !away.open && /Continue/.test(away.launcher))
      await go('/about'); const next = await chat()
      ok(`${width}: the next page has it`, next.said === 1 || /Continue/.test(next.launcher))
      await page.evaluate(() => window.dispatchEvent(new CustomEvent('gennoorcare:open'))); await wait(400)
      ok(`${width}: opened again, the words are there`, (await chat()).said === 1)
      await page.evaluate(() => document.querySelector('button[title="End the chat"]').click()); await wait(800)
      const gone = await chat(), other = await chat(r.tab)
      ok(`${width}: the cross ends it, here and in the other tab`, !gone.open && !/Continue/.test(gone.launcher) && !other.open && !/Continue/.test(other.launcher))
      ok(`${width}: nothing of it is left in the browser`, await page.evaluate(() => localStorage.getItem('gcare.chat') === null))
      await r.tab?.close()
    }
  }
  await ctx.close()
}
await browser.close()
console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
process.exit(bad ? 1 : 0)
