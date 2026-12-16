import type { LmsCourseCard } from '@/lib/lms'
import type { IconName } from '@/components/academy/StudioFilters'

/**
 * How the Learning Studio page is divided (owner, 16 December 2026: "better filter and partition of courses"). Every
 * course is on exactly one shelf, worked out from what the admin already chose for it (type, company, area), so a new
 * course finds its shelf by itself. A shelf with no course is not shown.
 */
export interface Shelf { id: string; label: string; line: string; icon: IconName }

const certShelf = (vendor: string): Shelf => ({
  id: `cert-${vendor.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  label: vendor === 'Vendor-neutral' ? 'Other certifications' : `${vendor} certifications`,
  line: 'Prepare for the exam and build the real thing',
  icon: 'cert',
})
const PROJECTS: Shelf = { id: 'projects', label: 'Projects', line: 'Build one real project from start to finish', icon: 'project' }
const BUSINESS: Shelf = { id: 'business', label: 'For leaders and teams', line: 'Understand AI, plan for it and use it at work', icon: 'business' }
const BUILDERS: Shelf = { id: 'builders', label: 'For engineers', line: 'Build AI applications and agents with real tools', icon: 'builder' }

export function shelfOf(c: Pick<LmsCourseCard, 'kind' | 'vendor' | 'track'>): Shelf {
  if (c.kind === 'certification') return certShelf(c.vendor)
  if (c.kind === 'project') return PROJECTS
  return c.track === 'builder' ? BUILDERS : BUSINESS
}

/** The shelves that have a course, in order: certifications (companies in the given order), projects, then the rest. */
export function shelvesOf(courses: Pick<LmsCourseCard, 'kind' | 'vendor' | 'track'>[], vendorOrder: string[]): Shelf[] {
  const order = [...vendorOrder.map(v => certShelf(v).id), PROJECTS.id, BUSINESS.id, BUILDERS.id]
  const at = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  const all = new Map(courses.map(c => { const s = shelfOf(c); return [s.id, s] as const }))
  return [...all.values()].sort((a, b) => at(a.id) - at(b.id))
}

/** How long a course is. The bounds are hours of video. */
export const LENGTHS = [
  { id: 'short', label: 'Under 2 hours', has: (h: number) => h > 0 && h < 2 },
  { id: 'medium', label: '2 to 8 hours', has: (h: number) => h >= 2 && h < 8 },
  { id: 'long', label: '8 hours or more', has: (h: number) => h >= 8 },
] as const
