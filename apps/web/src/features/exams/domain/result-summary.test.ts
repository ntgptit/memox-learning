import { describe, expect, it } from 'vitest'

import type { ExamGroup, ResultQuestion } from './exam-model'
import { analyzeTimePacing, countOutcomes, filterByOutcome, levelRuler, longestQuestion, outcomeOf, pacingQuadrant, percent, summarizeProgress, weakestGroups, type ProgressPoint } from './result-summary'

const question = (number: number, answered: boolean, correct: boolean, timeMs = 0): ResultQuestion => ({
  ref: `q${number}`, number, skill: 'reading', answer: answered ? 1 : null, answered, correct, points: 2, awarded: correct ? 2 : 0, timeMs, rightAnswer: 1, explanation: '',
})

const questions = [question(1, true, true, 3000), question(2, true, false, 9000), question(3, false, false, 0), question(4, true, true, 9000)]

describe('result summary', () => {
  it('sorts each question into correct, wrong or unanswered', () => {
    expect(questions.map(outcomeOf)).toEqual(['correct', 'wrong', 'unanswered', 'correct'])
    expect(countOutcomes(questions)).toEqual({ all: 4, correct: 2, wrong: 1, unanswered: 1 })
    expect(filterByOutcome(questions, 'wrong').map((item) => item.number)).toEqual([2])
    expect(filterByOutcome(questions, 'all')).toHaveLength(4)
  })

  it('finds the question that took longest (the first of equals), or none without times', () => {
    expect(longestQuestion(questions)?.number).toBe(2)
    expect(longestQuestion([question(1, false, false)])).toBeNull()
  })

  it('rounds a share to a whole percentage and never divides by zero', () => {
    expect(percent(48, 50)).toBe(96)
    expect(percent(1, 3)).toBe(33)
    expect(percent(0, 0)).toBe(0)
  })
})

const point = (attemptId: string, totalScore: number, blueprintVersion = 1, scaleVersion = 1): ProgressPoint => ({
  attemptId, examTitle: 'Exam', submittedAt: '2026-11-11T00:00:00Z', totalScore, maxScore: 200, level: 3, blueprintVersion, scaleVersion,
})

describe('progress summary', () => {
  it('has nothing to say without a result', () => {
    expect(summarizeProgress([])).toBeNull()
  })

  it('gives the latest, the best and the change since the result before', () => {
    const summary = summarizeProgress([point('a', 120), point('b', 150), point('c', 140)])
    expect(summary?.latest.attemptId).toBe('c')
    expect(summary?.best.attemptId).toBe('b')
    expect(summary?.change).toBe(-10)
    expect(summarizeProgress([point('a', 120)])?.change).toBeNull()
  })

  it('marks the results graded on another blueprint or scale than the latest (TPK-PRN-05)', () => {
    const summary = summarizeProgress([point('a', 120, 1, 1), point('b', 150, 2, 1), point('c', 140, 2, 2), point('d', 141, 2, 2)])
    expect([...(summary?.otherScale ?? [])]).toEqual(['a', 'b'])
  })
})

const group = (ref: string, numbers: readonly number[], skill: ExamGroup['skill'] = 'reading'): ExamGroup => ({
  ref, skill, kind: 'none', body: '', media: null, audioStartMs: null, instruction: `[${numbers[0]}~${numbers.at(-1)}] 다음을 읽고 물음에 답하십시오.`, example: null, format: null,
  questions: numbers.map((number) => ({ ref: `q${number}`, number, type: 'mcq', prompt: '', points: 2, media: null, options: [], stemBoxes: [], optionColumns: 1 })),
})

describe('weakest groups', () => {
  const graded = [question(1, true, true), question(2, true, false), question(3, false, false), question(4, true, true), question(5, true, true), question(6, true, false), question(7, true, false)]

  it('ranks the groups with a miss by their share of right answers, the bigger group first among equals, and keeps the limit', () => {
    const groups = [group('g1', [1, 2]), group('g2', [3]), group('g3', [4, 5]), group('g4', [6, 7])]
    expect(weakestGroups(groups, graded, 5).map((standing) => [standing.ref, standing.right, standing.total, standing.first, standing.last])).toEqual([
      ['g4', 0, 2, 6, 7],
      ['g2', 0, 1, 3, 3],
      ['g1', 1, 2, 1, 2],
    ])
    expect(weakestGroups(groups, graded, 1).map((standing) => standing.ref)).toEqual(['g4'])
  })

  it('keeps the instruction without its leading question range', () => {
    const marked = { ...group('g1', [1, 2]), instruction: '※ [1～2] 다음을 듣고 <보기>와 같이 물음에 맞는 대답을 고르십시오.' }
    expect(weakestGroups([group('g4', [6, 7]), marked], graded, 5).map((standing) => standing.instruction)).toEqual(['다음을 읽고 물음에 답하십시오.', '다음을 듣고 <보기>와 같이 물음에 맞는 대답을 고르십시오.'])
  })

  it('leaves out the groups that were all right and the groups outside the attempt', () => {
    expect(weakestGroups([group('g3', [4, 5]), group('listening', [41, 42], 'listening')], graded, 5)).toEqual([])
  })
})

