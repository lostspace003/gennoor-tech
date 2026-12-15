/**
 * The picture route for an infographic post (owner, 15 December 2026: "use an agentic system to revise, check").
 *
 * 1. The image model (gpt-image-2) draws a portrait cheat sheet from the art brief. Every word in double quotes in the
 *    brief must appear in the picture exactly.
 * 2. A checker (the text model, reading the picture) reads every word against that list and judges the layout.
 * 3. If a word is wrong or missing, the picture is edited with the checker's fix, at most three pictures in all.
 * 4. The real logo strip goes under the picture by code (`brandImageBuffer`): the image model is never asked to draw it.
 *
 * A picture with a wrong or missing word is never used. The two GIF posts are drawn by code (`levelsScene`,
 * `loopScene`) and rendered by the agent service, so their words are exact by construction.
 * Every step's cost goes on the Social studio's spend ledger under the post's draft.
 */
import { aiModels } from '@/lib/ai-models'
import { agentFetch, agentServiceConfigured } from '@/lib/social/agent-service'
import { TEXT_MODEL, brandImageBuffer, foundry, recordSpend, textUsd, tokensOf } from '@/lib/social/studio'

const API = 'api-version=2025-04-01-preview'
// gpt-image-2 list prices per 1M tokens (Azure, December 2026); the Azure invoice is the final word.
const IMG_IN = Number(process.env.FOUNDRY_IMAGE_USD_IN || 5) / 1e6
const IMG_OUT = Number(process.env.FOUNDRY_IMAGE_USD_OUT || 30) / 1e6
const IMG_FALLBACK = Number(process.env.FOUNDRY_IMAGE_USD || 0.17)

export type PictureStyle = 'clean' | 'notebook'

/**
 * The looks a picture can take, inside the brand: the same kind of post never wears the same look twice in a row
 * (owner, 15 December 2026: "Fresh idea fresh design will be created rather then repetitive?").
 */
export type Look = 'white' | 'navy' | 'cream' | 'blueprint' | 'paper' | 'grid' | 'dots'
export const LOOKS: Record<PictureStyle, Look[]> = { clean: ['white', 'navy', 'cream', 'blueprint'], notebook: ['paper', 'grid', 'dots'] }

const STYLE: Record<PictureStyle, string> = {
  clean: 'Style: a clean, professional LinkedIn infographic in portrait format, rounded cards, small flat line icons, crisp sans-serif type, generous spacing, strong visual hierarchy.',
  notebook: "Style: a hand-drawn study-notes sheet, like a neat engineer's notebook: thin black marker lines, numbered boxed sections, small doodle icons, check marks, neat print lettering.",
}
const LOOK_TEXT: Record<Look, string> = {
  white: 'Colours: white background, navy (#0b1f3a) headings, one blue accent (#2a78d6) with soft teal, amber and violet section tints.',
  navy: 'Colours: deep navy background (#0b1f3a), white headings, bright cyan (#38bdf8) and amber (#f59e0b) accents, cards with thin light borders on a slightly lighter navy.',
  cream: 'Colours: warm cream paper background (#f6f3ec), charcoal (#1f2937) headings, coral (#e4572e) as the one strong accent with soft teal, bold numbered blocks.',
  blueprint: 'Colours: pale blue-grey background (#eef3f9) with a faint grid, navy headings, diagrams drawn in thin blue (#2a78d6) lines with white cards, one amber highlight.',
  paper: 'Paper: plain white paper, highlighter headers in yellow, pink, green and blue.',
  grid: 'Paper: light squared graph paper, highlighter headers in green and blue, a red underline for the key point.',
  dots: 'Paper: dotted bullet-journal paper, highlighter headers in pink and yellow, sticky-note boxes for the key points.',
}
const RULES = 'Every word in double quotes must be spelled exactly as given and be sharp and readable on a phone. Draw each quoted word or phrase exactly once: never the same label in several boxes. Add no other words, numbers or labels beyond section numbers. No logos, no website, no people, no photographs.'

