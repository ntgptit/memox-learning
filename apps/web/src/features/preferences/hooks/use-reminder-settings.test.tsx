import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useReminderSettings, useReminderStatus, type UseReminderSettingsInput } from './use-reminder-settings'

const save = vi.fn()
const read = { status: 'loading', data: { 'reminder.windows': [{ start: '08:00', end: '09:00' }], 'reminder.enabled': false } }
const permission = vi.fn()
const requestPermission = vi.fn()
const openSettings = vi.fn()
const stop = vi.fn()
let active: (visible: boolean) => void
vi.mock('./use-preferences', () => ({ usePreferences: () => ({ read, save }), usePreferenceValues: () => read }))
vi.mock('@/infrastructure/capacitor/app-lifecycle', () => ({
  appLifecycle: { onActiveChange: (onChange: typeof active) => { active = onChange; return stop } },
}))
const input: UseReminderSettingsInput = {
  ownerId: 'u', database: {} as UseReminderSettingsInput['database'], openSettings,
  notifications: { permission, requestPermission } as unknown as UseReminderSettingsInput['notifications'],
}

beforeEach(() => {
  vi.clearAllMocks()
  read.status = 'loading'
  read.data['reminder.windows'] = [{ start: '08:00', end: '09:00' }]
})

it('requests permission only on enabling and rechecks it on foreground', async () => {
  permission.mockResolvedValue('prompt')
  requestPermission.mockRejectedValue(new Error())
  openSettings.mockRejectedValue(new Error())
  const { result, rerender, unmount } = renderHook(() => useReminderSettings(input))
  expect(result.current).toBeNull()
  read.status = 'ready'
  await act(async () => rerender())
  result.current!.toggle(false)
  expect(requestPermission).not.toHaveBeenCalled()
  result.current!.toggle(true)
  expect(requestPermission).toHaveBeenCalledOnce()
  permission.mockResolvedValue('denied')
  active(false)
  expect(permission).toHaveBeenCalledOnce()
  await act(async () => active(true))
  expect(result.current!.denied).toBe(true)
  result.current!.toggle(true)
  expect(requestPermission).toHaveBeenCalledOnce()
  result.current!.open()
  expect(openSettings).toHaveBeenCalledOnce()
  unmount()
  expect(stop).toHaveBeenCalledOnce()
})

it('keeps edits until acknowledged, then follows external changes and rolls back failed saves', async () => {
  read.status = 'ready'
  permission.mockResolvedValue('granted')
  const { result } = renderHook(() => useReminderStatus(input.database, input.notifications))
  await waitFor(() => expect(result.current.permission).toBe('granted'))
  const settings = renderHook(() => useReminderSettings(input))
  await act(async () => settings.rerender())
  const next = [{ start: '10:00', end: '11:00' }]
  save.mockClear()
  settings.result.current!.saveWindows(null)
  expect(save).not.toHaveBeenCalled()
  act(() => settings.result.current!.saveWindows(next))
  expect(settings.result.current!.windows).toEqual(next)
  read.data['reminder.windows'] = [...next]
  settings.rerender()
  read.data['reminder.windows'] = []
  settings.rerender()
  expect(settings.result.current!.windows).toEqual([])
  act(() => settings.result.current!.saveWindows(next))
  act(() => save.mock.calls.at(-1)![2]())
  expect(settings.result.current!.windows).toEqual([])
})
