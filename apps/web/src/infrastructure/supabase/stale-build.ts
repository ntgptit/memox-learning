const MISSING_FUNCTION = 'PGRST202'
const RPC_PATH = '/rest/v1/rpc/'
const NOT_FOUND = 404

export interface StaleBuildSignal {
  isStale: () => boolean
  raise: () => void
  subscribe: (listener: () => void) => () => void
}

export function createStaleBuildSignal(): StaleBuildSignal {
  let stale = false
  const listeners = new Set<() => void>()
  return {
    isStale: () => stale,
    raise: () => {
      if (stale) return
      stale = true
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const staleBuild = createStaleBuildSignal()

export async function isMissingFunctionAnswer(url: string, response: Response): Promise<boolean> {
  if (response.status !== NOT_FOUND || !url.includes(RPC_PATH)) return false
  try {
    const body = (await response.clone().json()) as { code?: unknown }
    return body.code === MISSING_FUNCTION
  } catch {
    return false
  }
}

const urlOf = (input: RequestInfo | URL): string => (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)

export function watchForStaleBuild(fetchImpl: typeof fetch, signal: StaleBuildSignal = staleBuild): typeof fetch {
  return async (input, init) => {
    const response = await fetchImpl(input, init)
    if (await isMissingFunctionAnswer(urlOf(input), response)) signal.raise()
    return response
  }
}
