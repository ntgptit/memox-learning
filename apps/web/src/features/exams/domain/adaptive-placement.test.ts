import { describe, expect, it } from 'vitest'

import {
  bandIndexOf,
  buildPlacementReport,
  buildStudyPath,
  expectedCorrect,
  INITIAL_ABILITY,
  isPlacementComplete,
  placementItemKey,
  placementPoolFromSources,
  PLACEMENT_MAX_ITEMS,
  PLACEMENT_MIN_ITEMS,
  selectNextPlacementItem,
  updateAbilityScore,
  type PlacementItem,
  type PlacementResponse,
  type PlacementScale,
} from './adaptive-placement'
import type { ExamGroup, Skill } from './exam-model'
import type { DownloadedExamSource } from './micro-sprint'

const question = (ref: string, number: number) => ({ ref, number, type: 'mcq' as const, prompt: ref, points: 2, media: null, options: [], stemBoxes: [], optionColumns: 1 as const })
const group = (ref: string, skill: Skill, refs: string[], start: number): ExamGroup => ({
  ref, skill, kind: skill === 'listening' ? 'audio' : 'passage', body: '', media: null, audioStartMs: null, instruction: `${ref} instruction`, example: null, format: null,
  questions: refs.map((questionRef, index) => question(questionRef, start + index)),
})

const SOURCE: DownloadedExamSource = {
  versionId: 'v1',
  examId: 'e1',
  examTitle: 'Exam',
  groups: [group('g1', 'listening', ['q1', 'q2', 'q3'], 1), group('g2', 'reading', ['q4', 'q5', 'q6', 'q7', 'q8'], 31)],
  keys: { q1: { rightAnswer: 1, explanation: 'e1' }, q2: { rightAnswer: 2, explanation: '' }, q3: { rightAnswer: 3, explanation: '' }, q4: { rightAnswer: 1, explanation: '' }, q5: { rightAnswer: 2, explanation: '' }, q6: { rightAnswer: 1, explanation: '' }, q7: { rightAnswer: ['서울'], explanation: '' } },
  transcripts: { g1: '남자: 안녕하세요.' },
}

const SCALE: PlacementScale = { maxScore: 200, levelBands: [{ level: 0, minTotal: 0 }, { level: 1, minTotal: 80 }, { level: 2, minTotal: 140 }] }

const item = (ref: string, skill: Skill, difficulty: number): PlacementItem => ({
  ref, versionId: 'v', skill, difficulty, step: { question: question(ref, 1), group: group('g', skill, [ref], 1) }, rightAnswer: 1, explanation: '', transcript: '', groupInstruction: '',
})

describe('the placement pool', () => {
  it('takes every keyed question, ranks difficulty by paper order inside each skill and keeps the transcript and instruction', () => {
    const pool = placementPoolFromSources([SOURCE])
    expect(pool.map((entry) => entry.ref)).toEqual(['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'])
    expect(pool.filter((entry) => entry.skill === 'listening').map((entry) => entry.difficulty)).toEqual([10, 50, 90])
    expect(pool.find((entry) => entry.ref === 'q7')?.difficulty).toBe(90)
    expect(pool[0]).toMatchObject({ transcript: '남자: 안녕하세요.', groupInstruction: 'g1 instruction', explanation: 'e1', rightAnswer: 1 })
    expect(pool.find((entry) => entry.ref === 'q8')).toBeUndefined()
  })
})

describe('the ability update', () => {
  it('rises on a right answer, falls on a wrong one, stays within 0..100 and grows more confident', () => {
    const up = updateAbilityScore(INITIAL_ABILITY, 50, true, SCALE)
    expect(up.abilityScore).toBeGreaterThan(50)
    expect(updateAbilityScore(INITIAL_ABILITY, 50, false).abilityScore).toBeLessThan(50)
    let state = INITIAL_ABILITY
    for (let index = 0; index < 40; index += 1) state = updateAbilityScore(state, 0, true, SCALE)
    expect(state.abilityScore).toBeLessThanOrEqual(100)
    expect(state.confidence).toBeGreaterThan(up.confidence)
    expect(state.confidence).toBeLessThanOrEqual(1)
    let low = INITIAL_ABILITY
    for (let index = 0; index < 40; index += 1) low = updateAbilityScore(low, 100, false)
    expect(low.abilityScore).toBeGreaterThanOrEqual(0)
  })

  it('moves less for an expected result than a surprising one', () => {
    const expected = updateAbilityScore(INITIAL_ABILITY, 10, true).abilityScore - 50
    const surprising = updateAbilityScore(INITIAL_ABILITY, 90, true).abilityScore - 50
    expect(surprising).toBeGreaterThan(expected)
    expect(expectedCorrect(50, 50)).toBeCloseTo(0.5)
  })

  it('maps the ability onto the given level bands only, never on built-in cutoffs', () => {
    expect(bandIndexOf(30, SCALE)).toBe(0)
    expect(bandIndexOf(45, SCALE)).toBe(1)
    expect(bandIndexOf(90, SCALE)).toBe(2)
    expect(bandIndexOf(90, null)).toBeNull()
    expect(bandIndexOf(90, { maxScore: 100, levelBands: [] })).toBeNull()
    expect(bandIndexOf(10, { maxScore: 100, levelBands: [{ level: 3, minTotal: 50 }] })).toBeNull()
  })
})

