import { describe, expect, it, vi } from 'vitest'

import { createSrsRemindersHandler, type ApplyInput, type SrsRemindersDeps } from './handler.ts'
import type { ClaimedSchedule } from './plan.ts'

const SECRET = 'srs-secret-for-tests'
const NOW = new Date('2026-12-18T03:00:00Z')
const WEB_KEYS = { p256dh: 'p', auth: 'a' }

function schedule(index: number, overrides: Partial<ClaimedSchedule> = {}): ClaimedSchedule {
  return {
    user_id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    lease_id: `lease-${index}`,
    claimed_version: 1,
    time_zone: 'Asia/Seoul',
    previous_reminder_at: NOW.toISOString(),
    last_active_at: null,
    last_reminded_at: null,
    reminder_enabled: null,
    reminder_windows: null,
    smallest_interval_ms: 3_600_000,
    decks: [{ id: 'd1', first_name: 'Deck', second_name: '', due: [NOW.getTime() - 3_600_000] }],
    web_push_devices: [{ id: `device-${index}`, endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: WEB_KEYS }],
    ...overrides,
  }
}

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

function setup(batches: ClaimedSchedule[][], overrides: Partial<SrsRemindersDeps> = {}) {
  const queue = [...batches]
  const applied: ApplyInput[] = []
  const deps: SrsRemindersDeps = {
    webhookSecret: SECRET,
    db: {
      claim: vi.fn(async () => queue.shift() ?? []),
      apply: vi.fn(async (input: ApplyInput) => {
        applied.push(input)
        return { status: 'applied' as const, notificationId: input.reminder === null ? null : `n-${input.userId}` }
      }),
      removeDevice: vi.fn(async () => undefined),
      releaseLease: vi.fn(async () => undefined),
    },
    sendWebPush: vi.fn(async () => 'sent' as const),
    now: () => NOW,
    elapsedMs: () => 0,
    sleep: vi.fn(async () => undefined),
    logger,
    ...overrides,
  }
  return { handle: createSrsRemindersHandler(deps), deps, applied }
}

const post = (secret = SECRET) => new Request('https://example.test/functions/v1/srs-reminders', { method: 'POST', headers: { Authorization: `Bearer ${secret}` }, body: '{"source":"cron"}' })

