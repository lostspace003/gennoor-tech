// One-off test (not for main): the agentic route the autopilot could use for an infographic post.
//   1. Writer (text model) writes the post, the first comment and the picture's exact words, from facts only.
//   2. Checker: the house code check (postProblems) and the house reviewer (proReviewRules). Revise until it passes.
//   3. Image model draws the picture from the exact words.
//   4. Evaluator (text model with vision) reads every word in the picture and judges the layout.
//   5. If it fails: the image is edited (or redrawn) with the evaluator's fixes, at most 3 pictures in all.
// Records time, tokens and cost for every step. Run: node --experimental-strip-types agent.mjs <outdir>
import { writeFile, mkdir } from 'node:fs/promises'

const BASE = process.env.FOUNDRY_OPENAI_BASE || 'https://admin-0564-resource.openai.azure.com'
const TEXT = process.env.FOUNDRY_POST_MODEL || 'gpt-5.4'
const IMAGE = process.env.FOUNDRY_IMAGE_DEPLOYMENT || 'gpt-image-2'
const KEY = process.env.FOUNDRY_API_KEY
const OUT = process.argv[2] || 'out'
if (!KEY) { console.error('FOUNDRY_API_KEY missing'); process.exit(1) }

// Prices in USD per 1M tokens (public list prices for Azure, December 2026; the Azure invoice is the final word).
const PRICE = { textIn: 2.5, textOut: 15, imageIn: 5, imageOut: 30 }
const { postProblems, proPostRules, proReviewRules } = await import('../../src/lib/writing-rules.ts')

const FACT_SHEET = [
  'I am a Microsoft Certified Trainer (MCT) since 2022.',
  'I have passed 27 Microsoft exams (Microsoft Learn transcript, October 2026).',
  'I hold 24 active Microsoft and GitHub certifications, among them AI-500 Multi-Agent AI Solutions, AB-100 Agentic AI Business Solutions Architect, AI-103 Azure AI Apps and Agents Developer, AB-620 AI Agent Builder, AI-102 Azure AI Engineer, AZ-400 DevOps Engineer.',
  'I hold 3 active Claude certifications from Anthropic.',
  'I founded Gennoor Tech, an AI training company in Mumbai. Gennoor is Certified in the Claude Partner Network.',
  'I built the AI-103 and AI-500 courses in the Gennoor Learning Studio.',
]

const SAMPLES = [
  {
    id: 'S1-ai500-one-page', style: 'clean', link: 'https://gennoor.com/studio/ai-500',
    news: 'Microsoft Foundry, Microsoft Agent Framework, multi-agent systems on Azure, or the AI-500 exam',
    topic: 'AI-500 on one page: the whole exam as a study map',
    facts: [
      'I passed AI-500 (Microsoft Certified: Multi-Agent AI Solutions, Expert) in October 2026.',
      'My AI-500 course in the Gennoor Learning Studio has 17 modules: Design Stateful Agentic Loops; Advanced Multi-Agent Orchestration; Task Decomposition and Collaboration; Agent-to-Agent Communication; Advanced Prompting for Production Agents; Tool Ecosystems with MCP; Advanced RAG with AI Search; Agent Memory with Cosmos DB; CI-CD with GitHub Actions; Zero-Trust Security; Responsible AI Governance; Agent Lifecycle Governance; Observability Across Agents; Evaluating Whole Claims; Back Within Budget; People in the Loop; The 3:47 AM Incident.',
      'The course is built in Python on Microsoft Foundry with the Microsoft Agent Framework.',
    ],
  },
  {
    id: 'S2-securing-agents-notes', style: 'notebook', link: 'https://gennoor.com/studio/ai-500',
    news: 'security of AI agents: prompt injection, agent identity (Microsoft Entra Agent ID), or AI agent security incidents',
    topic: 'Securing AI agents: a one-page cheat sheet (identity, least access, a person in the loop, prompt injection)',
    facts: [
      'Modules 10 to 12 of my AI-500 course are Zero-Trust Security, Responsible AI Governance and Agent Lifecycle Governance.',
      'The AI-103 course teaches keyless Microsoft Entra ID sign-in and shipping an agent as a Foundry hosted agent with its own identity.',
      'I passed AI-500 in October 2026 and AI-103 in August 2026.',
    ],
  },
]

