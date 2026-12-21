import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useListeningIntensive } from './use-listening-intensive'

const TRANSCRIPT = '남자: 어제 도서관에 갔어요?\n여자: 아니요, 시간이 없었어요.'

describe('useListeningIntensive', () => {
  it('builds a dictation from the transcript, grades the typed blanks and starts over on a new difficulty', () => {
    const { result } = renderHook(() => useListeningIntensive(TRANSCRIPT, 'easy'))
    expect(result.current.lines.map((line) => line.speaker)).toEqual(['남자', '여자'])
    const blanks = result.current.exercise.flatMap((line) => line.tokens.flatMap((token) => (token.kind === 'blank' ? [token] : [])))
    expect(blanks).toHaveLength(2)
    act(() => result.current.setAnswer(blanks[0]?.id ?? '', blanks[0]?.answer ?? ''))
    act(() => result.current.setAnswer(blanks[1]?.id ?? '', 'wrong'))
    let grade: unknown
    act(() => {
      grade = result.current.check()
    })
    expect(grade).toMatchObject({ correctCount: 1, total: 2, accuracyPercent: 50 })
    expect(result.current.grade?.accuracyPercent).toBe(50)
    act(() => result.current.setAnswer(blanks[1]?.id ?? '', 'again'))
    expect(result.current.grade).toBeNull()
    act(() => result.current.setDifficulty('hard'))
    expect(result.current.answers).toEqual({})
    expect(result.current.exercise.flatMap((line) => line.blankIds).length).toBeGreaterThan(2)
  })

  it('steps through lines for shadowing and counts the repetitions', () => {
    const { result } = renderHook(() => useListeningIntensive(TRANSCRIPT))
    act(() => result.current.setMode('shadowing'))
    expect(result.current.mode).toBe('shadowing')
    act(() => result.current.markShadowed())
    act(() => result.current.markShadowed())
    act(() => result.current.goToLine(5))
    expect(result.current.lineIndex).toBe(1)
    expect(result.current.currentLine?.speaker).toBe('여자')
    act(() => result.current.markShadowed())
    expect(result.current.shadowCounts).toEqual({ 0: 2, 1: 1 })
    act(() => result.current.reset())
    expect(result.current.shadowCounts).toEqual({})
    expect(renderHook(() => useListeningIntensive('')).result.current.currentLine).toBeNull()
  })
})
