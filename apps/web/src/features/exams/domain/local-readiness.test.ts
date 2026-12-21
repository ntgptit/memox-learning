import { describe, expect, it } from 'vitest'

import type { HistoryEntry } from './local-exam-records'
import type { FormatRow, JsonObject, VersionRow } from './local-exam-rows'
import { readinessSelection, readinessWeakGroups } from './local-readiness'
import { computeExamReadiness, leveragesOf, type ExamTarget } from './readiness'

const formats: FormatRow[] = [
  { id: 'f2', code: 'topik_ii', delivery: 'paper', name: 'TOPIK II' },
  { id: 'f1', code: 'topik_i', delivery: 'paper', name: 'TOPIK I' },
]

function version(id: string, scaleId: string, code = 'topik_ii', blueprintVersion = 1): VersionRow {
  return {
    id,
    examId: `exam-${id}`,
    version: 1,
    scaleId,
    totalQuestions: 100,
    publishedAt: '2026-11-01T00:00:00.000Z',
    unpublishedAt: null,
    exam: { code: id, title: id },
    format: { code, delivery: 'paper', name: code },
    sections: [],
    blueprintVersion,
  }
}

function entry(id: string, submittedAt: string, totalScore: number, options: { version?: VersionRow; mode?: 'mock' | 'practice'; skill?: 'listening' | 'reading' | null; graded?: boolean } = {}): HistoryEntry {
  const found = options.version ?? version('v1', 'scale-a')
  return {
    attempt: { id, versionId: found.id, mode: options.mode ?? 'mock', skill: options.skill ?? null, status: 'submitted', startedAt: submittedAt, deadlineAt: null, submittedAt, lastActivityAt: submittedAt },
    version: found,
    result:
      options.graded === false
        ? null
        : { attemptId: id, totalScore, maxScore: 300, correctCount: 0, answeredCount: 0, questionCount: 100, level: null, durationMs: 0, sectionScores: [], detail: [], gradedAt: submittedAt },
    answered: 0,
    questionCount: 100,
  }
}

const bands = [
  { scaleId: 'scale-a', level: 0, minTotal: 0 },
  { scaleId: 'scale-a', level: 3, minTotal: 120 },
  { scaleId: 'scale-a', level: 5, minTotal: 190 },
  { scaleId: 'scale-b', level: 5, minTotal: 230 },
]
const target: ExamTarget = { id: 't', formatId: 'f2', targetLevel: 5, targetScore: null, examDate: null, dailyMinutes: 15, updatedAt: '2026-12-01T00:00:00.000Z' }

describe('readinessSelection', () => {
  it('measures the current level by the three latest whole mock attempts, not by the best score', () => {
    const history = [entry('a1', '2026-12-01T00:00:00Z', 260), entry('a2', '2026-12-02T00:00:00Z', 140), entry('a3', '2026-12-03T00:00:00Z', 150), entry('a4', '2026-12-04T00:00:00Z', 160)]
    const selection = readinessSelection(history, formats, 'f2', bands)
    expect(selection.attempts.map((attempt) => [attempt.totalScore, attempt.submittedAt])).toEqual([
      [160, '2026-12-04T00:00:00Z'],
      [150, '2026-12-03T00:00:00Z'],
      [140, '2026-12-02T00:00:00Z'],
    ])
    expect(selection.levelBands).toEqual([
      { level: 3, minTotal: 120 },
      { level: 5, minTotal: 190 },
    ])
    expect(computeExamReadiness(target, selection.attempts, selection.levelBands, [], '2026-12-18')).toMatchObject({ currentScore: 150, targetScore: 190, scoreGap: 40, readinessPercent: 79 })
  })

  it('keeps only the attempts on the scale of the latest attempt', () => {
    const newScale = version('v2', 'scale-b')
    const history = [entry('a1', '2026-12-01T00:00:00Z', 200), entry('a2', '2026-12-05T00:00:00Z', 250, { version: newScale })]
    const selection = readinessSelection(history, formats, 'f2', bands)
    expect(selection.attempts.map((attempt) => attempt.totalScore)).toEqual([250])
    expect(selection.levelBands).toEqual([{ level: 5, minTotal: 230 }])
    expect(selection.entries.map((found) => found.attempt.id)).toEqual(['a2'])
  })

  it('treats a new blueprint on the same scale as another scale', () => {
    const newBlueprint = version('v3', 'scale-a', 'topik_ii', 2)
    const history = [entry('a1', '2026-12-01T00:00:00Z', 200), entry('a2', '2026-12-05T00:00:00Z', 220, { version: newBlueprint })]
    expect(readinessSelection(history, formats, 'f2', bands).attempts.map((attempt) => attempt.totalScore)).toEqual([220])
  })

  it('leaves out practice, one-section mocks, ungraded attempts and other formats', () => {
    const history = [
      entry('p', '2026-12-05T00:00:00Z', 280, { mode: 'practice', skill: 'reading' }),
      entry('q', '2026-12-09T00:00:00Z', 290, { mode: 'practice', skill: null }),
      entry('s', '2026-12-06T00:00:00Z', 90, { skill: 'listening' }),
      entry('u', '2026-12-07T00:00:00Z', 0, { graded: false }),
      entry('o', '2026-12-08T00:00:00Z', 180, { version: version('v9', 'scale-a', 'topik_i') }),
      entry('w', '2026-12-01T00:00:00Z', 170),
    ]
    expect(readinessSelection(history, formats, 'f2', bands).attempts.map((attempt) => attempt.totalScore)).toEqual([170])
  })

  it('has neither attempts nor bands without a whole mock attempt', () => {
    expect(readinessSelection([], formats, 'f2', bands)).toEqual({ entries: [], attempts: [], levelBands: [] })
  })
})