const STYLE = {
  clean: 'Style: a clean, professional LinkedIn infographic in portrait format, white background, navy (#0b1f3a) headings, one blue accent (#2a78d6) with soft teal, amber and violet section tints, rounded cards, small flat line icons, crisp sans-serif type, generous spacing, strong visual hierarchy.',
  notebook: "Style: a hand-drawn study-notes sheet on white paper, like a neat engineer's notebook: thin black marker lines, coloured highlighter headers (yellow, pink, green, blue), numbered boxed sections, small doodle icons, check marks, neat print lettering.",
}
const RULES = 'Every word must be spelled exactly as given and be sharp and readable on a phone. Use only the words given, add no other text. Leave the bottom 6% of the image as a plain white strip with nothing in it. No logos, no people, no photos.'

const log = []
const step = (sample, name, ms, usd, detail) => { log.push({ sample, step: name, seconds: +(ms / 1000).toFixed(1), usd: +usd.toFixed(4), ...detail }); console.log(sample, name, (ms / 1000).toFixed(0) + 's', '$' + usd.toFixed(4)) }
const textOf = j => j?.output_text || (j?.output || []).flatMap(o => o.content || []).map(c => c.text || '').join('')
const json = s => { const m = String(s).match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : {} }

async function ask(instructions, input, effort = 'medium', tools) {
  const t0 = Date.now()
  const res = await fetch(`${BASE}/openai/v1/responses`, { method: 'POST', headers: { 'api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TEXT, instructions, input, reasoning: { effort }, ...(tools ? { tools } : {}) }), signal: AbortSignal.timeout(300_000) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`text model ${res.status}: ${j?.error?.message || ''}`)
  const u = j.usage || {}
  const usd = (u.input_tokens || 0) * PRICE.textIn / 1e6 + (u.output_tokens || 0) * PRICE.textOut / 1e6
  return { text: textOf(j), ms: Date.now() - t0, usd, tokensIn: u.input_tokens || 0, tokensOut: u.output_tokens || 0 }
}

async function draw(prompt, editFrom) {
  const t0 = Date.now()
  let res
  if (editFrom) {
    const form = new FormData()
    form.append('image', new Blob([editFrom], { type: 'image/png' }), 'current.png')
    form.append('prompt', prompt); form.append('size', '1024x1536'); form.append('quality', 'high'); form.append('n', '1')
    res = await fetch(`${BASE}/openai/deployments/${IMAGE}/images/edits?api-version=2025-04-01-preview`, { method: 'POST', headers: { 'api-key': KEY }, body: form, signal: AbortSignal.timeout(400_000) })
  } else {
    res = await fetch(`${BASE}/openai/deployments/${IMAGE}/images/generations?api-version=2025-04-01-preview`, { method: 'POST', headers: { 'api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, size: '1024x1536', quality: 'high', n: 1 }), signal: AbortSignal.timeout(400_000) })
  }
  const j = await res.json().catch(() => ({}))
  if (!res.ok || !j.data?.[0]?.b64_json) throw new Error(`image model ${res.status}: ${j?.error?.message || 'no image'}`)
  const u = j.usage || {}
  const usd = u.output_tokens ? (u.input_tokens || 0) * PRICE.imageIn / 1e6 + u.output_tokens * PRICE.imageOut / 1e6 : 0.17
  return { png: Buffer.from(j.data[0].b64_json, 'base64'), ms: Date.now() - t0, usd, usage: u }
}

const WRITER = `${proPostRules('I')}

THIS POST IS AN INFOGRAPHIC POST. It goes out with one dense, saveable picture (a one-page cheat sheet). The post tells the reader why the picture matters, in my voice, with one real fact from my record, and asks them to save it. The link goes in the first comment.

Design the picture too. Its words must be short and true:
- title: at most 7 words, in capitals.
- subtitle: at most 9 words.
- sections: 4 to 6, each with a heading (at most 4 words) and 2 or 3 lines (each at most 7 words). Each section also gets a one-phrase doodle or icon idea (not text).
- tip: one closing line of at most 12 words.
Use only facts given or plainly correct general knowledge about the products named.

Reply as JSON only: {"text": string, "firstComment": string, "visual": {"title": string, "subtitle": string, "sections": [{"heading": string, "lines": string[], "icon": string}], "tip": string}}
The first comment is one or two sentences in my voice that end with the link given.`

const EVALUATOR = `You are a strict proofreader and art director for LinkedIn infographics. You are given a picture and the exact words it must contain.
Read every word in the picture, one by one. Report:
- misspelled: every word drawn differently from the given words (garbled letters, wrong spelling, merged words), as {"seen","expected"};
- missing: any given heading, line, title, subtitle or tip that is not in the picture;
- extra: any text in the picture that was not given (ignore section numbers);
- layout: overlapping or cut-off text, cramped areas, text too small to read on a phone 390 pixels wide, weak hierarchy;
- bottomClear: true if the bottom 6% of the picture is plain, with nothing drawn in it;
- score: 1 to 10, how well it would stop a scroll and be saved on LinkedIn.
pass is true only if misspelled and missing are empty, bottomClear is true and score is 7 or more.
fix: if not pass, one short instruction for the image editor listing exactly what to change, quoting the correct words.
Reply as JSON only: {"pass": boolean, "score": number, "misspelled": [], "missing": [], "extra": [], "layout": [], "bottomClear": boolean, "fix": string}`

const wordsOf = v => [v.title, v.subtitle, ...v.sections.flatMap(s => [s.heading, ...s.lines]), v.tip]
const promptOf = (v, style) => `${STYLE[style]} ${RULES}
Title at top, large: "${v.title}"
Subtitle: "${v.subtitle}"
${v.sections.length} numbered sections${style === 'notebook' ? ' in boxed panels' : ' as rounded cards'} laid out in a clear grid, each with its heading, a small ${style === 'notebook' ? 'doodle' : 'icon'} and its lines:
${v.sections.map((s, i) => `${i + 1}. "${s.heading}" (${style === 'notebook' ? 'doodle' : 'icon'}: ${s.icon}). Lines: ${s.lines.map(l => `"${l}"`).join(' / ')}`).join('\n')}
A highlighted box near the bottom (above the plain strip): "${v.tip}"`

await mkdir(OUT, { recursive: true })
const summary = []
for (const s of SAMPLES) {
  const t0 = Date.now()
  // 0. What is happening this week (web search), so the post starts from something real.
  const today = new Date().toISOString().slice(0, 10)
  const nr = await ask('You find current news for a LinkedIn post. Use web search. Only official or well-known sources (Microsoft, Anthropic, GitHub, major tech press). Only items published in the last 21 days before the date given. Reply as JSON only: {"items": [{"title": string, "date": "YYYY-MM-DD", "what": string (one plain sentence of what happened), "source": string (publisher), "url": string}]} with 1 to 3 items, newest first. If nothing fits, return {"items": []}.', `Today is ${today}. Find news about: ${s.news}.`, 'low', [{ type: 'web_search' }])
  const news = (json(nr.text).items || []).filter(n => n && n.title && n.date >= new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10)).slice(0, 3)
  step(s.id, `research: ${news.length} news item(s) found`, nr.ms, nr.usd, { tokensIn: nr.tokensIn, tokensOut: nr.tokensOut, news })
  const facts = [...FACT_SHEET, ...s.facts, ...news.map(n => `This week (${n.date}, ${n.source}): ${n.what}`), `Link for the first comment: ${s.link}`]
  const input = `TOPIC: ${s.topic}${news.length ? '\nANGLE: open from the news of this week below, then link it to the topic and my course.' : ''}\nSTYLE OF THE PICTURE: ${s.style === 'notebook' ? 'hand-drawn study notes' : 'clean card infographic'}\n\nFACTS (use only these):\n${facts.map(f => `- ${f}`).join('\n')}`

  // 1-2. Write, check, revise.
  let r = await ask(WRITER, input)
  step(s.id, 'writer: post, first comment, picture words', r.ms, r.usd, { tokensIn: r.tokensIn, tokensOut: r.tokensOut })
  let d = json(r.text)
  let textRounds = 1
  for (;;) {
    const problems = postProblems(d.text || '', { voice: 'I', facts: [...facts, s.topic].join('\n'), hasLink: true })
    const rv = await ask(proReviewRules('I') + '\n\nReply as JSON only: {"verdict": "pass" | "revise", "notes": string[]}', `FACTS:\n${facts.join('\n')}\n\nPOST:\n${d.text}`, 'low')
    const verdict = json(rv.text)
    step(s.id, `reviewer round ${textRounds}: ${verdict.verdict}; code check ${problems.length ? problems.join(' ') : 'clean'}`, rv.ms, rv.usd, { tokensIn: rv.tokensIn, tokensOut: rv.tokensOut, notes: verdict.notes })
    if ((verdict.verdict === 'pass' && !problems.length) || textRounds >= 3) break
    r = await ask(WRITER, `${input}\n\nYOUR LAST DRAFT:\n${JSON.stringify(d)}\n\nFIX THESE, keep the rest:\n${[...problems, ...(verdict.notes || [])].map(p => `- ${p}`).join('\n')}`)
    d = json(r.text); textRounds++
    step(s.id, `writer revision ${textRounds}`, r.ms, r.usd, { tokensIn: r.tokensIn, tokensOut: r.tokensOut })
  }

  // 3-5. Draw, evaluate, fix.
  const words = wordsOf(d.visual)
  const prompt = promptOf(d.visual, s.style)
  let img = await draw(prompt)
  step(s.id, 'image model: first picture', img.ms, img.usd, { usage: img.usage })
  let verdicts = [], pictures = 1, passed = false
  for (;;) {
    await writeFile(`${OUT}/${s.id}-round${pictures}.png`, img.png)
    const ev = await ask(EVALUATOR, [{ role: 'user', content: [{ type: 'input_text', text: `The exact words:\n${words.map(w => `- ${w}`).join('\n')}` }, { type: 'input_image', image_url: `data:image/png;base64,${img.png.toString('base64')}` }] }], 'medium')
    const v = json(ev.text)
    verdicts.push({ picture: pictures, ...v })
    step(s.id, `evaluator on picture ${pictures}: ${v.pass ? 'pass' : 'fix'} (score ${v.score})`, ev.ms, ev.usd, { tokensIn: ev.tokensIn, tokensOut: ev.tokensOut, verdict: v })
    if (v.pass) { passed = true; break }
    if (pictures >= 3) break
    const fix = `Keep this infographic exactly as it is: same layout, colours and words. Change only this: ${v.fix} ${RULES}`
    try { img = await draw(fix, img.png); step(s.id, `image model: edit ${pictures}`, img.ms, img.usd, { usage: img.usage }) }
    catch (e) { img = await draw(`${prompt}\nTake special care with: ${v.fix}`); step(s.id, `image model: redraw ${pictures} (edit failed: ${String(e.message).slice(0, 80)})`, img.ms, img.usd, { usage: img.usage }) }
    pictures++
  }
  await writeFile(`${OUT}/${s.id}.png`, img.png)
  const mine = log.filter(x => x.sample === s.id)
  const one = { sample: s.id, news, passed, textRounds, pictures, seconds: Math.round((Date.now() - t0) / 1000), usd: +mine.reduce((a, x) => a + x.usd, 0).toFixed(3), text: d.text, firstComment: d.firstComment, visual: d.visual, verdicts }
  summary.push(one)
  await writeFile(`${OUT}/${s.id}.json`, JSON.stringify(one, null, 2))
}
await writeFile(`${OUT}/log.json`, JSON.stringify({ prices: PRICE, base: new URL(BASE).host, textModel: TEXT, imageModel: IMAGE, steps: log, summary: summary.map(({ text, firstComment, visual, verdicts, news, ...x }) => x) }, null, 2))
console.log(JSON.stringify(summary.map(({ text, firstComment, visual, verdicts, ...x }) => x), null, 2))
