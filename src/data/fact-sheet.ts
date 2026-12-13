/**
 * The owner's fact sheet: the only facts about the owner that a LinkedIn post may state (owner, 13 December 2026:
 * "Only facts from my fact sheet (certifications, trainings, exams passed, courses built)").
 *
 * Where each part comes from:
 * - CERTIFICATIONS, EXAMS and LEARNING: the public Microsoft Learn transcript, read on `transcriptAsOf`
 *   (the share link is `transcriptUrl` in src/data/credentials.ts). The autopilot reads the same transcript again
 *   once a week (src/lib/autopilot/sources.ts): a certification earned after this date joins the sheet by itself and
 *   gets its own post. Certification numbers, the legal name and the contact address on the transcript are never
 *   copied here or anywhere else.
 * - WEBSITE: what gennoor.com already says about the owner and the company.
 * - LINKEDIN: what the owner's LinkedIn profile says. Empty until the owner gives it: nothing is guessed.
 *
 * No imports, so it loads anywhere.
 */

export const transcriptAsOf = '2026-12-13'

/** Active certifications on the transcript, oldest first. `code` is the exam that earned it. */
export const CERTIFICATIONS: { code: string; title: string; earned: string }[] = [
  { code: 'DP-100', title: 'Azure Data Scientist Associate', earned: '2022-01-15' },
  { code: 'PL-900', title: 'Power Platform Fundamentals', earned: '2022-02-05' },
  { code: 'AI-900', title: 'Azure AI Fundamentals', earned: '2022-04-07' },
  { code: 'AI-102', title: 'Azure AI Engineer Associate', earned: '2022-05-15' },
  { code: 'AZ-204', title: 'Azure Developer Associate', earned: '2022-07-31' },
  { code: 'PL-400', title: 'Power Platform Developer Associate', earned: '2022-10-03' },
  { code: 'AZ-400', title: 'DevOps Engineer Expert', earned: '2022-12-25' },
  { code: 'GH-300', title: 'GitHub Copilot', earned: '2025-11-07' },
  { code: 'GH-900', title: 'GitHub Foundations', earned: '2025-12-10' },
  { code: 'AB-730', title: 'AI Business Professional', earned: '2026-01-30' },
  { code: 'AB-731', title: 'AI Transformation Leader', earned: '2026-01-30' },
  { code: 'AB-100', title: 'Agentic AI Business Solutions Architect Expert', earned: '2026-03-05' },
  { code: 'AI-300', title: 'Machine Learning Operations Engineer Associate', earned: '2026-06-21' },
  { code: 'DP-700', title: 'Fabric Data Engineer Associate', earned: '2026-07-17' },
  { code: 'AI-200', title: 'Azure AI Cloud Developer Associate', earned: '2026-08-07' },
  { code: 'AB-620', title: 'AI Agent Builder Associate', earned: '2026-08-07' },
  { code: 'AI-103', title: 'Azure AI Apps and Agents Developer Associate', earned: '2026-08-15' },
  { code: 'DP-600', title: 'Fabric Analytics Engineer Associate', earned: '2026-08-16' },
  { code: 'PL-300', title: 'Power BI Data Analyst Associate', earned: '2026-08-19' },
  { code: 'AB-410', title: 'Intelligent Applications Builder Associate', earned: '2026-09-05' },
  { code: 'DP-800', title: 'SQL AI Developer Associate', earned: '2026-09-05' },
  { code: 'GH-600', title: 'GitHub Certified: Agentic AI Developer', earned: '2026-09-06' },
  { code: 'AB-250', title: 'Dynamics 365 Contact Center AI Engineer Associate', earned: '2026-09-06' },
  { code: 'AI-500', title: 'Multi-Agent AI Solutions Expert', earned: '2026-10-02' },
  { code: 'AB-650', title: 'Microsoft 365 and AI Services Administrator Associate', earned: '2026-11-03' },
  { code: 'AB-210', title: 'Dynamics 365 Sales AI Consultant Associate', earned: '2026-11-20' },
  { code: 'DP-420', title: 'Azure Cosmos DB AI Developer Associate', earned: '2026-11-20' },
]

