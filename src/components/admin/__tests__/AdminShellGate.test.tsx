// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'

const replace = vi.fn()
const update = vi.fn(async () => null)
let session: { data: any; status: 'authenticated' | 'unauthenticated' | 'loading' } = { data: null, status: 'loading' }

vi.mock('next-auth/react', () => ({ useSession: () => ({ ...session, update }), signOut: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname: () => '/admin/lms', useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }) }))

import AdminShell from '../AdminShell'

const ADMIN = { user: { email: 'admin@gennoor.com' }, expires: '2099-01-01' }

/** fetch: the session answer is chosen by the test; every other admin call just fails quietly */
function answerSession(f: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).includes('/api/auth/session') ? f() : new Response('{}', { status: 200 }))))
}

async function runChecks() {
  // confirmSession waits 1 s, 3 s and 7 s between tries
  for (let i = 0; i < 6; i++) await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
}

describe('admin Gate: a failed or slow session check never signs the person out', () => {
  beforeEach(() => { vi.useFakeTimers(); replace.mockClear(); update.mockClear() })
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

  it('session request times out: the page stays and no redirect happens', async () => {
    session = { data: ADMIN, status: 'authenticated' }
    answerSession(async () => { throw new TypeError('Failed to fetch') })
    const { rerender } = render(<AdminShell><p>the LMS page</p></AdminShell>)
    expect(screen.getByText('the LMS page')).toBeTruthy()
    // next-auth turns the failed refresh into "unauthenticated"
    session = { data: null, status: 'unauthenticated' }
    rerender(<AdminShell><p>the LMS page</p></AdminShell>)
    await runChecks()
    expect(screen.getByText('the LMS page')).toBeTruthy()
    expect(replace).not.toHaveBeenCalled()
  })

  it('the server answers 504 then a session: the session is refreshed, no redirect', async () => {
    session = { data: null, status: 'unauthenticated' }
    const answers = [new Response('Gateway Timeout', { status: 504 }), new Response(JSON.stringify(ADMIN), { status: 200 })]
    answerSession(async () => answers.shift() ?? new Response(JSON.stringify(ADMIN), { status: 200 }))
    render(<AdminShell><p>the LMS page</p></AdminShell>)
    await runChecks()
    expect(update).toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('the server says clearly there is no session: to the sign-in page', async () => {
    session = { data: null, status: 'unauthenticated' }
    answerSession(async () => new Response('null', { status: 200 }))
    render(<AdminShell><p>the LMS page</p></AdminShell>)
    await runChecks()
    expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/admin\/login\?callbackUrl=/))
  })
})
