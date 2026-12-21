// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createSyncDiagnostics, type SyncDiagnosticsDeps } from './sync-diagnostics'

const targets = [
  { name: 'powersync', url: 'https://sync.example/probes/liveness' },
  { name: 'supabase', url: 'https://db.example/auth/v1/health' },
]

function setup(overrides: Partial<SyncDiagnosticsDeps> = {}) {
  let clock = Date.UTC(2026, 10, 11, 7, 0, 0)
  const request = vi.fn<typeof fetch>(() => Promise.resolve(new Response(null)))
  const diagnostics = createSyncDiagnostics({
    targets,
    tokenExpiresAt: () => Promise.resolve(new Date(clock + 600_000)),
    fetch: request,
    now: () => clock,
    ...overrides,
  })
  return { diagnostics, request, advance: (milliseconds: number) => (clock += milliseconds) }
}

afterEach(() => vi.useRealTimers())

describe('createSyncDiagnostics', () => {
  it('reports which hosts answer, the token validity, the link and the page', async () => {
    const { diagnostics, request } = setup()
    request.mockImplementation((url) => (String(url).includes('sync.example') ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response(null))))

    const lines = (await diagnostics.describe()).split('\n')

    expect(lines[0]).toBe('probe: powersync=unreachable (TypeError: Failed to fetch) 0ms · supabase=reachable 0ms')
    expect(lines[1]).toBe('token: expires in 600s')
    expect(lines[2]).toMatch(/^network: online=true/)
    expect(lines[3]).toMatch(/^page: visibility=visible age=\d+s$/)
  })

  it('probes without credentials and without reading the answer, so any HTTP answer counts as reachable', async () => {
    const { diagnostics, request } = setup()

    await diagnostics.describe()

    expect(request).toHaveBeenCalledWith(targets[0]?.url, expect.objectContaining({ mode: 'no-cors', cache: 'no-store', credentials: 'omit' }))
  })

  it('tells an expired token and a signed-out session apart', async () => {
    const expired = setup({ tokenExpiresAt: () => Promise.resolve(new Date(Date.UTC(2026, 10, 11, 6, 58, 0))) })
    const signedOut = setup({ tokenExpiresAt: () => Promise.resolve(null) })
    const broken = setup({ tokenExpiresAt: () => Promise.reject(new Error('storage blocked')) })

    expect(await expired.diagnostics.describe()).toContain('token: expired 120s ago')
    expect(await signedOut.diagnostics.describe()).toContain('token: none (signed out)')
    expect(await broken.diagnostics.describe()).toContain('token: unreadable (Error: storage blocked)')
  })

  it('does not probe again within the interval: it repeats the last result with its age', async () => {
    const { diagnostics, request, advance } = setup({ minProbeIntervalMs: 30_000 })

    await diagnostics.describe()
    advance(12_000)
    const repeated = await diagnostics.describe()
    advance(30_000)
    await diagnostics.describe()

    expect(repeated.split('\n')[0]).toBe('probe: powersync=reachable 0ms · supabase=reachable 0ms (12s ago)')
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('gives up on a host that does not answer in five seconds', async () => {
    vi.useFakeTimers()
    const { diagnostics, request } = setup({ targets: targets.slice(0, 1) })
    request.mockImplementation((_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))

    const described = diagnostics.describe()
    await vi.advanceTimersByTimeAsync(5_000)

    expect((await described).split('\n')[0]).toBe('probe: powersync=timeout 0ms')
  })
})
