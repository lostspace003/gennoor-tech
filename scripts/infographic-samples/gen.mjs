// One-off test (not for main): asks the Azure image model for dense LinkedIn infographics and saves the PNGs.
// Needs FOUNDRY_API_KEY. Tries the production Foundry resource first, then the code default.
import { writeFile, mkdir } from 'node:fs/promises'

const BASES = [process.env.FOUNDRY_OPENAI_BASE, 'https://admin-0564-resource.openai.azure.com', 'https://admin-5924-resource.openai.azure.com'].filter(Boolean)
const DEPLOYMENT = process.env.FOUNDRY_IMAGE_DEPLOYMENT || 'gpt-image-2'
const OUT = process.argv[2] || 'out'
const KEY = process.env.FOUNDRY_API_KEY
if (!KEY) { console.error('FOUNDRY_API_KEY missing'); process.exit(1) }

const STYLE_CLEAN = `Style: a clean, professional LinkedIn infographic in portrait format, white background, navy (#0b1f3a) headings, one blue accent (#2a78d6) with soft teal, amber and violet section tints, rounded cards, small flat line icons, crisp sans-serif type. Every word must be spelled exactly as given, sharp and readable on a phone. Leave the bottom 6% of the image as a plain white strip with nothing in it. No logos, no people, no watermark, no signature, no extra words.`
const STYLE_NOTEBOOK = `Style: a hand-drawn study-notes sheet on white paper, like a neat engineer's notebook: thin black marker lines, coloured highlighter headers (yellow, pink, green, blue), numbered boxed sections, small doodle icons, check marks. Lettering is neat print, every word spelled exactly as given and readable on a phone. Leave the bottom 6% of the image as a plain white strip with nothing in it. No logos, no people, no watermark, no signature, no extra words.`

export const SAMPLES = [
  {
    id: 'A-levels-staircase',
    prompt: `${STYLE_CLEAN}
A staircase infographic of 8 steps rising from bottom-left to top-right, each step a wide rounded bar.
Title at top, large: "8 LEVELS OF BUILDING AI AGENTS ON AZURE"
Subtitle: "From your first prompt to an agent in production"
Steps from the BOTTOM (L1) to the TOP (L8). Each bar shows: the level code at left, the role name in a dark pill in the middle top, a "Focus" label with its text on the left, a "Tools" label with its text in the middle, an "Outcome" label with its text on the right:
L1 | The Prompt Writer | Focus: Role, context, format | Tools: Foundry playground | Outcome: Reliable answers
L2 | The App Builder | Focus: Call a model from code | Tools: Foundry SDK, Python | Outcome: A working chat app
L3 | The RAG Engineer | Focus: Answer from your own documents | Tools: Azure AI Search | Outcome: Answers with sources
L4 | The Tool User | Focus: Let the model call functions | Tools: Function calling | Outcome: An assistant that acts
L5 | The Agent Builder | Focus: Goals, tools, memory | Tools: Foundry Agent Service | Outcome: A working agent
L6 | The Orchestrator | Focus: Agents working together | Tools: Microsoft Agent Framework | Outcome: A multi-agent system
L7 | The Guardian | Focus: Safety and evaluation | Tools: Content Safety, Evaluations | Outcome: Answers you can trust
L8 | The Shipper | Focus: Monitor and scale | Tools: Tracing, Azure Monitor | Outcome: An agent in production
Small curved arrows between steps show the climb. Group labels at the far left: L1-L2 "Starter", L3-L5 "Builder", L6-L8 "Expert".`,
  },
  {
    id: 'B-comparison-table',
    prompt: `${STYLE_CLEAN}
Title at top, large: "PROMPTING vs RAG vs FINE-TUNING vs AGENTS"
Subtitle: "Which one does your problem actually need?"
Top half: four tall coloured cards side by side, each with an icon, a name and three short bullet lines:
Card 1 "Prompting" (blue): "Change the instructions" / "Minutes to try" / "Start here, always"
Card 2 "RAG" (teal): "Answer from your documents" / "Needs a search index" / "Shows its sources"
Card 3 "Fine-tuning" (amber): "Teach a style or format" / "Needs hundreds of examples" / "Not for new facts"
Card 4 "Agents" (violet): "Take steps and use tools" / "Needs limits and approvals" / "Most power, most risk"
Bottom half: a comparison table with a header row "Question | Prompting | RAG | Fine-tuning | Agents" and these rows:
"Uses your own data? | No | Yes | Partly | Yes, through tools"
"Effort to start | Low | Medium | High | Medium to high"
"Keeps facts current? | No | Yes | No | Yes"
"Azure service | Foundry playground | Azure AI Search | Foundry fine-tuning | Foundry Agent Service"
"Best first use | Drafts and summaries | Policy Q&A | Fixed output format | Multi-step tasks"
Under the table a highlighted rule box: "Rule of thumb: try prompting first, add RAG for facts, fine-tune for style, use agents only when the task needs actions."`,
  },
  {
    id: 'C-notebook-cheatsheet',
    prompt: `${STYLE_NOTEBOOK}
Header, large hand lettering: "MULTI-AGENT PATTERNS: CHEAT SHEET"
Under it a highlighted banner: "SERIES 1 - PART 1 OF 6"
A small tagline: "Pick the pattern before you write the code."
Six numbered boxed sections in a 3 by 2 grid, each with a highlighter header, a tiny flow doodle and 2 short lines:
1. SEQUENTIAL - doodle: three boxes in a line with arrows. Lines: "Each agent passes its result to the next" / "Use for: draft, review, publish"
2. CONCURRENT - doodle: one box splitting into three parallel boxes that merge. Lines: "Agents work at the same time" / "Use for: security, cost and speed reviews"
3. HANDOFF - doodle: a box passing a baton to another box. Lines: "One agent hands the case to a specialist" / "Use for: support triage"
4. GROUP CHAT - doodle: four boxes around a table. Lines: "Agents discuss, a manager picks who speaks" / "Use for: brainstorming, planning"
5. MAGENTIC - doodle: a manager box with a checklist directing small boxes. Lines: "A manager plans and assigns open tasks" / "Use for: research with unknown steps"
6. KEY TAKEAWAY - a speech bubble: "Start with one agent. Add a second only when a test shows it helps."
A yellow sticky note in a corner: "Built on Microsoft Agent Framework"`,
  },
  {
    id: 'D-mindmap-learning-path',
    prompt: `${STYLE_CLEAN}
Title banner at top, navy with white text: "HOW TO PREPARE FOR AI-103 IN 30 DAYS"
A mind map: in the centre a large rounded blue tile with the text "AI-103" and under it "Azure AI apps and agents". Five branches with thin connector lines, each ending in a labelled group box with 3 small item chips:
Branch 1 "Generative AI apps": chips "Model catalog", "Prompts", "RAG with AI Search"
Branch 2 "Agents that act": chips "Foundry Agent Service", "Tools", "Agent Framework"
Branch 3 "Language": chips "Text", "Speech and voice", "Translation"
Branch 4 "Vision": chips "Images", "Content Understanding", "Search"
Branch 5 "Production": chips "Evaluations", "Content Safety", "Monitoring"
At the bottom a panel titled "Suggested 4-week path" with 4 numbered steps joined by arrows:
1 "Week 1: Foundry and prompts"  2 "Week 2: RAG and agents"  3 "Week 3: Language and vision"  4 "Week 4: Evaluate, secure, practice exam"`,
  },
]

