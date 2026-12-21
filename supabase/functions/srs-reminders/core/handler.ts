import { bearerMatches } from '../../push/core/bearer.ts'
import { isPushServiceEndpoint } from '../../push/core/endpoint.ts'
import { webPushDelivery, type PushMessage, type WebPushDelivery } from '../../push/core/messages.ts'
import { planReminderRun, type ClaimedSchedule, type PlannedReminder } from './plan.ts'

export interface ApplyInput {
  userId: string
  leaseId: string
  claimedVersion: number
  nextReminderAt: Date | null
  reminder: PlannedReminder | null
}

export interface ApplyOutcome {
  status: 'applied' | 'stale_input' | 'stale_lease'
  notificationId: string | null
}

export interface SrsRemindersDatabase {
  claim(limit: number): Promise<ClaimedSchedule[]>
  apply(input: ApplyInput): Promise<ApplyOutcome>
  removeDevice(deviceId: string): Promise<void>
  /** Frees a claimed schedule the run did not reach, so the next minute claims it again instead of waiting for the lease. */
  releaseLease(userId: string, leaseId: string): Promise<void>
}

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

export interface SrsRemindersDeps {
  webhookSecret: string
  db: SrsRemindersDatabase
  sendWebPush:
    | ((device: { endpoint: string; keys: { p256dh: string; auth: string } }, message: PushMessage, delivery: WebPushDelivery, timeoutMs: number) => Promise<'sent' | 'gone'>)
    | null
  now: () => Date
  /** Wall time since the request started. */
  elapsedMs: () => number
  /** Time spent computing plans (CPU), measured around the engine only; the free plan allows 2 s of CPU per call. */
  computeClock?: () => number
  sleep?: (ms: number) => Promise<void>
  logger: Logger
}

export const REMINDER_BATCH_SIZE = 25
/** Wall budget of one call (the free plan stops a call at 150 s); what is left waits for the next minute. */
export const REMINDER_WALL_BUDGET_MS = 60_000
/** CPU spent on plans before the call stops claiming (benchmark WP 41.1: 1 to 5 ms per learner). */
export const REMINDER_COMPUTE_BUDGET_MS = 800
/** Longest wait for one push service answer; never more than the wall budget left. */
export const REMINDER_PUSH_TIMEOUT_MS = 10_000
/** A push is started only with at least this much wall budget left; a device not reached is counted in skippedDevices (best effort). */
export const REMINDER_PUSH_MIN_TIME_MS = 1_000
/** A transient failure (429, 5xx, network) is tried once more, only when its Retry-After is this short and time is left. */
export const REMINDER_PUSH_RETRY_MAX_WAIT_MS = 2_000
const REMINDER_PUSH_RETRY_DEFAULT_WAIT_MS = 1_000
const REMINDER_KIND = 'srs.review_reminder'

interface RunState {
  budgetSpent: boolean
}

interface PushFailure {
  statusCode?: number
  headers?: Record<string, string | undefined>
}

/** The wait before a second try, or null when the failure is not transient or the push service asks for a longer wait. */
export function pushRetryWaitMs(error: unknown): number | null {
  const failure = (typeof error === 'object' && error !== null ? error : {}) as PushFailure
  const status = failure.statusCode
  if (status !== undefined && status !== 429 && status < 500) return null
  const header = failure.headers?.['retry-after'] ?? failure.headers?.['Retry-After']
  if (header === undefined) return REMINDER_PUSH_RETRY_DEFAULT_WAIT_MS
  const seconds = Number(header)
  const waitMs = Number.isFinite(seconds) ? seconds * 1_000 : Date.parse(header) - Date.now()
  if (!Number.isFinite(waitMs) || waitMs > REMINDER_PUSH_RETRY_MAX_WAIT_MS) return null
  return Math.max(0, waitMs)
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}

/** Fixed text like the push function (no deck names leave the inbox); the app opens /study and records the opening. */
export function reminderPushMessage(notificationId: string, total: number): PushMessage {
  return { title: 'MemoX', body: `Đã đến giờ ôn ${total} thẻ`, url: `/study?reminder=${encodeURIComponent(notificationId)}` }
}

/**
 * The srs-reminders Edge Function, called once a minute by fc_srs_dispatch_reminders when a schedule has work (design 3.3.2):
 * claim a batch, run the shared engine, apply each result, then send the Web Push of each reminder written. Loops until no work,
 * the wall budget or the compute budget is spent; the budget is checked before each learner, and the leases of learners not reached
 * are freed for the next minute. One learner's failure never stops the others: their lease expires and a later run retries.
 */