/** The words the picture must carry: everything in double quotes in the brief, each once. */
export function quotedWords(brief: string): string[] {
  const out: string[] = []
  for (const m of brief.matchAll(/"([^"\n]{1,200})"/g)) { const w = m[1].trim(); if (w && !out.includes(w)) out.push(w) }
  return out
}

export const pictureBrief = (brief: string, style: PictureStyle, look: Look = LOOKS[style][0]) => `${STYLE[style]} ${LOOK_TEXT[look]} Where the brief names colours, keep this look and use them only as accents. ${RULES}

${brief}`

const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')
const jsonOf = (s: string): any => { const m = String(s).match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : {} } catch { return {} } }

export interface Verdict { pass: boolean; score: number; misspelled: { seen?: string; expected?: string }[]; missing: string[]; layout: string[]; repeated: string[]; tooSimilar: boolean; fix: string }

const CHECKER = `You are a strict proofreader and art director for LinkedIn infographics. You are given a picture and the exact words it must contain.
Read every word in the picture, one by one. Report:
- misspelled: every given word or phrase drawn differently (garbled letters, wrong spelling, merged or split words), as {"seen","expected"};
- missing: any given word or phrase that is not in the picture;
- extra: text in the picture that was not given (ignore section numbers);
- layout: overlapping or cut-off text, text too small to read on a phone 390 pixels wide, a cramped or confusing layout;
- repeated: every label or phrase drawn in more than one box or place when the given words list it only once (for example the same "Not yet" beside every step), and any boxes that carry the same words and so say nothing new;
- score: 1 to 10, how well it would stop a scroll and be saved on LinkedIn.
- tooSimilar: after the picture to check you may be given earlier pictures from the same account. true if a reader scrolling past could take the picture for one of them: the same background colour AND the same layout AND the same kind of diagram. Different words alone do not make it different.
pass is true only if misspelled, missing and repeated are empty, tooSimilar is false and score is 7 or more.
fix: if not pass, one short instruction for the image editor that lists exactly what to change, quoting the correct words.
Reply as JSON only: {"pass": boolean, "score": number, "misspelled": [], "missing": [], "extra": [], "layout": [], "repeated": [], "tooSimilar": boolean, "fix": string}`

async function draw(prompt: string, editFrom?: Buffer): Promise<{ png: Buffer; usd: number }> {
  const m = await aiModels()
  let res: Response
  if (editFrom) {
    const form = new FormData()
    form.append('image', new Blob([new Uint8Array(editFrom)], { type: 'image/png' }), 'current.png')
    form.append('prompt', prompt); form.append('size', '1024x1536'); form.append('quality', 'high'); form.append('n', '1')
    res = await fetch(`${m.base}/openai/deployments/${encodeURIComponent(m.image)}/images/edits?${API}`, { method: 'POST', headers: await m.header(), body: form, signal: AbortSignal.timeout(400_000) })
  } else {
    res = await fetch(`${m.base}/openai/deployments/${encodeURIComponent(m.image)}/images/generations?${API}`, { method: 'POST', headers: { ...(await m.header()), 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, size: '1024x1536', quality: 'high', n: 1 }), signal: AbortSignal.timeout(400_000) })
  }
  const j = await res.json().catch(() => ({}))
  const b64 = j?.data?.[0]?.b64_json
  if (!res.ok || !b64) throw new Error(`The image model refused (${res.status}): ${String(j?.error?.message || 'no image').slice(0, 160)}`)
  const u = j.usage || {}
  return { png: Buffer.from(b64, 'base64'), usd: u.output_tokens ? (u.input_tokens || 0) * IMG_IN + u.output_tokens * IMG_OUT : IMG_FALLBACK }
}