describe('createSrsRemindersHandler', () => {
  it('refuses a caller without the shared secret and anything but POST', async () => {
    const { handle, deps } = setup([])
    expect((await handle(post('wrong'))).status).toBe(401)
    expect((await handle(new Request('https://example.test', { method: 'GET' }))).status).toBe(405)
    expect(deps.db.claim).not.toHaveBeenCalled()
  })

  it('applies each claimed schedule with its lease and version, then pushes the new reminder to its web devices', async () => {
    const { handle, deps, applied } = setup([[schedule(1)]])
    const response = await handle(post())
    expect(response.status).toBe(200)
    expect(applied).toHaveLength(1)
    expect(applied[0]).toMatchObject({ userId: schedule(1).user_id, leaseId: 'lease-1', claimedVersion: 1 })
    expect(applied[0]?.reminder?.slot_at).toBe(NOW.getTime())
    expect(deps.sendWebPush).toHaveBeenCalledWith(
      { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: WEB_KEYS },
      expect.objectContaining({ url: `/study?reminder=n-${schedule(1).user_id}` }),
      { ttlSeconds: 1_800, topic: 'srs-reminder' },
      10_000,
    )
    expect(await response.json()).toMatchObject({ claimed: 1, reminders: 1, sent: 1 })
  })

  it('sends no push when the apply wrote nothing (stale result, known key, category off)', async () => {
    const apply = vi.fn(async () => ({ status: 'stale_input' as const, notificationId: null }))
    const { handle, deps } = setup([[schedule(1)]])
    deps.db.apply = apply
    await handle(post())
    expect(deps.sendWebPush).not.toHaveBeenCalled()
  })

  it('never calls an endpoint that is not a push service and forgets a device that is gone', async () => {
    const hostile = schedule(1, { web_push_devices: [{ id: 'bad', endpoint: 'https://169.254.169.254/latest', keys: WEB_KEYS }] })
    const gone = schedule(2)
    const sendWebPush = vi.fn(async () => 'gone' as const)
    const { handle, deps } = setup([[hostile, gone]], { sendWebPush })
    await handle(post())
    expect(sendWebPush).toHaveBeenCalledOnce()
    expect(deps.db.removeDevice).toHaveBeenCalledWith('bad')
    expect(deps.db.removeDevice).toHaveBeenCalledWith('device-2')
  })

  it('claims batches until there is no more work', async () => {
    const full = Array.from({ length: 25 }, (_, index) => schedule(index))
    const { handle, deps } = setup([full, [schedule(30)]])
    const body = await (await handle(post())).json()
    expect(deps.db.claim).toHaveBeenCalledTimes(2)
    expect(body).toMatchObject({ claimed: 26 })
  })

  it('stops claiming once the time budget is spent and leaves the rest to the next minute', async () => {
    const full = Array.from({ length: 25 }, (_, index) => schedule(index))
    const clock = { elapsed: 0 }
    const { handle, deps } = setup([full, full, full], { elapsedMs: () => clock.elapsed })
    deps.db.apply = vi.fn(async (input: ApplyInput) => {
      clock.elapsed += 2_500
      return { status: 'applied' as const, notificationId: input.reminder === null ? null : `n-${input.userId}` }
    })
    const body = await (await handle(post())).json()
    expect(deps.db.claim).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({ claimed: 25, applied: 24, budgetSpent: true })
  })

  it('checks the budget before each learner of a batch and frees the leases it did not use (M41-04)', async () => {
    const full = Array.from({ length: 25 }, (_, index) => schedule(index))
    const clock = { elapsed: 59_000 }
    const { handle, deps } = setup([full, full], { elapsedMs: () => clock.elapsed })
    deps.sendWebPush = vi.fn(async () => {
      clock.elapsed += 3_000
      throw Object.assign(new Error('unavailable'), { statusCode: 503 })
    })
    const body = await (await handle(post())).json()
    expect(deps.db.claim).toHaveBeenCalledTimes(1)
    expect(deps.db.apply).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({ claimed: 25, applied: 1, released: 24, budgetSpent: true })
    expect(deps.db.releaseLease).toHaveBeenCalledTimes(24)
    expect(deps.db.releaseLease).toHaveBeenCalledWith(schedule(1).user_id, schedule(1).lease_id)
    expect(deps.sendWebPush).toHaveBeenCalledTimes(1)
    expect(clock.elapsed).toBeLessThanOrEqual(62_000)
  })

  it('gives each push a timeout that fits the time left, at most ten seconds', async () => {
    const clock = { elapsed: 0 }
    const { handle, deps } = setup([[schedule(1)], [schedule(2)]], { elapsedMs: () => clock.elapsed })
    await handle(post())
    expect(deps.sendWebPush).toHaveBeenNthCalledWith(1, expect.anything(), expect.anything(), expect.anything(), 10_000)
    clock.elapsed = 55_000
    await handle(post())
    expect(deps.sendWebPush).toHaveBeenNthCalledWith(2, expect.anything(), expect.anything(), expect.anything(), 5_000)
  })

  it('retries a transient push failure once, after its Retry-After (M41-03)', async () => {
    const { handle, deps } = setup([[schedule(1)]])
    deps.sendWebPush = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { statusCode: 429, headers: { 'retry-after': '1' } }))
      .mockResolvedValueOnce('sent')
    const body = await (await handle(post())).json()
    expect(deps.sendWebPush).toHaveBeenCalledTimes(2)
    expect(deps.sleep).toHaveBeenCalledWith(1_000)
    expect(body).toMatchObject({ sent: 1, failed: 0 })
  })

  it('retries a network failure once, and gives up after the second try', async () => {
    const { handle, deps } = setup([[schedule(1)]])
    deps.sendWebPush = vi.fn(async () => {
      throw new Error('connection reset')
    })
    const body = await (await handle(post())).json()
    expect(deps.sendWebPush).toHaveBeenCalledTimes(2)
    expect(body).toMatchObject({ sent: 0, failed: 1 })
    expect(deps.db.removeDevice).not.toHaveBeenCalled()
  })

  it('does not retry a refused push, a long Retry-After, or when no time is left', async () => {
    const refused = setup([[schedule(1)]])
    refused.deps.sendWebPush = vi.fn(async () => {
      throw Object.assign(new Error('bad request'), { statusCode: 400 })
    })
    await refused.handle(post())
    expect(refused.deps.sendWebPush).toHaveBeenCalledTimes(1)

    const later = setup([[schedule(1)]])
    later.deps.sendWebPush = vi.fn(async () => {
      throw Object.assign(new Error('busy'), { statusCode: 503, headers: { 'retry-after': '120' } })
    })
    await later.handle(post())
    expect(later.deps.sendWebPush).toHaveBeenCalledTimes(1)

    const clock = { elapsed: 0 }
    const late = setup([[schedule(1)]], { elapsedMs: () => clock.elapsed })
    late.deps.sendWebPush = vi.fn(async () => {
      clock.elapsed = 60_000
      throw Object.assign(new Error('busy'), { statusCode: 503 })
    })
    await late.handle(post())
    expect(late.deps.sendWebPush).toHaveBeenCalledTimes(1)
  })

  it('checks the budget before each device of a learner and never starts a push without time left (M41-07)', async () => {
    const devices = [1, 2, 3].map((index) => ({ id: `device-${index}`, endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: WEB_KEYS }))
    const clock = { elapsed: 59_000 }
    const { handle, deps } = setup([[schedule(1, { web_push_devices: devices })]], { elapsedMs: () => clock.elapsed })
    const starts: { at: number; timeoutMs: number }[] = []
    deps.sendWebPush = vi.fn(async (_device, _message, _delivery, timeoutMs: number) => {
      starts.push({ at: clock.elapsed, timeoutMs })
      clock.elapsed += timeoutMs
      return 'sent' as const
    })
    const body = await (await handle(post())).json()
    expect(starts).toEqual([{ at: 59_000, timeoutMs: 1_000 }])
    expect(body).toMatchObject({ claimed: 1, applied: 1, reminders: 1, sent: 1, failed: 0, skippedDevices: 2, budgetSpent: true })
  })

  it('with less than a second left, claims nothing, so no reminder is written that cannot be pushed', async () => {
    const clock = { elapsed: 59_500 }
    const { handle, deps } = setup([[schedule(1)]], { elapsedMs: () => clock.elapsed })
    const body = await (await handle(post())).json()
    expect(deps.db.claim).not.toHaveBeenCalled()
    expect(deps.sendWebPush).not.toHaveBeenCalled()
    expect(body).toMatchObject({ claimed: 0, applied: 0, budgetSpent: true })
  })

  it('checks the budget again after waiting for Retry-After, before the second try', async () => {
    const clock = { elapsed: 57_000 }
    const { handle, deps } = setup([[schedule(1)]], { elapsedMs: () => clock.elapsed, sleep: vi.fn(async (ms: number) => void (clock.elapsed += ms + 1_500)) })
    deps.sendWebPush = vi.fn(async () => {
      throw Object.assign(new Error('busy'), { statusCode: 503, headers: { 'retry-after': '1' } })
    })
    const body = await (await handle(post())).json()
    expect(deps.sendWebPush).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({ sent: 0, failed: 1, budgetSpent: true })
  })

  it('frees the next learners once a push of the run gave up for lack of time, instead of writing reminders it cannot push', async () => {
    const clock = { elapsed: 57_500 }
    const { handle, deps } = setup([[schedule(1), schedule(2)]], { elapsedMs: () => clock.elapsed })
    deps.sendWebPush = vi.fn(async () => {
      throw Object.assign(new Error('busy'), { statusCode: 503, headers: { 'retry-after': '2' } })
    })
    const body = await (await handle(post())).json()
    expect(deps.sendWebPush).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({ applied: 1, failed: 1, released: 1, budgetSpent: true })
    expect(deps.db.releaseLease).toHaveBeenCalledExactlyOnceWith(schedule(2).user_id, 'lease-2')
  })

  it('stops claiming once the plans used the compute budget of the free plan', async () => {
    const full = Array.from({ length: 25 }, (_, index) => schedule(index))
    let clock = 0
    const { handle, deps } = setup([full, full], { computeClock: () => (clock += 40) })
    const body = await (await handle(post())).json()
    expect(deps.db.claim).toHaveBeenCalledTimes(1)
    expect(body).toMatchObject({ claimed: 25, budgetSpent: true })
  })

  it('keeps going when one learner fails: the lease lets a later run retry it', async () => {
    const { handle, deps } = setup([[schedule(1), schedule(2)]])
    deps.db.apply = vi.fn(async (input: ApplyInput) => {
      if (input.userId === schedule(1).user_id) throw new Error('database down')
      return { status: 'applied' as const, notificationId: null }
    })
    const body = await (await handle(post())).json()
    expect(body).toMatchObject({ claimed: 2, failed: 1 })
    expect(deps.db.apply).toHaveBeenCalledTimes(2)
  })
})
