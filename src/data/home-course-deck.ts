/**
 * The course carousel pinned at the top of the home page (owner, 14 December 2026: "Can we have this card carousel
 * on the website homepage at the start ... Pinned like thing"). The cards are the course's LinkedIn carousel, with
 * two changes for the website: the foot carries the logo, not a person's name (AGENTS.md: nobody is named as the
 * trainer), and the last card opens the course here instead of pointing to a LinkedIn comment.
 *
 * To feature another course, change this file only. The figures must match the course page itself.
 */

type Numbered = { n: number; label: string; heading: string }

export type DeckCard =
  | { kind: 'hook'; heading: string; body: string }
  | (Numbered & { kind: 'text'; body: string })
  | (Numbered & { kind: 'steps'; items: string[] })
  | (Numbered & { kind: 'numbers'; items: Array<[string, string]> })
  | (Numbered & { kind: 'list'; items: string[] })
  | { kind: 'close'; heading: string; body: string; button: string }

const cards: DeckCard[] = [
  { kind: 'hook', heading: 'Most engineers learn GenAI from scattered notebooks.', body: "Here's the path from a first prompt to a team of AI agents." },
  { kind: 'text', n: 1, label: 'The project', heading: 'One real project, start to finish', body: 'An on-call assistant that reads runbooks, answers with sources, and is checked by a reviewer and guardrails.' },
  { kind: 'steps', n: 2, label: 'The path', heading: 'Seven steps, in order', items: ['Prompts', 'Evaluation', 'Tools', 'LangGraph workflows', 'Multi-agent', 'RAG', 'Guardrails and audit'] },
  { kind: 'text', n: 3, label: "How it's taught", heading: 'You try first. Then watch the solution, line by line.', body: 'Every activity works this way, with real VS Code recordings.' },
  { kind: 'numbers', n: 4, label: 'The numbers', heading: "What's inside", items: [['12', 'modules'], ['16', 'hands-on labs'], ['39', 'demos'], ['39', 'activities'], ['24', 'coding exercises you run in the browser']] },
  { kind: 'list', n: 5, label: 'The career part', heading: 'Ready for the job, not just the exam', items: ['2 final skills assessments', 'An interview question bank for every module', 'A career kit: roles, portfolio, resume, interview rounds and a 30-day plan'] },
  { kind: 'list', n: 6, label: "Who it's for", heading: 'Built for three kinds of people', items: ['Engineers starting out in GenAI', 'Teams moving into AI work', 'People switching careers'] },
  { kind: 'close', heading: 'Generative AI for Engineers: From Prompts to AI Agents', body: 'On the Gennoor Learning Studio, at your own pace.', button: 'Start the course' },
]

export const HOME_COURSE_DECK = {
  title: 'Generative AI for Engineers: From Prompts to AI Agents',
  line: 'One real project, built step by step in Python, from your first prompt to a team of AI agents.',
  href: '/studio/genai-eng',
  cards,
}
