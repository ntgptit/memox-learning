// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { annotationsKey, pruneAttemptAnnotations, readAttemptAnnotations, useExamAnnotations } from './use-exam-annotations'

describe('useExamAnnotations', () => {
  afterEach(() => localStorage.clear())

  it('keeps the strike-throughs and highlights of an attempt on the device', () => {
    const { result, unmount } = renderHook(() => useExamAnnotations('a1'))
    act(() => result.current.toggleEliminated('q1', 2))
    act(() => result.current.addHighlight('g1', 0, 4, 'warm'))
    expect(result.current.isEliminated('q1', 2)).toBe(true)
    expect(result.current.annotations.highlights.g1).toHaveLength(1)
    unmount()

    const again = renderHook(() => useExamAnnotations('a1'))
    expect(again.result.current.isEliminated('q1', 2)).toBe(true)
    const id = again.result.current.annotations.highlights.g1?.[0]?.id ?? ''
    act(() => again.result.current.removeHighlight('g1', id))
    expect(readAttemptAnnotations('a1').highlights).toEqual({})
  })

  it('reads another attempt when the id changes and clears on request', () => {
    localStorage.setItem(annotationsKey('a2'), JSON.stringify({ eliminated: { q9: [1] }, highlights: {} }))
    const { result, rerender } = renderHook(({ id }: { id: string | null }) => useExamAnnotations(id), { initialProps: { id: 'a1' as string | null } })
    expect(result.current.isEliminated('q9', 1)).toBe(false)
    rerender({ id: 'a2' })
    expect(result.current.isEliminated('q9', 1)).toBe(true)
    act(() => result.current.clearAnnotations())
    expect(localStorage.getItem(annotationsKey('a2'))).toBeNull()
    rerender({ id: null })
    act(() => result.current.toggleEliminated('q1', 1))
    expect(result.current.annotations.eliminated).toEqual({})
  })

  it('survives broken storage and prunes an attempt', () => {
    localStorage.setItem(annotationsKey('a3'), '{not json')
    expect(readAttemptAnnotations('a3')).toEqual({ eliminated: {}, highlights: {} })
    pruneAttemptAnnotations('a3')
    expect(localStorage.getItem(annotationsKey('a3'))).toBeNull()
  })
})
