import type { NotificationIntent, NotificationIntentBuffer, NotificationIntentDestination } from './notification-intent-buffer'

export interface NotificationIntentProgress {
  recorded: boolean
  opened: boolean
}

export interface NotificationIntentDeps {
  buffer: Pick<NotificationIntentBuffer, 'claim' | 'complete' | 'release' | 'handOver' | 'has'>
  ownerId: string
  recordOpened: (intent: NotificationIntent) => Promise<void>
  navigate: (destination: NotificationIntentDestination) => Promise<void>
  logger: { warn: (message: string, error?: unknown) => void }
  active?: () => boolean
  progress?: Map<string, NotificationIntentProgress>
}

async function recordReceipt(intent: NotificationIntent, step: NotificationIntentProgress, deps: NotificationIntentDeps): Promise<void> {
  if (intent.kind !== 'reminder' || step.recorded) return
  try {
    await deps.recordOpened(intent)
    step.recorded = true
  } catch (error) {
    deps.logger.warn('recording the opening of a reminder failed', error)
  }
}

function finish(intent: NotificationIntent, step: NotificationIntentProgress, deps: NotificationIntentDeps): 'done' | 'retry' {
  const receiptPending = intent.kind === 'reminder' && !step.recorded
  if (receiptPending) {
    deps.buffer.release(intent.id)
    return 'retry'
  }
  deps.progress?.delete(intent.id)
  deps.buffer.complete(intent.id)
  return 'done'
}

async function handleIntent(intent: NotificationIntent, deps: NotificationIntentDeps, active: () => boolean): Promise<'done' | 'retry' | 'stopped'> {
  const step = deps.progress?.get(intent.id) ?? { recorded: false, opened: false }
  deps.progress?.set(intent.id, step)
  await recordReceipt(intent, step, deps)
  if (!active()) {
    deps.buffer.handOver(intent.id)
    return 'stopped'
  }
  if (!step.opened) {
    try {
      await deps.navigate(intent.destination)
      step.opened = true
    } catch (error) {
      deps.logger.warn(`opening a ${intent.kind} notification failed`, error)
      if (!active()) {
        deps.buffer.handOver(intent.id)
        return 'stopped'
      }
      deps.buffer.release(intent.id)
      return 'retry'
    }
  }
  return finish(intent, step, deps)
}

function forgetDroppedProgress(deps: NotificationIntentDeps): void {
  if (deps.progress === undefined) return
  for (const id of [...deps.progress.keys()]) if (!deps.buffer.has(id)) deps.progress.delete(id)
}

export async function drainNotificationIntents(deps: NotificationIntentDeps): Promise<'done' | 'retry'> {
  forgetDroppedProgress(deps)
  const outcome = await drainClaimed(deps)
  forgetDroppedProgress(deps)
  return outcome
}

async function drainClaimed(deps: NotificationIntentDeps): Promise<'done' | 'retry'> {
  const active = deps.active ?? (() => true)
  for (let intent = active() ? deps.buffer.claim() : null; intent !== null; intent = active() ? deps.buffer.claim() : null) {
    if (intent.ownerId !== undefined && intent.ownerId !== deps.ownerId) {
      deps.progress?.delete(intent.id)
      deps.buffer.complete(intent.id)
      continue
    }
    const outcome = await handleIntent(intent, deps, active)
    if (outcome !== 'done') return outcome === 'retry' ? 'retry' : 'done'
  }
  return 'done'
}

export const NOTIFICATION_INTENT_RETRY_MS = 2_000

export interface NotificationIntentRunnerDeps extends NotificationIntentDeps {
  buffer: Pick<NotificationIntentBuffer, 'claim' | 'complete' | 'release' | 'handOver' | 'has' | 'subscribe'>
  schedule?: (run: () => void, delayMs: number) => () => void
}

function scheduleWithTimeout(run: () => void, delayMs: number): () => void {
  const timer = setTimeout(run, delayMs)
  return () => clearTimeout(timer)
}

export function startNotificationIntentRunner(deps: NotificationIntentRunnerDeps): () => void {
  const schedule = deps.schedule ?? scheduleWithTimeout
  const state = { stopped: false, running: false, wokenWhileRunning: false, cancelRetry: () => {} }
  const progress = deps.progress ?? new Map<string, NotificationIntentProgress>()
  const run = async () => {
    if (state.stopped) return
    if (state.running) {
      state.wokenWhileRunning = true
      return
    }
    state.running = true
    let result: 'done' | 'retry' = 'done'
    do {
      state.wokenWhileRunning = false
      result = await drainNotificationIntents({ ...deps, progress, active: () => !state.stopped })
    } while (result === 'done' && state.wokenWhileRunning && !state.stopped)
    state.running = false
    if (result === 'retry' && !state.stopped) state.cancelRetry = schedule(() => void run(), NOTIFICATION_INTENT_RETRY_MS)
  }
  const unsubscribe = deps.buffer.subscribe(() => void run())
  void run()
  return () => {
    state.stopped = true
    unsubscribe()
    state.cancelRetry()
  }
}