function graded(id: string, found: VersionRow, detail: [string, boolean, number][]): HistoryEntry {
  const base = entry(id, '2026-12-10T00:00:00Z', 0, { version: found })
  return { ...base, result: base.result === null ? null : { ...base.result, detail: detail.map(([ref, correct, points]) => ({ ref, correct, points })) } }
}

const group = (ref: string, skill: string, instruction: string, refs: string[]) => ({ ref, skill, instruction, questions: refs.map((questionRef) => ({ ref: questionRef })) })

describe('readinessWeakGroups', () => {
  const first = version('v1', 'scale-a')
  const second = version('v2', 'scale-a')
  const snapshots: Record<string, JsonObject> = {
    v1: { groups: [group('g1', 'reading', '[1~2] 알맞은 것을 고르십시오.', ['q1', 'q2']), group('g2', 'listening', '[3~4] 다음을 듣고 고르십시오.', ['q3', 'q4'])] },
    v2: { groups: [group('h7', 'reading', '[11~12] 알맞은 것을  고르십시오.', ['r1', 'r2']), group('h8', 'reading', '', ['r3'])] },
  }

  it('adds up the same question type across exams by skill and instruction', () => {
    const groups = readinessWeakGroups(
      [graded('a1', first, [['q1', true, 2], ['q2', false, 2], ['q3', false, 3], ['q4', false, 3]]), graded('a2', second, [['r1', false, 2], ['r2', false, 2], ['r3', false, 2]])],
      (versionId) => snapshots[versionId] ?? null,
    )
    expect(groups.toSorted((a, b) => a.ref.localeCompare(b.ref))).toEqual([
      { ref: 'listening:다음을 듣고 고르십시오.', skill: 'listening', instruction: '다음을 듣고 고르십시오.', focus: '[3~4] 다음을 듣고 고르십시오.', right: 0, total: 2, lostPoints: 6, attempts: 1 },
      { ref: 'reading:알맞은 것을 고르십시오.', skill: 'reading', instruction: '알맞은 것을 고르십시오.', focus: '[1~2] 알맞은 것을 고르십시오.', right: 1, total: 4, lostPoints: 6, attempts: 2 },
    ])
  })

  it('sums the points of every wrong or blank question and counts each attempt that has the type, even all right', () => {
    const third = version('v3', 'scale-a')
    const groups = readinessWeakGroups(
      [
        graded('a1', first, [['q1', false, 2], ['q2', false, 3]]),
        graded('a2', first, [['q1', true, 2], ['q2', true, 3]]),
        graded('a3', third, [['q1', false, 4], ['q2', true, 3]]),
      ],
      (versionId) => (versionId === 'v3' ? snapshots.v1! : (snapshots[versionId] ?? null)),
    )
    const reading = groups.find((found) => found.skill === 'reading')
    expect(reading).toMatchObject({ lostPoints: 9, attempts: 3, right: 3, total: 6 })
    expect(leveragesOf(groups)[0]?.averageLostPoints).toBe(3)
  })

  it('leaves out an attempt whose exam is no longer on the device', () => {
    const groups = readinessWeakGroups([graded('a1', first, [['q1', false, 2]]), graded('a2', version('gone', 'scale-a'), [['z1', false, 5]])], (versionId) => snapshots[versionId] ?? null)
    expect(groups.map((found) => [found.ref, found.total])).toEqual([['reading:알맞은 것을 고르십시오.', 1]])
  })

  it('feeds the two question types with the largest gain', () => {
    const groups = readinessWeakGroups([graded('a1', first, [['q1', true, 2], ['q2', false, 2], ['q3', false, 3], ['q4', false, 3]])], (versionId) => snapshots[versionId] ?? null)
    expect(leveragesOf(groups).map((leverage) => [leverage.skill, leverage.averageLostPoints, leverage.focus])).toEqual([
      ['listening', 6, '[3~4] 다음을 듣고 고르십시오.'],
      ['reading', 2, '[1~2] 알맞은 것을 고르십시오.'],
    ])
  })
})