/** Exams passed that are not the exam of an active certification above (an exam can be part of one, or of an expired one). */
export const OTHER_EXAMS: { code: string; title: string; passed: string }[] = [
  { code: 'PL-100', title: 'Microsoft Power Platform App Maker', passed: '2022-03-08' },
  { code: 'PL-200', title: 'Microsoft Power Platform Functional Consultant', passed: '2022-05-31' },
  { code: 'AI-901', title: 'Microsoft Azure AI Fundamentals', passed: '2026-06-18' },
  { code: 'AB-400', title: 'Extending Microsoft Power Platform Solutions with Code and AI', passed: '2026-11-20' },
]

export const APPLIED_SKILLS: { title: string; earned: string }[] = [
  { title: 'Streamline business workflows with AI chat', earned: '2026-02-03' },
  { title: 'Generate reports with AI research agents', earned: '2026-06-24' },
]

export const LEARNING = { activeCertifications: 27, examsPassed: 31, modules: 521, learningPaths: 131, hours: 388 }

/** What the website says about the owner and the company. */
export const WEBSITE = [
  'I am a Microsoft Certified Trainer (since 2022).',
  'I founded Gennoor Tech, an AI training company in Mumbai, India.',
  'I have 14+ years of enterprise experience.',
  'Gennoor is Certified in the Claude Partner Network.',
  'I built the Gennoor Learning Studio (gennoor.com/studio): video courses with hands-on labs run on camera, captions and quizzes, for Microsoft, Google, AWS and Claude.',
  'I built the AI-103 and AI-500 certification courses in the Learning Studio.',
  'The website has prep courses for four Claude certifications: CCAS-F, CCDV-F, CCAR-F and CCAR-P.',
  'Gennoor runs instructor-led Claude courses in two areas: Automation with Claude and Agentic Cybersecurity.',
]

/**
 * What the owner's LinkedIn profile says (trainings delivered, roles, talks). Empty on purpose until the owner gives
 * it: a post never states a training, a client or a role that is not written here or on the transcript.
 */
export const LINKEDIN: string[] = []

/** Every exam code the sheet knows. A code in a post that is not here (or in the post's own facts) is not allowed. */
export const factCodes = (extra: { code?: string }[] = []) =>
  new Set([...CERTIFICATIONS.map(c => c.code), ...OTHER_EXAMS.map(e => e.code), ...extra.map(e => e.code || '').filter(Boolean)])

/** The fact sheet as the writers read it. `newer` adds what the weekly read of the transcript found since `transcriptAsOf`. */
export function factSheetText(newer: { title: string; code?: string; earned: string }[] = []): string {
  const certs = [...CERTIFICATIONS, ...newer.map(n => ({ code: n.code || '', title: n.title, earned: n.earned }))]
  return [
    `MY FACT SHEET (the only facts about me a post may state)`,
    `From my Microsoft Learn transcript, read ${transcriptAsOf}${newer.length ? ' and since' : ''}:`,
    `- ${LEARNING.activeCertifications + newer.length} active certifications, ${LEARNING.examsPassed + newer.length} exams passed, ${LEARNING.modules} learning modules and ${LEARNING.learningPaths} learning paths completed, about ${LEARNING.hours} hours of training.`,
    ...certs.map(c => `- ${c.code ? `${c.code}: ` : ''}${c.title}, earned ${c.earned}`),
    ...OTHER_EXAMS.map(e => `- Exam ${e.code} (${e.title}) passed ${e.passed}`),
    ...APPLIED_SKILLS.map(a => `- Microsoft Applied Skills: ${a.title}, ${a.earned}`),
    `From my website:`,
    ...WEBSITE.map(w => `- ${w}`),
    ...(LINKEDIN.length ? ['From my LinkedIn profile:', ...LINKEDIN.map(l => `- ${l}`)] : []),
  ].join('\n')
}