export function createSrsRemindersHandler(deps: SrsRemindersDeps): (request: Request) => Promise<Response> {
  const { db, logger } = deps
  const computeClock = deps.computeClock ?? (() => 0)

  const sleep = deps.sleep ?? defaultSleep
  const timeLeftMs = () => REMINDER_WALL_BUDGET_MS - deps.elapsedMs()

  const timeForPush = () => timeLeftMs() >= REMINDER_PUSH_MIN_TIME_MS

  const sendOnce = (send: NonNullable<SrsRemindersDeps['sendWebPush']>, device: { endpoint: string; keys: { p256dh: string; auth: string } }, message: PushMessage) =>
    send(device, message, webPushDelivery(REMINDER_KIND), Math.min(REMINDER_PUSH_TIMEOUT_MS, timeLeftMs()))

  const sendWithRetry = async (run: RunState, send: NonNullable<SrsRemindersDeps['sendWebPush']>, device: { endpoint: string; keys: { p256dh: string; auth: string } }, message: PushMessage) => {
    try {
      return await sendOnce(send, device, message)
    } catch (error) {
      const waitMs = pushRetryWaitMs(error)
      if (waitMs === null) throw error
      if (timeLeftMs() - waitMs < REMINDER_PUSH_MIN_TIME_MS) {
        run.budgetSpent = true
        throw error
      }
      logger.info('srs_reminders.push_retry', { waitMs })
      await sleep(waitMs)
      if (!timeForPush()) {
        run.budgetSpent = true
        throw error
      }
      return sendOnce(send, device, message)
    }
  }

  const pushTo = async (run: RunState, claim: ClaimedSchedule, notificationId: string, total: number) => {
    const counts = { sent: 0, removed: 0, failed: 0, skipped: 0 }
    const message = reminderPushMessage(notificationId, total)
    for (const device of claim.web_push_devices) {
      try {
        if (device.keys === null || !isPushServiceEndpoint(device.endpoint)) {
          await db.removeDevice(device.id)
          counts.removed += 1
          continue
        }
        if (deps.sendWebPush === null) continue
        if (!timeForPush()) {
          run.budgetSpent = true
          counts.skipped += 1
          continue
        }
        const outcome = await sendWithRetry(run, deps.sendWebPush, { endpoint: device.endpoint, keys: device.keys }, message)
        if (outcome === 'sent') counts.sent += 1
        else {
          await db.removeDevice(device.id)
          counts.removed += 1
        }
      } catch (error) {
        counts.failed += 1
        logger.warn('srs_reminders.push_failed', { reason: error instanceof Error ? error.message : 'unknown' })
      }
    }
    return counts
  }

  const releaseRest = async (rest: ClaimedSchedule[]) => {
    let released = 0
    for (const claim of rest) {
      try {
        await db.releaseLease(claim.user_id, claim.lease_id)
        released += 1
      } catch (error) {
        logger.warn('srs_reminders.release_failed', { reason: error instanceof Error ? error.message : 'unknown' })
      }
    }
    return released
  }

  const budgetSpent = (computeMs: number) => timeLeftMs() < REMINDER_PUSH_MIN_TIME_MS || computeMs >= REMINDER_COMPUTE_BUDGET_MS

  return async (request) => {
    if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' })
    if (!bearerMatches(request, deps.webhookSecret)) return json(401, { error: 'unauthenticated' })

    const totals = { claimed: 0, applied: 0, stale: 0, reminders: 0, sent: 0, removed: 0, failed: 0, skippedDevices: 0, released: 0, budgetSpent: false }
    let computeMs = 0
    for (;;) {
      if (budgetSpent(computeMs)) {
        totals.budgetSpent = true
        break
      }
      const batch = await db.claim(REMINDER_BATCH_SIZE)
      totals.claimed += batch.length
      for (const [index, claim] of batch.entries()) {
        if (totals.budgetSpent || budgetSpent(computeMs)) {
          totals.budgetSpent = true
          totals.released += await releaseRest(batch.slice(index))
          break
        }
        try {
          const started = computeClock()
          const result = planReminderRun(claim, deps.now())
          computeMs += computeClock() - started
          const outcome = await db.apply({
            userId: claim.user_id,
            leaseId: claim.lease_id,
            claimedVersion: claim.claimed_version,
            nextReminderAt: result.nextReminderAt,
            reminder: result.reminder,
          })
          if (outcome.status !== 'applied') {
            totals.stale += 1
            continue
          }
          totals.applied += 1
          if (outcome.notificationId === null || result.reminder === null) continue
          totals.reminders += 1
          const pushed = await pushTo(totals, claim, outcome.notificationId, result.reminder.total)
          totals.sent += pushed.sent
          totals.removed += pushed.removed
          totals.failed += pushed.failed
          totals.skippedDevices += pushed.skipped
        } catch (error) {
          totals.failed += 1
          logger.error('srs_reminders.learner_failed', { reason: error instanceof Error ? error.message : 'unknown' })
        }
      }
      if (totals.budgetSpent || batch.length < REMINDER_BATCH_SIZE) break
    }
    logger.info('srs_reminders.done', { ...totals, computeMs: Math.round(computeMs) })
    return json(200, totals)
  }
}
