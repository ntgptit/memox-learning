import { describeError } from '@/shared/logging/describe-error'

const PROBE_TIMEOUT_MS = 5_000
const TOKEN_TIMEOUT_MS = 2_000
const MIN_PROBE_INTERVAL_MS = 30_000

export type ProbeTarget = Readonly<{ name: string; url: string }>

export type SyncDiagnosticsDeps = Readonly<{
  targets: readonly ProbeTarget[]
  tokenExpiresAt(): Promise<Date | null>
  fetch?: typeof fetch
  now?: () => number
  minProbeIntervalMs?: number
}>

export type SyncDiagnostics = Readonly<{
  describe(): Promise<string>
}>

function timeout<T>(milliseconds: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), milliseconds))
}

async function probe(target: ProbeTarget, request: typeof fetch, now: () => number): Promise<string> {
  const started = now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
  try {
    await request(target.url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: controller.signal })
    return `${target.name}=reachable ${now() - started}ms`
  } catch (error) {
    const outcome = controller.signal.aborted ? 'timeout' : `unreachable (${describeError(error)})`
    return `${target.name}=${outcome} ${now() - started}ms`
  } finally {
    clearTimeout(timer)
  }
}

async function describeToken(deps: SyncDiagnosticsDeps, now: () => number): Promise<string> {
  try {
    const expiresAt = await Promise.race([deps.tokenExpiresAt(), timeout(TOKEN_TIMEOUT_MS, 'slow' as const)])
    if (expiresAt === 'slow') return 'token: no answer from the session store'
    if (expiresAt === null) return 'token: none (signed out)'
    const seconds = Math.round((expiresAt.getTime() - now()) / 1_000)
    return seconds >= 0 ? `token: expires in ${seconds}s` : `token: expired ${-seconds}s ago`
  } catch (error) {
    return `token: unreadable (${describeError(error)})`
  }
}

function describeNetwork(): string {
  const connection = (globalThis.navigator as (Navigator & { connection?: Record<string, unknown> }) | undefined)?.connection
  if (connection === undefined) return `network: online=${String(globalThis.navigator?.onLine)}`
  const { effectiveType, rtt, downlink, saveData } = connection
  return `network: online=${String(globalThis.navigator?.onLine)} type=${String(effectiveType)} rtt=${String(rtt)}ms downlink=${String(downlink)}Mbps saveData=${String(saveData)}`
}

function describePage(): string {
  const visibility = globalThis.document?.visibilityState ?? 'unknown'
  const ageSeconds = Math.round((globalThis.performance?.now() ?? 0) / 1_000)
  return `page: visibility=${visibility} age=${ageSeconds}s`
}

export function createSyncDiagnostics(deps: SyncDiagnosticsDeps): SyncDiagnostics {
  const request = deps.fetch ?? globalThis.fetch.bind(globalThis)
  const now = deps.now ?? Date.now
  const minInterval = deps.minProbeIntervalMs ?? MIN_PROBE_INTERVAL_MS
  let last: { at: number; result: Promise<string> } | null = null

  function probes(): Promise<string> {
    const started = now()
    if (last !== null && started - last.at < minInterval) {
      const age = Math.round((started - last.at) / 1_000)
      return last.result.then((result) => `${result} (${age}s ago)`)
    }
    const result = Promise.all(deps.targets.map((target) => probe(target, request, now))).then((lines) => `probe: ${lines.join(' · ')}`)
    last = { at: started, result }
    return result
  }

  return {
    async describe() {
      const [probed, token] = await Promise.all([probes(), describeToken(deps, now)])
      return [probed, token, describeNetwork(), describePage()].join('\n')
    },
  }
}
