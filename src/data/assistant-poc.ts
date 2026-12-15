/**
 * The facts behind the GennoorCare proof of concept (/automation/ai-assistant) and its card on the course page.
 * The answers are the assistant's own, from a run of scripts/bot-check.ts --live on 15 December 2026. What each step
 * says it does is what the code does (src/lib/bot, src/app/api/gennoorcare). Change one, change the other.
 */
export const ASSISTANT_PAGE = '/automation/ai-assistant'
export const ASSISTANT_COURSE = { slug: 'genai-eng', href: '/studio/genai-eng', title: 'Generative AI for Engineers: From Prompts to AI Agents' }

export type DemoKind = 'course' | 'training' | 'automation'
export interface DemoScene { question: string; answer: string; kind: DemoKind; card: string; line: string }

/** Real questions with the answers it gave. */
export const SCENES: DemoScene[] = [
  { question: 'We are 40 people in finance and need AI training', answer: 'We offer customized live AI training built around your finance team’s work and needs. It can be done online or at your office.', kind: 'training', card: 'Training for your team', line: 'Live training built around the work your people do' },
  { question: 'My team copies invoices into Excel all day', answer: 'We can automate your invoice copying process with a proof of concept to save time and reduce errors.', kind: 'automation', card: 'Automation and proofs of concept', line: 'One process at a time, with a working proof of concept' },
  { question: 'I am a Python developer and I want to build AI agents', answer: 'For a Python developer wanting to build AI agents, our course ‘Build and Ship AI Agents on Microsoft Azure’ fits well.', kind: 'course', card: 'AI-103: Build and Ship AI Agents on Microsoft Azure', line: 'Learning Studio course, with labs and a certificate' },
]

/** One question, followed from the moment it is sent to the answer. `module` is the course module the idea is from. */
export const STEPS = [
  { key: 'guard', module: 12, concept: 'Guardrails', title: 'It checks the door', body: 'Is someone trying to trick it, or sending hundreds of questions? Those get a fixed, polite line, and the AI model is never asked.', shows: [['Trying to change its rules?', 'No'], ['Within the limits?', 'Yes']] },
  { key: 'cache', module: 10, concept: 'Saved answers', title: 'It looks for an answer it already has', body: 'When a first question has been asked in the same words that day, the saved answer is given at once. It costs nothing.', shows: [['Asked in these words today?', 'Not yet'], ['Next', 'Find the facts']] },
  { key: 'search', module: 9, concept: 'Retrieval (RAG)', title: 'It reads our own pages', body: 'It finds the parts of our website that are closest to the question. It does not search the internet, and it does not answer from memory.', shows: [['Looking for', 'AI training, finance, team'], ['Reads', 'Up to 5 of our pages']] },
  { key: 'decide', module: 5, concept: 'Structured output', title: 'It decides, in a fixed form', body: 'The model fills in a form instead of writing freely: who is asking, what they need, the answer, and one offer picked from a list we made.', shows: [['Who', 'A team'], ['Needs', 'AI training for 40 people'], ['Offer', 'Training for your team']] },
  { key: 'gate', module: 4, concept: 'Quality gate', title: 'Every answer is checked', body: 'Plain code reads the answer before you do. Did it promise something? Write a price? Leave the subject? Then it is written once more, and what still breaks a rule is taken out.', shows: [['Any promise?', 'None'], ['Any price?', 'None'], ['On the subject?', 'Yes']] },
  { key: 'show', module: 10, concept: 'From prototype to service', title: 'You get one answer and one next step', body: 'A few plain words, one card and one button. The links come from our list, never from the model, so none can be made up.', shows: [['Card', 'Training for your team'], ['Button', 'Pick a time for a call']] },
] as const

/** The modules whose ideas are in it, and what each one does here. */
export const CONCEPTS = [
  { module: 1, title: 'Tokens', body: 'What each answer uses is counted, and a day has a ceiling.' },
  { module: 2, title: 'Prompt patterns', body: 'Short, firm instructions: who it is, what we offer, how to speak.' },
  { module: 3, title: 'Evaluation', body: 'The same 27 questions are asked again after a change, and the answers are marked.' },
  { module: 4, title: 'Quality gate', body: 'Generate, review, decide: an answer that fails is written again.' },
  { module: 5, title: 'Structured output', body: 'A form with fixed fields, checked field by field.' },
  { module: 9, title: 'Retrieval (RAG)', body: 'Answers stand on our own pages, read again every morning.' },
  { module: 10, title: 'Validate, cache, route', body: 'A greeting needs no model. A repeated first question costs nothing.' },
  { module: 12, title: 'Guardrails and audit', body: 'Limits, a switch, and a record of every chat for our team.' },
] as const