async function call(base, body) {
  const url = `${base}/openai/deployments/${DEPLOYMENT}/images/generations?api-version=2025-04-01-preview`
  const res = await fetch(url, { method: 'POST', headers: { 'api-key': KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(300_000) })
  const text = await res.text()
  let j = {}; try { j = JSON.parse(text) } catch { /* keep text */ }
  return { ok: res.ok, status: res.status, j, text }
}

await mkdir(OUT, { recursive: true })
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const report = []
for (const s of SAMPLES.filter(x => !only || only.includes(x.id))) {
  let done = false
  for (const base of BASES) {
    for (const body of [
      { prompt: s.prompt, size: '1024x1536', quality: 'high', n: 1 },
      { prompt: s.prompt, size: '1024x1536', n: 1 },
      { prompt: s.prompt, size: 'auto', n: 1 },
    ]) {
      const t0 = Date.now()
      const r = await call(base, body).catch(e => ({ ok: false, status: 0, text: String(e) }))
      const secs = ((Date.now() - t0) / 1000).toFixed(0)
      const host = new URL(base).host
      if (r.ok && r.j?.data?.[0]?.b64_json) {
        await writeFile(`${OUT}/${s.id}.png`, Buffer.from(r.j.data[0].b64_json, 'base64'))
        report.push(`${s.id}: OK from ${host} (${body.quality || 'default'} quality, ${secs}s)`)
        done = true; break
      }
      report.push(`${s.id}: ${host} ${body.quality || 'default'} -> HTTP ${r.status} ${(r.j?.error?.code || '')} ${(r.j?.error?.message || r.text || '').slice(0, 300)}`)
      if (r.status === 404 || r.status === 401 || r.status === 403) break
    }
    if (done) break
  }
}
console.log(report.join('\n'))
await writeFile(`${OUT}/report.txt`, report.join('\n') + '\n')