async function check(png: Buffer, words: string[], recent: Buffer[] = []): Promise<{ v: Verdict; usd: number; tokens: number }> {
  const earlier = recent.slice(0, 2).flatMap((b, i) => [{ type: 'input_text', text: `Earlier picture ${i + 1} (only to judge tooSimilar):` }, { type: 'input_image', image_url: `data:image/png;base64,${b.toString('base64')}` }])
  const j = await foundry('/openai/v1/responses', {
    model: (await aiModels()).review, instructions: CHECKER, reasoning: { effort: 'medium' },
    input: [{ role: 'user', content: [{ type: 'input_text', text: `The exact words:\n${words.map(w => `- ${w}`).join('\n')}` }, { type: 'input_image', image_url: `data:image/png;base64,${png.toString('base64')}` }, ...earlier] }],
  })
  const r = jsonOf(textOf(j))
  const list = (x: unknown) => (Array.isArray(x) ? x : [])
  // The checker sometimes gives an object in place of a phrase; turned into its words, never into "[object Object]",
  // which the next drawing would copy onto the picture.
  const said = (x: unknown): string => typeof x === 'string' ? x : x && typeof x === 'object' ? Object.values(x as Record<string, unknown>).filter(y => typeof y === 'string' || typeof y === 'number').join(': ') : String(x ?? '')
  const v: Verdict = { pass: false, score: Number(r.score) || 0, misspelled: list(r.misspelled), missing: list(r.missing).map(said).filter(Boolean), layout: list(r.layout).map(said).filter(Boolean), repeated: list(r.repeated).map(said).filter(Boolean), tooSimilar: recent.length > 0 && r.tooSimilar === true, fix: String(r.fix || '') }
  // The pass is decided here from what was found, not taken from the checker's own word.
  v.pass = !v.misspelled.length && !v.missing.length && !v.repeated.length && !v.tooSimilar && v.score >= 7
  return { v, usd: textUsd(j), tokens: tokensOf(j) }
}

/** Wrong or missing words, or a near copy of a recent post, make a picture unusable; a low score alone does not. */
const usable = (v: Verdict) => !v.misspelled.length && !v.missing.length && !v.repeated.length && !v.tooSimilar

/** Where a cost is written: the Social studio's ledger, or a test's own list. */
export type SpendFn = (draftId: string, label: string, usd: number, tokens?: number) => Promise<void>

export interface PictureResult { png: Buffer | null; pictures: number; verdicts: Verdict[]; usd: number; note: string }

/**
 * Draws, checks and fixes one infographic. Returns the branded PNG of the best picture whose words are all right
 * (a passing one first), or null when no picture got every word right.
 */
export async function makePicture(spendId: string, brief: string, style: PictureStyle, look: Look = LOOKS[style][0], recent: Buffer[] = [], opts: { maxPictures?: number; spend?: SpendFn } = {}): Promise<PictureResult> {
  const maxPictures = opts.maxPictures ?? 3, spend = opts.spend ?? recordSpend
  const words = quotedWords(brief)
  if (!words.length) throw new Error('The picture brief names no words in double quotes.')
  const prompt = pictureBrief(brief, style, look)
  const verdicts: Verdict[] = []
  let usd = 0, best: { png: Buffer; v: Verdict } | null = null
  let img = await draw(prompt)
  usd += img.usd; await spend(spendId, 'Plan: picture drawn', img.usd)
  for (let n = 1; ; n++) {
    const c = await check(img.png, words, recent)
    usd += c.usd; await spend(spendId, `Plan: picture ${n} checked (${c.v.pass ? 'pass' : 'fix'}, score ${c.v.score})`, c.usd, c.tokens)
    verdicts.push(c.v)
    if (usable(c.v) && (!best || c.v.score > best.v.score)) best = { png: img.png, v: c.v }
    if (c.v.pass || n >= maxPictures) break
    const fix = [c.v.fix || [...c.v.misspelled.map(m => `write "${m.expected}"`), ...c.v.missing.map(m => `add "${m}"`)].join('; '), ...c.v.repeated.map(r => `draw "${r}" only once`)].filter(Boolean).join('; ')
    if (c.v.tooSimilar) {
      // A near copy of a recent post is drawn again from the start, not patched.
      img = await draw(`${prompt}\n\nMake it look clearly different from the account's recent posts: another layout and another kind of diagram.${fix ? ` Also: ${fix}` : ''}`)
    } else try {
      img = await draw(`Keep this infographic exactly as it is: the same layout, colours and words. Change only this: ${fix} ${RULES}`, img.png)
    } catch {
      img = await draw(`${prompt}\n\nTake special care with: ${fix}`)
    }
    usd += img.usd; await spend(spendId, `Plan: picture ${n + 1} drawn`, img.usd)
  }
  if (!best) return { png: null, pictures: verdicts.length, verdicts, usd, note: verdicts.some(v => v.tooSimilar) ? 'no picture had every word right and looked new' : 'no picture had every word right' }
  const branded = await brandImageBuffer(best.png)
  return { png: branded.data, pictures: verdicts.length, verdicts, usd, note: `${look} look, ${best.v.pass ? 'passed' : 'words right, layout weaker'} (score ${best.v.score})${branded.branded ? '' : ', logo strip not added'}` }
}

