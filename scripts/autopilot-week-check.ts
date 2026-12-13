/**
 * The weekly plan (owner, 13 December 2026): "i need variety and planning and everything automated but follow the
 * rules". Runs the planner, the rule check and the publishing order on made-up data, with a pretend LinkedIn.
 *
 *   npx tsx scripts/autopilot-week-check.ts          must end with ALL OK
 *
 * No secret, no network, nothing is posted.
 */
import { tick, planWeek, type Deps } from '@/lib/autopilot/engine'
import { zonedToUtc } from '@/lib/autopilot/time'
import { DEFAULT_CONFIG, emptyState, type State, type TargetKey } from '@/lib/autopilot/types'
import { ENDINGS, SHAPES, nextEnding, nextPageType, nextProfileType, nextShape, repeatsPost, textSimilarity, type Catalogue } from '@/lib/autopilot/weekly'
import { PARTNER_LINE, lastLookRules, postProblems, repostLineProblems } from '@/lib/writing-rules'
import { plainForLinkedIn, toBold } from '@/lib/linkedin-format'
import { TIER_LINE } from '@/components/ClaudePartner'
import { FACT_SHEET, PARTNER_SERVICES, careerSubjects, missingRecord } from '@/data/autopilot-record'
import { cleanRecord, recordSubjects } from '@/lib/autopilot/record'
import { applyFilters, postRows, summarise } from '@/lib/autopilot/analysis'
import { EXISTING, fetchUdemyCourses, isNew, mergeSeen, parseUdemyPage, udemyUrl } from '@/lib/autopilot/discover'

