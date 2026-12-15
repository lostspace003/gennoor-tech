/**
 * The 30-day LinkedIn plan (src/lib/social/plan-posts.ts, plan.ts, infographic.ts), with made-up services and a
 * made-up clock. Nothing is drawn, posted or sent.
 *   npx tsx scripts/plan-check.ts
 */
import { PLAN, PLAN_FIRST, PLAN_LAST } from '../src/lib/social/plan-posts'
import { LEAD_MS, MAX_TRIES, draftIdOf, leadMs, freshOpening, planDates, planLooks, planTick, recentPictureIds, tooClose, usableNews, type NewsItem, type PlanDeps } from '../src/lib/social/plan'
import { LEVELS, LOOKS, LOOP_STEPS, levelsScene, loopScene, pictureBrief, quotedWords } from '../src/lib/social/infographic'
import { cleanFirstComment } from '../src/lib/social/first-comment'
import { postProblems } from '../src/lib/writing-rules'
import { plainForLinkedIn } from '../src/lib/linkedin-format'
import type { Draft } from '../src/lib/social/studio'

let bad = 0
const is = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'WRONG'} ${what}${ok ? '' : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}
const ist = (s: string) => new Date(`${s.replace(' ', 'T')}:00+05:30`)
const day = (p: { at: string }) => p.at.slice(0, 10)

