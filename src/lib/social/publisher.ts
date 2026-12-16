import { getLinkedInState, publishPost, resharePost } from '@/lib/linkedin'
import { addFirstComment, commentWithRetry, pageRepostLine, repostLine } from '@/lib/linkedin-engage'
import { getDraft, getImage, getMotion, mutateDraft, prepareForPublish, textToPublish } from '@/lib/social/studio'
import { repostLineProblems } from '@/lib/writing-rules'
import { HELD, gateDraft, voiceOf } from '@/lib/social/rules-gate'
import { cleanFirstComment } from '@/lib/social/first-comment'

const sourceLink = (d: { sourceUrls?: string[]; firstLink?: { label: string; url: string } }) => d.firstLink || (d.sourceUrls?.[0] ? { label: 'Source', url: d.sourceUrls[0] } : undefined)

/**
 * The first comment: the words the owner typed in the Social studio, exactly, when there are any (checked again here,
 * since a draft may be older than the check); else one written for the post, as before. Both are tried again by
 * `commentWithRetry`, and a failed one by the heartbeat later (`commentAgain`). Never throws.
 */
async function firstCommentOf(d: { firstComment?: string }, o: Parameters<typeof addFirstComment>[0]): Promise<{ text: string; error?: string }> {
  const own = cleanFirstComment(d.firstComment)
  if (own.error) return { text: d.firstComment || '', error: own.error }
  if (own.text) return { text: own.text, ...(await commentWithRetry({ token: o.token, actor: o.actor, postUrn: o.postUrn, text: own.text })) }
  return addFirstComment(o)
}

/**
 * Publishes a draft as a NEW post to one target, the same way the Social studio does, and records it on the draft.
 * Used by the autopilot. `commentary` overrides the text for this target only (the profile gets a different opening).
 */
export async function publishNew(id: string, target: 'member' | 'organization', opts: { commentary?: string; media?: 'gif' | 'still'; reshareOf?: string; checked?: boolean } = {}): Promise<{ urn: string; commentError?: string }> {
  // A post the autopilot did not check (the Social studio, a scheduled or queued post) is checked against the writing
  // rules now, rewritten if it breaks one, and held if it still does (owner, 13 December 2026). A repost carries only
  // its one line, which is checked below.
  if (!opts.checked && !opts.reshareOf) {
    const problems = await gateDraft(id, voiceOf(target))
    if (problems.length) throw new Error(`${HELD}: ${problems.join(' ')}`)
  }
  const d = await getDraft(id)
  if (!d) throw new Error('Draft not found.')
  const text = (await textToPublish(d, (opts.commentary || d.text).trim(), id)).trim()
  if (!text) throw new Error('The post is empty.')
  if (d.kind === 'poll' && (!d.poll?.question.trim() || (d.poll?.options.length ?? 0) < 2)) throw new Error('A poll needs a question and at least 2 options.')

  const s = await getLinkedInState()
  const author = target === 'member' ? s.memberUrn : s.orgUrn
  const token = target === 'member'
    ? (s.accessToken && s.expiresAt && new Date(s.expiresAt) > new Date() ? s.accessToken : '')
    : (s.orgAccessToken && s.orgExpiresAt && new Date(s.orgExpiresAt) > new Date() ? s.orgAccessToken : '')
  if (!author || !token) throw new Error(`LinkedIn ${target === 'member' ? 'profile' : 'company page'} is not connected or its token expired.`)

  // The weekly plan: the company page reposts the owner's profile post with one line of its own, "we". The link is
  // already in the first comment of the original post, so the repost carries none.
  if (opts.reshareOf && target === 'organization') {
    const line = await pageRepostLine(d.publishedText || d.text, id, repostLineProblems)
    const urn = await resharePost({ token, author, parentUrn: opts.reshareOf, commentary: line })
    await mutateDraft(id, x => { x.published.push({ as: target, urn, at: new Date().toISOString(), reshare: true, comment: line }); x.status = 'published'; if (x.scheduled?.state === 'failed') x.scheduled = undefined })
    return { urn }
  }

  // Personal profile reposting the company page post: a short note on top, then the first comment.
  if (opts.reshareOf && target === 'member') {
    const note = (await prepareForPublish(await repostLine(d.text, id), id)).trim()
    const urn = await resharePost({ token, author, parentUrn: opts.reshareOf, commentary: note })
    const c = await firstCommentOf(d, { token, actor: author, postUrn: urn, post: d.text, spendId: id, link: sourceLink(d), extra: 'This is a repost of the company page post, so the comment should continue the conversation rather than repeat the page comment.' })
    await mutateDraft(id, x => { x.published.push({ as: target, urn, at: new Date().toISOString(), reshare: true, comment: c.text, commentError: c.error }); x.status = 'published'; x.publishedText = x.text; if (x.scheduled?.state === 'failed') x.scheduled = undefined })
    return { urn, ...(c.error ? { commentError: c.error } : {}) }
  }

  // Motion graphics post as an animated GIF by default; AI images as a still; polls and text-only posts carry no media.
  const media = opts.media === 'still' ? 'still' : d.motion ? 'gif' : 'still'
  const image = d.kind === 'poll' ? undefined : media === 'gif' && d.motion ? (await getMotion(id)) || undefined : (d.hasImage ? (await getImage(id)) || undefined : undefined)

  const urn = await publishPost({ token, author, commentary: text, image, altText: d.topic, poll: d.kind === 'poll' ? d.poll : undefined })
  // Every post gets a meaningful first comment from its own author. A failed comment never fails the post.
  const c = await firstCommentOf(d, { token, actor: author, postUrn: urn, post: text, spendId: id, link: sourceLink(d), ...(d.plain ? { voice: target === 'member' ? 'I' as const : 'we' as const } : {}) })
  await mutateDraft(id, x => { x.published.push({ as: target, urn, at: new Date().toISOString(), comment: c.text, commentError: c.error }); x.status = 'published'; x.publishedText = x.text; if (x.scheduled?.state === 'failed') x.scheduled = undefined })
  return { urn, ...(c.error ? { commentError: c.error } : {}) }
}

/**
 * Tries the first comment of a post again, with the words already written for it (no new writing, no new cost).
 * Used by the autopilot when the comment failed as the post went out. Returns the comment, and an error if it failed.
 */
export async function commentAgain(id: string, target: 'member' | 'organization', urn: string): Promise<{ text?: string; error?: string }> {
  const d = await getDraft(id)
  const p = d?.published.find(x => x.urn === urn && x.as === target)
  if (!d || !p?.comment) return { error: 'The comment written for this post was not found.' }
  if (!p.commentError) return { text: p.comment }
  const s = await getLinkedInState()
  const author = target === 'member' ? s.memberUrn : s.orgUrn
  const token = target === 'member' ? s.accessToken : s.orgAccessToken
  if (!author || !token) return { text: p.comment, error: 'LinkedIn is not connected.' }
  const r = await commentWithRetry({ token, actor: author, postUrn: urn, text: p.comment }, [5000])
  await mutateDraft(id, x => { const q = x.published.find(y => y.urn === urn && y.as === target); if (q) q.commentError = r.error })
  return { text: p.comment, ...r }
}