let failed = 0
const ok = (name: string, pass: boolean, detail = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`); if (!pass) failed++ }
const at = (date: string, hhmm: string) => zonedToUtc(date, hhmm, 'Asia/Kolkata')

// ---- 1. The kinds take turns
const all = ['courses', 'partner', 'career', 'news'] as const
const seq: string[] = []
for (let i = 0; i < 60; i++) seq.push(nextProfileType(seq, [...all])!)
ok('no two profile posts of the same kind in a row', seq.every((t, i) => i === 0 || t !== seq[i - 1]), seq.slice(0, 12).join(' '))
ok('news is at most one post in any three in a row', seq.every((_, i) => seq.slice(i, i + 3).filter(t => t === 'news').length <= 1))
const count = (t: string) => seq.filter(x => x === t).length
ok('courses and the partner network come up most', count('courses') >= count('career') && count('partner') >= count('career') && count('courses') > count('news'), all.map(t => `${t} ${count(t)}`).join(', '))
ok('every kind comes up', all.every(t => count(t) > 0))
ok('with only courses and news, they alternate and news stays at one in three', (() => { const s: string[] = []; for (let i = 0; i < 9; i++) { const n = nextProfileType(s, ['courses', 'news']); if (n) s.push(n) } return s.every((t, i) => i === 0 || t !== s[i - 1]) })())
const pg: string[] = []
for (let i = 0; i < 6; i++) pg.push(nextPageType(pg, ['course', 'lab', 'new-course'])!)
ok('the page turns between a new course, a course and a lab', pg.every((t, i) => i === 0 || t !== pg[i - 1]) && new Set(pg).size === 3, pg.join(' '))

// ---- 1b. Different shapes, and no repeats
const shapes: string[] = [], endings: string[] = []
for (let i = 0; i < 20; i++) { shapes.push(nextShape(shapes, false)); endings.push(nextEnding(endings)) }
ok('no two posts in a row open the same way, and every opening comes up', shapes.every((x, i) => i === 0 || x !== shapes[i - 1]) && new Set(shapes).size === Object.keys(SHAPES).length - 1, shapes.slice(0, 6).join(' '))
ok('a story from a class is never asked for while the record holds no class', !shapes.includes('class-story') && nextShape(['tension', 'question', 'lesson', 'what-id-do'], true) === 'class-story')
ok('no two posts in a row end the same way, and some have no call to action', endings.every((x, i) => i === 0 || x !== endings[i - 1]) && endings.includes('none') && Object.keys(ENDINGS).length === 3)
const A = 'I passed AI-500 in October. The hardest part was not the agents, it was the evaluation of each step and the tracing that shows what went wrong.'
ok('the same post told again is caught', !!repeatsPost(`${A} Try it this week.`, [A]) && textSimilarity(A, A) === 1)
ok('a different post is not', repeatsPost('Claude Code changed how my team reviews pull requests: shorter reviews, clearer comments, fewer back and forth messages.', [A]) === null)

// ---- 2. The rules, checked by code
const FACTS = [...FACT_SHEET, 'I built the course "AI-103 Azure AI Apps and Agents" in the Gennoor Learning Studio: 64 lessons, 12 hands-on labs.', 'The offer now: 40% off on the course page.'].join('\n')
const GOOD = `27 Microsoft exams taught me one thing about AI-103.\n\nThe labs matter more than the slides.\n\nSo I built my AI-103 course around 12 hands-on labs.\nRight now it is 40% off.\n\nLink in the first comment.\n\nWhich lab would you start with?\n\n#AI103 #AzureAI`
ok('a plain post in my voice, with facts from the sheet, passes', postProblems(GOOD, { voice: 'I', facts: FACTS }).length === 0, postProblems(GOOD, { voice: 'I', facts: FACTS }).join(' | '))
const has = (text: string, re: RegExp, o: Partial<Parameters<typeof postProblems>[1]> = {}) => postProblems(text, { voice: 'I', facts: FACTS, ...o }).some(p => re.test(p))
ok('bold letters are caught', has(`${toBold('27 Microsoft exams')} taught me one thing.\n\nI built it.\n\n#AI103 #AzureAI`, /bold/))
ok('◆ and 💡 are caught', has(GOOD.replace('The labs', '💡 The labs'), /symbol/) && has(GOOD.replace('So I', '◆ So I'), /symbol/))
ok('180 words or more is caught', has(`I passed AI-103.\n\n${'word '.repeat(185)}\n\n#AI103 #AzureAI`, /words/))
ok('one hashtag, or four, is caught', has(GOOD.replace(' #AzureAI', ''), /hashtags/) && has(GOOD.replace('#AzureAI', '#AzureAI #A #B'), /hashtags/))
ok('a link in the post is caught', has(GOOD.replace('Link in the first comment.', 'https://gennoor.com/studio/ai-103'), /link/i))
ok('a made-up number is caught', has(GOOD.replace('40% off', '60% off'), /not in the facts: 60/))
ok('"free" is caught', has(GOOD.replace('Right now it is 40% off.', 'Grab it free.'), /free/))
ok('a paraphrased partner line is caught, the exact one passes', has(`${GOOD}\nWe are an official Claude Partner Network member.`, /word for word/) && !has(GOOD.replace('Link in', `${PARTNER_LINE}\n\nLink in`), /word for word/))
ok('the profile must speak as "I"', has(GOOD.replace(/\b(I|my|me)\b/g, 'we'), /speak as "I"/))
ok('the page must speak as "we"', has(GOOD, /The page speaks as "we"/, { voice: 'we' }))
ok('a news post must say what I would do', has(GOOD, /what I would do/, { news: true }) && !has(`${GOOD.replace('Which lab', 'Here is what I would do: start with one lab. Which lab')}`, /what I would do/, { news: true }))
ok('a weak first line is caught', has(`Excited to share my AI-103 course!\n\nI built it.\n\n#AI103 #AzureAI`, /first line is weak/))
ok('a question opens a post only when the shape asks for one', has(`Why do agents fail AI-500 labs?\n\nI built it.\n\n#AI500 #AzureAI`, /first line is weak/) && !has(`Why do agents fail AI-500 labs?\n\nI built it.\n\n#AI500 #AzureAI`, /first line is weak/, { questionOpening: true }))
ok('the repost line is one plain "we" line', repostLineProblems('Our founder on why labs beat slides.').length === 0 && repostLineProblems('I loved this.').length > 0 && repostLineProblems('Read it #AI').length > 0)
ok('plainForLinkedIn takes the styling out and keeps three hashtags', (() => { const p = plainForLinkedIn(`${toBold('Hook')}\n\n◆ point\n💡 idea\n**bold**\n\n#AI103 #AzureAI #ClaudeCode #Extra`); return p === 'Hook\n\n- point\nidea\nbold\n\n#AI103 #AzureAI #ClaudeCode' && plainForLinkedIn(p) === p })())
ok('the partner line is the site\'s own words', PARTNER_LINE === TIER_LINE)
ok('the last look lets "I" through on the profile and an offer from the facts on a course post', !/speaks in the first person singular/.test(lastLookRules('LinkedIn post', { voice: 'I', offers: true })) && /NOT in the facts/.test(lastLookRules('LinkedIn post', { voice: 'I', offers: true })) && /first person singular/.test(lastLookRules('LinkedIn post')))
ok('the fact sheet has the record and nothing private', FACT_SHEET.length >= 5 && FACT_SHEET.every(f => !/@|\+\d{6}/.test(f)) && FACT_SHEET.some(f => f.includes(PARTNER_LINE)))
ok('career and partner subjects exist from stored data', careerSubjects().length >= 5 && PARTNER_SERVICES.every(p => p.facts.includes(PARTNER_LINE) && !!p.link))
ok('without the Udemy token, the token is asked for; with it, Udemy is not mentioned', missingRecord('no-token').some(m => /UDEMY_INSTRUCTOR_TOKEN/.test(m)) && !missingRecord('ok').some(m => /Udemy/.test(m)))
ok('the fact sheet says 3 active Claude certifications (Credly)', FACT_SHEET.some(f => /3 active Claude certifications/.test(f)) && !FACT_SHEET.some(f => /4 Claude/.test(f)))

// ---- 2b. The courses are found, not listed by hand
ok('a Udemy course link is kept, made whole and tidy', udemyUrl('/course/ai-103-azure/') === 'https://www.udemy.com/course/ai-103-azure/' && udemyUrl('https://udemy.com/course/AI-500') === 'https://www.udemy.com/course/ai-500/')
ok('any other link from Udemy is refused', [ 'https://evil.example/course/x/', 'http://www.udemy.com/course/x/', 'https://www.udemy.com.evil.io/course/x/', 'javascript:alert(1)', 'https://www.udemy.com/user/someone/', '//evil.example/course/x' ].every(u => udemyUrl(u) === null))
const page1 = parseUdemyPage({ results: [
  { id: 101, title: 'AI-103 Azure AI Apps and Agents', url: '/course/ai-103/', is_published: true, headline: 'Build agents\u0000 on Azure' },
  { id: 102, title: 'Claude Code for teams', url: '/course/claude-code/', is_published: false },
  { id: 'x', title: 'no id' }, { id: 103, title: '' }, { id: 104, title: 'Evil', url: 'https://evil.example/course/x/' },
], next: 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page=2' })
ok('Udemy\'s answer is read as untrusted data', page1.courses.length === 3 && page1.courses[0].url === 'https://www.udemy.com/course/ai-103/' && !page1.courses[0].headline!.includes('\u0000') && page1.courses[2].url === null && page1.courses[2].published === false)
ok('a published course is available, an unpublished one is on the way', page1.courses[0].published && !page1.courses[1].published)
ok('the next page is followed only on Udemy\'s Instructor API', !!page1.next && parseUdemyPage({ results: [], next: 'https://evil.example/instructor-api/v1/taught-courses/courses/' }).next === null)
const seen1 = mergeSeen([{ key: 'studio-ai-103', source: 'studio', title: 'A', status: 'available' }], {}, '2026-12-13')
ok('the first time a source is read, its courses are not called new', seen1.courses[0].firstSeen === EXISTING && !isNew(seen1.courses[0], '2026-12-13'))
const seen2 = mergeSeen([{ key: 'studio-ai-103', source: 'studio', title: 'A', status: 'available' }, { key: 'studio-new', source: 'studio', title: 'B', status: 'upcoming' }], seen1.seen, '2026-12-20')
ok('a course that appears later is on the way, then new on the day it comes out', seen2.courses[1].firstSeen === '2026-12-20' && !isNew(seen2.courses[1], '2026-12-20') && (() => { const s3 = mergeSeen([{ key: 'studio-new', source: 'studio', title: 'B', status: 'available' }], seen2.seen, '2027-01-10'); return isNew(s3.courses[0], '2027-01-10') && !isNew(s3.courses[0], '2027-02-10') })())
ok('Udemy, once its token is set, does not call all its old courses new', mergeSeen([{ key: 'udemy-101', source: 'udemy', title: 'U', status: 'available' }], seen1.seen, '2026-12-21').courses[0].firstSeen === EXISTING)

// ---- 2c. My record: what the owner types in the admin centre
const rec = cleanRecord({ entries: [
  { id: 'tr000001', kind: 'training', title: 'A two-day Copilot Studio training for a team of 40 in Mumbai', date: '2026-11-20', topic: 'Copilot Studio', exam: 'AB-731' },
  { id: 'ce000001', kind: 'certification', title: 'Microsoft Certified: Agentic AI Business Solutions Architect', date: '2026-11-28', issuer: 'Microsoft' },
  { id: 'ce000002', kind: 'certification', title: 'Older one', issuer: 'Other' },
  { id: 'up000001', kind: 'upcoming', title: 'Claude for analysts', detail: 'Spreadsheets, reports and data checks with Claude', where: 'udemy', date: '2027-02-01' },
  { id: 'mi000001', kind: 'milestone', title: 'I spoke at a university AI week on agents', date: '2026-10-02' },
  { id: 'pa000001', kind: 'training', title: 'A paused training', active: false },
] }, '2026-12-13')
const mine = recordSubjects(rec, '2026-12-13')
ok('a training becomes a career post that the "class I taught" opening can use', mine.trainings.length === 1 && mine.trainings[0].key === 'training-tr000001' && mine.trainings[0].facts.join(' ').includes('team of 40') && mine.trainings[0].facts.some(f => /Linked exam: AB-731/.test(f)))
ok('a paused entry is kept but not used', !JSON.stringify(mine).includes('A paused training'))
ok('the newest certification leads, and is "what is new in my work"', mine.lead[0].title.includes('Agentic AI') && mine.recentWork.some(w => /Recent: .*Agentic AI.*November 2026/.test(w)) && !mine.recentWork.some(w => w.includes('Older one')))
ok('a milestone is a fact and a career post', mine.lead.some(l => l.key === 'milestone-mi000001') && mine.factSheet.some(f => f.includes('university AI week')))
ok('an upcoming course is a course post in my voice and a page post in ours', /I am building a new course on Udemy: "Claude for analysts"/.test(mine.courses[0].facts[0]) && /planned for February 2027/.test(mine.courses[0].facts[0]) && /We are building/.test(mine.pageNew[0].facts[0]) && mine.pageNew[0].key === 'new-upcoming-mine-up000001')
ok('a key stays the same when the words change', recordSubjects(cleanRecord({ entries: rec.entries.map(e => ({ ...e, title: `${e.title} (edited)` })) }), '2026-12-20').trainings[0].key === mine.trainings[0].key)
const facts2c = [...FACT_SHEET, ...mine.trainings.flatMap(c => c.facts)].join('\n')
const TRAINING_POST = `40 people, two days, one Copilot Studio agent each.\n\nThat was my last training in Mumbai.\n\nI ask every team to build before they read.\n\n#CopilotStudio #AzureAI`
ok('a number from a training typed in My record passes the fact check', postProblems(TRAINING_POST, { voice: 'I', facts: facts2c }).length === 0, postProblems(TRAINING_POST, { voice: 'I', facts: facts2c }).join(' | '))
ok('and is caught without it', postProblems(TRAINING_POST, { voice: 'I', facts: FACT_SHEET.join('\n') }).some(p => /not in the facts: 40/.test(p)))
ok('once a training is in use, the email stops asking for trainings, and points to My record when it does', !missingRecord('ok', 1).some(m => /Trainings/.test(m)) && missingRecord('ok', 0).some(m => /Admin centre, Autopilot, My record/.test(m)))

// ---- 2d. The analysis page counts what the plan holds
{
  const T = (status: string, urn?: string) => ({ status, at: '2026-12-01T03:00:00Z', attempts: 1, ...(urn ? { urn } : {}) })
  const days: any[] = [
    { date: '2026-12-01', researchAttempts: 0, slots: [
      { id: 'a', date: '2026-12-01', at: '', kind: 'post', weekend: false, status: 'done', regens: 0, stream: 'profile', postType: 'courses', subject: { key: 'k', title: 'AI-103', facts: [] }, targets: { member: T('done', 'urn:li:share:7400000000000000001'), organization: T('done', 'urn:li:share:7400000000000000002') } },
      { id: 'b', date: '2026-12-01', at: '', kind: 'post', weekend: false, status: 'held', regens: 0, stream: 'page', postType: 'lab', targets: { organization: T('held') } },
    ] },
    { date: '2026-12-09', researchAttempts: 0, slots: [
      { id: 'c', date: '2026-12-09', at: '', kind: 'post', weekend: false, status: 'skipped', regens: 0, stream: 'profile', postType: 'news', targets: { member: T('skipped'), organization: T('skipped') } },
      { id: 'd', date: '2026-12-09', at: '', kind: 'post', weekend: false, status: 'done', regens: 0, topic: { title: 'Old daily', angle: '', sources: [] }, targets: { organization: T('done', 'urn:li:ugcPost:7400000000000000003'), member: T('done', 'urn:li:share:7400000000000000004') } },
    ] },
  ]
  const comments = [{ postId: '7400000000000000001', as: 'member' as const, others: 2 }, { postId: '7400000000000000001', as: 'member' as const }, { postId: '7400000000000000003', as: 'organization' as const }, { postId: '9999999999', as: 'member' as const }]
  const rows = postRows(days, comments)
  ok('one row for each account a post was meant for', rows.length === 7)
  ok('the page reposting the profile is a repost; the old daily profile reshare is a reshare', rows.find(r => r.id === 'a:page')!.repost && !rows.find(r => r.id === 'a:profile')!.repost && rows.find(r => r.id === 'd:profile')!.repost && rows.find(r => r.id === 'd:profile')!.postType === 'daily')
  ok('comments are counted on the post they belong to, "and 2 others" included', rows.find(r => r.id === 'a:profile')!.comments === 4 && rows.find(r => r.id === 'd:page')!.comments === 1 && rows.find(r => r.id === 'a:page')!.comments === 0 && rows.find(r => r.id === 'b:page')!.comments === null)
  const f = applyFilters(rows, { from: '2026-12-01', to: '2026-12-14', account: 'profile', postType: 'all', status: 'all' })
  ok('the filters narrow by account, type and status', f.length === 3 && applyFilters(rows, { from: '', to: '', account: 'all', postType: 'news', status: 'skipped' }).length === 2 && applyFilters(rows, { from: '2026-12-05', to: '', account: 'all', postType: 'all', status: 'all' }).length === 4)
  const sm = summarise(rows, '2026-12-01', '2026-12-14')
  ok('the tiles and the weekly chart add up to the same total', sm.posted + sm.planned + sm.held + sm.skipped === sm.total && sm.perWeek.reduce((n, w) => n + w.posted + w.planned + w.notPosted, 0) === sm.total && sm.perWeek.length === 3 && sm.perWeek[0].week === "2026-11-30", JSON.stringify(sm.perWeek))
  ok('posted, held and skipped are told apart', sm.posted === 4 && sm.held === 1 && sm.skipped === 2 && sm.comments === 5)
}

// ---- 3. The week, planned and published, with a pretend LinkedIn
const CAT: Catalogue = {
  factSheet: FACT_SHEET,
  career: careerSubjects(),
  courses: [{ key: 'studio-ai-103', title: 'AI-103', facts: ['I built the course "AI-103 Azure AI Apps and Agents" in the Gennoor Learning Studio: 64 lessons, 12 hands-on labs.', 'The offer now: 40% off on the course page.'], link: { label: 'AI-103', url: 'https://gennoor.com/studio/ai-103' } }],
  partner: PARTNER_SERVICES,
  pageCourse: [{ key: 'studio-ai-103', title: 'AI-103', facts: ['We built the course "AI-103 Azure AI Apps and Agents": 64 lessons, 12 hands-on labs.'], link: { label: 'AI-103', url: 'https://gennoor.com/studio/ai-103' } }],
  pageLab: [{ key: 'lab-1', title: 'Build an agent', facts: ['In our course "AI-103" there is a hands-on lab: "Build an agent".'] }],
  pageNew: [],
  missing: ['Your Udemy courses'],
}
const PAGE_GOOD = 'One lab, one working agent, one afternoon.\n\nWe built "Build an agent" into our AI-103 course.\n\nLink in the first comment.\n\n#AI103 #AzureAI'
const NEWS_GOOD = `A bank let an agent approve small loans.\n\nHere is what I would do: start with one task and a person who checks it.\n\nWhich task would you hand over first?\n\n#AIAgents #AzureAI`

function harness() {
  const store: { s: State } = { s: { ...emptyState(), config: { ...DEFAULT_CONFIG } } }
  const w = { now: at('2026-12-13', '05:00'), published: [] as { id: string; t: TargetKey; reshareOf?: string }[], alerts: [] as string[], texts: {} as Record<string, string>, bad: 0, n: 0, research: 0 }
  const d: Deps = {
    now: () => w.now,
    load: async () => JSON.parse(JSON.stringify(store.s)),
    save: async s => { store.s = JSON.parse(JSON.stringify(s)) },
    sleep: async () => {},
    research: async () => { w.research++; return [{ title: 'A bank lets an agent approve small loans', angle: 'A bank let an agent approve small loans.', date: '2026-12-13', facts: ['A bank let an AI agent approve small loans (Reuters).'], sources: [{ title: 'Reuters', url: 'https://example.com/r' }] }] },
    generate: async ({ slot }) => {
      w.n++
      const id = `d${w.n}`
      const text = w.bad-- > 0 ? `${toBold('Big news')} 💡 everyone should read this.\n\n#A` : slot.stream === 'page' ? PAGE_GOOD : slot.postType === 'news' ? NEWS_GOOD : GOOD
      w.texts[id] = text
      return { draftId: id, text, verdict: 'pass', notes: [] }
    },
    draft: async id => ({ text: w.texts[id], publishedAs: [] }),
    approve: async () => {},
    publish: async (id, t, o) => { w.published.push({ id, t, reshareOf: o.reshareOf }); return { urn: `urn:${id}:${t}` } },
    tokens: async () => ({ organization: { ok: true, days: 30 }, member: { ok: true, days: 30 } }),
    alert: async subject => { w.alerts.push(subject) },
    catalogue: async () => CAT,
  }
  return { store, w, d }
}

async function week() {
  // Udemy, asked with the token, page by page; no token, no question
  const calls: { url: string; auth: string }[] = []
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push({ url, auth: String((init?.headers as Record<string, string>)?.Authorization || '') })
    const body = calls.length === 1 ? { results: [{ id: 1, title: 'One', url: '/course/one/', is_published: true }], next: 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page=2' } : { results: [{ id: 2, title: 'Two', url: '/course/two/', is_published: true }], next: null }
    return new Response(JSON.stringify(body), { status: 200 })
  }) as unknown as typeof fetch
  const got = await fetchUdemyCourses('tok', fake)
  ok('the Udemy courses are read with the token, every page', got?.length === 2 && calls.length === 2 && calls.every(c => c.auth === 'bearer tok'))
  ok('without a token Udemy is not asked', (await fetchUdemyCourses(undefined, fake)) === null && calls.length === 2)
  let threw = false
  try { await fetchUdemyCourses('bad', (async () => new Response('no', { status: 401 })) as unknown as typeof fetch) } catch { threw = true }
  ok('a refused token is an error, so the last list found is used', threw)

  let h = harness()
  // An old daily plan for today, with the page's news still to go out.
  h.store.s.days['2026-12-13'] = { date: '2026-12-13', researchedAt: 'x', researchAttempts: 1, slots: [{ id: '2026-12-13-1', date: '2026-12-13', at: at('2026-12-13', '09:30').toISOString(), kind: 'post', weekend: true, status: 'planned', genAttempts: 0, regens: 0, updatedAt: 'x', targets: { organization: { status: 'pending', at: 'x', attempts: 0 } } }] }
  await tick(h.d)
  const s = h.store.s
  const days = Object.values(s.days).filter(x => x.weekly)
  const slots = days.flatMap(x => x.slots.filter(sl => sl.stream))
  ok('seven days are planned ahead', days.length === 7, days.map(x => x.date).join(' '))
  ok('the profile posts 4 times in the week', slots.filter(x => x.stream === 'profile').length === 4)
  // Today is a Sunday, the last day of last week: from Monday, the new week has the page's two own posts.
  const pageNext = slots.filter(x => x.stream === 'page' && x.date >= '2026-12-14')
  ok('the page posts 2 times a week of its own (no new course to announce)', pageNext.length === 2 && !pageNext.some(x => new Date(`${x.date}T12:00:00Z`).getUTCDay() === 0), pageNext.map(x => x.date).join(' '))
  ok('and 3 times when there is a new course', await (async () => { const h3 = harness(); h3.d.catalogue = async () => ({ ...CAT, pageNew: [{ key: 'up-x', title: 'X', facts: ['We are building a new course, "X". It comes in January.'] }] }); h3.store.s.config.week = { ...h3.store.s.config.week, aheadDays: 14 }; await planWeek(h3.d, h3.store.s, h3.w.now); return Object.values(h3.store.s.days).flatMap(x => x.slots).filter(x => x.stream === 'page' && x.date >= '2026-12-14' && x.date <= '2026-12-20').length === 3 })())
  ok('the old daily news for today does not go out', s.days['2026-12-13'].slots[0].status === 'skipped' && s.days['2026-12-13'].slots[0].targets.organization?.status === 'skipped')
  const prof = slots.filter(x => x.stream === 'profile').sort((a, b) => a.at.localeCompare(b.at))
  ok('no two profile posts of the same kind in a row', prof.every((x, i) => i === 0 || x.postType !== prof[i - 1].postType), prof.map(x => x.postType).join(' '))
  ok('each profile post: my profile first, the page reposts 90 minutes later', prof.every(x => x.targets.member && x.targets.organization && Date.parse(x.targets.organization.at) - Date.parse(x.targets.member.at) === 90 * 60_000))
  ok('a page post goes to the page only', slots.filter(x => x.stream === 'page').every(x => x.targets.organization && !x.targets.member))
  ok('every post but news knows its subject and facts now', slots.every(x => x.postType === 'news' ? !x.subject : !!x.subject?.facts.length))
  ok('you are asked once for what is missing', h.w.alerts.filter(a => /needs a few facts/.test(a)).length === 1)
  await tick(h.d)
  ok('a second tick plans nothing twice and does not ask again', Object.values(h.store.s.days).flatMap(x => x.slots).length === slots.length + 1 && h.w.alerts.filter(a => /needs a few facts/.test(a)).length === 1)

  // Monday's profile post: drafted, checked, published; the page reposts it.
  const mon = prof.find(x => x.date === '2026-12-14')!
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const monNow = () => h.store.s.days['2026-12-14'].slots.find(x => x.id === mon.id)!
  ok('Monday\'s post is drafted ahead and passes the rules', monNow().status === 'ready', `${monNow().status} ${monNow().reason || ''}`)
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('my profile posts at its time, the page waits', h.w.published.length === 1 && h.w.published[0].t === 'member')
  h.w.now = at('2026-12-14', '10:01'); await tick(h.d)
  const rep = h.w.published.find(p => p.t === 'organization')
  ok('then the page reposts my post', !!rep && rep.reshareOf === `urn:${monNow().draftId}:member`)
  ok('and the slot is done', monNow().status === 'done')
  ok('the post was drafted with this week\'s market as context, an opening and an ending', (monNow().context?.length || 0) === 1 && !!monNow().shape && !!monNow().ending)

  // Tuesday writes the same words again: rewritten, and held when it keeps repeating
  h.w.now = at('2026-12-15', '05:00'); await tick(h.d)
  const tue = h.store.s.days['2026-12-15'].slots.find(x => x.stream === 'profile')!
  ok('a post that repeats last post\'s words is held, not posted', tue.status === 'held' && /repeat/i.test(tue.reason || ''), tue.reason)
  ok('and it was asked to open differently from Monday', tue.shape !== monNow().shape)

  // A post that breaks the rules is rewritten, and held if it keeps breaking them.
  h = harness(); h.w.bad = 1
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m2 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  ok('a restyled draft is rewritten until it passes', m2.status === 'ready' && m2.regens === 1, `${m2.status} regens ${m2.regens}`)
  h = harness(); h.w.bad = 10
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m3 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  ok('a draft that keeps breaking the rules is held, not posted', m3.status === 'held' && /bold|symbol|hashtag/.test(m3.reason || ''), m3.reason)
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('and nothing goes out', h.w.published.length === 0)

  // An edit that breaks a rule after the draft passed is caught as it goes out.
  h = harness()
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m4 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  h.w.texts[m4.draftId!] = GOOD.replace('40% off', '70% off')
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('a post edited to break a rule is held as it goes out', h.w.published.length === 0 && h.store.s.days['2026-12-14'].slots.find(x => x.id === m4.id)!.targets.member?.status === 'held')

  // A news post finds its story on the day.
  h = harness()
  await tick(h.d)
  const news = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.postType === 'news')
  if (news) {
    h.w.now = new Date(Date.parse(news.at) - 3 * 3600_000); await tick(h.d)
    const n = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.id === news.id)!
    ok('a news post gets a story on its day and passes', h.w.research === 1 && !!n.topic && n.status === 'ready', `${n.status} ${n.reason || ''}`)
  } else ok('a news post is in the first week', false)

  // The old daily plan is still there for anyone who switches back.
  h = harness(); h.store.s.config.plan = 'daily'
  ok('switching the plan back to daily plans no weekly posts', (await planWeek(h.d, h.store.s, h.w.now)) === 0)
}

week().then(() => {
  console.log(failed ? `\n${failed} FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
})