describe('choosing the next item', () => {
  const pool = [item('l1', 'listening', 20), item('l2', 'listening', 55), item('r1', 'reading', 50), item('r2', 'reading', 80)]

  it('picks the item closest to the ability, balancing the two skills and never repeating', () => {
    expect(selectNextPlacementItem(pool, [], 52)?.ref).toBe('l2')
    expect(selectNextPlacementItem(pool, [placementItemKey(pool[1] as PlacementItem)], 52)?.ref).toBe('r1')
    const answered = ['l2', 'r1'].map((ref) => `v:${ref}`)
    expect(selectNextPlacementItem(pool, answered, 75)?.ref).toBe('l1')
    expect(selectNextPlacementItem(pool, ['v:l1', 'v:l2', 'v:r1'], 75)?.ref).toBe('r2')
    expect(selectNextPlacementItem(pool, pool.map(placementItemKey), 50)).toBeNull()
  })

  it('stops between the minimum and the maximum number of items, or when the pool runs out', () => {
    expect(isPlacementComplete({ answered: PLACEMENT_MIN_ITEMS - 1, confidence: 0.9 }, 10)).toBe(false)
    expect(isPlacementComplete({ answered: PLACEMENT_MIN_ITEMS, confidence: 0.75 }, 10)).toBe(true)
    expect(isPlacementComplete({ answered: PLACEMENT_MIN_ITEMS, confidence: 0.5 }, 10)).toBe(false)
    expect(isPlacementComplete({ answered: PLACEMENT_MAX_ITEMS, confidence: 0.5 }, 10)).toBe(true)
    expect(isPlacementComplete({ answered: 3, confidence: 0.4 }, 0)).toBe(true)
  })
})

describe('the placement report', () => {
  const responses: PlacementResponse[] = [
    ...Array.from({ length: 6 }, (_, index) => ({ ref: `r${index}`, versionId: 'v', skill: 'reading' as const, difficulty: 40 + index * 8, correct: true })),
    ...Array.from({ length: 6 }, (_, index) => ({ ref: `l${index}`, versionId: 'v', skill: 'listening' as const, difficulty: 40 + index * 8, correct: index < 2 })),
  ]

  it('reports the ability, the level from the bands, per-skill scores and the weakest skill', () => {
    const report = buildPlacementReport(responses, SCALE)
    expect(report.answered).toBe(12)
    expect(report.correct).toBe(8)
    expect(report.confidence).toBe(0.75)
    expect(report.skillScores.reading).toBeGreaterThan(report.skillScores.listening)
    expect(report.weakestSkill).toBe('listening')
    expect(report.estimatedLevel).toBe(SCALE.levelBands[report.estimatedBandIndex ?? -1]?.level)
    expect(buildPlacementReport(responses, null)).toMatchObject({ estimatedLevel: null, estimatedBandIndex: null })
  })

  it('plans seven days that lean on the weak skill and end with a mock exam', () => {
    const path = buildPlacementReport(responses, SCALE).recommendedPath
    expect(path).toHaveLength(7)
    expect(path.filter((day) => day.focusSkill === 'listening').length).toBeGreaterThanOrEqual(5)
    expect(path[0]?.tasks.map((task) => task.activity)).toEqual(['micro_sprint', 'srs_review', 'story'])
    expect(path[1]?.tasks.map((task) => task.activity)).toContain('mistake_review')
    expect(path[2]).toMatchObject({ focusSkill: 'reading' })
    expect(path[2]?.tasks.map((task) => task.activity)).toContain('ebook')
    expect(path[6]?.tasks).toEqual([{ activity: 'mock_exam', skill: null, minutes: 30 }])
    expect(buildStudyPath({ listening: 80, reading: 20 })[0]?.focusSkill).toBe('reading')
  })
})
