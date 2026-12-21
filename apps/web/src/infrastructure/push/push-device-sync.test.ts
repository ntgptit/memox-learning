import { describe, expect, it, vi } from 'vitest'

import type { PushState } from './push-registration'
import { startPushDeviceSync, type PushDeviceSyncDeps } from './push-device-sync'

function deps(state: () => Promise<PushState>) {
  let resume: (() => void) | null = null
  let changed: (() => void) | null = null
  const stops = { resume: vi.fn(), changed: vi.fn() }
  const value: PushDeviceSyncDeps = {
    registration: { state: vi.fn(state), enable: vi.fn(async () => 'on' as const) },
    onResume: (listener) => {
      resume = listener
      return stops.resume
    },
    onSubscriptionChange: (listener) => {
      changed = listener
      return stops.changed
    },
    logger: { warn: vi.fn() },
  }
  return { value, stops, resume: () => resume?.(), changed: () => changed?.() }
}

describe('push device sync', () => {
  it('registers this device again on sign-in when permission is already granted', async () => {
    const d = deps(async () => 'granted')
    startPushDeviceSync(d.value)
    await vi.waitFor(() => expect(d.value.registration.enable).toHaveBeenCalledOnce())
  })

  it('never asks for permission on its own', async () => {
    const d = deps(async () => 'prompt')
    startPushDeviceSync(d.value)
    await vi.waitFor(() => expect(d.value.registration.state).toHaveBeenCalledOnce())
    expect(d.value.registration.enable).not.toHaveBeenCalled()
  })

  it('registers again when the app comes back and when the subscription changed', async () => {
    const d = deps(async () => 'granted')
    startPushDeviceSync(d.value)
    await vi.waitFor(() => expect(d.value.registration.enable).toHaveBeenCalledTimes(1))
    d.resume()
    await vi.waitFor(() => expect(d.value.registration.enable).toHaveBeenCalledTimes(2))
    d.changed()
    await vi.waitFor(() => expect(d.value.registration.enable).toHaveBeenCalledTimes(3))
  })

  it('does not register after it was stopped for a sign-out or another account', async () => {
    let answer!: (state: PushState) => void
    const d = deps(() => new Promise<PushState>((resolve) => (answer = resolve)))
    const stop = startPushDeviceSync(d.value)
    await vi.waitFor(() => expect(d.value.registration.state).toHaveBeenCalledOnce())
    stop()
    answer('granted')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(d.value.registration.enable).not.toHaveBeenCalled()
    expect(d.stops.resume).toHaveBeenCalledOnce()
    expect(d.stops.changed).toHaveBeenCalledOnce()
  })

  it('logs a failed registration and keeps listening', async () => {
    const d = deps(async () => 'granted')
    vi.mocked(d.value.registration.enable).mockRejectedValueOnce(new Error('offline'))
    startPushDeviceSync(d.value)
    await vi.waitFor(() => expect(d.value.logger.warn).toHaveBeenCalledOnce())
    d.resume()
    await vi.waitFor(() => expect(d.value.registration.enable).toHaveBeenCalledTimes(2))
  })
})
