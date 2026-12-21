import { describe, expect, it } from 'vitest'

import type { MistakeVaultEntry } from './mistake-srs'
import type { PacingPoint } from './result-summary'
import { buildExamSkillGraph, SKILL_AXES, type SkillGraphAttempt } from './skill-graph'

const q = (skill: 'listening' | 'reading', answered: boolean, correct: boolean) => ({ skill, answered, correct })
const attempt = (submittedAt: string, questions: SkillGraphAttempt['questions']): SkillGraphAttempt => ({ submittedAt, questions })
const point = (quadrant: PacingPoint['quadrant']): PacingPoint => ({ ref: 'q', number: 1, skill: 'reading', timeMs: 1000, ratio: 1, quadrant })
const mistake = (box: number, mastered: boolean): MistakeVaultEntry => ({
  id: 'm', examId: 'e', versionId: 'v', questionRef: 'q1', skill: 'reading', box, wrongCount: 1, streak: 0, nextReviewAt: '', lastWrongAt: '', lastReviewedAt: null,
  masteredAt: mastered ? '2026-12-01' : null, createdAt: '', updatedAt: '',
})

describe('buildExamSkillGraph', () => {
  it('scores five axes from 0 to 100 and names the strongest and the weakest', () => {
    const history = [
      attempt('2026-12-10', [q('listening', true, true), q('listening', true, false), q('reading', true, true), q('reading', true, true), q('reading', false, false)]),
    ]
    const graph = buildExamSkillGraph(history, [mistake(5, true), mistake(1, false)], [point('fast_right'), point('time_trap')])
    expect(graph.axes.map((entry) => entry.id)).toEqual(SKILL_AXES)
    expect(Object.fromEntries(graph.axes.map((entry) => [entry.id, entry.value]))).toEqual({ listening: 50, reading: 67, accuracy: 75, pacing: 50, mastery: 50 })
    expect(graph.strongest).toBe('accuracy')
    expect(graph.weakest).toBe('listening')
    expect(graph.overall).toBe(58)
  })

  it('weights recent attempts more and looks at the last five only', () => {
    const old = Array.from({ length: 5 }, (_, index) => attempt(`2026-11-0${index + 1}`, [q('reading', true, false)]))
    const graph = buildExamSkillGraph([...old, attempt('2026-12-01', [q('reading', true, true)])], [], [])
    const reading = graph.axes.find((entry) => entry.id === 'reading')
    expect(reading).toMatchObject({ sampleSize: 5 })
    expect(reading?.value).toBe(Math.round((5 / 15) * 100))
  })

  it('marks axes without data and names nothing when there is too little to compare', () => {
    const empty = buildExamSkillGraph([], [], [])
    expect(empty.axes.every((entry) => !entry.hasData && entry.value === 0)).toBe(true)
    expect(empty).toMatchObject({ overall: 0, strongest: null, weakest: null })
    const flat = buildExamSkillGraph([], [mistake(5, true)], [point('fast_right')])
    expect(flat).toMatchObject({ strongest: 'pacing', weakest: null })
  })
})
