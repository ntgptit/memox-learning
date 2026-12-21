export const REMINDER_ACTIVITY_THROTTLE_MS = 2 * 60_000

const KEY_PREFIX = 'memox.srs-activity.'

export interface ActivityStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface ReminderActivityDeps {
  ownerId: string
  touch: (timeZone: string) => Promise<void>
  storage: ActivityStorage | null
  now: () => number
  isOnline: () => boolean
  timeZone: () => string
  onInteraction: (listener: () => void) => () => void
  logger: { warn: (message: string, error?: unknown) => void }
}

function readNumber(storage: ActivityStorage | null, key: string): number | null {
  try {
    const value = Number(storage?.getItem(key) ?? Number.NaN)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

function write(storage: ActivityStorage | null, key: string, value: number | null): void {
  try {
    if (value === null) storage?.removeItem(key)
    else storage?.setItem(key, String(value))
  } catch {
    return
  }
}

export function startReminderActivity(deps: ReminderActivityDeps): () => void {
  const key = `${KEY_PREFIX}${deps.ownerId}`
  const memory = { lastTouchAt: null as number | null }
  const onInteraction = () => {
    if (!deps.isOnline()) return
    const now = deps.now()
    const previous = readNumber(deps.storage, key) ?? memory.lastTouchAt
    if (previous !== null && now - previous < REMINDER_ACTIVITY_THROTTLE_MS && now >= previous) return
    memory.lastTouchAt = now
    write(deps.storage, key, now)
    deps.touch(deps.timeZone()).catch((error: unknown) => {
      memory.lastTouchAt = previous
      write(deps.storage, key, previous)
      deps.logger.warn('telling the server about activity failed', error)
    })
  }
  return deps.onInteraction(onInteraction)
}
