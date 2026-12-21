// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { KeyboardEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useVirtualKeyboard } from './use-virtual-keyboard'

const pointer = (coarse: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: coarse && query === '(pointer: coarse)', media: query }))
const key = (value: string) => ({ key: value }) as KeyboardEvent

afterEach(() => vi.unstubAllGlobals())

describe('useVirtualKeyboard', () => {
  it('auto: open with a finger, folded with a mouse; custom: open on both; system and an unsupported language: never', () => {
    pointer(true)
    expect(renderHook(() => useVirtualKeyboard('auto', true)).result.current.isOpen).toBe(true)
    pointer(false)
    expect(renderHook(() => useVirtualKeyboard('auto', true)).result.current.isOpen).toBe(false)
    expect(renderHook(() => useVirtualKeyboard('custom', true)).result.current.isOpen).toBe(true)
    expect(renderHook(() => useVirtualKeyboard('system', true)).result.current.available).toBe(false)
    expect(renderHook(() => useVirtualKeyboard('custom', false)).result.current.available).toBe(false)
  })

  it('reads a mode that is not read yet as auto', () => {
    pointer(true)
    expect(renderHook(() => useVirtualKeyboard(null, true)).result.current.isOpen).toBe(true)
  })

  it('keeps the learner\'s own fold or open through later renders', () => {
    pointer(false)
    const { result, rerender } = renderHook(({ mode }) => useVirtualKeyboard(mode, true), { initialProps: { mode: 'auto' as const } })
    act(() => result.current.toggle())
    expect(result.current.isOpen).toBe(true)
    rerender({ mode: 'auto' })
    expect(result.current.isOpen).toBe(true)
    act(() => result.current.toggle())
    expect(result.current.isOpen).toBe(false)
  })

  it('auto folds when a hardware key is typed, custom does not; inputMode is none only while the keys are up', () => {
    pointer(true)
    const auto = renderHook(() => useVirtualKeyboard('auto', true))
    expect(auto.result.current.inputMode).toBe('none')
    act(() => auto.result.current.onFieldKeyDown(key('Shift')))
    expect(auto.result.current.isOpen).toBe(true)
    act(() => auto.result.current.onFieldKeyDown(key('a')))
    expect(auto.result.current.isOpen).toBe(false)
    expect(auto.result.current.inputMode).toBeUndefined()
    const custom = renderHook(() => useVirtualKeyboard('custom', true))
    act(() => custom.result.current.onFieldKeyDown(key('a')))
    expect(custom.result.current.isOpen).toBe(true)
  })
})
