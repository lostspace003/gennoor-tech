/**
 * The first comment the owner types in the Social studio (owner, 13 December 2026: "Yes, add both", a box for the
 * first comment of a hand-written post, with its link). It is the owner's own words: posted exactly as typed, right
 * after the post, with the same retries as the autopilot's first comment. Only its shape is checked here.
 */
export const FIRST_COMMENT_MAX = 1250

/** Checks the words typed for the first comment. Empty means "let the writer add one, as before". */
export function cleanFirstComment(v: unknown): { text: string; error?: string } {
  if (v === undefined || v === null) return { text: '' }
  if (typeof v !== 'string') return { text: '', error: 'The first comment must be text.' }
  // Hidden and control characters out (a tab and new lines stay); line ends made plain.
  const text = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (!text) return { text: '' }
  if (text.length > FIRST_COMMENT_MAX) return { text: '', error: `The first comment is too long: at most ${FIRST_COMMENT_MAX} characters.` }
  for (const raw of text.match(/\b(?:https?:\/\/|www\.)\S+/gi) || []) {
    const link = raw.replace(/[).,;:!?'"]+$/, '')
    let u: URL
    try { u = new URL(/^www\./i.test(link) ? `https://${link}` : link) } catch { return { text: '', error: `This link in the first comment does not work: ${link.slice(0, 80)}` } }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { text: '', error: 'Only web links (https) can go in the first comment.' }
    if (u.username || u.password) return { text: '', error: 'A link in the first comment may not carry a name or a password.' }
  }
  return { text }
}

/** Whether a draft's first comment will carry a link: the owner's own words, or the link the writer will add. */
export const commentHasLink = (d: { firstComment?: string; firstLink?: { url: string }; sourceUrls?: string[] }) =>
  /\b(?:https?:\/\/|www\.)\S/i.test(d.firstComment || '') || !!(d.firstLink?.url || d.sourceUrls?.length)
