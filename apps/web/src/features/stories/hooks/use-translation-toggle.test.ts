// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { translationKey, useTranslationToggle } from './use-translation-toggle'

describe('useTranslationToggle', () => {
  afterEach(() => window.localStorage.clear())

  it('starts off and remembers the choice per story (STY-51)', () => {
    const first = renderHook(({ id }) => useTranslationToggle(id), { initialProps: { id: 's1' } })
    expect(first.result.current.shown).toBe(false)
    act(() => first.result.current.setShown(true))
    expect(first.result.current.shown).toBe(true)
    expect(window.localStorage.getItem(translationKey('s1'))).toBe('1')
    first.rerender({ id: 's2' })
    expect(first.result.current.shown).toBe(false)
    first.unmount()
    expect(renderHook(() => useTranslationToggle('s1')).result.current.shown).toBe(true)
  })
})
