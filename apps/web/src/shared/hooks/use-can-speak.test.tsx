// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ voices: [] as string[], listeners: new Set<() => void>() }))
vi.mock('@/shared/lib/speech', () => ({
  canSpeakLanguage: (lang: string) => state.voices.includes(lang.toLowerCase().split(/[-_]/)[0]!),
  onVoicesChanged: (listener: () => void) => {
    state.listeners.add(listener)
    return () => void state.listeners.delete(listener)
  },
}))

import { useCanSpeak } from './use-can-speak'

beforeEach(() => {
  state.voices = []
  state.listeners.clear()
})

describe('useCanSpeak', () => {
  it('is false without a voice, and turns true when the voices load late (AC-S3)', () => {
    const { result } = renderHook(() => useCanSpeak('en-US'))
    expect(result.current).toBe(false)
    act(() => {
      state.voices = ['en']
      state.listeners.forEach((listener) => listener())
    })
    expect(result.current).toBe(true)
  })

  it('is false without a language, and stops listening when unmounted', () => {
    state.voices = ['en']
    expect(renderHook(() => useCanSpeak(undefined)).result.current).toBe(false)
    const { unmount } = renderHook(() => useCanSpeak('en'))
    expect(state.listeners.size).toBeGreaterThan(0)
    unmount()
    expect(state.listeners.size).toBe(1)
  })
})
