import { describe, expect, it } from 'vitest'

import cases from './__fixtures__/exam-grading-cases.json'
import { gradeAttempt, isAnswerCorrect, levelFor, normalizeExamText, reachedLevel, type GradingAnswer, type GradingQuestion } from './exam-grading'
import type { AnswerValue, QuestionType } from './exam-model'

describe('cases shared with the server', () => {
  it.each(cases.normalize)('normalize: $name', ({ text, expected }) => {
    expect(normalizeExamText(text)).toBe(expected)
  })

  it.each(cases.answers)('answer: $name', ({ type, correct, answer, expected }) => {
    expect(isAnswerCorrect(type as QuestionType, correct, answer as AnswerValue | null)).toBe(expected)
  })
})

const QUESTIONS: GradingQuestion[] = [
  { ref: 'q3', number: 3, skill: 'reading', type: 'mcq', points: 3, correct: 2 },
  { ref: 'q1', number: 1, skill: 'listening', type: 'mcq', points: 2, correct: 1 },
  { ref: 'q4', number: 4, skill: 'reading', type: 'fill', points: 3, correct: ['Seoul'] },
  { ref: 'q2', number: 2, skill: 'listening', type: 'mcq', points: 2, correct: 3 },
]
const BANDS = [
  { level: 2, minTotal: 8 },
  { level: 0, minTotal: 0 },
  { level: 1, minTotal: 4 },
]
const answers = (entries: Record<string, GradingAnswer>) => new Map(Object.entries(entries))
const START = Date.UTC(2026, 10, 12, 9, 0, 0)

describe('gradeAttempt, on the numbers the server test expects', () => {
  it('practice: the points of its section, no level, the time spent on its questions', () => {
    const result = gradeAttempt({ mode: 'practice', skill: 'listening', startedAtMs: START, closedAtMs: START + 86_400_000 }, QUESTIONS,
      answers({ q1: { answer: 1, timeMs: 3000 }, q2: { answer: null, timeMs: 2000 } }), BANDS)
    expect(result).toMatchObject({ totalScore: 2, maxScore: 4, correctCount: 1, answeredCount: 1, questionCount: 2, level: null, durationMs: 5000 })
    expect(result.detail.map((question) => question.ref)).toEqual(['q1', 'q2'])
  })

  it('mock: a typed answer matches without case or spacing, the level comes from the scale, the time from start to close', () => {
    const result = gradeAttempt({ mode: 'mock', skill: null, startedAtMs: START, closedAtMs: START }, QUESTIONS,
      answers({ q1: { answer: 1, timeMs: 2000 }, q2: { answer: 3, timeMs: 1000 }, q3: { answer: null, timeMs: 1500 }, q4: { answer: '  SEOUL ', timeMs: 1000 } }), BANDS)
    expect(result).toMatchObject({ totalScore: 7, maxScore: 10, correctCount: 3, answeredCount: 3, questionCount: 4, level: 1, durationMs: 0 })
    expect(result.sections).toEqual([
      { skill: 'listening', score: 4, maxScore: 4, correct: 2, total: 2, answered: 2, timeMs: 3000 },
      { skill: 'reading', score: 3, maxScore: 6, correct: 1, total: 2, answered: 1, timeMs: 2500 },
    ])
  })

  it('mock of one section: the points of that section, no level (the scale places a whole paper)', () => {
    const result = gradeAttempt({ mode: 'mock', skill: 'listening', startedAtMs: START, closedAtMs: START + 60_000 }, QUESTIONS,
      answers({ q1: { answer: 1, timeMs: 0 }, q2: { answer: 3, timeMs: 0 } }), BANDS)
    expect(result).toMatchObject({ totalScore: 4, maxScore: 4, questionCount: 2, level: null, durationMs: 60_000 })
  })

  it('mock closed at its deadline, with what was saved', () => {
    const result = gradeAttempt({ mode: 'mock', skill: null, startedAtMs: START, closedAtMs: START + 150_000 }, QUESTIONS,
      answers({ q1: { answer: 1, timeMs: 0 }, q2: { answer: 3, timeMs: 0 } }), BANDS)
    expect(result).toMatchObject({ totalScore: 4, answeredCount: 2, level: 1, durationMs: 150_000 })
  })

  it('an empty mock: nothing answered, the lowest level', () => {
    expect(gradeAttempt({ mode: 'mock', skill: null, startedAtMs: START, closedAtMs: START + 1 }, QUESTIONS, new Map(), BANDS)).toMatchObject({
      totalScore: 0, answeredCount: 0, level: 0,
    })
  })

  it('sections and detail in exam order, each question with what it scored', () => {
    const result = gradeAttempt({ mode: 'mock', skill: null, startedAtMs: START, closedAtMs: START }, QUESTIONS,
      answers({ q1: { answer: 1, timeMs: 1000 }, q3: { answer: 1, timeMs: 4000 }, q4: { answer: 'Seoul', timeMs: 2000 } }), BANDS)
    expect(result.sections).toEqual([
      { skill: 'listening', score: 2, maxScore: 4, correct: 1, total: 2, answered: 1, timeMs: 1000 },
      { skill: 'reading', score: 3, maxScore: 6, correct: 1, total: 2, answered: 2, timeMs: 6000 },
    ])
    expect(result.detail[0]).toEqual({ ref: 'q1', number: 1, skill: 'listening', answer: 1, answered: true, correct: true, points: 2, awarded: 2, timeMs: 1000 })
    expect(result.detail[1]).toEqual({ ref: 'q2', number: 2, skill: 'listening', answer: null, answered: false, correct: false, points: 2, awarded: 0, timeMs: 0 })
  })

  it('counts an empty text as answered, as the server does (answer is not null)', () => {
    const result = gradeAttempt({ mode: 'practice', skill: 'reading', startedAtMs: START, closedAtMs: START }, QUESTIONS, answers({ q4: { answer: '', timeMs: 0 } }), BANDS)
    expect(result.answeredCount).toBe(1)
    expect(result.correctCount).toBe(0)
  })
})

describe('levelFor', () => {
  it('takes the highest level reached, and none below every threshold', () => {
    expect(levelFor(9, BANDS)).toBe(2)
    expect(levelFor(4, BANDS)).toBe(1)
    expect(levelFor(5, [{ level: 1, minTotal: 10 }])).toBeNull()
    expect(levelFor(5, [])).toBeNull()
  })
})

describe('reachedLevel', () => {
  it('keeps a positive level and reads 0 or missing as none', () => {
    expect(reachedLevel(3)).toBe(3)
    expect(reachedLevel(0)).toBeNull()
    expect(reachedLevel(null)).toBeNull()
  })
})
