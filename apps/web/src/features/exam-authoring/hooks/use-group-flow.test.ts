// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { blankQuestion, type AuthoringGroup, type AuthoringQuestion } from '../domain/exam-authoring'
import type { FlowDrafts, FlowStep } from '../domain/group-flow'
import { useGroupFlow, type TemplateGroup } from './use-group-flow'

const question = (number: number): AuthoringQuestion => ({ ...blankQuestion({ optionKind: 'text' }, 2), id: `q${number}`, number })

const group: TemplateGroup = {
  id: 'g1', templateGroupId: 't1', position: 1, firstNumber: 19, instruction: '※ [19～20]', example: null, body: '', transcript: '', media: null, audioStartMs: null,
  optionKind: 'text', optionColumns: 1, promptMode: 'shown', sourceId: null, questions: [question(19), question(20)],
  template: { label: '19~20', questionCount: 2, hasPassage: true, hasPassageImage: false, hasTranscript: false, questionContent: 'text' },
} satisfies AuthoringGroup & { template: unknown }

async function atSecondQuestion() {
  const save = vi.fn((_step: FlowStep, _drafts: FlowDrafts) => Promise.resolve(true))
  const hook = renderHook(() => useGroupFlow(group, save, () => undefined))
  const { result } = hook
  act(() => result.current.setPassage('Bài đọc'))
  await act(() => result.current.next())
  act(() => result.current.setQuestion(0, { prompt: 'Câu 19', correct: 1, options: result.current.drafts.questions[0]!.options.map((option) => ({ ...option, body: 'x' })) }))
  await act(() => result.current.next())
  expect(result.current.at).toBe(2)
  return { result, save }
}

describe('useGroupFlow leaving a step', () => {
  it('stores nothing when the author goes back and leaves the step as it was', async () => {
    const { result, save } = await atSecondQuestion()
    act(() => result.current.goTo(1))
    expect(result.current.at).toBe(1)
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(2))
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('stores an edit made on an earlier step before moving on, so it is not lost', async () => {
    const { result, save } = await atSecondQuestion()
    act(() => result.current.goTo(1))
    act(() => result.current.setQuestion(0, { prompt: 'Câu 19, đã sửa' }))
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(2))
    expect(save).toHaveBeenCalledTimes(3)
    const [step, drafts] = save.mock.calls[2]!
    expect(step).toEqual({ kind: 'question', index: 0 })
    expect(drafts.questions[0]?.prompt).toBe('Câu 19, đã sửa')
    act(() => result.current.goTo(1))
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(2))
    expect(save).toHaveBeenCalledTimes(3)
  })

  it('keeps an edited step open when it cannot be stored yet, and moves on once it can', async () => {
    const { result, save } = await atSecondQuestion()
    act(() => result.current.goTo(1))
    act(() => result.current.setQuestion(0, { prompt: '' }))
    act(() => result.current.goTo(2))
    expect(result.current.at).toBe(1)
    expect(save).toHaveBeenCalledTimes(2)
    act(() => result.current.setQuestion(0, { prompt: 'Câu 19 lại' }))
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(2))
    expect(save).toHaveBeenCalledTimes(3)
  })

  it('lets the author go back from a half-written step, keeps what was typed, and stores nothing for it', async () => {
    const { result, save } = await atSecondQuestion()
    act(() => result.current.setQuestion(1, { prompt: 'Câu 20 dở dang' }))
    act(() => result.current.goTo(1))
    await waitFor(() => expect(result.current.at).toBe(1))
    expect(save).toHaveBeenCalledTimes(2)
    expect(result.current.drafts.questions[1]?.prompt).toBe('Câu 20 dở dang')
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(2))
    expect(result.current.drafts.questions[1]?.prompt).toBe('Câu 20 dở dang')
  })

  it('takes the author back to a half-written step instead of past it', async () => {
    const { result, save } = await atSecondQuestion()
    act(() => result.current.goTo(1))
    act(() => result.current.setQuestion(0, { prompt: '' }))
    act(() => result.current.goTo(0))
    await waitFor(() => expect(result.current.at).toBe(0))
    act(() => result.current.goTo(2))
    await waitFor(() => expect(result.current.at).toBe(1))
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('stays on the step when storing it fails', async () => {
    const { result, save } = await atSecondQuestion()
    save.mockResolvedValueOnce(false)
    act(() => result.current.goTo(1))
    act(() => result.current.setQuestion(0, { prompt: 'Sửa' }))
    act(() => result.current.goTo(2))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3))
    expect(result.current.at).toBe(1)
  })
})
