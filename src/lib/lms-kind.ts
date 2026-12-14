// Client-safe helpers: what kind of item is this, and how do we colour it.
export type LmsKind = 'lecture' | 'lab' | 'demo' | 'quiz' | 'coding'

export const KIND_COLOR: Record<LmsKind, string> = {
  lecture: '#3b82f6',
  lab: '#e3a13a',
  demo: '#22a699',
  quiz: '#9aa3b2',
  // violet: something to do or practise (docs/DESIGN.md, icon tiles)
  coding: '#8b5cf6',
}

export const KIND_LABEL: Record<LmsKind, string> = {
  lecture: 'Lectures',
  lab: 'Lab videos',
  demo: 'Demos',
  quiz: 'Quizzes',
  coding: 'Coding exercises',
}

export function kindOf(item: { type: string; kind?: string }): LmsKind {
  if (item.type === 'quiz') return 'quiz'
  if (item.type === 'coding') return 'coding'
  return item.kind === 'lab' || item.kind === 'demo' ? item.kind : 'lecture'
}
