/** The real services behind the 30-day plan (src/lib/social/plan.ts). The check script uses made-up ones instead. */
import { sendAdminAlert } from '@/lib/blog-publish'
import { loadState, saveState } from '@/lib/autopilot/live'
import { proPostRules } from '@/lib/writing-rules'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { levelsScene, loopScene, renderGif } from './infographic'
import { PLAN } from './plan-posts'
import { ownerFacts } from './rules-gate'
import { TEXT_MODEL, foundry, listDrafts, mutateDraft, recordSpend, saveDrafts, readBlob, saveMotion, textUsd, tokensOf, writeBlob } from './studio'
import { planTick, usableNews, type PlanDeps } from './plan'

const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')
const jsonOf = (s: string): any => { const m = String(s).match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : {} } catch { return {} } }

export function livePlanDeps(): PlanDeps {
  return {
    now: () => new Date(),
    drafts: listDrafts,
    create: async d => { await saveDrafts([d, ...(await listDrafts())]) },
    mutate: async (id, fn) => { await mutateDraft(id, fn) },
    facts: ownerFacts,
    news: async (topic, spendId) => {
      const today = new Date().toISOString().slice(0, 10)
      const j = await foundry('/openai/v1/responses', {
        model: TEXT_MODEL, tools: [{ type: 'web_search' }], reasoning: { effort: 'low' },
        instructions: 'You find current news for a LinkedIn post. Use web search. Only items from the publisher\'s own site (Microsoft, Azure, GitHub, Anthropic, OpenAI), published in the 14 days before the date given. Give the date the page itself shows. Reply as JSON only: {"items": [{"title": string, "date": "YYYY-MM-DD", "what": string (one plain sentence of what happened; say "in preview" for each feature the page calls a preview), "source": string (publisher), "url": string (the page)}]} with 0 to 3 items, newest first.',
        input: `Today is ${today}. Find news about: ${topic}.`,
      })
      await recordSpend(spendId, 'Plan: news check', textUsd(j), tokensOf(j))
      return usableNews(jsonOf(textOf(j)).items, new Date())
    },
    opening: async (post, item, spendId) => {
      const [first] = post.text.split(/\n\s*\n/)
      const j = await foundry('/openai/v1/responses', {
        model: TEXT_MODEL, reasoning: { effort: 'low' },
        instructions: `${proPostRules('I')}

You are given one LinkedIn post that is already approved and one news item from this week. Decide whether the news item is plainly about the post's subject. If it is, write a new opening paragraph for the post (one or two short sentences, the first line at most 14 words, no question, no link) that starts from the news item and leads into the rest of the post, which stays as it is. Keep any "Part N of 5" exactly. State only what the news item says, and call a feature in preview a preview. If it does not fit, reply with fits false.
Reply as JSON only: {"fits": boolean, "opening": string}`,
        input: `THE NEWS ITEM (${item.date}, ${item.source}): ${item.title}. ${item.what}\n\nTHE CURRENT OPENING:\n${first}\n\nTHE WHOLE POST:\n${post.text}`,
      })
      await recordSpend(spendId, 'Plan: opening from the news', textUsd(j), tokensOf(j))
      const r = jsonOf(textOf(j))
      return r.fits === true ? String(r.opening || '') : ''
    },
    ownPicture: async postId => {
      // The id is one of our own posts, never a name that came in, so the file is always one of ours.
      const post = PLAN.find(p => p.id === postId)
      if (!post) return null
      return readFile(join(process.cwd(), 'plan-pictures', `${post.id}.png`)).catch(() => null)
    },
    gif: async style => { const scene = style === 'gif-levels' ? levelsScene() : loopScene(); return { ...(await renderGif(scene)), scene } },
    saveImage: (id, png) => writeBlob(`social/${id}.png`, png, 'image/png'),
    saveGif: async (id, gif, seconds, scene) => { await saveMotion(id, { gif, seconds }, scene) },
    alert: sendAdminAlert,
    auto: async () => (await planSettings()).autoSchedule,
    quiet: async dates => {
      const s = await loadState()
      const have = new Set(s.config.quietDates || [])
      const add = dates.filter(d => !have.has(d))
      if (!add.length) return 0
      s.config.quietDates = [...have, ...add].sort()
      await saveState(s)
      return add.length
    },
  }
}

export const livePlanTick = () => planTick(livePlanDeps())

const SETTINGS = 'social/plan-settings.json'
/**
 * The plan's one switch. On until the owner turns it off on the Autopilot page (owner, 15 December 2026, "Yes, go
 * ahead" to the plan's posts going out in the daytime with their first comments). A switch that cannot be read is off.
 */
export async function planSettings(): Promise<{ autoSchedule: boolean; changedAt?: string; by?: string }> {
  try { const raw = await readBlob(SETTINGS); if (!raw) return { autoSchedule: true }; const j = JSON.parse(raw.toString('utf-8')); return { autoSchedule: j.autoSchedule === true, changedAt: j.changedAt, by: j.by } } catch { return { autoSchedule: false } }
}
export async function setPlanAuto(on: boolean, by: string) {
  await writeBlob(SETTINGS, JSON.stringify({ autoSchedule: on === true, changedAt: new Date().toISOString(), by: String(by || '').slice(0, 120) }), 'application/json')
}
