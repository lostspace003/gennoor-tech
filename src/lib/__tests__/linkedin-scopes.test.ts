import { describe, expect, it } from 'vitest'
import { hasScope, needsFeedReconnect, requestedScopes, withScopes } from '../linkedin'

const words = (s: string) => s.split(/\s+/)

describe('LinkedIn scopes for the first comment', () => {
  it('the page app asks for both feed scopes by default', () => {
    const s = words(requestedScopes(true, true, {}))
    expect(s).toContain('w_member_social_feed')
    expect(s).toContain('w_organization_social_feed')
    expect(s).toContain('w_organization_social')
  })
  it('an old LINKEDIN_PAGE_SCOPES override without the feed scopes is extended, once', () => {
    const s = words(requestedScopes(true, true, { LINKEDIN_PAGE_SCOPES: 'openid profile w_member_social w_organization_social rw_organization_admin' }))
    expect(s.filter(x => x === 'w_member_social_feed')).toHaveLength(1)
    expect(s.filter(x => x === 'w_organization_social_feed')).toHaveLength(1)
    expect(withScopes('a b', ['b', 'c'])).toBe('a b c')
  })
  it('the member login asks for the member feed scope, unless switched off', () => {
    expect(words(requestedScopes(false, false, {}))).toContain('w_member_social_feed')
    expect(words(requestedScopes(false, false, { LINKEDIN_MEMBER_FEED: 'off' }))).not.toContain('w_member_social_feed')
    expect(words(requestedScopes(false, false, { LINKEDIN_MEMBER_SCOPES: 'openid profile w_member_social' }))).toContain('w_member_social_feed')
  })
  it('a saved token without the feed scope asks for a reconnect; no token asks for nothing', () => {
    expect(needsFeedReconnect({ accessToken: 't', scope: 'openid,profile,w_member_social', orgAccessToken: 'o', orgScope: 'w_organization_social w_organization_social_feed' })).toEqual({ member: true, page: false })
    expect(needsFeedReconnect({ accessToken: 't', scope: '', orgAccessToken: '', orgScope: '' })).toEqual({ member: true, page: false })
    expect(needsFeedReconnect({ accessToken: '', scope: '', orgAccessToken: '', orgScope: '' })).toEqual({ member: false, page: false })
    expect(hasScope('a,w_member_social_feed', 'w_member_social_feed')).toBe(true)
  })
})
