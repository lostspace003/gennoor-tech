import type { SiteChunk } from './store'

/**
 * Search by words, for when the search by meaning is away. Rare words count for more, a word in the title counts
 * three times, and a course code matches however it is typed ("AB 100", "ab100"). No service, no cost.
 */
const COMMON = new Set('the and for with how can you have does what which want about your that this from into will need some any are there please tell when who our not get its was has but all'.split(' '))
const words = (s: string) => (s.toLowerCase().replace(/\b([a-z]{2,4})[ -]?(\d{3})\b/g, '$1$2').match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => w.length > 1 && !COMMON.has(w))

export function wordSearch(question: string, chunks: SiteChunk[], k: number): Array<{ chunk: SiteChunk; score: number }> {
  const asked = [...new Set(words(question))]
  if (!asked.length) return []
  const read = chunks.map((chunk) => ({ chunk, title: new Set(words(chunk.title)), text: new Set(words(chunk.text)) }))
  const worth = new Map(asked.map((w) => [w, Math.log(1 + chunks.length / (1 + read.filter((c) => c.title.has(w) || c.text.has(w)).length))]))
  return read
    .map(({ chunk, title, text }) => ({ chunk, score: asked.reduce((n, w) => n + (worth.get(w) || 0) * (title.has(w) ? 3 : text.has(w) ? 1 : 0), 0) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}
