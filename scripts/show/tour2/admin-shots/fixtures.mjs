/**
 * Made-up data for the admin centre and the CRM, for the pictures of the journey film (scripts/show/tour2).
 * Every name, address, company, number and message here is invented: the people have ordinary made-up names, every
 * address is at example.net (a domain kept for examples), the companies are Microsoft's own sample names (Contoso,
 * Fabrikam, ...). No real lead, learner, comment or payment is ever on these pages, and no money is shown.
 *
 * build(now) answers { "/api/admin/...": body } with dates around `now`, so the pages' "last 30 days" are full.
 */

const DAY = 86_400_000
const IST = 5.5 * 3_600_000

// A small seeded random, so every run draws the same pictures
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }

const PEOPLE = [
  'Priya Nair', 'Daniel Okafor', 'Meera Iyer', 'Lucas Ferreira', 'Aisha Rahman', 'Tomás Alvarez', 'Hannah Becker', 'Rohan Kulkarni',
  'Sofia Rossi', 'Kenji Watanabe', 'Fatima Al-Sayed', 'Arjun Menon', 'Chloe Martin', 'Emeka Obi', 'Ananya Desai', 'Mateo Silva',
  'Grace Thompson', 'Vikram Rao', 'Leila Haddad', 'Oliver Grant', 'Neha Joshi', 'Samuel Mensah', 'Isabel Costa', 'Karan Malhotra',
  'Yuki Tanaka', 'Zara Sheikh', 'Ethan Walker', 'Divya Pillai', 'Noah Fischer', 'Amara Nwosu', 'Laura Novak', 'Aditya Bhat',
  'Mariam Qureshi', 'Jonas Lindqvist', 'Kavya Reddy', 'Pedro Santos', 'Sara Lindgren', 'Imran Siddiqui', 'Elena Petrova', 'Rahul Verma',
  'Nadia Khoury', 'Felix Wagner', 'Shreya Ghosh', 'Marcus Reid', 'Lina Haddad', 'Tariq Aziz', 'Julia Kowalska', 'Siddharth Jain',
  'Hana Sato', 'Diego Morales', 'Ifeoma Eze', 'Owen Hughes', 'Pooja Nambiar', 'Andrea Bianchi', 'Kofi Asante', 'Ishita Kapoor',
  'Ben Carter', 'Lakshmi Sundaram', 'Victor Dubois', 'Rina Patel',
]
const COMPANIES = ['Contoso', 'Fabrikam', 'Northwind Traders', 'Tailwind Traders', 'Adventure Works', 'Woodgrove Bank', 'Litware', 'Proseware',
  'Wide World Importers', 'Relecloud', 'Trey Research', 'Lamna Healthcare', 'Alpine Ski House', 'Fourth Coffee', 'Lucerne Publishing', 'VanArsdel']
const ROLES = ['Data engineer', 'Cloud architect', 'AI engineer', 'Solutions architect', 'L&D manager', 'Head of data', 'Software developer',
  'IT manager', 'ML engineer', 'Product manager', 'Analytics lead', 'Platform engineer']
const COUNTRIES = ['India', 'United Arab Emirates', 'United Kingdom', 'United States', 'Singapore', 'Germany', 'Canada', 'Saudi Arabia', 'Nigeria', 'Australia']
const mail = (name) => `${name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@example.net`

