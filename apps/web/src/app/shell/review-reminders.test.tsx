import { afterEach, describe, expect, it, vi } from 'vitest'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { renderWithIntl } from '../../../tests/render'

import { ReviewReminders } from './review-reminders'

const native = vi.hoisted(() => ({ available: false, stop: vi.fn(), start: vi.fn() }))
vi.mock('@/infrastructure/capacitor/local-notifications', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/infrastructure/capacitor/local-notifications')>()
  return {
    ...original,
    localNotifications: new Proxy(original.localNotifications, {
      get: (target, key) => (key === 'available' ? native.available : Reflect.get(target, key)),
    }),
  }
})
vi.mock('@/features/srs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/srs')>()),
  startReminderLifecycle: (deps: unknown) => {
    native.start(deps)
    return native.stop
  },
}))

const fakeDatabase = () => ({ onChangeWithCallback: vi.fn(() => () => undefined), getAll: vi.fn(), getOptional: vi.fn() }) as unknown as LocalDatabase

describe('ReviewReminders', () => {
  afterEach(() => {
    native.available = false
    native.start.mockReset()
    native.stop.mockReset()
  })

  it('starts nothing in the browser: no lifecycle, no table watch, no read', () => {
    const database = fakeDatabase()
    const { container } = renderWithIntl(<ReviewReminders database={database} ownerId="u1" />)
    expect(container).toBeEmptyDOMElement()
    expect(native.start).not.toHaveBeenCalled()
    expect(database.onChangeWithCallback).not.toHaveBeenCalled()
    expect(database.getAll).not.toHaveBeenCalled()
  })

  it('starts the reminder lifecycle once on the Android/iOS app and stops it when the frame goes', () => {
    native.available = true
    const { unmount } = renderWithIntl(<ReviewReminders database={fakeDatabase()} ownerId="u1" />)
    expect(native.start).toHaveBeenCalledTimes(1)
    expect(native.start.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ replanner: expect.anything(), hasCompletedSession: expect.any(Function) }))
    unmount()
    expect(native.stop).toHaveBeenCalledTimes(1)
  })

  it('waits for the local database', () => {
    native.available = true
    renderWithIntl(<ReviewReminders database={null} ownerId="u1" />)
    expect(native.start).not.toHaveBeenCalled()
  })
})
