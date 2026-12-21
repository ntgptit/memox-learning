import { useCallback, useMemo, useState } from 'react'

import type { ExamBackend } from '../data/exam-backend'
import { hasAnswer, type AnswerValue, type AttemptResult } from '../domain/exam-model'
import { buildWrongDrillSteps, gradeDrillAnswer, summarizeWrongDrill, type DrillAnswer, type WrongDrillScope, type WrongDrillStep, type WrongDrillSummary } from '../domain/wrong-drill'
import { useExamRead } from './use-exam-read'

export type WrongDrillStatus = 'loading' | 'error' | 'ready'

export interface WrongDrill {
  status: WrongDrillStatus
  result: AttemptResult | null
  steps: readonly WrongDrillStep[]
  index: number
  current: WrongDrillStep | null
  answers: Readonly<Record<string, DrillAnswer>>
  summary: WrongDrillSummary
  goTo: (index: number) => void
  select: (value: AnswerValue) => void
  check: () => boolean | null
  reset: () => void
  reload: () => void
}

type DrillState = { key: string; index: number; answers: Record<string, DrillAnswer> }

const NO_STEPS: readonly WrongDrillStep[] = []

export function useWrongDrill(attemptId: string, scope: WrongDrillScope): WrongDrill {
  const read = useCallback((backend: ExamBackend) => backend.getResult(attemptId), [attemptId])
  const { state, reload } = useExamRead(read, 'the wrong-only drill')
  const result = state.status === 'ready' ? state.value : null
  const steps = useMemo(
    () => (result === null ? NO_STEPS : buildWrongDrillSteps(result.groups, result.questions, result.marks, scope, result.transcripts)),
    [result, scope],
  )
  const key = `${attemptId}:${scope}`
  const [held, setHeld] = useState<DrillState>({ key, index: 0, answers: {} })
  const drill = held.key === key ? held : { key, index: 0, answers: {} }
  const index = steps.length === 0 ? 0 : Math.min(drill.index, steps.length - 1)
  const current = steps[index] ?? null

  const change = useCallback(
    (update: (previous: DrillState) => DrillState) => setHeld((previous) => update(previous.key === key ? previous : { key, index: 0, answers: {} })),
    [key],
  )

  const goTo = useCallback(
    (target: number) => {
      if (steps.length === 0) return
      const clamped = Math.max(0, Math.min(steps.length - 1, Math.trunc(target)))
      change((previous) => ({ ...previous, index: clamped }))
    },
    [steps.length, change],
  )

  const select = useCallback(
    (value: AnswerValue) => {
      if (current === null) return
      const ref = current.step.question.ref
      change((previous) => {
        if (previous.answers[ref]?.checked === true) return previous
        return { ...previous, answers: { ...previous.answers, [ref]: { value, checked: false, correct: null } } }
      })
    },
    [current, change],
  )

  const check = useCallback((): boolean | null => {
    if (current === null) return null
    const ref = current.step.question.ref
    const answer = drill.answers[ref]
    if (answer === undefined || !hasAnswer(answer.value)) return null
    if (answer.checked) return answer.correct
    const correct = gradeDrillAnswer(current, answer.value)
    change((previous) => ({ ...previous, answers: { ...previous.answers, [ref]: { value: answer.value, checked: true, correct } } }))
    return correct
  }, [current, drill.answers, change])

  const reset = useCallback(() => change(() => ({ key, index: 0, answers: {} })), [change, key])
  const summary = useMemo(() => summarizeWrongDrill(steps, drill.answers), [steps, drill.answers])

  return { status: state.status, result, steps, index, current, answers: drill.answers, summary, goTo, select, check, reset, reload }
}