describe('level ruler', () => {
  const bands = [{ level: 4, minTotal: 150 }, { level: 3, minTotal: 120 }, { level: 0, minTotal: 0 }]

  it('has nothing to draw without a level band', () => {
    expect(levelRuler([], 120, 200)).toBeNull()
    expect(levelRuler([{ level: 0, minTotal: 0 }], 120, 200)).toBeNull()
  })

  it('reads every mark from the bands of the scale, in order, against the score', () => {
    expect(levelRuler(bands, 130, 200)).toEqual({
      top: 200,
      fill: 0.65,
      marks: [
        { level: 3, minTotal: 120, reached: true, short: 0, at: 0.6 },
        { level: 4, minTotal: 150, reached: false, short: 20, at: 0.75 },
      ],
    })
  })

  it('stretches to the highest band when the exam cannot reach it', () => {
    const ruler = levelRuler([{ level: 3, minTotal: 120 }, { level: 6, minTotal: 240 }], 12, 100)
    expect(ruler?.top).toBe(240)
    expect(ruler?.fill).toBe(0.05)
    expect(ruler?.marks.map((mark) => mark.at)).toEqual([0.5, 1])
    expect(ruler?.marks.map((mark) => mark.short)).toEqual([108, 228])
  })
})

describe('time pacing', () => {
  const paced = [question(1, true, true, 1000), question(2, true, true, 4000), question(3, true, false, 500), question(4, true, false, 2000), question(5, true, false, 5000), question(6, false, false, 0), question(7, true, false, 9000), question(8, true, false, 7000), question(9, true, false, 6000)]

  it('takes the target from the time the exam gives the section, shared by its questions', () => {
    const pacing = analyzeTimePacing(paced, { reading: 18 })
    expect(pacing.targetMs).toBe(2000)
    expect(pacing.points.map((point) => point.quadrant)).toEqual(['fast_right', 'slow_right', 'rushed_wrong', 'wrong', 'time_trap', 'unanswered', 'time_trap', 'time_trap', 'time_trap'])
    expect(pacing.counts).toEqual({ fast_right: 1, slow_right: 1, wrong: 1, rushed_wrong: 1, time_trap: 4, unanswered: 1 })
    expect(pacing.topTimeTraps.map((point) => point.number)).toEqual([7, 8, 9])
    expect(pacing.averageMs).toBe(Math.round(34500 / 8))
  })

  it('keeps the exam target when the attempt is submitted early, so a quick answer is no time trap', () => {
    const early = [question(1, true, false, 9000), question(2, true, true, 7000), question(3, true, false, 4000), ...Array.from({ length: 27 }, (_, index) => question(index + 4, false, false))]
    const pacing = analyzeTimePacing(early, { reading: 2400 })
    expect(pacing.targetMs).toBe(80_000)
    expect(pacing.counts.time_trap).toBe(0)
    expect(pacing.topTimeTraps).toEqual([])
  })

  it('gives each section its own target', () => {
    const listening = { ...question(1, true, false, 50_000), skill: 'listening' as const }
    const reading = question(2, true, false, 50_000)
    const pacing = analyzeTimePacing([listening, reading], { listening: 30, reading: 120 })
    expect(pacing.points.map((point) => point.quadrant)).toEqual(['time_trap', 'wrong'])
  })

  it('falls back to the median time without a duration', () => {
    const pacing = analyzeTimePacing([question(1, true, true, 1000), question(2, true, true, 3000), question(3, true, false, 5000)], null)
    expect(pacing.targetMs).toBe(3000)
    expect(pacing.points.map((point) => point.quadrant)).toEqual(['fast_right', 'fast_right', 'time_trap'])
  })

  it('has no target and plain buckets without any time', () => {
    const pacing = analyzeTimePacing([question(1, true, true, 0), question(2, true, false, 0)], { reading: 0 })
    expect(pacing.targetMs).toBe(0)
    expect(pacing.points.map((point) => [point.quadrant, point.ratio])).toEqual([
      ['fast_right', null],
      ['wrong', null],
    ])
    expect(pacingQuadrant({ answered: false, correct: false, timeMs: 0 }, 1000)).toBe('unanswered')
  })
})
