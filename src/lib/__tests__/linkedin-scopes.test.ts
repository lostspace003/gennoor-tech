import { describe, expect, it } from 'vitest'
import { connectionApp, hasScope, needsFeedReconnect, requestedScopes, withLiveMember, withScopes } from '../linkedin'

const words = (s: string) => s.split(/\s+/)
// Production on 14 Dec 2026: Blog Publisher (member app) has no Community Management API; Page Publisher has both feed scopes.
const PROD = { LINKEDIN_CLIENT_ID: '77xm2s12qg0h4v', LINKEDIN_CLIENT_SECRET: 's', LINKEDIN_PAGE_CLIENT_ID: '7795edhe1wtsd1', LINKEDIN_PAGE_CLIENT_SECRET: 's' }
const MEMBER_ONLY = { LINKEDIN_CLIENT_ID: '77xm2s12qg0h4v', LINKEDIN_CLIENT_SECRET: 's' }

describe('which LinkedIn app a connection runs on', () => {
  it('with a page app, the member connection runs on the page app too (it holds the feed scope)', () => {
    expect(connectionApp(false, PROD)).toBe('page')
    expect(connectionApp(true, PROD)).toBe('page')
  })
  it('without a page app, everything runs on the member app', () => {
    expect(connectionApp(false, MEMBER_ONLY)).toBe('member')
    expect(connectionApp(true, MEMBER_ONLY)).toBe('member')
  })
  it('LINKEDIN_MEMBER_FEED=off puts the member connection back on the member app; the page connection stays', () => {
    expect(connectionApp(false, { ...PROD, LINKEDIN_MEMBER_FEED: 'off' })).toBe('member')
    expect(connectionApp(true, { ...PROD, LINKEDIN_MEMBER_FEED: 'off' })).toBe('page')
  })
})

describe('LinkedIn scopes for the first comment', () => {
  it('the member app is never asked for a feed scope (LinkedIn would refuse the whole login)', () => {
    for (const env of [MEMBER_ONLY, { ...PROD, LINKEDIN_MEMBER_FEED: 'off' }, { ...MEMBER_ONLY, LINKEDIN_MEMBER_SCOPES: 'openid profile email w_member_social' }]) {
      const s = words(requestedScopes(false, env))
      expect(s).not.toContain('w_member_social_feed')
      expect(s).toContain('w_member_social')
    }
    expect(words(requestedScopes(true, MEMBER_ONLY))).not.toContain('w_organization_social_feed')
    expect(words(requestedScopes(true, MEMBER_ONLY))).not.toContain('w_member_social_feed')
  })
  it('the member connection on the page app asks for the member feed scope', () => {
    expect(words(requestedScopes(false, PROD))).toEqual(['openid', 'profile', 'w_member_social', 'w_member_social_feed'])
  })
  it('the page connection asks for both feed scopes, and an old LINKEDIN_PAGE_SCOPES is extended once', () => {
    const d = words(requestedScopes(true, PROD))
    expect(d).toContain('w_member_social_feed')
    expect(d).toContain('w_organization_social_feed')
    const o = words(requestedScopes(true, { ...PROD, LINKEDIN_PAGE_SCOPES: 'openid profile w_member_social w_organization_social rw_organization_admin' }))
    expect(o.filter(x => x === 'w_member_social_feed')).toHaveLength(1)
    expect(o.filter(x => x === 'w_organization_social_feed')).toHaveLength(1)
    expect(withScopes('a b', ['b', 'c'])).toBe('a b c')
  })
  it('asks for a reconnect only where a reconnect brings the feed scope', () => {
    const old = { accessToken: 't', scope: 'openid,profile,w_member_social', orgAccessToken: 'o', orgScope: 'w_organization_social w_organization_social_feed' }
    expect(needsFeedReconnect(old, PROD)).toEqual({ member: true, page: false })
    expect(needsFeedReconnect({ ...old, scope: 'openid profile w_member_social w_member_social_feed' }, PROD)).toEqual({ member: false, page: false })
    expect(needsFeedReconnect(old, MEMBER_ONLY)).toEqual({ member: false, page: false })
    expect(needsFeedReconnect(old, { ...PROD, LINKEDIN_MEMBER_FEED: 'off' })).toEqual({ member: false, page: false })
    expect(needsFeedReconnect({ accessToken: '', scope: '', orgAccessToken: '', orgScope: '' }, PROD)).toEqual({ member: false, page: false })
    expect(hasScope('a,w_member_social_feed', 'w_member_social_feed')).toBe(true)
  })
})

describe('the sign-in used for the profile', () => {
  // 14 December 2026: the profile, then the page nine seconds later, on one app. LinkedIn cancelled the first token.
  const s = { memberApp: 'page' as const, memberUrn: 'urn:li:person:a', accessToken: 'old', expiresAt: '2027-02-12T05:21:24Z', orgAccessToken: 'new', orgExpiresAt: '2027-02-12T05:21:33Z', orgScope: 'openid,w_member_social,w_member_social_feed' }
  it('is the later page token of the same app and person', () => {
    expect(withLiveMember(s)).toMatchObject({ accessToken: 'new', expiresAt: s.orgExpiresAt, scope: s.orgScope, memberUrn: 'urn:li:person:a' })
    expect(withLiveMember({ ...s, pageMemberUrn: 'urn:li:person:a' }).accessToken).toBe('new')
  })
  it('stays as it is for another person, another app, an earlier page token, or one that may not post on the profile', () => {
    for (const x of [{ pageMemberUrn: 'urn:li:person:b' }, { memberApp: 'member' as const }, { memberApp: undefined }, { orgExpiresAt: '2027-02-12T05:21:00Z' }, { orgScope: 'w_organization_social' }, { accessToken: undefined }, { orgAccessToken: undefined }]) {
      const t = { ...s, ...x }
      expect(withLiveMember(t)).toBe(t)
    }
  })
})
