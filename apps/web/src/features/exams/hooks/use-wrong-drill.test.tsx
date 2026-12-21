import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { AttemptResult, ExamGroup, ResultQuestion } from '../domain/exam-model'

const getResult = vi.fn()
const backend = { getResult: (...args: unknown[]) => getResult(...args) }

vi.mock('./use-exam-backend', () => ({ useExamBackend: () => backend }))

const { useWrongDrill } = await import('./use-wrong-drill')

const graded = (number: number, correct: boolean): ResultQuestion => ({
  ref: `q${number}`, number, skill: 'reading', answer: correct ? 1 : 3, answered: true, correct, points: 2, awarded: correct ? 2 : 0, timeMs: 1000, rightAnswer: 1, explanation: '',
})

const group: ExamGroup = {
  ref: 'g1', skill: 'reading', kind: 'none', body: '', media: null, audioStartMs: null, instruction: '', example: null, format: null,
  questions: [1, 2, 3].map((number) => ({ ref: `q${number}`, number, type: 'mcq' as const, prompt: '', points: 2, media: null, options: [], stemBoxes: [], optionColumns: 1 as const })),
}

const result = { groups: [group], questions: [graded(1, true), graded(2, false), graded(3, false)], marks: [], transcripts: {} } as unknown as AttemptResult

describe('useWrongDrill', () => {
  it('drills the wrong questions on the device without writing the attempt', async () => {
    getResult.mockResolvedValue(result)
    const { result: hook } = renderHook(() => useWrongDrill('a1', 'wrong'))
    await waitFor(() => expect(hook.current.status).toBe('ready'))
    expect(hook.current.steps.map((step) => step.step.question.number)).toEqual([2, 3])
    expect(hook.current.current?.step.question.ref).toBe('q2')

    act(() => hook.current.select(1))
    let outcome: boolean | null = null
    act(() => {
      outcome = hook.current.check()
    })
    expect(outcome).toBe(true)
    act(() => hook.current.select(4))
    expect(hook.current.answers.q2).toEqual({ value: 1, checked: true, correct: true })

    act(() => hook.current.goTo(9))
    expect(hook.current.index).toBe(1)
    act(() => hook.current.select(2))
    act(() => {
      hook.current.check()
    })
    expect(hook.current.summary).toEqual({ total: 2, answered: 2, conquered: 1, remaining: 1, accuracyPercent: 50 })

    act(() => hook.current.reset())
    expect(hook.current.index).toBe(0)
    expect(hook.current.summary.answered).toBe(0)
    expect(getResult).toHaveBeenCalledWith('a1')
    expect(Object.keys(backend)).toEqual(['getResult'])
  })

  it('checks nothing before an answer is chosen', async () => {
    getResult.mockResolvedValue(result)
    const { result: hook } = renderHook(() => useWrongDrill('a2', 'wrong'))
    await waitFor(() => expect(hook.current.status).toBe('ready'))
    let outcome: boolean | null = true
    act(() => {
      outcome = hook.current.check()
    })
    expect(outcome).toBeNull()
  })
})
