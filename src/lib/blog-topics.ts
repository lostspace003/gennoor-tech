import type { BlogPostMeta } from '@/data/blog-posts'

/**
 * How the blog list is organised (owner, 13 December 2026: "better orientation of the content in the blog and better
 * filters ... Keeping it simple and yet effective"). Until then the list had 26 category chips, 16 of them with one
 * article each. Now a reader picks one of seven plain topics, guides or news, and can search; each topic points to the
 * training that teaches it. Only pages that exist are linked (the same list the article writer may link to).
 */
export interface Topic { key: string; label: string; cats: string[]; course: { href: string; label: string } }

export const TOPICS: Topic[] = [
  { key: 'microsoft', label: 'Microsoft and Copilot', cats: ['Microsoft AI', 'Azure AI'], course: { href: '/services/certifications', label: 'Microsoft certification prep' } },
  { key: 'agents', label: 'AI agents', cats: ['AI Agents'], course: { href: '/studio', label: 'Hands-on courses in the Learning Studio' } },
  { key: 'models', label: 'AI models and tools', cats: ['AI Models', 'AI Tools'], course: { href: '/claude', label: 'Claude training' } },
  { key: 'building', label: 'Building with AI', cats: ['AI Architecture', 'AI Engineering', 'MLOps'], course: { href: '/studio', label: 'Hands-on courses in the Learning Studio' } },
  { key: 'strategy', label: 'Strategy and governance', cats: ['AI Strategy', 'AI Privacy'], course: { href: '/services/training', label: 'Training for your team' } },
  { key: 'security', label: 'AI security', cats: ['AI Security'], course: { href: '/services/training', label: 'Training for your team' } },
  { key: 'industry', label: 'AI by industry', cats: [], course: { href: '/services/training', label: 'Training for your team' } },
]

const BY_CAT = new Map(TOPICS.flatMap(t => t.cats.map(c => [c, t.key] as const)))

/** The topic of a post: by its category; any other "<industry> AI" category is AI by industry. */
export function topicOf(p: Pick<BlogPostMeta, 'category'>): string {
  return BY_CAT.get(p.category) || (/ AI$/.test(p.category) ? 'industry' : 'strategy')
}

export type Kind = 'guide' | 'news'
export const KIND_LABEL: Record<Kind, string> = { guide: 'Guides and checklists', news: 'News and our take' }

/** A guide teaches how to do or judge something; everything else explains a piece of news and what to do about it. */
export function kindOf(p: Pick<BlogPostMeta, 'title'>): Kind {
  return /\b(guide|how to|checklist|playbook|framework|roadmap|build|building|what are|what is|practical|step|starting)\b/i.test(p.title) ? 'guide' : 'news'
}

/** Every word typed must appear in the title, the summary, the category or a tag. Case and accents are ignored. */
export function matchesSearch(p: Pick<BlogPostMeta, 'title' | 'excerpt' | 'category' | 'tags'>, q: string): boolean {
  const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const words = fold(q.slice(0, 100)).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold([p.title, p.excerpt, p.category, ...(p.tags || [])].join(' '))
  return words.every(w => hay.includes(w))
}
