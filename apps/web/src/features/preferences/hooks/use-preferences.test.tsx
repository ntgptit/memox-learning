import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SqlDatabase } from '@/shared/lib/sql-database'

const toastAdd = vi.fn()
const savePreferenceMock = vi.fn()

vi.mock('@/shared/hooks/use-t', () => ({ useT: () => (key: string) => key }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toastAdd }) }))
vi.mock('../data/preferences-repository', () => ({
  PREFERENCE_TABLES: ['user_preferences'],
  readPreferences: vi.fn(),
  savePreference: (...args: unknown[]) => savePreferenceMock(...args),
}))

import { useSavePreference } from './use-preferences'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const FAKE_DB = {} as SqlDatabase

describe('useSavePreference', () => {
  beforeEach(() => {
    toastAdd.mockReset()
    savePreferenceMock.mockReset()
  })

  it('notifies and invokes onFailed when database is null instead of pretending success', () => {
    const onFailed = vi.fn()
    const { result } = renderHook(() => useSavePreference(null, OWNER))

    act(() => {
      result.current('appearance.app_theme', 'studybloom-terracotta', onFailed)
    })

    expect(savePreferenceMock).not.toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(onFailed).toHaveBeenCalledTimes(1)
  })

  it('does not roll back a newer selection when an older write on the same key fails', async () => {
    let rejectFirst!: (reason?: unknown) => void
    let resolveSecond!: () => void
    savePreferenceMock
      .mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectFirst = reject }))
      .mockImplementationOnce(() => new Promise<void>((resolve) => { resolveSecond = resolve }))

    const onFailedFirst = vi.fn()
    const onFailedSecond = vi.fn()
    const { result } = renderHook(() => useSavePreference(FAKE_DB, OWNER))

    act(() => {
      result.current('appearance.app_theme', 'studybloom-terracotta', onFailedFirst)
      result.current('appearance.app_theme', 'studybloom-ink', onFailedSecond)
    })

    await act(async () => {
      rejectFirst(new Error('disk busy'))
      resolveSecond()
      await Promise.resolve()
    })

    expect(onFailedFirst).not.toHaveBeenCalled()
    expect(onFailedSecond).not.toHaveBeenCalled()
    expect(toastAdd).toHaveBeenCalledTimes(1)
  })
})
