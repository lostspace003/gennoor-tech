import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminFetchError, SERVER_GAVE_UP, adminJson, readAdminResponse } from '@/lib/admin-fetch'

const SLOW = 'The server took too long or restarted; press Continue, nothing is lost.'
const catchIt = (f: () => unknown) => { try { f(); return null } catch (e) { return e as AdminFetchError } }

describe('non-JSON answers become a plain message', () => {
  it('the App Service timeout page (the bug of 14 Dec 2026) is not a JSON parse error', () => {
    const e = catchIt(() => readAdminResponse(500, 'Stream timeout\n<html>...</html>', { slowMessage: SLOW }))
    expect(e).toBeInstanceOf(AdminFetchError)
    expect(e!.message).toBe(SLOW)
    expect(e!.notJson).toBe(true)
    expect(e!.message).not.toMatch(/JSON|position|Unexpected/)
  })

  it('an HTML page with 200, and an empty error answer, say the same', () => {
    expect(catchIt(() => readAdminResponse(200, '<!DOCTYPE html><p>Restarting</p>'))!.message).toBe(SERVER_GAVE_UP)
    expect(catchIt(() => readAdminResponse(504, ''))!.notJson).toBe(true)
  })

  it('a JSON error keeps its own words; a sign-in error says to sign in', () => {
    expect(catchIt(() => readAdminResponse(400, '{"error":"Paste the container SAS URL"}'))!.message).toBe('Paste the container SAS URL')
    expect(catchIt(() => readAdminResponse(401, '{}'))!.message).toMatch(/sign in/i)
    expect(catchIt(() => readAdminResponse(400, '{"error":"x"}'))!.notJson).toBe(false)
  })

  it('JSON success is returned as it is; an empty 200 is an empty object', () => {
    expect(readAdminResponse(200, '{"job":{"id":"a"}}')).toEqual({ job: { id: 'a' } })
    expect(readAdminResponse(204, '')).toEqual({})
  })
})

describe('adminJson', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends JSON and reads the answer', async () => {
    const f = vi.fn(async () => new Response('{"ok":true}', { status: 200 }))
    vi.stubGlobal('fetch', f)
    expect(await adminJson('/api/x', { json: { a: 1 } })).toEqual({ ok: true })
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"a":1}')
  })

  it('a timeout page through fetch is the plain message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('The page cannot be displayed because an internal server error has occurred.', { status: 500 })))
    await expect(adminJson('/api/x', { slowMessage: SLOW })).rejects.toThrow(SLOW)
  })

  it('no connection at all says so', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(adminJson('/api/x')).rejects.toMatchObject({ notJson: true, status: 0 })
  })
})