// ---- GIFs drawn by code ------------------------------------------------------------------------------------------

type El = Record<string, unknown>
const W = 1080, H = 1350
const INK = '#0b1f3a', BLUE = '#2a78d6', MUTED = '#475569'

/** The eight levels of building AI agents on Azure, climbing one level at a time (post 04). */
export const LEVELS: [string, string, string, string][] = [
  ['L1', 'The Prompt Writer', 'Role, context, format', 'Foundry playground'],
  ['L2', 'The App Builder', 'Call a model from code', 'Foundry SDK, Python'],
  ['L3', 'The RAG Engineer', 'Answer from your documents', 'Azure AI Search'],
  ['L4', 'The Tool User', 'Let the model call functions', 'Function calling'],
  ['L5', 'The Agent Builder', 'Goals, tools, memory', 'Foundry Agent Service'],
  ['L6', 'The Orchestrator', 'Agents working together', 'Microsoft Agent Framework'],
  ['L7', 'The Guardian', 'Safety and evaluation', 'Content Safety, Evaluations'],
  ['L8', 'The Shipper', 'Monitor and scale', 'Tracing, Azure Monitor'],
]
const TINTS = ['#dbeafe', '#dbeafe', '#ccfbf1', '#ccfbf1', '#ccfbf1', '#ede9fe', '#ede9fe', '#ede9fe']

export function levelsScene(): Record<string, unknown> {
  const els: El[] = [
    { type: 'text', text: '8 LEVELS OF AI AGENTS', x: 0.5, y: 0.045, size: 56, bold: true, color: INK, max_width: 0.9, in: { at: 0, dur: 0.5, anim: 'fade' } },
    { type: 'text', text: 'On Azure, from your first prompt to production', x: 0.5, y: 0.1, size: 34, color: MUTED, in: { at: 0.3, dur: 0.5, anim: 'fade' } },
  ]
  // Level 1 at the bottom, level 8 at the top; each step sits a little further right, like a staircase.
  const top = 0.145, rowH = 0.093
  LEVELS.forEach(([lv, role, focus, tools], i) => {
    const y = top + (7 - i) * rowH, x = 0.05 + i * 0.022, at = 0.8 + i * 0.9
    els.push(
      { type: 'shape', shape: 'rect', x, y, w: 0.9 - i * 0.022, h: rowH - 0.012, color: TINTS[i], radius: 18, in: { at, dur: 0.45, anim: 'grow-x' } },
      { type: 'text', text: lv, x: x + 0.02, y: y + 0.04, size: 40, bold: true, color: BLUE, align: 'left', in: { at: at + 0.2, dur: 0.4, anim: 'fade' } },
      { type: 'text', text: role, x: x + 0.12, y: y + 0.025, size: 32, bold: true, color: INK, align: 'left', max_width: 0.75, in: { at: at + 0.25, dur: 0.4, anim: 'slide-left' } },
      { type: 'text', text: `${focus}  ·  ${tools}`, x: x + 0.12, y: y + 0.058, size: 24, color: MUTED, align: 'left', max_width: 0.75, in: { at: at + 0.35, dur: 0.4, anim: 'fade' } },
    )
  })
  els.push({ type: 'text', text: 'Most teams stall between level 3 and level 5. Which level are you on?', x: 0.5, y: 0.94, size: 30, bold: true, color: INK, max_width: 0.86, in: { at: 8.3, dur: 0.6, anim: 'fade' } })
  return { width: W, height: H, fps: 10, duration: 13, background: { from: '#f6f3ec', to: '#ffffff', angle: 90 }, elements: els }
}

