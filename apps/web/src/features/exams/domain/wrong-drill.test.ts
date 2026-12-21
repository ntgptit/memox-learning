import { describe, expect, it } from 'vitest'

import type { ExamGroup, ResultQuestion } from './exam-model'
import { buildWrongDrillSteps, gradeDrillAnswer, summarizeWrongDrill } from './wrong-drill'

const graded = (number: number, answered: boolean, correct: boolean, type: 'mcq' | 'fill' = 'mcq'): ResultQuestion => ({
  ref: `q${number}`, number, skill: 'reading', answer: answered ? (type === 'mcq' ? 4 : 'x') : null, answered, correct, points: 2, awarded: correct ? 2 : 0, timeMs: 1000,
  rightAnswer: type === 'mcq' ? 1 : ['Seoul'], explanation: `why ${number}`,
})

const group = (ref: string, numbers: readonly number[], type: 'mcq' | 'fill' = 'mcq'): ExamGroup => ({
  ref, skill: 'reading', kind: 'passage', body: `passage ${ref}`, media: null, audioStartMs: null, instruction: '', example: null, format: null,
  questions: numbers.map((number) => ({ ref: `q${number}`, number, type, prompt: '', points: 2, media: null, options: [], stemBoxes: [], optionColumns: 1 })),
})

const groups = [group('g2', [3, 4], 'fill'), group('g1', [1, 2])]
const questions = [graded(1, true, true), graded(2, true, false), graded(3, false, false, 'fill'), graded(4, true, false, 'fill')]

describe('wrong-only drill', () => {
  it('keeps the wrong questions in number order with their group and key', () => {
    const steps = buildWrongDrillSteps(groups, questions, [], 'wrong', { g2: 'transcript g2' })
    expect(steps.map((step) => [step.step.question.number, step.step.group.ref, step.previousAnswer, step.transcript])).toEqual([
      [2, 'g1', 4, ''],
      [4, 'g2', 'x', 'transcript g2'],
    ])
    expect(steps[0]?.explanation).toBe('why 2')
  })

  it('adds the unanswered questions or takes the bookmarked ones', () => {
    expect(buildWrongDrillSteps(groups, questions, [], 'wrong_and_unanswered').map((step) => step.step.question.number)).toEqual([2, 3, 4])
    expect(buildWrongDrillSteps(groups, questions, [{ ref: 'q1', bookmarked: true, note: '' }, { ref: 'q3', bookmarked: false, note: 'n' }], 'bookmarked').map((step) => step.step.question.number)).toEqual([1])
  })

  it('grades a drill answer against the key and summarizes the run', () => {
    const steps = buildWrongDrillSteps(groups, questions, [], 'wrong_and_unanswered')
    const [two, three, four] = steps
    expect(two !== undefined && gradeDrillAnswer(two, 1)).toBe(true)
    expect(three !== undefined && gradeDrillAnswer(three, ' seoul ')).toBe(true)
    expect(four !== undefined && gradeDrillAnswer(four, 'Busan')).toBe(false)
    const summary = summarizeWrongDrill(steps, {
      q2: { value: 1, checked: true, correct: true },
      q3: { value: 'Busan', checked: true, correct: false },
      q4: { value: 'Seoul', checked: false, correct: null },
    })
    expect(summary).toEqual({ total: 3, answered: 2, conquered: 1, remaining: 2, accuracyPercent: 50 })
    expect(summarizeWrongDrill([], {})).toEqual({ total: 0, answered: 0, conquered: 0, remaining: 0, accuracyPercent: 0 })
  })
})