export function build(now = Date.now()) {
  const r = rng(20261223)
  const int = (a, b) => Math.floor(a + r() * (b - a + 1))
  const pick = (a) => a[Math.floor(r() * a.length)]
  const iso = (t) => new Date(t).toISOString()
  const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10)
  const ago = (ms) => iso(now - ms)
  const H = 3_600_000, M = 60_000
  const days = (n) => Array.from({ length: n }, (_, i) => istDay(now - (n - 1 - i) * DAY))
  const last30 = days(30)
  // A gently rising line with a weekly rhythm (quieter weekends)
  const curve = (base, rise, jitter) => Object.fromEntries(last30.map((d, i) => {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay()
    const weekend = wd === 0 || wd === 6 ? 0.72 : 1
    return [d, Math.round((base + rise * i) * weekend * (1 + (r() - 0.5) * jitter))]
  }))
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)

  const out = {}

  // ------------------------------------------------------------------ the Overview and Traffic
  const viewsByDate = curve(4200, 95, 0.18)
  const visitorsByDate = Object.fromEntries(Object.entries(viewsByDate).map(([d, v]) => [d, Math.round(v * 0.34)]))
  const sessionsByDate = Object.fromEntries(Object.entries(viewsByDate).map(([d, v]) => [d, Math.round(v * 0.46)]))
  const views = sum(viewsByDate), visitors = Math.round(sum(visitorsByDate) * 0.82), sessions = sum(sessionsByDate)
  const enquiriesByDate = Object.fromEntries(last30.map((d, i) => [d, int(9, 16) + Math.floor(i / 6)]))
  const enquiryTotal = sum(enquiriesByDate)
  const types = { 'Training enquiry': 0.34, 'Certification prep': 0.2, 'Custom training': 0.15, 'Call booking': 0.13, 'Contact': 0.11, 'Proof of concept': 0.07 }
  const byType = Object.fromEntries(Object.entries(types).map(([k, f]) => [k, Math.round(enquiryTotal * f)]))
  const recentPeople = ['Priya Nair', 'Daniel Okafor', 'Meera Iyer', 'Lucas Ferreira', 'Aisha Rahman', 'Kenji Watanabe', 'Hannah Becker', 'Rohan Kulkarni']
  const recent = recentPeople.map((n, i) => ({ type: Object.keys(types)[i % 6], name: n, email: mail(n), createdAt: ago(i * 5 * H + 40 * M), course: ['AI-103', 'AI-500', 'Claude', 'AI-103', 'Custom', 'AI-500'][i % 6] }))
  const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, views: Math.round(views / 24 * (0.25 + 1.6 * Math.exp(-((h - 12) ** 2) / 30) + 0.5 * Math.exp(-((h - 20) ** 2) / 8))) }))
  out['/api/admin/analytics'] = {
    range: { from: last30[0], to: last30[29], days: 30 }, previousRange: { from: istDay(now - 59 * DAY), to: istDay(now - 30 * DAY) },
    readAt: iso(now), errors: [],
    traffic: {
      totals: { views, visitors, sessions }, viewsByDate, visitorsByDate, sessionsByDate,
      topPages: [['/', 31820], ['/training', 18240], ['/studio', 15110], ['/claude', 12960], ['/certifications/ai-103', 11480], ['/claude/certifications/developer-foundations', 8720], ['/studio/ai-500', 7340], ['/resources/blog', 6210], ['/corporate-training', 4980], ['/contact', 3120]],
      topCountries: [['IN', 61240], ['US', 21870], ['AE', 11460], ['GB', 9310], ['SG', 6120], ['SA', 4870], ['CA', 4220], ['DE', 3640], ['AU', 2980], ['NG', 2510]],
      viewsWithCountry: Math.round(views * 0.94),
      topReferrers: [['linkedin.com', 14820], ['google.com', 12960], ['youtube.com', 9870], ['bing.com', 3420], ['udemy.com', 2860], ['chatgpt.com', 1940], ['github.com', 860]],
      referrerCount: 48, hourlyTraffic: hourly, avgPagesPerSession: 3.4, avgSessionDuration: 212, bounceRate: 31,
      topLandingPages: [['/', 14210], ['/claude', 7930], ['/certifications/ai-103', 6480], ['/studio', 5320], ['/resources/blog', 4110], ['/training', 3870], ['/studio/ai-500', 2940]],
      topExitPages: [['/contact', 3120], ['/studio', 2870], ['/', 2410]],
      pagePerformance: [['/certifications/ai-103', 184], ['/claude/certifications/developer-foundations', 171], ['/studio/ai-500', 158], ['/resources/blog', 142], ['/training', 118], ['/corporate-training', 104], ['/', 76]].map(([page, avgTime]) => ({ page, views: 1000, avgTime })),
      newVisitors: Math.round(visitors * 0.71), returningVisitors: Math.round(visitors * 0.29),
      channels: [['Search', Math.round(visitors * 0.36)], ['LinkedIn', Math.round(visitors * 0.24)], ['YouTube', Math.round(visitors * 0.16)], ['Direct', Math.round(visitors * 0.15)], ['Other websites', Math.round(visitors * 0.09)]],
    },
    previous: { views: Math.round(views * 0.78), visitors: Math.round(visitors * 0.8), sessions: Math.round(sessions * 0.79) },
    enquiries: { total: enquiryTotal, previous: Math.round(enquiryTotal * 0.74), byType, byDate: enquiriesByDate, recent },
    funnel: [{ step: 'Visited the site', users: visitors }, { step: 'Opened a course page', users: Math.round(visitors * 0.31) }, { step: 'Opened the calendar', users: Math.round(visitors * 0.045) }, { step: 'Sent an enquiry', users: enquiryTotal }],
    behavior: {
      topCtas: [['Book a call', 1284], ['Start learning', 1162], ['Download the outline', 874], ['Watch the preview', 812], ['Talk to us', 406]],
      scrollDepth: [{ depth: 25, readers: 8420 }, { depth: 50, readers: 6130 }, { depth: 75, readers: 4270 }, { depth: 100, readers: 2860 }],
      abandonedFields: [['Company', 64], ['Phone', 41], ['Message', 28]],
    },
  }
  out['/api/bookings/appointments'] = {
    appointments: Array.from({ length: 34 }, (_, i) => {
      const n = PEOPLE[(i * 7) % PEOPLE.length]
      const created = now - int(1, 27) * DAY - int(0, 20) * H
      return { email: mail(n), name: n, date: iso(created + int(1, 6) * DAY), createdAt: iso(created), status: i % 6 === 0 ? 'pending' : 'confirmed' }
    }),
  }
  out['/api/admin/crm-today'] = { needsYou: 23, replies: 6, due: 9, toStart: 4, pool: 18 }
  out['/api/admin/bot-insights'] = { conversations: 1846, questions: 5312, leads: 214 }
  out['/api/admin/live-visitors'] = { count: 47, byPage: [{ page: '/claude', hits: 12 }, { page: '/studio', hits: 9 }, { page: '/certifications/ai-103', hits: 8 }, { page: '/', hits: 7 }, { page: '/studio/ai-500', hits: 5 }, { page: '/training', hits: 4 }, { page: '/resources/blog', hits: 2 }], asOf: iso(now) }

  // ------------------------------------------------------------------ Learner analytics
  const COURSES = [
    ['studio:ai-103', 'studio', 'AI-103', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 142, 38, 1860],
    ['studio:ai-500', 'studio', 'AI-500', 'AI-500: Designing and Implementing Multi-Agent AI Solutions', 168, 44, 1240],
    ['claude:developer-foundations', 'claude', 'CCDV-F', 'Claude Certified Developer – Foundations', 7, 0, 1530],
    ['claude:associate-foundations', 'claude', 'CCAO-F', 'Claude Certified Associate – Foundations', 7, 0, 1390],
    ['claude:architect-foundations', 'claude', 'CCAR-F', 'Claude Certified Architect – Foundations', 7, 0, 980],
    ['claude:architect-professional', 'claude', 'CCAR-P', 'Claude Certified Architect – Professional', 7, 0, 640],
    ['short:ai-foundations', 'short', 'AIF', 'AI Foundations for Everyone', 8, 0, 870],
    ['short:generative-ai-for-business', 'short', 'GAB', 'Generative AI for Business', 8, 0, 520],
    ['short:ai-strategy-c-suite', 'short', 'ACS', 'AI Strategy for the C-Suite', 8, 0, 310],
    ['short:ai-for-hr-people-teams', 'short', 'AHR', 'AI for HR & People Teams', 8, 0, 240],
  ]
  const courses = COURSES.map(([key, kind, code, title, lessons, lengthHours, enrolled]) => {
    const finished = Math.round(enrolled * (0.16 + r() * 0.1)), inProgress = Math.round(enrolled * (0.52 + r() * 0.1))
    const lessonsInRange = Math.round(enrolled * (2.2 + r() * 1.4))
    return {
      key, kind, code, title, lessons, lengthHours, price: null, published: true, enrolled,
      enrolledInRange: Math.round(enrolled * (0.17 + r() * 0.06)), activeInRange: Math.round(enrolled * (0.38 + r() * 0.12)),
      notStarted: enrolled - finished - inProgress, inProgress, finished, averageProgress: int(41, 63), lessonsInRange,
      hoursInRange: kind === 'studio' ? Math.round(lessonsInRange * 0.27) : 0, hours: kind === 'studio' ? Math.round(enrolled * 9.4) : 0,
      certificatesInRange: Math.round(finished * 0.28), questionsInRange: kind === 'claude' ? 0 : Math.round(enrolled * 0.9),
      paid: 0, paidInRange: 0, usd: 0, inr: 0, usdInRange: 0, inrInRange: 0, couponsInRange: 0,
    }
  })
  const daily = last30.map((d, i) => {
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay(), w = wd === 0 || wd === 6 ? 0.8 : 1
    return { day: d, enrolments: Math.round((52 + i * 1.6) * w * (0.85 + r() * 0.3)), lessons: Math.round((540 + i * 14) * w * (0.85 + r() * 0.3)), active: Math.round((610 + i * 11) * w * (0.9 + r() * 0.2)), joined: Math.round((38 + i * 1.1) * w * (0.85 + r() * 0.3)), usd: 0, inr: 0 }
  })
  const monday = (d) => { const t = Date.parse(`${d}T00:00:00Z`); const wd = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - wd * DAY).toISOString().slice(0, 10) }
  const activeByWeek = {}
  for (const d of daily) activeByWeek[monday(d.day)] = Math.max(activeByWeek[monday(d.day)] || 0, Math.round(d.active * 2.6))
  const learners = PEOPLE.map((name, i) => {
    const mine = COURSES.filter((_, j) => (i + j * 3) % 5 === 0 || j === i % COURSES.length).slice(0, 1 + (i % 4))
    const lc = mine.map(([key, kind, code, title, lessons]) => {
      const progress = int(12, 100)
      const done = progress === 100 || progress > 94
      return { key, kind, code, title, enrolledAt: ago(int(10, 160) * DAY), lastActive: ago(int(0, 6) * DAY + int(1, 20) * H), lessonsDone: Math.round(lessons * (done ? 1 : progress / 100)), lessons, progress: done ? 100 : progress, finished: done, certificateAt: done ? ago(int(1, 20) * DAY) : '', hours: kind === 'studio' ? int(4, 36) : 0, paid: null }
    })
    return {
      email: mail(name), name, organization: COMPANIES[i % COMPANIES.length], role: ROLES[i % ROLES.length],
      joinedAt: ago(int(12, 200) * DAY), lastSeen: ago(i * 47 * M + int(1, 30) * M), courses: lc, finishedCount: lc.filter((c) => c.finished).length,
      certificates: lc.filter((c) => c.finished).length, lessonsInRange: int(6, 84), hoursInRange: int(2, 31), questionsInRange: int(0, 22), activeInRange: true, usd: 0, inr: 0,
    }
  })
  const enrolTotal = courses.reduce((n, c) => n + c.enrolled, 0)
  out['/api/admin/learner-analytics'] = {
    range: { from: last30[0], to: last30[29] }, generatedAt: iso(now),
    totals: {
      learners: 7426, joinedInRange: sum(Object.fromEntries(daily.map((d) => [d.day, d.joined]))), activeInRange: 3184, enrolments: enrolTotal,
      enrolmentsInRange: sum(Object.fromEntries(daily.map((d) => [d.day, d.enrolments]))), lessonsInRange: sum(Object.fromEntries(daily.map((d) => [d.day, d.lessons]))),
      hoursInRange: 2860, finishedInRange: 412, certificatesInRange: 388, questionsInRange: 4920, onSeveralCourses: 1914,
      paymentsInRange: 0, payersInRange: 0, usdInRange: 0, inrInRange: 0, couponsInRange: 0, staffExcluded: 0,
    },
    daily, activeByWeek, activeByMonth: {}, courses, learners, notes: [], errors: [],
  }

  // ------------------------------------------------------------------ the CRM: leads
  const ME = 'admin@gennoor.com'
  const leads = []
  const mk = (i, status, extra = {}) => {
    const name = PEOPLE[i % PEOPLE.length]
    const created = now - int(6, 60) * DAY
    return {
      id: `LEAD-2026-${String(1000 + i)}`, name, email: mail(name), phone: '', company: COMPANIES[(i * 5) % COMPANIES.length], designation: ROLES[(i * 3) % ROLES.length],
      profile: i % 3 === 0 ? 'business' : 'technical', linkedin: '', website: '', status, country: COUNTRIES[i % COUNTRIES.length], city: '', owner: ME,
      source: ['Website enquiry', 'LinkedIn', 'Webinar', 'Referral', 'Completed a course'][i % 5], notes: '', emailHistory: [], activities: [],
      createdAt: iso(created), updatedAt: iso(created), lastActivity: iso(created),
      processStatus: 'active', stage: 'diagnose', priority: '', leadType: '', sector: '', region: '', value: 0, score: 60, tags: [], researchChat: [], followUps: [],
      ...extra,
    }
  }
  // The email series: steps in order (src/lib/crm/sequence.ts)
  const STEPS = ['intro', 'samples', 'custom', 'time', 'claude']
  const series = (lead, sentAgoDays) => {
    // sentAgoDays: when each step went, oldest first, in days before now
    const sent = sentAgoDays.map((d, k) => ({ step: STEPS[k], at: ago(d * DAY + int(1, 8) * H), by: ME }))
    lead.sequence = { sent }
    lead.emailHistory = [...sent].reverse().map((s) => ({ at: s.at, by: ME, to: lead.email, subject: `Training for your team at ${lead.company}`, status: 'sent', step: s.step, confirmedAt: s.at, confirmedBy: 'service' }))
    lead.lastActivity = sent[sent.length - 1]?.at || lead.lastActivity
    return lead
  }
  const replies = [
    'Thanks, this is timely. Could you share the AI-103 outline for a team of 12?',
    'We are planning Claude training for our developers in January. Can we talk next week?',
    'Interested in the multi-agent course for our platform team. What does a custom version look like?',
    'Our L&D head would like a call. Tuesday or Wednesday afternoon works.',
    'Can the AI-500 track run in two half-day blocks for our architects?',
    'Forwarding to our data team lead. Please include the hands-on labs list.',
  ]
  let i = 0
  for (const text of replies) { // they replied
    const l = series(mk(i++, 'contacted'), [int(9, 16), int(3, 7)])
    l.reply = { at: ago(int(1, 20) * H), subject: `Re: Training for your team at ${l.company}`, preview: text, kind: 'reply' }
    leads.push(l)
  }
  for (let k = 0; k < 7; k++) { // talking and proposal
    const l = series(mk(i++, k % 3 === 0 ? 'proposal' : 'qualified'), [int(18, 30), int(10, 16)])
    l.reply = { at: ago(int(1, 6) * DAY), subject: 'Re: Training', preview: 'Sounds good.', kind: 'reply', handledAt: ago(int(0, 1) * DAY + 2 * H), handledBy: ME }
    l.lastActivity = ago((k < 3 ? 5 + k : k - 3) * DAY + 3 * H)
    leads.push(l)
  }
  for (let k = 0; k < 18; k++) leads.push(mk(i++, 'new', { owner: '', designation: ROLES[k % ROLES.length], country: COUNTRIES[k % COUNTRIES.length] })) // the pool
  for (let k = 0; k < 4; k++) leads.push(mk(i++, 'new')) // to start
  for (let k = 0; k < 9; k++) leads.push(series(mk(i++, 'contacted'), k % 2 ? [int(12, 20)] : [int(26, 34), int(14, 20)])) // due
  for (let k = 0; k < 14; k++) leads.push(series(mk(i++, 'contacted'), [int(2, 3)])) // waiting: email 2 due in a day or two
  for (let k = 0; k < 11; k++) leads.push(series(mk(i++, 'won'), [int(40, 60), int(30, 40)]))
  for (let k = 0; k < 5; k++) leads.push(series(mk(i++, 'lost'), [int(40, 60), int(30, 40)]))
  out['/api/admin/leads'] = { leads }
  out['/api/admin/leads/inbox'] = { changed: 0 }

  // ------------------------------------------------------------------ YouTube comments
  const yt = [
    ['Rohan Kulkarni', 'Prompt caching: write once, read at 90% off', 'This is the clearest explanation of cache breakpoints I have seen. Does the cache survive if I change the system prompt slightly?', 'replied', 'Thank you, Rohan. Any change to the cached part starts a new cache, so keep the parts that change after the breakpoint. The full chapter on caching is linked in the description.', true],
    ['Sofia Rossi', 'Agent SDK: one query() becomes a governed platform', 'Which version of the Agent SDK do you use in the demo? Mine shows a different options class.', 'replied', 'Thanks for asking, Sofia. The demo uses the current Python SDK, where the options class is ClaudeAgentOptions. The course page in the description lists the exact setup.', true],
    ['Kenji Watanabe', 'Hooks: deny rm -rf, audit what ran', 'Brilliant. We added the deny hook to our team repo the same day.', 'replied', 'Thank you, Kenji. Glad it helped your team.', true],
    ['Aisha Rahman', 'MCP: discover over two transports, call by name', 'Can MCP servers be shared across a whole team, or does each developer run their own?', 'new', 'Good question, Aisha. A server can run once for the team over HTTP, and each developer connects to it by name; a local server over stdio runs on each machine. The chapter linked in the description walks through both.', false],
    ['Daniel Okafor', 'Batch API: 10K tickets overnight, half price', 'Is there a limit on how many requests one batch can hold?', 'replied', 'Thanks, Daniel. Yes, a batch has a size limit, and very large jobs are split into several batches. The chapter in the description shows how the demo splits 10,000 tickets.', true],
    ['Meera Iyer', 'Claude at work: Maya becomes an AI-fluent lead', 'Shared this with my whole team. The 4Ds finally make sense.', 'replied', 'Thank you, Meera. Glad the 4Ds landed with your team.', true],
    ['Lucas Ferreira', 'RBAC at retrieval: filter by role before the prompt', 'How would this work with SharePoint permissions as the source of truth?', 'new', 'Thanks, Lucas. The same idea holds: read each document\'s permissions when you index it, store them with the chunk, and filter by the user\'s groups before anything reaches the prompt.', false],
    ['Hannah Becker', 'Tool use: Claude requests, you validate and run', 'The validate step is the part most tutorials skip. Thank you.', 'replied', 'Thank you, Hannah. Glad the validation step helped.', true],
    ['Arjun Menon', 'Subagents: the memo returns, not the notebook', 'Will there be a full course on the architect professional exam?', 'replied', 'Thanks, Arjun. Yes, the CCAR-P course is on the course page linked in the description, chapter by chapter.', true],
    ['Chloe Martin', 'Messages API: your first call, every token counted', 'First!', 'no_reply', '', false],
    ['Emeka Obi', 'HITL gate: human approval before money moves', 'Can the approval step be done from Teams instead of a web page?', 'new', 'Good question, Emeka. Yes: the approval is just a call that waits for a yes, so it can come from a Teams card as well as a web page.', false],
    ['Vikram Rao', 'Prompt structure: four elements, one consistent answer', 'Used this structure for our support macros. Answers are much more consistent now.', 'replied', 'Thank you, Vikram. Great to hear it works for support macros.', true],
    ['Grace Thompson', 'Sessions: resume remembers, fork branches', 'When should I fork instead of resume?', 'replied', 'Thanks, Grace. Resume when you want to carry on the same line of work; fork when you want to try another approach without losing the first.', true],
    ['Ananya Desai', 'Discovery to ADR: the SLA gate decides first', 'Loved the ADR template. Is it downloadable?', 'replied', 'Thank you, Ananya. The template is on the course page linked in the description.', true],
  ]
  out['/api/admin/youtube/comments'] = {
    items: yt.map(([author, videoTitle, text, status, reply, auto], k) => ({
      id: `yt-${k}`, videoId: `v${k}`, videoTitle, author, text, at: ago((k * 5 + 2) * H + int(1, 50) * M), status, link: 'https://www.youtube.com/',
      ...(status === 'replied' ? { reply, repliedAt: ago((k * 5 + 1) * H), auto } : {}),
      ...(status === 'new' ? { draft: reply } : {}),
      ...(status === 'no_reply' ? { skipReason: 'Small talk: nothing to answer.' } : {}),
    })),
    checkedAt: ago(2 * H), lastRun: { at: ago(2 * H + 14 * M), by: 'schedule', summary: ['14 comments read', '10 replies posted', '3 drafts wait for you', '1 needs no reply'] },
    repliesToday: 10, repliesCap: 190, configured: true, auto: { on: true, since: ago(9 * DAY) },
  }

  // ------------------------------------------------------------------ Student inbox
  const inbox = [
    ['udemy-question', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 'Priya N.', 'Deployment quota error in module 3', 'When I deploy the model in the Foundry demo I get a quota error in my region. Which region did you use?', 'drafted', 'Thanks for the clear question, Priya. Quotas differ by region: the demo uses Sweden Central, and East US 2 works too. In your Foundry project, open Quotas, pick a region with capacity for the model, and deploy there. Lesson 3.4 shows the screen.'],
    ['studio-thread', 'AI-500: Designing and Implementing Multi-Agent AI Solutions', 'Daniel O.', 'Hand-off between the triage and claims agents', 'In module 6 the triage agent hands off to the claims agent. How do you stop it from looping back?', 'drafted', 'Good catch, Daniel. The hand-off carries a step counter and the claims agent never hands back on the same step; module 6, lesson 4 adds the guard. If the counter passes the limit, the case goes to a person.'],
    ['udemy-review', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 'Meera I.', 'Five stars', 'The Meridian story makes every module feel like real work. Passed AI-103 last week!', 'copied', 'Congratulations on passing AI-103, Meera, and thank you for the kind words about the Meridian story.'],
    ['studio-review', 'Claude Certified Developer – Foundations', 'Lucas F.', 'Practical and exam-focused', 'The prompt caching and batch chapters alone saved our team real money.', 'posted', 'Thank you, Lucas. Glad the caching and batch chapters paid off for your team.'],
    ['udemy-question', 'AI-500: Designing and Implementing Multi-Agent AI Solutions', 'Aisha R.', 'Python version for the labs', 'Do the labs work with Python 3.12 or do I need 3.13?', 'posted', 'Thanks, Aisha. The labs are tested on 3.13; 3.12 works for every lab except the last one in module 9, which uses a 3.13 feature.'],
    ['studio-thread', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 'Kenji W.', 'Evaluation scores look too high', 'My groundedness scores are all 5. Is that normal for the sample data?', 'drafted', 'Thanks, Kenji. With the sample data, high groundedness is expected because the answers come straight from the documents. Try the "tricky questions" set in lesson 8.2 to see the scores move.'],
    ['udemy-review', 'AI-500: Designing and Implementing Multi-Agent AI Solutions', 'Hannah B.', 'Best course on agents', 'Finally a course that shows a whole system, not just one chatbot.', 'copied', 'Thank you, Hannah. That was exactly the aim of the Larkspur story.'],
    ['studio-thread', 'Claude Certified Architect – Foundations', 'Rohan K.', 'Mock exam question 41', 'Why is option C wrong in question 41? It looks like it would also work.', 'posted', 'Good question, Rohan. C would work, but it gives the agent more permission than the task needs; the exam rewards the narrowest permission that does the job.'],
    ['udemy-question', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 'Sofia R.', 'Certificate of completion', 'Where do I download the certificate after finishing?', 'posted', 'Congratulations, Sofia. On Udemy, open the course, then the trophy at the top: the certificate is there once every lecture is marked complete.'],
    ['studio-review', 'AI-103: Build and Ship AI Agents on Microsoft Azure', 'Arjun M.', 'Great labs', 'Every lab worked first time. Rare!', 'noted', ''],
  ]
  out['/api/admin/student-inbox'] = {
    items: inbox.map(([source, course, who, title, body, status, draft], k) => ({
      key: `${source}:${k}`, source, course, courseRef: course.slice(0, 6).toLowerCase(), ref: String(k), who, title, body, at: ago((k * 4 + 1) * H + int(1, 50) * M), status,
      ...(source.endsWith('review') ? { rating: 5 } : {}),
      ...(draft ? { draft, draftedAt: ago((k * 4) * H + 30 * M) } : {}),
      ...(status === 'posted' || status === 'copied' ? { postedAt: ago((k * 4) * H + 10 * M) } : {}),
      ...(status === 'noted' ? { note: 'A short thank-you review: no answer needed.' } : {}),
    })),
    checkedAt: ago(22 * M), udemy: { ok: true, at: ago(22 * M), questions: 4, reviews: 3 },
  }

  // ------------------------------------------------------------------ LinkedIn autopilot
  const tz = 'Asia/Kolkata'
  const todayKey = new Date(now).toLocaleDateString('en-CA', { timeZone: tz })
  const atIST = (dayKey, hhmm) => new Date(`${dayKey}T${hhmm}:00+05:30`).toISOString()
  const dayKeyAgo = (n) => new Date(now - n * DAY).toLocaleDateString('en-CA', { timeZone: tz })
  const topics = [
    ['Agents that ask before they act: where a human approval step belongs', 'Microsoft', 9],
    ['Prompt caching in practice: what a 90% cheaper read really means for a team', 'Anthropic', 8],
    ['AI-103 in one picture: the five skills the exam really tests', 'Microsoft', 8],
    ['Multi-agent or one good agent? Three questions to decide', 'Industry', 7],
    ['What MCP changes for enterprise integration teams', 'Anthropic', 9],
    ['From pilot to production: the evaluation step most teams skip', 'Industry', 8],
    ['Copilot Studio or code? Choosing how to build your first agent', 'Microsoft', 7],
    ['Why skills, not tools, decide who leads the next AI project', 'Industry', 8],
    ['Responsible AI checklists that actually get used', 'Google', 6],
    ['Running models close to the data: what AWS and Azure now offer', 'AWS', 7],
  ]
  let tn = 0
  const slot = (dayKey, hhmm, status, kind = 'post') => {
    const [title, vendor, heat] = topics[tn++ % topics.length]
    const at = atIST(dayKey, hhmm)
    const done = status === 'done'
    const id = `s-${dayKey}-${hhmm}`
    return {
      id, date: dayKey, at, kind, weekend: false, status, regens: 0, draftId: status === 'planned' ? undefined : `d-${id}`,
      topic: { title, angle: '', vendor, heat, sources: [] }, stream: 'profile', postType: kind === 'poll' ? 'poll' : ['insight', 'how-to', 'news', 'career'][tn % 4],
      targets: { member: { status: done ? 'done' : status === 'ready' ? 'pending' : 'pending', at, attempts: done ? 1 : 0 } },
      ...(status !== 'planned' ? { rating: { score: int(8, 9), target: 8, scores: [7, int(8, 9)], rewrites: 1, reasons: ['Opens with the point, in plain words', 'One clear example from real teaching', 'Ends with a question readers can answer'], fixes: [] } } : {}),
    }
  }
  const autoDays = [{ date: todayKey, researchAttempts: 1, slots: [slot(todayKey, '08:30', 'done'), slot(todayKey, '12:30', 'done', 'poll'), slot(todayKey, '17:30', 'ready'), slot(todayKey, '19:30', 'planned')] }]
  for (let n = 1; n <= 6; n++) { const k = dayKeyAgo(n); autoDays.push({ date: k, researchAttempts: 1, slots: [slot(k, '08:30', 'done'), slot(k, '12:30', 'done', n % 3 === 0 ? 'poll' : 'post'), slot(k, '17:30', 'done'), slot(k, '19:30', 'done')] }) }
  const previews = {}
  for (const d of autoDays) for (const s of d.slots) if (s.draftId) previews[s.draftId] = { text: `${s.topic.title}.\n\nA short post in plain words, written and checked by the autopilot.`, hasImage: true, motion: false, trace: [{ label: 'Research', output: 'Read 24 sources', usd: 0 }, { label: 'Write', output: 'First draft', usd: 0 }, { label: 'Critic', output: 'Score 9 of 10', usd: 0 }] }
  out['/api/admin/autopilot'] = {
    config: {
      enabled: true, mode: 'auto', tz, weekdaySlots: [{ time: '08:30', kind: 'post' }, { time: '12:30', kind: 'poll' }, { time: '17:30', kind: 'post' }, { time: '19:30', kind: 'post' }],
      weekendSlots: [{ time: '10:00', kind: 'post' }], targets: { organization: false, member: true }, profileMode: 'own', staggerMinutes: 20, researchTime: '06:30', digestTime: '07:30',
      draftLeadMinutes: 90, missedGraceMinutes: 45, topics: ['Microsoft AI and Azure', 'Claude and Anthropic', 'Google Cloud AI', 'AWS AI', 'Agents in the enterprise', 'Careers and skills in AI'],
      avoid: ['Politics', 'Elections'], avoidKeywords: ['election', 'layoff'], weekendTheme: 'Careers and learning', alertEmail: 'admin@gennoor.com', dailyMax: 4, minGapMinutes: 120, maxRegens: 2, quietDates: [], moreSources: false,
    },
    days: autoDays, previews,
    log: [
      { at: ago(14 * M), msg: 'Check: nothing due. Next post 17:30.' },
      { at: ago(3 * H + 32 * M), msg: 'Posted the poll to the profile. First comment added.' },
      { at: ago(7 * H + 30 * M), msg: 'Posted to the profile. First comment added.' },
      { at: ago(9 * H), msg: "Today's plan made: 4 posts, research from 24 sources." },
      { at: ago(9 * H + 5 * M), msg: 'Critic: every draft scored 8 or more after one rewrite.' },
    ],
    lastTick: ago(14 * M), lastTickNote: 'idle',
    health: { agentService: true, member: { connected: true, days: 54 }, organization: { connected: true, days: 54 } },
  }
  out['/api/admin/autopilot/moments'] = {
    bank: {
      moments: [
        ['A team of 14 data engineers built their first working agent on day two of the AI-103 training.', 'own-note', 'AI-103'],
        ['A learner wrote that the Meridian story made every module feel like real work.', 'studio-review', 'AI-103'],
        ['Architects asked most about hand-offs between agents, so the AI-500 course spends a whole module on them.', 'own-note', 'AI-500'],
        ['Developers on the Claude course said the caching chapter changed how they budget for AI.', 'studio-feedback', 'CCDV-F'],
      ].map(([text, source, course], k) => ({ id: `m${k}`, text, source, where: '', date: istDay(now - (k + 3) * 6 * DAY), course, person: '', mayName: false, status: 'approved', addedBy: 'owner', key: `m${k}` })),
      dismissed: [],
    },
    used: { m0: { posts: 3 }, m1: { posts: 2 }, m2: { posts: 1 } },
  }
  out['/api/admin/autopilot/record'] = {
    record: { entries: [
      { id: 'r1', kind: 'certification', title: 'Microsoft Certified: AI Agent Builder (AB-620)', date: '2026-08-07', topic: '', exam: 'AB-620', detail: '', issuer: 'Microsoft', where: 'studio', active: true },
      { id: 'r2', kind: 'training', title: 'A three-day agent training for a bank\'s data team', date: istDay(now - 20 * DAY), topic: '', exam: '', detail: '', issuer: '', where: 'studio', active: true },
      { id: 'r3', kind: 'upcoming', title: 'Claude for analysts', date: '', topic: '', exam: '', detail: '', issuer: '', where: 'studio', active: true },
    ] },
    used: {},
  }
  out['/api/admin/autopilot/plan'] = {
    posts: Array.from({ length: 12 }, (_, k) => ({ id: `p${k}`, at: ago(-(k + 1) * 2 * DAY), when: new Date(now + (k + 1) * 2 * DAY).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }), page: k % 4 === 0, format: ['Text post', 'Carousel', 'Poll'][k % 3], first: topics[k % topics.length][0], draftId: '', state: k < 2 ? 'scheduled' : k < 4 ? 'ready' : 'waiting', error: '' })),
    settings: { autoSchedule: true },
  }
  out['/api/admin/autopilot/models'] = {
    models: { endpoint: 'https://ai.example.net', text: 'writer', review: 'critic', image: 'images', hasKey: true, keyLast4: '0000', defaults: { endpoint: '', text: '', review: '', image: '', auth: 'key' } },
  }

  return out
}