/** The seven steps an agent takes after a question, appearing one by one (post 16). Words from the post itself. */
export const LOOP_STEPS = [
  'Reads your question and its instructions',
  'Makes a plan',
  'Calls a tool, like a search over your documents',
  'Reads what came back: is it enough?',
  'If not, calls another tool',
  'Writes the answer and shows its sources',
  'A check runs before you see it',
]

export function loopScene(): Record<string, unknown> {
  const els: El[] = [
    { type: 'text', text: 'THE 10 SECONDS AFTER YOU ASK AN AGENT', x: 0.5, y: 0.065, size: 50, bold: true, color: INK, max_width: 0.9, in: { at: 0, dur: 0.5, anim: 'fade' } },
    { type: 'text', text: 'Seven steps, one loop', x: 0.5, y: 0.15, size: 34, color: MUTED, in: { at: 0.3, dur: 0.5, anim: 'fade' } },
  ]
  const top = 0.195, rowH = 0.095
  LOOP_STEPS.forEach((s, i) => {
    const y = top + i * rowH, at = 0.9 + i * 1.1, warn = i === 3
    els.push(
      { type: 'shape', shape: 'rect', x: 0.06, y, w: 0.88, h: rowH - 0.016, color: warn ? '#fef3c7' : '#eef4fd', radius: 18, in: { at, dur: 0.4, anim: 'grow-x' } },
      { type: 'shape', shape: 'circle', x: 0.085, y: y + 0.012, w: 0.075, h: 0.06, color: warn ? '#d97706' : BLUE, in: { at: at + 0.1, dur: 0.35, anim: 'scale' } },
      { type: 'text', text: String(i + 1), x: 0.122, y: y + 0.041, size: 36, bold: true, color: '#ffffff', in: { at: at + 0.2, dur: 0.3, anim: 'fade' } },
      { type: 'text', text: s, x: 0.2, y: y + 0.041, size: 32, bold: warn, color: INK, align: 'left', max_width: 0.72, in: { at: at + 0.25, dur: 0.4, anim: 'slide-left' } },
    )
  })
  els.push({ type: 'text', text: 'Most bad answers come from step 4.', x: 0.5, y: 0.9, size: 36, bold: true, color: '#b45309', in: { at: 9.2, dur: 0.6, anim: 'fade' } })
  return { width: W, height: H, fps: 10, duration: 13, background: { from: '#ffffff', to: '#f3f6fb', angle: 90 }, elements: els }
}

/** Renders a scene to a GIF on the agent service (which adds the logo strip). */
export async function renderGif(scene: Record<string, unknown>): Promise<{ gif: string; seconds: number }> {
  if (!agentServiceConfigured()) throw new Error('The agent service is not configured, so the GIF cannot be drawn.')
  const r = await agentFetch('/render', { scene }, AbortSignal.timeout(300_000))
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.gif) throw new Error(`The GIF could not be drawn (${r.status}): ${String(j?.detail || '').slice(0, 160)}`)
  return { gif: j.gif, seconds: Number(j.seconds) || 13 }
}