// ---- The plan itself ----------------------------------------------------------------------------------------------
is('28 posts', PLAN.length, 28)
is('ids are unique', new Set(PLAN.map(p => p.id)).size, PLAN.length)
is('one post a day at most', new Set(PLAN.map(day)).size, PLAN.length)
is('every time is India time and parses', PLAN.filter(p => !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+05:30$/.test(p.at) || !Number.isFinite(Date.parse(p.at))).map(p => p.id), [])
is('in date order, inside the plan', PLAN.every((p, i) => day(p) >= PLAN_FIRST && day(p) <= PLAN_LAST && (!i || p.at > PLAN[i - 1].at)), true)
is('no post on 25 December or 1 January', PLAN.filter(p => ['2026-12-25', '2027-01-01'].includes(day(p))).length, 0)
is('nothing on 5 January (a carousel of the owner\'s is booked)', PLAN.filter(p => day(p) === '2027-01-05').length, 0)
const problems = PLAN.map(p => [p.id, postProblems(plainForLinkedIn(p.text), { voice: 'I', facts: p.text, hasLink: true })] as const).filter(([, x]) => x.length)
is('every post passes the writing rules as written', problems, [])
is('every first comment is clean and links only to gennoor.com or the owner\'s Microsoft Learn transcript', PLAN.filter(p => cleanFirstComment(p.firstComment).error || !(p.firstComment.match(/https:\/\/\S+/g) || []).length || (p.firstComment.match(/https:\/\/\S+/g) || []).some(u => !['gennoor.com', 'learn.microsoft.com'].includes(new URL(u).hostname))).map(p => p.id), [])
is('no post or comment says "free"', PLAN.filter(p => /\bfree\b/i.test(p.text + p.firstComment)).map(p => p.id), [])
is('every picture names its words in double quotes', PLAN.filter(p => !p.style.startsWith('gif') && quotedWords(p.picture).length < 3).map(p => p.id), [])
is('the page reposts at most once a week', (() => { const weeks = new Map<string, number>(); for (const p of PLAN.filter(x => x.page)) { const d = new Date(`${day(p)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); const k = d.toISOString().slice(0, 10); weeks.set(k, (weeks.get(k) || 0) + 1) } return [...weeks.values()].every(n => n === 1) })(), true)
is('four page reposts', PLAN.filter(p => p.page).length, 4)
is('two GIFs drawn by code', PLAN.filter(p => p.style.startsWith('gif')).map(p => p.id), ['04-levels-gif', '16-agent-steps-gif'])

// ---- The words and the GIFs ---------------------------------------------------------------------------------------
is('quoted words, each once', quotedWords('Title "A B" then "C" and "A B" again, "  " empty'), ['A B', 'C'])
const texts = (s: Record<string, unknown>) => (s.elements as { text?: string }[]).map(e => e.text).filter(Boolean).join(' | ')
is('levels GIF carries every level', LEVELS.every(([lv, role]) => texts(levelsScene()).includes(lv) && texts(levelsScene()).includes(role)), true)
is('loop GIF carries every step', LOOP_STEPS.every(s => texts(loopScene()).includes(s)), true)
is('scenes stay within the renderer\'s limits', [levelsScene(), loopScene()].every(s => (s.elements as unknown[]).length <= 60 && (s.width as number) * (s.height as number) <= 1920 * 1080 && (s.duration as number) <= 15), true)
const loopPost = PLAN.find(p => p.id === '16-agent-steps-gif')!.text
is('the loop GIF says what the post says (steps 1 to 7 named)', ['plan', 'tool', 'enough', 'sources', 'check'].every(w => loopPost.toLowerCase().includes(w)), true)

// ---- Fresh, not repetitive (owner, 15 December 2026) --------------------------------------------------------------
{
  const byTime = [...PLAN].sort((a, b) => a.at.localeCompare(b.at))
  const looks = planLooks()
  is('no two posts in a row have the same format', byTime.slice(1).filter((p, i) => p.format === byTime[i].format).map(p => p.id), [])
  const pics = byTime.filter(p => looks[p.id])
  is('every picture post has a look, and no two picture posts in a row share one', [pics.every(p => LOOKS[p.style as 'clean' | 'notebook'].includes(looks[p.id])), pics.slice(1).filter((p, i) => looks[p.id] === looks[pics[i].id]).map(p => p.id)], [true, []])
  is('every look is used', new Set(Object.values(looks)).size, 7)
  is('the brief carries its look and still the rules', [pictureBrief('x "A"', 'clean', 'navy').includes('deep navy background'), pictureBrief('x "A"', 'clean', 'navy').includes('spelled exactly')], [true, true])
  is('no two posts open alike', byTime.flatMap((p, i) => byTime.slice(i + 1).filter(q => tooClose(p.text.split('\n')[0], q.text.split('\n')[0])).map(q => `${p.id}~${q.id}`)), [])
  is('too close: half the longer words the same', [tooClose('Microsoft shipped Foundry agents inside Copilot', 'Foundry agents shipped inside Copilot today'), tooClose('Microsoft shipped Foundry agents inside Copilot', 'I failed my first exam in 2022')], [true, false])
  is('the reviewer sees the last two pictures before a post', recentPictureIds(byTime[3]), [draftIdOf(byTime[2]), draftIdOf(byTime[1])])
}

// ---- News --------------------------------------------------------------------------------------------------------
const now = ist('2026-12-15 14:30')
is('news: only known publishers, https, dated in the last two weeks', usableNews([
  { title: 'Foundry thing', date: '2026-12-14', what: 'x', url: 'https://devblogs.microsoft.com/foundry/x' },
  { title: 'Old', date: '2026-11-20', what: 'x', url: 'https://learn.microsoft.com/a' },
  { title: 'Future', date: '2026-12-20', what: 'x', url: 'https://learn.microsoft.com/a' },
  { title: 'Plain http', date: '2026-12-14', what: 'x', url: 'http://learn.microsoft.com/a' },
  { title: 'Look-alike', date: '2026-12-14', what: 'x', url: 'https://microsoft.com.evil.example/a' },
  { title: 'Blog', date: '2026-12-13', what: 'x', url: 'https://example.com/microsoft.com' },
  { title: 'Claude', date: '2026-12-12', what: 'x', url: 'https://www.anthropic.com/news/y' },
], now).map(n => n.title), ['Foundry thing', 'Claude'])

// ---- The tick, with made-up services -------------------------------------------------------------------------------
function site(o: { pictureFails?: boolean; opening?: string; news?: NewsItem[]; auto?: boolean } = {}) {
  let clock = now
  const looked: string[][] = []
  const drafts: Draft[] = [], alerts: string[] = [], quiet = new Set<string>(['2026-12-15']), drawn: string[] = [], saved: string[][] = []
  const deps: PlanDeps = {
    now: () => clock,
    drafts: async () => drafts.map(d => JSON.parse(JSON.stringify(d))),
    create: async d => { drafts.unshift(JSON.parse(JSON.stringify(d))) },
    mutate: async (id, fn) => { const d = drafts.find(x => x.id === id); if (d) fn(d) },
    facts: async () => ['I am a Microsoft Certified Trainer.'],
    news: async () => o.news || [],
    opening: async () => o.opening || '',
    ownPicture: async postId => { drawn.push(draftIdOf(PLAN.find(p => p.id === postId)!)); looked.push([postId]); return o.pictureFails ? null : Buffer.from(`png ${postId}`) },
    saveImage: async (id, png) => { saved.push([id, png.toString()]) },
    gif: async () => ({ gif: 'R0lG', seconds: 13, scene: {} }),
    saveGif: async (id) => { const d = drafts.find(x => x.id === id); if (d) d.motion = { scene: {}, seconds: 13 } },
    alert: async (s) => { alerts.push(s) },
    quiet: async dates => { const n = dates.filter(d => !quiet.has(d)).length; dates.forEach(d => quiet.add(d)); return n },
    auto: async () => o.auto ?? true,
  }
  return { deps, drafts, alerts, quiet, drawn, looked, saved, at: (s: string) => { clock = ist(s) } }
}

async function main() {
{
  // The owner's choice (15 December 2026): the plan makes drafts and never schedules unless he turns it on.
  const s = site({ auto: false })
  const r = await planTick(s.deps)
  const d = s.drafts[0]
  is('switch off: the post is made with its picture and first comment, as a draft, not scheduled', [d.id, d.status, d.scheduled, d.plan?.state, d.firstComment === PLAN[0].firstComment, d.hasImage], ['plan-01-patterns', 'draft', undefined, 'ready', true, true])
  is('switch off: its suggested time is in its name', /suggested for Wed 16 Dec, 9:00 AM/.test(d.topic), true)
  is('switch off: the autopilot keeps every day it had', [...s.quiet], ['2026-12-15'])
  is('switch off: the run says it is ready to schedule', r.some(x => x.startsWith('01-patterns: ready to schedule')), true)
  await planTick(s.deps)
  is('switch off: a made draft is not made again, the next one is', s.drafts.map(x => x.id), ['plan-02-four-ways', 'plan-01-patterns'])
  // He then turns the switch on: the drafts already made are scheduled for their own times, a set-aside one is not.
  s.drafts.find(x => x.id === 'plan-02-four-ways')!.plan!.state = 'failed'
  s.deps.auto = async () => true
  const r2 = await planTick(s.deps)
  const one = s.drafts.find(x => x.id === 'plan-01-patterns')!
  is('switch on later: a draft made earlier is scheduled for its time, approved', [one.status, one.scheduled?.at, one.plan?.state], ['approved', '2026-12-16T03:30:00.000Z', 'scheduled'])
  is('switch on later: a failed one is left alone', s.drafts.find(x => x.id === 'plan-02-four-ways')!.scheduled, undefined)
  is('switch on later: the run says so', r2.some(x => x.startsWith('01-patterns: made earlier, now scheduled')), true)
  const broken = site({ auto: false }); broken.deps.auto = async () => { throw new Error('blob down') }
  await planTick(broken.deps)
  is('a switch that cannot be read counts as off', [broken.drafts[0].scheduled, broken.drafts[0].status], [undefined, 'draft'])
}
{
  const s = site()
  const r1 = await planTick(s.deps)
  is('first tick: the autopilot is kept quiet on every plan day from today', [...s.quiet].sort(), ['2026-12-15', ...planDates('2026-12-15')].filter((v, i, a) => a.indexOf(v) === i).sort())
  is('first tick: one post made, the earliest due', s.drafts.map(d => [d.id, d.plan?.state, d.scheduled?.at, d.scheduled?.as]), [['plan-01-patterns', 'scheduled', '2026-12-16T03:30:00.000Z', ['member']]])
  is('the picture is the one drawn ahead of time, nothing is drawn here', s.saved[0], ['plan-01-patterns', 'png 01-patterns'])
  is('it is marked as drawn ahead', s.drafts[0].plan?.picture, 'ahead')
  is('first tick reports it', r1.some(x => x.startsWith('01-patterns: scheduled')), true)
  is('the post keeps its approved words and first comment', [s.drafts[0].text === PLAN[0].text, s.drafts[0].firstComment === PLAN[0].firstComment, s.drafts[0].plain], [true, true, true])
  await planTick(s.deps)
  is('second tick: the next post, with the page repost', s.drafts.find(d => d.id === 'plan-02-four-ways')?.scheduled?.as, ['member', 'organization'])
  is('third tick: nothing more is due within two days', (await planTick(s.deps)).includes('nothing due'), true)
  // The owner cancels one in the Social studio: it is never scheduled again.
  s.drafts.find(d => d.id === 'plan-01-patterns')!.scheduled = undefined
  await planTick(s.deps)
  is('a cancelled post stays cancelled', s.drafts.find(d => d.id === 'plan-01-patterns')!.scheduled, undefined)
  s.at('2026-12-17 10:45')
  for (let i = 0; i < 3; i++) await planTick(s.deps)
  is('two days ahead: the 19 December GIF is made as a GIF', s.drafts.find(d => d.id === draftIdOf(PLAN[3]))?.scheduled?.media, 'gif')
  is('no picture was drawn for the GIF', s.drawn.includes(draftIdOf(PLAN[3])), false)
}
{
  const s = site({ pictureFails: true })
  for (let i = 0; i < MAX_TRIES + 2; i++) await planTick(s.deps)
  const d = s.drafts.find(x => x.id === 'plan-01-patterns')!
  is('a picture with wrong words is never used: not scheduled', [d.scheduled, d.plan?.state, d.plan?.tries], [undefined, 'failed', MAX_TRIES])
  is('the owner is told once', s.alerts.length, 1)
  is('later posts still go ahead once the failed one is set aside', s.drafts.some(x => x.id === 'plan-02-four-ways'), true)
}
{
  const s = site()
  s.at('2026-12-16 09:10')
  await planTick(s.deps)
  is('a post 20 minutes from its time is not made late', s.drafts.some(x => x.id === 'plan-01-patterns'), false)
  is('the lead is two days', LEAD_MS, 48 * 3600_000)
  is('9 to 14 January are made eight days ahead, one extra a day from 1 to 6 January', PLAN.filter(p => leadMs(p) > LEAD_MS).map(p => new Date(Date.parse(p.at) - leadMs(p)).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })), ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'])
  is('15 January keeps two days', leadMs(PLAN.find(p => p.at.startsWith('2027-01-15'))!), LEAD_MS)
}
{
  // On 1 January at 11:00 the 3 January post (two days) and the 9 January post (eight days) are both due: two turns.
  const s = site({ auto: true })
  s.at('2027-01-01 11:00')
  for (let i = 0; i < 4; i++) await planTick(s.deps)
  const made = s.drafts.map(d => d.id)
  is('1 January: the 9 January post is made', made.includes(draftIdOf(PLAN.find(p => p.at.startsWith('2027-01-09'))!)), true)
  is('1 January: the 10 January post is not made yet', made.includes(draftIdOf(PLAN.find(p => p.at.startsWith('2027-01-10'))!)), false)
}
{
  // A draft whose picture the site drew earlier gets the one drawn ahead of time; a posted one is left.
  const s = site({ auto: false })
  await planTick(s.deps); await planTick(s.deps)
  for (const d of s.drafts) d.plan!.picture = undefined
  s.drafts.find(x => x.id === draftIdOf(PLAN[1]))!.published = [{ as: 'member', id: 'urn:li:share:2', at: '2026-12-17T03:30:00Z' } as any]
  s.saved.length = 0
  const r = await planTick(s.deps)
  is('site-drawn picture: replaced by the one drawn ahead', [s.saved.some(x => x[0] === draftIdOf(PLAN[0])), s.drafts.find(x => x.id === draftIdOf(PLAN[0]))!.plan?.picture, r.some(x => x.includes('drawn ahead of time put in'))], [true, 'ahead', true])
  is('site-drawn picture: a posted one is left', s.saved.some(x => x[0] === draftIdOf(PLAN[1])), false)
}
{
  // A draft an earlier version opened with the week's news gets the plan's own words back; a posted one is left.
  const s = site({ auto: false })
  await planTick(s.deps); await planTick(s.deps)
  const a = s.drafts.find(x => x.id === draftIdOf(PLAN[0]))!, b = s.drafts.find(x => x.id === draftIdOf(PLAN[1]))!
  is('a new draft never asks for the news: the plan words are used', [a.text === PLAN[0].text, a.plan?.news], [true, "the plan's own words"])
  a.text = 'Changed by the news.'; a.plan!.news = 'opens from Microsoft Foundry Blog, 2026-12-14: x'
  b.text = 'Changed and posted.'; b.plan!.news = 'opens from X'; b.published = [{ as: 'member', id: 'urn:li:share:1', at: '2026-12-16T03:30:00Z' } as any]
  const r = await planTick(s.deps)
  is('news-changed words: put back to the plan', [s.drafts.find(x => x.id === draftIdOf(PLAN[0]))!.text === PLAN[0].text, r.some(x => x.includes("plan's own words put back"))], [true, true])
  is('news-changed words: a posted one is left as posted', s.drafts.find(x => x.id === draftIdOf(PLAN[1]))!.text, 'Changed and posted.')
}
{
  const item: NewsItem = { title: 'Foundry agents in GitHub Copilot', date: '2026-12-14', what: 'Microsoft made the Foundry plugin generally available.', source: 'Microsoft Foundry Blog', url: 'https://devblogs.microsoft.com/foundry/x' }
  const post = PLAN[0]
  const good = await freshOpening(post, site({ news: [item], opening: 'Microsoft shipped Foundry agents inside GitHub Copilot this week. Part 1 of 5.' }).deps, 'x')
  is('news: the opening changes, the rest stays', [good.text.split('\n\n')[0], good.text.split('\n\n').slice(1).join('\n\n') === post.text.split('\n\n').slice(1).join('\n\n')], ['Microsoft shipped Foundry agents inside GitHub Copilot this week. Part 1 of 5.', true])
  const lost = await freshOpening(post, site({ news: [item], opening: 'Microsoft shipped Foundry agents inside GitHub Copilot this week.' }).deps, 'x')
  is('news: an opening that drops "Part 1 of 5" is not used', lost.text, post.text)
  const link = await freshOpening(post, site({ news: [item], opening: 'Read https://example.com now. Part 1 of 5.' }).deps, 'x')
  is('news: an opening that breaks the rules is not used', link.text, post.text)
  const none = await freshOpening(post, site({ news: [item], opening: '' }).deps, 'x')
  is('news: when it does not fit, the post is kept', none.text, post.text)
  const story = PLAN.find(p => !p.news)!
  const copy = await freshOpening(post, site({ news: [item], opening: `${PLAN[5].text.split('\n')[0]} Part 1 of 5.` }).deps, 'x')
  is('news: an opening that reads like another recent post is not used', [copy.text, copy.note.includes('recent post')], [post.text, true])
  is('personal stories are never changed by the news', (await freshOpening(story, site({ news: [item], opening: 'Anything. Part 1 of 5.' }).deps, 'x')).text, story.text)
}

  // Every still picture is drawn ahead of time and kept with the site; the two GIFs are drawn by code.
  const { existsSync } = await import('fs')
  const stills = PLAN.filter(p => !p.style.startsWith('gif'))
  is('every still post has its picture drawn ahead', stills.filter(p => !existsSync(`plan-pictures/${p.id}.png`)).map(p => p.id), [])
}

main().then(() => {
  console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
  process.exit(bad ? 1 : 0)
})
